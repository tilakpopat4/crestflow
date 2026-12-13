/**
 * Lightweight authenticated developer live-support console served at /dev-console.
 * Allows a CrestFlow developer to stay online on LiveSupportRoom and reply to handoffs.
 */

export function renderDevConsoleHtml(): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>CrestFlow Live Developer Console</title>
  <style>
    :root { color-scheme: light; font-family: Inter, system-ui, sans-serif; }
    body { margin: 0; background: #F7F7F8; color: #111111; }
    .wrap { max-width: 820px; margin: 24px auto; padding: 20px; background: #FFFFFF; border: 1px solid #E4E4E7; border-radius: 12px; }
    h1 { margin: 0 0 8px; font-size: 18px; }
    p { margin: 0 0 16px; font-size: 13px; color: #52525B; }
    .row { display: flex; gap: 8px; margin-bottom: 12px; }
    input, textarea { flex: 1; padding: 9px 12px; border: 1px solid #D4D4D8; border-radius: 8px; font-size: 13px; }
    button { padding: 9px 14px; border: none; border-radius: 8px; background: #111111; color: #FFFFFF; font-size: 13px; font-weight: 600; cursor: pointer; }
    button.sec { background: #EFEFF1; color: #111111; }
    #log { height: 340px; overflow-y: auto; border: 1px solid #E4E4E7; border-radius: 8px; padding: 12px; background: #F7F7F8; margin-bottom: 12px; }
    .msg { margin-bottom: 10px; padding: 8px 10px; border-radius: 8px; background: #FFFFFF; border: 1px solid #E4E4E7; font-size: 13px; }
    .meta { font-size: 11px; color: #52525B; margin-bottom: 4px; }
    .msg img { max-height: 160px; margin-top: 6px; border-radius: 6px; display: block; }
  </style>
</head>
<body>
  <div class="wrap">
    <h1>CrestFlow Live Developer Console</h1>
    <p id="status">Disconnected. Enter ADMIN_SEED_SECRET to go online for live handoffs.</p>
    <div class="row">
      <input id="secret" type="password" placeholder="ADMIN_SEED_SECRET" autocomplete="off" />
      <button id="connectBtn" type="button">Go Online</button>
      <button id="endBtn" type="button" class="sec">End Active Chat</button>
    </div>
    <div id="log"></div>
    <div class="row">
      <input id="sessionInput" type="text" placeholder="Target sessionId (auto-filled on incoming message)" />
    </div>
    <div class="row">
      <input id="replyInput" type="text" placeholder="Type reply to freelancer..." />
      <button id="sendBtn" type="button">Send Reply</button>
    </div>
  </div>
  <script>
    let ws = null;
    const statusEl = document.getElementById('status');
    const logEl = document.getElementById('log');
    const secretEl = document.getElementById('secret');
    const sessionEl = document.getElementById('sessionInput');
    const replyEl = document.getElementById('replyInput');

    function appendEntry(metaText, bodyText, imgSrc) {
      const box = document.createElement('div');
      box.className = 'msg';
      const meta = document.createElement('div');
      meta.className = 'meta';
      meta.textContent = metaText;
      const body = document.createElement('div');
      body.textContent = bodyText;
      box.appendChild(meta);
      box.appendChild(body);
      if (imgSrc && /^data:image\\/(?:jpeg|jpg|png|webp);base64,/.test(imgSrc)) {
        const img = document.createElement('img');
        img.src = imgSrc;
        img.alt = 'Client screenshot';
        box.appendChild(img);
      }
      logEl.appendChild(box);
      logEl.scrollTop = logEl.scrollHeight;
    }

    document.getElementById('connectBtn').onclick = () => {
      if (ws) ws.close();
      const token = secretEl.value.trim();
      if (!token) { statusEl.textContent = 'Enter ADMIN_SEED_SECRET first.'; return; }
      const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
      ws = new WebSocket(proto + '//' + location.host + '/ws/live-chat?role=developer&token=' + encodeURIComponent(token));
      ws.onopen = () => { statusEl.textContent = 'Online — waiting for live handoffs from CrestFlow Guide.'; };
      ws.onclose = () => { statusEl.textContent = 'Disconnected.'; };
      ws.onmessage = (ev) => {
        try {
          const data = JSON.parse(ev.data);
          if (data.sessionId) sessionEl.value = data.sessionId;
          if (data.type === 'dev_connected') {
            appendEntry('System', 'Connected. Active clients: ' + (data.activeClients || []).join(', '));
          } else if (data.type === 'client_joined') {
            appendEntry('Client Joined', 'Session ' + data.sessionId);
          } else if (data.type === 'client_left') {
            appendEntry('Client Left', 'Session ' + data.sessionId);
          } else if (data.content || data.imageBase64) {
            appendEntry((data.userEmail || 'Client') + ' | ' + (data.activeTab || '') + ' | ' + (data.sessionId || ''), data.content || '(Screenshot)', data.imageBase64);
          }
        } catch {
          appendEntry('Raw', String(ev.data));
        }
      };
    };

    document.getElementById('sendBtn').onclick = () => {
      const content = replyEl.value.trim();
      if (!ws || ws.readyState !== 1 || !content) return;
      ws.send(JSON.stringify({ sessionId: sessionEl.value.trim(), content }));
      appendEntry('You (Developer) -> ' + (sessionEl.value.trim() || 'all'), content);
      replyEl.value = '';
    };

    document.getElementById('endBtn').onclick = () => {
      if (!ws || ws.readyState !== 1) return;
      ws.send(JSON.stringify({ type: 'end_chat', sessionId: sessionEl.value.trim() }));
      appendEntry('System', 'Ended live chat session.');
    };
  </script>
</body>
</html>`;
}
