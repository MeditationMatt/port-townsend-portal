#!/bin/bash
# Deploy MattReadysFrontEndGuiAIProject to SophiaCloud
# Usage: ./deploy.sh

CLOUD_HOST="root@206.189.74.51"
CLOUD_PATH="/var/www/mattready-gui"
LOCAL_DIR="$(dirname "$0")"

echo "🚀 Deploying to SophiaCloud..."

# Create remote directory
ssh $CLOUD_HOST "mkdir -p $CLOUD_PATH"

# Copy files
scp "$LOCAL_DIR/server.js" "$CLOUD_HOST:$CLOUD_PATH/"
scp "$LOCAL_DIR/package.json" "$CLOUD_HOST:$CLOUD_PATH/" 2>/dev/null

# Restart service on cloud
ssh $CLOUD_HOST "cd $CLOUD_PATH && pkill -f 'node.*server.js' 2>/dev/null; nohup node server.js > /tmp/mattready-gui.log 2>&1 &"

echo "✅ Deployed to http://206.189.74.51:8772"
echo "   (or configure nginx to proxy to a subdomain)"
