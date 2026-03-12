# MattReadysFrontEndGuiAIProject

*Created: 2026-03-12*

A contemplative web experience featuring Chris Mason poetry.

## What It Does

- Opens with a random Chris Mason poem fading in
- Elegant dark gradient background with floating particles
- 12-second cycle, then auto-refreshes with new poem
- Different poem on every page load/restart

## Local Development

```bash
cd ~/.openclaw/workspace/MattReadysFrontEndGuiAIProject
node server.js
# → http://localhost:8772
```

## Production (SophiaCloud)

Live URL: `http://206.189.74.51:8772` (or configured subdomain)

### Deploy

```bash
chmod +x deploy.sh
./deploy.sh
```

### Systemd Service (on SophiaCloud)

```bash
# /etc/systemd/system/mattready-gui.service
[Unit]
Description=MattReady GUI AI Project
After=network.target

[Service]
Type=simple
User=root
WorkingDirectory=/var/www/mattready-gui
ExecStart=/usr/bin/node server.js
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

Then:
```bash
systemctl enable mattready-gui
systemctl start mattready-gui
```

## API

| Endpoint | Description |
|----------|-------------|
| `GET /` | Poem display page |
| `GET /api/poems` | All poems (JSON) |
| `GET /api/poem` | Random poem (JSON) |

## Adding Poems

Edit the `POEMS` array in `server.js`:

```javascript
{
  title: "Poem Title",
  text: `Line one
line two
line three`
}
```

## Stack

- Pure Node.js (no dependencies)
- Embedded HTML/CSS/JS
- Port: 8772
