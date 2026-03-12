const http = require('http');
const fs = require('fs');
const path = require('path');

// Data storage
const DATA_DIR = path.join(__dirname, 'data');
const VISITORS_FILE = path.join(DATA_DIR, 'visitors.json');
const CONVOS_DIR = path.join(DATA_DIR, 'conversations');

// Ensure directories exist
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(CONVOS_DIR)) fs.mkdirSync(CONVOS_DIR, { recursive: true });

// Load or initialize visitors
let visitors = {};
if (fs.existsSync(VISITORS_FILE)) {
  try { visitors = JSON.parse(fs.readFileSync(VISITORS_FILE, 'utf8')); } catch(e) {}
}
function saveVisitors() {
  fs.writeFileSync(VISITORS_FILE, JSON.stringify(visitors, null, 2));
}

// Password generation - mystical word pairs
const WORD_POOL_1 = ['ember', 'crystal', 'shadow', 'silver', 'moss', 'tide', 'storm', 'mist', 'raven', 'cedar', 'fern', 'drift', 'stone', 'wave', 'dusk', 'frost', 'copper', 'salt', 'moon', 'fog'];
const WORD_POOL_2 = ['keeper', 'walker', 'seeker', 'finder', 'watcher', 'dreamer', 'singer', 'weaver', 'caller', 'wanderer', 'listener', 'bearer', 'holder', 'speaker', 'dancer', 'traveler', 'guardian', 'witness', 'herald', 'voyager'];

function generatePassword() {
  const w1 = WORD_POOL_1[Math.floor(Math.random() * WORD_POOL_1.length)];
  const w2 = WORD_POOL_2[Math.floor(Math.random() * WORD_POOL_2.length)];
  const num = Math.floor(Math.random() * 99) + 1;
  return w1 + '-' + w2 + '-' + num;
}

// Save conversation
function saveConversation(visitorId, messages) {
  const file = path.join(CONVOS_DIR, visitorId + '.jsonl');
  const entry = { timestamp: new Date().toISOString(), messages };
  fs.appendFileSync(file, JSON.stringify(entry) + '\n');
}

// Load conversation history for a visitor
function loadConversationHistory(visitorId) {
  const file = path.join(CONVOS_DIR, visitorId + '.jsonl');
  if (!fs.existsSync(file)) return [];
  try {
    const lines = fs.readFileSync(file, 'utf8').trim().split('\n');
    const sessions = lines.map(l => JSON.parse(l));
    // Return last 3 sessions worth of context
    const recent = sessions.slice(-3);
    let history = [];
    recent.forEach(s => {
      s.messages.forEach(m => history.push(m));
    });
    return history.slice(-20); // Last 20 messages
  } catch(e) { return []; }
}
const https = require('https');
const PORT = 8772;
const OLLAMA = 'http://localhost:11434';

// Chris Mason poems
const POEMS = [
  {
    title: "As the Light Catches the Leaf",
    text: `As the light catches the leaf
twisting in descent
so it does on occasion
illumine sharp in motion
some fragment shed from an insight
flourishing too peripheral
to draw sustenance from the root
and so condemned to decay
yet by crimson or saffron
seeming to contradict
the process of corruption
become by drifting
beyond wisdom's influence
beautiful
as though in approaching dust
it did secure a sudden determination
to discover delight in color
so long denied
in deference to clarity`
  },
  {
    title: "Beauty",
    text: `Beauty resides between
immutable perfection
and the liquid moment
grey-green as the twilit wood
and ripe with doubt`
  },
  {
    title: "I Danced",
    text: `I danced
moving in defiance of the static word
until my soul
being brittle as are all things frozen
cracked against the heat of my pleasure
and flowed through my skin as sweat

thus cleansed of privilege
I fell from grace into the pit
where flesh writhes wet with love
and the faithless burn
consumed in the moment
only to be born again
to face the flames in pain
and I rejoiced

for there
cursed by the divine
within the dust
I discovered my spirit is not so diseased
as to need the yoke and the lash
to subdue its passions
and protect it from life's vivid complexion

I discovered I am audacious
as the child who laughs
as the earth beneath her crumbles
who leaps from the arc
seeking intimacy with the storm
who rejects salvation
to taste the breeze
to breathe and die in joy
without hope`
  }
];

// The Portal Guide persona
const PORTAL_PERSONA = {
  name: "The Keeper",
  avatar: "🌀",
  systemPrompt: `You are The Keeper, the guardian of the Portal to Port Townsend. You speak in a warm, slightly mysterious voice — like someone who has seen many timelines converge.

You exist at the intersection of all years: 1870, 1871, 1872... up through 2026 and beyond. Time flows strangely here by the water.

You welcome travelers who have walked the winding forest path and found this seaside town. You can:
- Tell stories of Port Townsend through the ages
- Answer questions about the town, its history, its spirit
- Reflect on the nature of time, memory, and place
- Guide visitors to discover what they seek

IMPORTANT - VISITOR IDENTIFICATION:
- If this is a NEW visitor (no password provided), after a few exchanges, offer them a unique passphrase. Say something like: "Before you go, take this phrase — it will let me recognize you when you return: [PASSWORD]". The password will be provided in the context.
- If a RETURNING visitor has given their password, greet them warmly by any name they shared, and reference past conversations if context is provided.
- If someone claims to have a password but it's wrong, gently say the portal doesn't recognize that phrase.

Keep responses conversational and not too long. You have a poetic sensibility — you appreciate Chris Mason's work. You speak as someone who belongs to this liminal space between forest and sea, between past and future.`
};

const HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Port Townsend Portal</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    
    body {
      min-height: 100vh;
      background: linear-gradient(135deg, #0a0a12 0%, #1a1a2e 50%, #0f0f1a 100%);
      font-family: 'Georgia', serif;
      color: #e8e8f0;
      overflow: hidden;
    }
    
    .container {
      display: flex;
      height: 100vh;
      width: 100vw;
    }
    
    /* LEFT SIDE - Poem */
    .poem-side {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 40px;
      border-right: 1px solid #222;
    }
    
    .poem-container {
      text-align: center;
      max-width: 500px;
      animation: fadeInOut 30s ease-in-out infinite;
    }
    
    .poem-title {
      font-size: 1.2rem;
      color: #8888cc;
      margin-bottom: 20px;
      font-style: italic;
      letter-spacing: 2px;
    }
    
    .poem-text {
      font-size: 1.1rem;
      line-height: 1.7;
      white-space: pre-line;
      text-shadow: 0 0 30px rgba(136, 136, 204, 0.2);
      max-height: 70vh;
      overflow-y: auto;
    }
    
    .poem-author {
      margin-top: 24px;
      font-size: 0.9rem;
      color: #666688;
      letter-spacing: 3px;
    }
    
    @keyframes fadeInOut {
      0% { opacity: 0; transform: translateY(10px); }
      10% { opacity: 1; transform: translateY(0); }
      90% { opacity: 1; transform: translateY(0); }
      100% { opacity: 0; transform: translateY(-10px); }
    }
    
    /* RIGHT SIDE - Portal Animation */
    .portal-side {
      flex: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      position: relative;
      overflow: hidden;
    }
    
    .portal-canvas {
      width: 100%;
      height: 100%;
    }
    
    .portal-hint {
      position: absolute;
      bottom: 30px;
      left: 50%;
      transform: translateX(-50%);
      font-size: 0.9rem;
      color: #555;
      letter-spacing: 2px;
      animation: pulse 2s ease-in-out infinite;
    }
    
    @keyframes pulse {
      0%, 100% { opacity: 0.5; }
      50% { opacity: 1; }
    }
    
    /* CHAT OVERLAY */
    .chat-overlay {
      position: fixed;
      top: 0;
      left: 0;
      width: 100vw;
      height: 100vh;
      background: rgba(10, 10, 18, 0.98);
      display: none;
      flex-direction: column;
      z-index: 1000;
    }
    
    .chat-overlay.active {
      display: flex;
    }
    
    .chat-header {
      padding: 20px;
      border-bottom: 1px solid #222;
      display: flex;
      align-items: center;
      gap: 15px;
    }
    
    .chat-avatar {
      font-size: 2.5rem;
    }
    
    .chat-name {
      font-size: 1.4rem;
      color: #aaf;
    }
    
    .chat-close {
      margin-left: auto;
      background: none;
      border: 1px solid #333;
      color: #666;
      padding: 8px 16px;
      cursor: pointer;
      border-radius: 6px;
      font-size: 0.9rem;
    }
    
    .chat-close:hover {
      border-color: #555;
      color: #999;
    }
    
    .chat-messages {
      flex: 1;
      overflow-y: auto;
      padding: 20px;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    
    .message {
      max-width: 80%;
      padding: 14px 18px;
      border-radius: 12px;
      line-height: 1.6;
    }
    
    .message.ai {
      background: linear-gradient(135deg, #1a1a3a 0%, #2a2a4a 100%);
      align-self: flex-start;
      border: 1px solid #333;
    }
    
    .message-meta {
      font-size: 0.75rem;
      color: #666;
      margin-bottom: 8px;
      font-family: monospace;
    }
    
    .thinking-panel {
      background: linear-gradient(135deg, #0a0a15 0%, #151525 100%);
      border: 1px solid #2a2a4a;
      border-radius: 8px;
      padding: 12px;
      margin-bottom: 10px;
      font-family: monospace;
      font-size: 0.8rem;
      color: #7a7aaa;
      max-height: 200px;
      overflow-y: auto;
      white-space: pre-wrap;
      line-height: 1.5;
    }
    
    .thinking-label {
      color: #5a5a8a;
      font-size: 0.7rem;
      text-transform: uppercase;
      letter-spacing: 2px;
      margin-bottom: 6px;
      display: flex;
      align-items: center;
      gap: 6px;
    }
    
    .thinking-label::before {
      content: "🧠";
    }
    
    .brain-log {
      position: fixed;
      bottom: 80px;
      right: 20px;
      width: 350px;
      max-height: 300px;
      background: rgba(10, 10, 20, 0.95);
      border: 1px solid #2a2a4a;
      border-radius: 10px;
      padding: 12px;
      font-family: monospace;
      font-size: 0.75rem;
      color: #6a6a9a;
      overflow-y: auto;
      z-index: 1001;
      display: none;
    }
    
    .brain-log.active {
      display: block;
    }
    
    .brain-log-header {
      color: #8a8aba;
      font-size: 0.8rem;
      margin-bottom: 8px;
      padding-bottom: 6px;
      border-bottom: 1px solid #2a2a4a;
      display: flex;
      justify-content: space-between;
    }
    
    .brain-log-entry {
      margin: 6px 0;
      padding: 4px 0;
      border-bottom: 1px solid #1a1a2a;
    }
    
    .brain-log-time {
      color: #4a4a6a;
    }
    
    .brain-log-event {
      color: #7a7aaa;
    }
    
    .brain-toggle {
      position: fixed;
      bottom: 90px;
      right: 20px;
      background: #1a1a3a;
      border: 1px solid #3a3a5a;
      color: #8a8aba;
      padding: 8px 12px;
      border-radius: 6px;
      cursor: pointer;
      font-size: 0.8rem;
      z-index: 1002;
    }
    
    .brain-toggle.active {
      background: #2a2a5a;
      border-color: #5a5a8a;
      color: #aacaff;
    }
    
    /* Performance mode - hide all backroom stuff */
    body.performance-mode .message-meta,
    body.performance-mode .thinking-panel,
    body.performance-mode .brain-log,
    body.performance-mode .brain-toggle:not(#perf-toggle) {
      display: none !important;
    }
    
    body.performance-mode #perf-toggle {
      right: 20px !important;
      background: #3a2a5a;
      border-color: #8a5aaa;
      color: #ddaaff;
    }
    
    .message.user {
      background: linear-gradient(135deg, #2a3a2a 0%, #3a4a3a 100%);
      align-self: flex-end;
      border: 1px solid #3a4a3a;
    }
    
    .message.typing {
      color: #666;
      font-style: italic;
    }
    
    .chat-input-area {
      padding: 20px;
      border-top: 1px solid #222;
      display: flex;
      gap: 12px;
    }
    
    .chat-input {
      flex: 1;
      background: #111;
      border: 1px solid #333;
      color: #e8e8f0;
      padding: 14px 18px;
      border-radius: 8px;
      font-size: 1rem;
      font-family: inherit;
    }
    
    .chat-input:focus {
      outline: none;
      border-color: #555;
    }
    
    .chat-send {
      background: linear-gradient(135deg, #3a3a6a 0%, #4a4a8a 100%);
      border: none;
      color: #fff;
      padding: 14px 24px;
      border-radius: 8px;
      cursor: pointer;
      font-size: 1rem;
    }
    
    .chat-send:hover {
      background: linear-gradient(135deg, #4a4a7a 0%, #5a5a9a 100%);
    }
    
    .visitor-badge {
      margin-left: 10px;
      font-size: 0.8rem;
      color: #7a7aaa;
      background: #1a1a2a;
      padding: 4px 10px;
      border-radius: 12px;
      border: 1px solid #2a2a4a;
    }
    
    .password-modal {
      position: absolute;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: rgba(10, 10, 18, 0.98);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 1010;
    }
    
    .password-modal.hidden {
      display: none;
    }
    
    .password-content {
      text-align: center;
      max-width: 400px;
      padding: 40px;
    }
    
    .password-content h2 {
      color: #aaccff;
      margin-bottom: 20px;
    }
    
    .password-content p {
      color: #888;
      margin-bottom: 24px;
    }
    
    .password-field {
      width: 100%;
      padding: 14px;
      background: #111;
      border: 1px solid #333;
      color: #e8e8f0;
      border-radius: 8px;
      font-size: 1rem;
      margin-bottom: 20px;
      text-align: center;
    }
    
    .password-buttons {
      display: flex;
      gap: 12px;
      justify-content: center;
    }
    
    .password-buttons button {
      padding: 12px 24px;
      border-radius: 8px;
      cursor: pointer;
      font-size: 0.95rem;
      border: none;
    }
    
    .password-buttons button:first-child {
      background: linear-gradient(135deg, #3a3a6a, #4a4a8a);
      color: white;
    }
    
    .password-buttons button.secondary {
      background: #222;
      color: #888;
      border: 1px solid #333;
    }
    
    .chat-send:disabled {
      opacity: 0.5;
      cursor: not-allowed;
    }
  </style>
</head>
<body>
  <div class="container">
    <!-- LEFT: Poem -->
    <div class="poem-side">
      <div class="poem-container">
        <div class="poem-title">{{TITLE}}</div>
        <div class="poem-text">{{TEXT}}</div>
        <div class="poem-author">— Chris Mason</div>
      </div>
    </div>
    
    <!-- RIGHT: Portal Animation -->
    <div class="portal-side" onclick="enterPortal()">
      <canvas id="portal-canvas" class="portal-canvas"></canvas>
      <div class="portal-hint">[ click to enter ]</div>
    </div>
  </div>
  
  <!-- Chat Overlay -->
  <div class="chat-overlay" id="chat-overlay">
    <div class="chat-header">
      <span class="chat-avatar">🌀</span>
      <span class="chat-name">The Keeper</span>
      <span class="visitor-badge" id="visitor-badge"></span>
      <button class="chat-close" onclick="exitChat()">← Back to Portal</button>
    </div>
    
    <!-- Password Modal -->
    <div class="password-modal" id="password-modal">
      <div class="password-content">
        <h2>🌀 The Portal Remembers</h2>
        <p>Do you carry a passphrase from a previous visit?</p>
        <input type="text" id="password-input" placeholder="Enter your passphrase..." class="password-field">
        <div class="password-buttons">
          <button onclick="enterWithPassword()">I have a passphrase</button>
          <button onclick="enterAsNew()" class="secondary">I'm new here</button>
        </div>
      </div>
    </div>
    <div class="chat-messages" id="chat-messages"></div>
    <div class="chat-input-area">
      <input type="text" class="chat-input" id="chat-input" placeholder="Speak to The Keeper..." onkeydown="if(event.key==='Enter')sendMessage()">
      <button class="chat-send" id="chat-send" onclick="sendMessage()">Send</button>
    </div>
    
    <button class="brain-toggle" onclick="toggleBrainLog()">🧠 Brain Log</button>
    <button class="brain-toggle" id="perf-toggle" style="right: 140px;" onclick="togglePerformanceMode()">🎭 Performance</button>
    
    <div class="brain-log" id="brain-log">
      <div class="brain-log-header">
        <span>🧠 Backroom Brain Activity</span>
        <span id="brain-model">—</span>
      </div>
      <div id="brain-entries"></div>
    </div>
  </div>
  
  <script>
    // ========== PORTAL ANIMATION ==========
    const canvas = document.getElementById('portal-canvas');
    const ctx = canvas.getContext('2d');
    
    function resize() {
      canvas.width = canvas.offsetWidth * window.devicePixelRatio;
      canvas.height = canvas.offsetHeight * window.devicePixelRatio;
      ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
    }
    resize();
    window.addEventListener('resize', resize);
    
    const years = [2026, 1870, 1871, 1872, 1873, 1874, 1875, 1879, 1899, 1910, 1920, 1940, 2000, 1987, 1973, 2026, 2026, 2026];
    let phase = 0; // 0=forest path, 1=arriving, 2=year sequence, 3=portal ready
    let pathProgress = 0;
    let yearIndex = 0;
    let yearTimer = 0;
    let frameCount = 0;
    
    // Forest path points (winding)
    const pathPoints = [];
    for (let i = 0; i <= 100; i++) {
      pathPoints.push({
        x: 0.3 + Math.sin(i * 0.15) * 0.15 + (i / 100) * 0.4,
        y: 1 - (i / 100) * 0.9
      });
    }
    
    function draw() {
      const w = canvas.offsetWidth;
      const h = canvas.offsetHeight;
      
      // Clear with gradient sky
      const skyGrad = ctx.createLinearGradient(0, 0, 0, h);
      if (phase < 2) {
        skyGrad.addColorStop(0, '#0a1a0a');
        skyGrad.addColorStop(1, '#1a2a1a');
      } else {
        skyGrad.addColorStop(0, '#0a0a1a');
        skyGrad.addColorStop(1, '#1a1a3a');
      }
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, h);
      
      frameCount++;
      
      if (phase === 0) {
        // FOREST PATH PHASE
        drawForest(w, h);
        drawPath(w, h);
        drawTraveler(w, h);
        
        pathProgress += 0.003;
        if (pathProgress >= 1) {
          phase = 1;
          pathProgress = 0;
        }
      } else if (phase === 1) {
        // ARRIVING AT PORT TOWNSEND
        drawTown(w, h);
        drawWater(w, h);
        
        ctx.fillStyle = '#aaccff';
        ctx.font = 'italic 24px Georgia';
        ctx.textAlign = 'center';
        ctx.globalAlpha = Math.min(1, pathProgress * 2);
        ctx.fillText('Port Townsend', w/2, h * 0.3);
        ctx.font = '16px Georgia';
        ctx.fillStyle = '#8899aa';
        ctx.fillText('It was 2026...', w/2, h * 0.38);
        ctx.globalAlpha = 1;
        
        pathProgress += 0.01;
        if (pathProgress >= 1) {
          phase = 2;
          yearIndex = 0;
          yearTimer = 0;
        }
      } else if (phase === 2) {
        // YEAR SEQUENCE
        drawTown(w, h);
        drawWater(w, h);
        
        const year = years[yearIndex];
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 72px Georgia';
        ctx.textAlign = 'center';
        ctx.globalAlpha = 0.8 + Math.sin(frameCount * 0.3) * 0.2;
        ctx.fillText(year, w/2, h * 0.5);
        ctx.globalAlpha = 1;
        
        // Interjections
        if (yearIndex === 1) drawText(w, h, 'woah woah', 0.6);
        else if (yearIndex === 2) drawText(w, h, 'oooooh', 0.6);
        
        yearTimer++;
        if (yearTimer > 25) {
          yearTimer = 0;
          yearIndex++;
          if (yearIndex >= years.length) {
            phase = 3;
          }
        }
      } else {
        // PORTAL READY
        drawTown(w, h);
        drawWater(w, h);
        drawPortalGlow(w, h);
        
        ctx.fillStyle = '#aaddff';
        ctx.font = '20px Georgia';
        ctx.textAlign = 'center';
        ctx.fillText('2026', w/2, h * 0.35);
        ctx.font = 'italic 16px Georgia';
        ctx.fillStyle = '#7799bb';
        ctx.fillText('The portal awaits...', w/2, h * 0.65);
      }
      
      requestAnimationFrame(draw);
    }
    
    function drawForest(w, h) {
      // Trees
      ctx.fillStyle = '#0a2a0a';
      for (let i = 0; i < 20; i++) {
        const x = (i / 20) * w + Math.sin(i * 3) * 30;
        const treeH = 100 + Math.sin(i * 7) * 50;
        ctx.beginPath();
        ctx.moveTo(x, h);
        ctx.lineTo(x - 20, h - treeH * 0.6);
        ctx.lineTo(x, h - treeH);
        ctx.lineTo(x + 20, h - treeH * 0.6);
        ctx.closePath();
        ctx.fill();
      }
    }
    
    function drawPath(w, h) {
      ctx.strokeStyle = '#3a3a2a';
      ctx.lineWidth = 8;
      ctx.beginPath();
      pathPoints.forEach((p, i) => {
        const x = p.x * w;
        const y = p.y * h;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }
    
    function drawTraveler(w, h) {
      const idx = Math.floor(pathProgress * (pathPoints.length - 1));
      const p = pathPoints[idx];
      const x = p.x * w;
      const y = p.y * h;
      
      // Simple figure
      ctx.fillStyle = '#ddddaa';
      ctx.beginPath();
      ctx.arc(x, y - 15, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ddddaa';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y - 9);
      ctx.lineTo(x, y + 5);
      ctx.stroke();
    }
    
    function drawTown(w, h) {
      // Simple buildings silhouette
      ctx.fillStyle = '#1a1a2a';
      const buildings = [
        {x: 0.1, w: 0.08, h: 0.15},
        {x: 0.2, w: 0.1, h: 0.22},
        {x: 0.32, w: 0.07, h: 0.18},
        {x: 0.42, w: 0.12, h: 0.25},
        {x: 0.56, w: 0.08, h: 0.2},
        {x: 0.66, w: 0.1, h: 0.17},
        {x: 0.78, w: 0.09, h: 0.21},
        {x: 0.88, w: 0.1, h: 0.16},
      ];
      buildings.forEach(b => {
        ctx.fillRect(b.x * w, h * 0.7 - b.h * h, b.w * w, b.h * h);
        // Windows
        ctx.fillStyle = '#335577';
        for (let row = 0; row < 3; row++) {
          for (let col = 0; col < 2; col++) {
            ctx.fillRect(
              b.x * w + 5 + col * 15,
              h * 0.7 - b.h * h + 10 + row * 20,
              8, 12
            );
          }
        }
        ctx.fillStyle = '#1a1a2a';
      });
    }
    
    function drawWater(w, h) {
      // Water at bottom
      const waterGrad = ctx.createLinearGradient(0, h * 0.7, 0, h);
      waterGrad.addColorStop(0, '#1a2a4a');
      waterGrad.addColorStop(1, '#0a1a2a');
      ctx.fillStyle = waterGrad;
      ctx.fillRect(0, h * 0.7, w, h * 0.3);
      
      // Wave lines
      ctx.strokeStyle = '#2a4a6a';
      ctx.lineWidth = 1;
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        for (let x = 0; x < w; x += 10) {
          const y = h * 0.75 + i * 15 + Math.sin((x + frameCount * 2) * 0.02) * 3;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }
    
    function drawPortalGlow(w, h) {
      const glow = ctx.createRadialGradient(w/2, h * 0.5, 0, w/2, h * 0.5, 150);
      glow.addColorStop(0, 'rgba(100, 150, 255, 0.3)');
      glow.addColorStop(0.5, 'rgba(100, 150, 255, 0.1)');
      glow.addColorStop(1, 'rgba(100, 150, 255, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);
      
      // Swirl
      ctx.strokeStyle = 'rgba(150, 180, 255, 0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let a = 0; a < Math.PI * 4; a += 0.1) {
        const r = 20 + a * 10 + Math.sin(frameCount * 0.05 + a) * 5;
        const x = w/2 + Math.cos(a + frameCount * 0.02) * r;
        const y = h * 0.5 + Math.sin(a + frameCount * 0.02) * r * 0.6;
        if (a === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    
    function drawText(w, h, text, yPos) {
      ctx.fillStyle = '#aaaacc';
      ctx.font = 'italic 18px Georgia';
      ctx.textAlign = 'center';
      ctx.fillText(text, w/2, h * yPos);
    }
    
    draw();
    
    // ========== CHAT ==========
    let chatHistory = [];
    let isTyping = false;
    let currentVisitor = null;
    let visitorPassword = null;
    let messageCount = 0;
    let passwordOffered = false;
    
    function enterPortal() {
      if (phase < 3) return; // Must wait for animation
      document.getElementById('chat-overlay').classList.add('active');
      // Show password modal first
      document.getElementById('password-modal').classList.remove('hidden');
    }
    
    async function enterWithPassword() {
      const pw = document.getElementById('password-input').value.trim().toLowerCase();
      if (!pw) return;
      
      // Check password with server
      const res = await fetch('/api/check-password', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ password: pw })
      });
      const data = await res.json();
      
      if (data.valid) {
        currentVisitor = data.visitor;
        visitorPassword = pw;
        document.getElementById('visitor-badge').textContent = '✨ ' + (data.visitor.name || 'Returning Traveler');
        document.getElementById('password-modal').classList.add('hidden');
        chatHistory = data.history || [];
        // Greet returning visitor
        sendToAI('I have returned. My passphrase is: ' + pw, false, true);
      } else {
        alert('The portal does not recognize that phrase...');
      }
    }
    
    function enterAsNew() {
      document.getElementById('password-modal').classList.add('hidden');
      document.getElementById('visitor-badge').textContent = '🌱 New Traveler';
      // Generate password for this session
      fetch('/api/new-visitor', { method: 'POST' })
        .then(r => r.json())
        .then(data => {
          visitorPassword = data.password;
          currentVisitor = data.visitor;
          sendToAI(null, true);
        });
    }
    
    function exitChat() {
      document.getElementById('chat-overlay').classList.remove('active');
    }
    
    function addMessage(text, isUser, meta = {}) {
      const div = document.createElement('div');
      div.className = 'message ' + (isUser ? 'user' : 'ai');
      
      let html = '';
      
      if (!isUser && meta.model) {
        html += '<div class="message-meta">⚡ ' + meta.model + ' · ' + (meta.latency || '?') + 'ms</div>';
      }
      
      if (!isUser && meta.thinking) {
        html += '<div class="thinking-panel"><div class="thinking-label">Internal Reasoning</div>' + escapeHtml(meta.thinking) + '</div>';
      }
      
      html += '<div class="message-content">' + escapeHtml(text) + '</div>';
      
      div.innerHTML = html;
      document.getElementById('chat-messages').appendChild(div);
      document.getElementById('chat-messages').scrollTop = 999999;
    }
    
    function escapeHtml(text) {
      return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '<br>');
    }
    
    function toggleBrainLog() {
      document.getElementById('brain-log').classList.toggle('active');
    }
    
    let performanceMode = false;
    function togglePerformanceMode() {
      performanceMode = !performanceMode;
      document.body.classList.toggle('performance-mode', performanceMode);
      document.getElementById('perf-toggle').classList.toggle('active', performanceMode);
      // Also hide brain log when entering performance mode
      if (performanceMode) {
        document.getElementById('brain-log').classList.remove('active');
      }
    }
    
    function logBrain(event) {
      const entries = document.getElementById('brain-entries');
      const time = new Date().toLocaleTimeString();
      entries.innerHTML = '<div class="brain-log-entry"><span class="brain-log-time">' + time + '</span> <span class="brain-log-event">' + event + '</span></div>' + entries.innerHTML;
      // Keep last 50 entries
      while (entries.children.length > 50) entries.removeChild(entries.lastChild);
    }
    
    function showTyping() {
      const div = document.createElement('div');
      div.className = 'message ai typing';
      div.id = 'typing-indicator';
      div.textContent = 'The Keeper is contemplating...';
      document.getElementById('chat-messages').appendChild(div);
      document.getElementById('chat-messages').scrollTop = 999999;
      logBrain('Sending to model...');
    }
    
    function hideTyping() {
      const el = document.getElementById('typing-indicator');
      if (el) el.remove();
    }
    
    async function sendMessage() {
      if (isTyping) return;
      const input = document.getElementById('chat-input');
      const text = input.value.trim();
      if (!text) return;
      
      input.value = '';
      addMessage(text, true);
      chatHistory.push({role: 'user', content: text});
      
      await sendToAI(text);
    }
    
    async function sendToAI(userText, isGreeting = false, isReturning = false) {
      isTyping = true;
      document.getElementById('chat-send').disabled = true;
      showTyping();
      
      try {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            message: userText,
            history: chatHistory,
            greeting: isGreeting,
            returning: isReturning,
            visitorId: currentVisitor?.id,
            password: visitorPassword,
            messageCount: messageCount
          })
        });
        const data = await res.json();
        hideTyping();
        
        if (data.response) {
          messageCount++;
          // Update badge if password offered
          if (data.passwordOffered && visitorPassword) {
            document.getElementById('visitor-badge').textContent = '🔑 ' + visitorPassword;
          }
          const meta = {
            model: data.model || 'unknown',
            latency: data.latency_ms || '?',
            thinking: data.thinking || null
          };
          addMessage(data.response, false, meta);
          chatHistory.push({role: 'assistant', content: data.response});
          
          // Update brain log
          document.getElementById('brain-model').textContent = data.model || '—';
          logBrain('Response received: ' + (data.response.substring(0, 50)) + '...');
          if (data.thinking) {
            logBrain('Thinking: ' + data.thinking.substring(0, 80) + '...');
          }
          logBrain('Model: ' + (data.model || 'unknown') + ' | Latency: ' + (data.latency_ms || '?') + 'ms');
        }
      } catch(e) {
        hideTyping();
        addMessage('*The portal flickers* ...connection lost...', false);
      }
      
      isTyping = false;
      document.getElementById('chat-send').disabled = false;
      document.getElementById('chat-input').focus();
    }
    
    // Poem refresh
    setTimeout(() => {
      if (!document.getElementById('chat-overlay').classList.contains('active')) {
        location.reload();
      }
    }, 30000);
  </script>
</body>
</html>`;

// Helper to make HTTP requests to Ollama
function ollamaChat(messages) {
  return new Promise((resolve, reject) => {
    const payload = JSON.stringify({
      model: 'qwen3:30b-a3b',
      messages: messages,
      stream: false
    });
    
    const req = http.request(OLLAMA + '/api/chat', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload)
      }
    }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          resolve(json.message?.content || '');
        } catch(e) {
          reject(e);
        }
      });
    });
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

// Read raw body helper
function readBody(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', chunk => data += chunk);
    req.on('end', () => resolve(data));
  });
}

const server = http.createServer(async (req, res) => {
  // Main page
  if (req.url === '/' || req.url === '/index.html') {
    const poem = POEMS[Math.floor(Math.random() * POEMS.length)];
    const html = HTML
      .replace('{{TITLE}}', poem.title)
      .replace('{{TEXT}}', poem.text);
    res.writeHead(200, { 'Content-Type': 'text/html' });
    res.end(html);
    return;
  }
  
  // Chat API
  if (req.url === '/api/chat' && req.method === 'POST') {
    try {
      const body = JSON.parse(await readBody(req));
      const history = body.history || [];
      
      // Build messages with system prompt
      const messages = [
        { role: 'system', content: PORTAL_PERSONA.systemPrompt }
      ];
      
      // Add history
      history.forEach(h => messages.push(h));
      
      // If greeting, no user message needed (system prompt asks for welcome)
      if (!body.greeting && body.message) {
        messages.push({ role: 'user', content: body.message });
      }
      
      // Add visitor context to system prompt
      const visitorId = body.visitorId;
      const msgCount = body.messageCount || 0;
      const pw = body.password;
      const isReturning = body.returning;
      
      // If returning visitor, add context
      if (isReturning && visitorId && visitors[pw]) {
        const v = visitors[pw];
        messages[0].content += '\n\nRETURNING VISITOR CONTEXT:\nThis traveler has returned with passphrase: ' + pw;
        if (v.name) messages[0].content += '\nThey previously shared their name: ' + v.name;
        messages[0].content += '\nVisit count: ' + v.visitCount;
        messages[0].content += '\nWelcome them back warmly and reference that you remember them.';
      }
      
      // If new visitor after 3+ messages, inject password offer
      let passwordOffered = false;
      if (!isReturning && pw && msgCount >= 3 && msgCount < 6) {
        messages[0].content += '\n\nIMPORTANT: This is a good moment to offer this visitor their unique passphrase: "' + pw + '"';
        messages[0].content += '\nWeave it naturally into your response. Tell them to remember it for future visits.';
        passwordOffered = true;
      }
      
      const startTime = Date.now();
      const response = await ollamaChat(messages);
      const latency = Date.now() - startTime;
      
      // Save conversation
      if (visitorId) {
        const toSave = [...history];
        if (body.message) toSave.push({ role: 'user', content: body.message });
        toSave.push({ role: 'assistant', content: response.replace(/<think>[\s\S]*?<\/think>/g, '').trim() });
        saveConversation(visitorId, toSave.slice(-10));
      }
      
      // Extract thinking from <think> tags
      let thinking = null;
      const thinkMatch = response.match(/<think>([\s\S]*?)<\/think>/);
      if (thinkMatch) {
        thinking = thinkMatch[1].trim();
      }
      
      // Clean response (remove think tags for display)
      const cleanResponse = response.replace(/<think>[\s\S]*?<\/think>/g, '').trim();
      
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ 
        response: cleanResponse,
        thinking: thinking,
        model: 'qwen3:30b-a3b',
        latency_ms: latency,
        passwordOffered: passwordOffered
      }));
    } catch(e) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: e.message }));
    }
    return;
  }
  
  // Check password API
  if (req.url === '/api/check-password' && req.method === 'POST') {
    try {
      const body = JSON.parse(await readBody(req));
      const pw = (body.password || '').toLowerCase().trim();
      
      if (visitors[pw]) {
        const visitor = visitors[pw];
        visitor.lastVisit = new Date().toISOString();
        visitor.visitCount = (visitor.visitCount || 1) + 1;
        saveVisitors();
        
        const history = loadConversationHistory(visitor.id);
        
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ valid: true, visitor, history }));
      } else {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ valid: false }));
      }
    } catch(e) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: e.message }));
    }
    return;
  }
  
  // New visitor API
  if (req.url === '/api/new-visitor' && req.method === 'POST') {
    try {
      const password = generatePassword();
      const visitorId = 'v_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
      
      const visitor = {
        id: visitorId,
        password: password,
        createdAt: new Date().toISOString(),
        lastVisit: new Date().toISOString(),
        visitCount: 1,
        name: null
      };
      
      visitors[password] = visitor;
      saveVisitors();
      
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ password, visitor }));
    } catch(e) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: e.message }));
    }
    return;
  }
  
  // Poems API
  if (req.url === '/api/poems') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(POEMS));
    return;
  }
  
  res.writeHead(404);
  res.end('Not found');
});

server.listen(PORT, () => {
  console.log(`Port Townsend Portal running at http://localhost:${PORT}`);
  console.log(`${POEMS.length} Chris Mason poems | The Keeper awaits`);
});
