export function getDebugHTML(wsPort: number): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Super World - Debug UI</title>
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { background: #1a1a2e; color: #e0e0e0; font-family: 'Segoe UI', Tahoma, sans-serif; overflow: hidden; }

  #app { display: grid; grid-template-columns: 1fr 320px; grid-template-rows: 48px 1fr 200px; height: 100vh; }

  /* Header */
  #header { grid-column: 1 / -1; background: #16213e; display: flex; align-items: center; padding: 0 16px; gap: 16px; border-bottom: 1px solid #0f3460; }
  #header h1 { font-size: 18px; color: #e94560; }
  #header .stat { font-size: 13px; color: #a0a0c0; }
  #header .stat b { color: #e94560; }
  .dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; margin-right: 6px; }
  .dot.on { background: #4ade80; }
  .dot.off { background: #ef4444; }

  /* Canvas */
  #canvas-wrap { position: relative; overflow: hidden; background: #0a0a1a; }
  canvas { display: block; image-rendering: pixelated; cursor: crosshair; }

  /* Sidebar */
  #sidebar { background: #16213e; border-left: 1px solid #0f3460; overflow-y: auto; padding: 12px; }
  #sidebar h2 { font-size: 14px; color: #e94560; margin-bottom: 8px; text-transform: uppercase; letter-spacing: 1px; }
  .entity-card { background: #1a1a2e; border: 1px solid #0f3460; border-radius: 6px; padding: 8px; margin-bottom: 8px; cursor: pointer; transition: border-color .15s; }
  .entity-card:hover { border-color: #e94560; }
  .entity-card .name { font-weight: 600; font-size: 13px; }
  .entity-card .info { font-size: 11px; color: #888; margin-top: 2px; }
  .entity-card .badge { display: inline-block; font-size: 10px; padding: 1px 6px; border-radius: 10px; margin-top: 4px; }
  .badge.idle { background: #334155; color: #94a3b8; }
  .badge.walking { background: #1e3a5f; color: #60a5fa; }
  .badge.gathering { background: #14532d; color: #4ade80; }
  .badge.building { background: #713f12; color: #fbbf24; }
  .badge.fighting { background: #7f1d1d; color: #f87171; }

  /* Console */
  #console { grid-column: 1 / -1; background: #0d1117; border-top: 1px solid #0f3460; display: flex; flex-direction: column; }
  #log { flex: 1; overflow-y: auto; padding: 8px 12px; font-family: 'Cascadia Code', 'Fira Code', monospace; font-size: 12px; line-height: 1.6; }
  #log .msg { }
  #log .msg.server { color: #4ade80; }
  #log .msg.client { color: #60a5fa; }
  #log .msg.error { color: #f87171; }
  #log .msg.system { color: #a78bfa; }
  #input-bar { display: flex; border-top: 1px solid #1e293b; }
  #input-bar input { flex: 1; background: #161b22; color: #e0e0e0; border: none; padding: 8px 12px; font-family: 'Cascadia Code', monospace; font-size: 13px; outline: none; }
  #input-bar input::placeholder { color: #555; }
  #input-bar button { background: #e94560; color: white; border: none; padding: 8px 16px; cursor: pointer; font-weight: 600; }
  #input-bar button:hover { background: #c73650; }

  /* Tooltip */
  #tooltip { position: absolute; background: #16213eee; border: 1px solid #e94560; border-radius: 4px; padding: 6px 10px; font-size: 11px; pointer-events: none; display: none; z-index: 10; }
</style>
</head>
<body>
<div id="app">
  <div id="header">
    <h1>Super World</h1>
    <span class="stat"><span class="dot off" id="ws-dot"></span><span id="ws-status">Disconnected</span></span>
    <span class="stat">Tick: <b id="tick">0</b></span>
    <span class="stat">Time: <b id="game-time">8:00</b></span>
    <span class="stat">Day: <b id="game-day">1</b></span>
    <span class="stat">Entities: <b id="entity-count">0</b></span>
  </div>

  <div id="canvas-wrap">
    <canvas id="world-canvas"></canvas>
    <div id="tooltip"></div>
  </div>

  <div id="sidebar">
    <h2>Entities</h2>
    <div id="entity-list"></div>
  </div>

  <div id="console">
    <div id="log"></div>
    <div id="input-bar">
      <input id="cmd-input" type="text" placeholder="Type a command... (e.g. build a farm, go north, status)" autocomplete="off" />
      <button id="send-btn">Send</button>
    </div>
  </div>
</div>

<script>
const TILE = 10;
const MAP_W = 64, MAP_H = 64;
const canvas = document.getElementById('world-canvas');
const ctx = canvas.getContext('2d');
const tooltip = document.getElementById('tooltip');

let entities = [];
let tick = 0, gameTime = 8, gameDay = 1;
let ws = null;
let cameraX = 0, cameraY = 0, zoom = 1;
let dragging = false, dragStartX = 0, dragStartY = 0, camStartX = 0, camStartY = 0;
let selectedEntityId = null;

// --- Canvas sizing ---
function resize() {
  const wrap = document.getElementById('canvas-wrap');
  canvas.width = wrap.clientWidth;
  canvas.height = wrap.clientHeight;
  draw();
}
window.addEventListener('resize', resize);

// --- Drawing ---
const TERRAIN_COLORS = {
  grass: '#2d5a1e', dirt: '#8b6914', sand: '#c2b280',
  stone: '#666', water: '#1a4a6e', forest_floor: '#1e3d14',
  road: '#888', cave: '#333', deep_water: '#0f2d4a',
};
const ENTITY_COLORS = {
  character: '#4fc3f7', npc: '#81c784', resource_node: '#ffd54f',
  building: '#ce93d8', item: '#ff8a65', decoration: '#90a4ae',
};

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.translate(canvas.width/2, canvas.height/2);
  ctx.scale(zoom, zoom);
  ctx.translate(-cameraX, -cameraY);

  // Grid
  for (let r = 0; r < MAP_H; r++) {
    for (let c = 0; c < MAP_W; c++) {
      const x = c * TILE, y = r * TILE;
      // Checkerboard grass
      ctx.fillStyle = (c + r) % 2 === 0 ? '#2d5a1e' : '#326b22';
      ctx.fillRect(x, y, TILE, TILE);
    }
  }

  // Grid lines (subtle)
  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 0.5;
  for (let i = 0; i <= MAP_W; i++) { ctx.beginPath(); ctx.moveTo(i*TILE, 0); ctx.lineTo(i*TILE, MAP_H*TILE); ctx.stroke(); }
  for (let i = 0; i <= MAP_H; i++) { ctx.beginPath(); ctx.moveTo(0, i*TILE); ctx.lineTo(MAP_W*TILE, i*TILE); ctx.stroke(); }

  // Entities
  for (const e of entities) {
    const x = e.position.col * TILE, y = e.position.row * TILE;
    const isSelected = e.id === selectedEntityId;

    // Glow for selected
    if (isSelected) {
      ctx.shadowColor = '#e94560';
      ctx.shadowBlur = 8;
    }

    // Body
    const isChar = e.spriteId && (e.spriteId.includes('/') || e.id.startsWith('npc'));
    if (isChar) {
      // Character circle
      ctx.fillStyle = e.id.startsWith('npc') ? '#81c784' : '#4fc3f7';
      ctx.beginPath();
      ctx.arc(x + TILE/2, y + TILE/2, TILE*0.4, 0, Math.PI*2);
      ctx.fill();
    } else {
      // Resource / object square
      ctx.fillStyle = e.spriteId?.includes('Tree') ? '#4caf50' :
                      e.spriteId?.includes('Rock') ? '#9e9e9e' :
                      e.spriteId?.includes('Mine') ? '#ff9800' : '#ffd54f';
      ctx.fillRect(x+1, y+1, TILE-2, TILE-2);
    }

    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;

    // Label
    if (zoom > 0.8 && isChar) {
      ctx.fillStyle = '#fff';
      ctx.font = '4px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(e.name.split(' ')[0], x + TILE/2, y - 2);
    }

    // Activity indicator
    if (isChar && e.animationState && e.animationState !== 'idle') {
      const emoji = { walking: '🚶', gathering: '⛏️', building: '🔨', fighting: '⚔️', trading: '💰', talking: '💬', crafting: '🔧', resting: '💤' };
      ctx.font = '6px serif';
      ctx.fillText(emoji[e.animationState] || '❓', x + TILE/2, y + TILE + 6);
    }
  }

  ctx.restore();
}

// --- WebSocket ---
function connectWS() {
  ws = new WebSocket('ws://localhost:${wsPort}');
  ws.onopen = () => {
    document.getElementById('ws-dot').className = 'dot on';
    document.getElementById('ws-status').textContent = 'Connected';
    log('Connected to game server', 'system');
    // Auth with a test token
    ws.send(JSON.stringify({ type: 'auth', token: 'debug-player', channel: 'websocket', externalId: 'debug-1' }));
  };
  ws.onclose = () => {
    document.getElementById('ws-dot').className = 'dot off';
    document.getElementById('ws-status').textContent = 'Disconnected';
    log('Disconnected - reconnecting in 3s...', 'error');
    setTimeout(connectWS, 3000);
  };
  ws.onerror = () => {};
  ws.onmessage = (ev) => {
    try {
      const msg = JSON.parse(ev.data);
      handleServerMessage(msg);
    } catch {}
  };
}

function handleServerMessage(msg) {
  switch (msg.type) {
    case 'world_state_delta':
      tick = msg.tick;
      gameTime = msg.gameTime;
      gameDay = msg.gameDay;
      // Apply entity deltas
      for (const d of msg.entities || []) {
        if (d.action === 'add' || d.action === 'update') {
          const idx = entities.findIndex(e => e.id === d.id);
          if (idx >= 0) {
            entities[idx] = { ...entities[idx], ...d.data };
          } else {
            entities.push({ id: d.id, ...d.data });
          }
        } else if (d.action === 'remove') {
          entities = entities.filter(e => e.id !== d.id);
        }
      }
      updateHUD();
      draw();
      break;
    case 'auth_result':
      if (msg.success) log('Authenticated as ' + (msg.characterId || 'debug'), 'system');
      else log('Auth failed: ' + msg.error, 'error');
      break;
    case 'notification':
      log('[' + msg.category + '] ' + msg.text, 'server');
      break;
    case 'pong':
      break;
    default:
      log('Server: ' + JSON.stringify(msg).substring(0, 200), 'server');
  }
}

function updateHUD() {
  document.getElementById('tick').textContent = tick;
  const h = Math.floor(gameTime);
  const m = Math.floor((gameTime - h) * 60);
  document.getElementById('game-time').textContent = h + ':' + String(m).padStart(2, '0');
  document.getElementById('game-day').textContent = gameDay;
  document.getElementById('entity-count').textContent = entities.length;

  // Update sidebar
  const list = document.getElementById('entity-list');
  list.innerHTML = entities.map(e => {
    const sel = e.id === selectedEntityId ? 'border-color:#e94560;' : '';
    return '<div class="entity-card" style="' + sel + '" onclick="selectEntity(\\'' + e.id + '\\')">' +
      '<div class="name">' + (e.name || e.id) + '</div>' +
      '<div class="info">(' + (e.position?.col||0) + ', ' + (e.position?.row||0) + ')</div>' +
      '<span class="badge ' + (e.animationState||'idle') + '">' + (e.animationState||'idle') + '</span>' +
    '</div>';
  }).join('');
}

// --- Fetch initial state via HTTP ---
let initialFetchDone = false;
async function fetchStatus() {
  try {
    const res = await fetch('/api/status');
    const data = await res.json();
    tick = data.tick;
    gameTime = data.gameTime;
    gameDay = data.gameDay;
    entities = data.characters.map(c => ({
      id: c.id, name: c.name, position: c.position,
      animationState: c.animationState, spriteId: c.spriteId,
    }));
    updateHUD();
    draw();
    if (!initialFetchDone) {
      log('Loaded ' + entities.length + ' entities from server', 'system');
      initialFetchDone = true;
    }
  } catch (err) {
    log('Failed to fetch status: ' + err.message, 'error');
  }
}

// --- Input ---
function sendCommand(text) {
  if (!text.trim()) return;
  log('> ' + text, 'client');
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type: 'player_command', text: text, sessionId: 'debug-1' }));
  } else {
    log('Not connected to server', 'error');
  }
}

document.getElementById('send-btn').addEventListener('click', () => {
  const input = document.getElementById('cmd-input');
  sendCommand(input.value);
  input.value = '';
});
document.getElementById('cmd-input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    sendCommand(e.target.value);
    e.target.value = '';
  }
});

// --- Log ---
function log(text, cls = 'system') {
  const el = document.getElementById('log');
  const div = document.createElement('div');
  div.className = 'msg ' + cls;
  const time = new Date().toLocaleTimeString();
  div.textContent = '[' + time + '] ' + text;
  el.appendChild(div);
  el.scrollTop = el.scrollHeight;
}

// --- Camera controls ---
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  zoom *= e.deltaY > 0 ? 0.9 : 1.1;
  zoom = Math.max(0.3, Math.min(5, zoom));
  draw();
});
canvas.addEventListener('mousedown', (e) => {
  dragging = true;
  dragStartX = e.clientX; dragStartY = e.clientY;
  camStartX = cameraX; camStartY = cameraY;
});
canvas.addEventListener('mousemove', (e) => {
  if (dragging) {
    cameraX = camStartX - (e.clientX - dragStartX) / zoom;
    cameraY = camStartY - (e.clientY - dragStartY) / zoom;
    draw();
  }
  // Tooltip
  const rect = canvas.getBoundingClientRect();
  const mx = (e.clientX - rect.left - canvas.width/2) / zoom + cameraX;
  const my = (e.clientY - rect.top - canvas.height/2) / zoom + cameraY;
  const col = Math.floor(mx / TILE), row = Math.floor(my / TILE);
  const ent = entities.find(en => en.position?.col === col && en.position?.row === row);
  if (ent) {
    tooltip.style.display = 'block';
    tooltip.style.left = (e.clientX - document.getElementById('canvas-wrap').getBoundingClientRect().left + 10) + 'px';
    tooltip.style.top = (e.clientY - document.getElementById('canvas-wrap').getBoundingClientRect().top + 10) + 'px';
    tooltip.innerHTML = '<b>' + ent.name + '</b><br>(' + col + ', ' + row + ') ' + (ent.animationState||'idle');
  } else {
    tooltip.style.display = 'none';
  }
});
canvas.addEventListener('mouseup', () => { dragging = false; });
canvas.addEventListener('click', (e) => {
  const rect = canvas.getBoundingClientRect();
  const mx = (e.clientX - rect.left - canvas.width/2) / zoom + cameraX;
  const my = (e.clientY - rect.top - canvas.height/2) / zoom + cameraY;
  const col = Math.floor(mx / TILE), row = Math.floor(my / TILE);
  const ent = entities.find(en => en.position?.col === col && en.position?.row === row);
  if (ent) selectEntity(ent.id);
});

window.selectEntity = function(id) {
  selectedEntityId = id;
  const ent = entities.find(e => e.id === id);
  if (ent) {
    cameraX = ent.position.col * TILE + TILE/2;
    cameraY = ent.position.row * TILE + TILE/2;
  }
  updateHUD();
  draw();
};

// --- Init ---
resize();
cameraX = MAP_W * TILE / 2;
cameraY = MAP_H * TILE / 2;
fetchStatus();
connectWS();

// Poll status every 2s as backup
setInterval(fetchStatus, 2000);
</script>
</body>
</html>`;
}
