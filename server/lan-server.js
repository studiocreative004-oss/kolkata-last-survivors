// Lightweight 4-Player LAN WebSocket Server for Proloy: Behala to Esplanade
// Usage: node server/lan-server.js
// Players on the same Wi-Fi/LAN connect to ws://<HOST-IP>:8080

import http from 'http';
import os from 'os';
import { WebSocketServer } from 'ws';

const PORT = Number(process.env.PORT || 8080);
const MAX_PLAYERS = 4;

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
  res.end(JSON.stringify({ status: 'ok', game: 'Proloy: Behala to Esplanade', players: players.size, max: MAX_PLAYERS }));
});

const wss = new WebSocketServer({ server });
const players = new Map(); // id -> { id, ws, name, charId, weaponId, outfit, x, y, z, rotY, hp }
let nextId = 1;

function broadcast(payload, excludeId = null) {
  const msg = JSON.stringify(payload);
  for (const [id, p] of players) {
    if (id === excludeId) continue;
    if (p.ws.readyState === 1) p.ws.send(msg);
  }
}

function getRoster() {
  return [...players.values()].map((p) => ({
    id: p.id,
    name: p.name,
    charId: p.charId,
    weaponId: p.weaponId,
    outfit: p.outfit,
    x: p.x,
    y: p.y,
    z: p.z,
    rotY: p.rotY,
    hp: p.hp
  }));
}

wss.on('connection', (ws) => {
  if (players.size >= MAX_PLAYERS) {
    ws.send(JSON.stringify({ type: 'full', message: 'Room is full (4/4 players).' }));
    ws.close();
    return;
  }

  const id = `P${nextId++}`;
  const state = {
    id,
    ws,
    name: `Survivor ${id}`,
    charId: 'suvankar',
    weaponId: 'bat',
    outfit: 'classical',
    x: (players.size - 1.5) * 2.2,
    y: 0,
    z: 42,
    rotY: 0,
    hp: 100
  };
  players.set(id, state);

  ws.send(JSON.stringify({ type: 'welcome', id, roster: getRoster() }));
  broadcast({ type: 'join', player: getRoster().find((r) => r.id === id), roster: getRoster() }, id);
  console.log(`[LAN] ${id} joined (${players.size}/${MAX_PLAYERS})`);

  ws.on('message', (raw) => {
    let data;
    try {
      data = JSON.parse(raw.toString());
    } catch {
      return;
    }
    const me = players.get(id);
    if (!me) return;

    if (data.type === 'profile') {
      me.name = String(data.name || me.name).slice(0, 18);
      me.charId = String(data.charId || me.charId);
      me.weaponId = String(data.weaponId || me.weaponId);
      me.outfit = String(data.outfit || me.outfit);
      broadcast({ type: 'roster', roster: getRoster() });
    } else if (data.type === 'state') {
      me.x = Number.isFinite(Number(data.x)) ? Number(data.x) : me.x;
      me.y = Number.isFinite(Number(data.y)) ? Number(data.y) : me.y;
      me.z = Number.isFinite(Number(data.z)) ? Number(data.z) : me.z;
      me.rotY = Number.isFinite(Number(data.rotY)) ? Number(data.rotY) : me.rotY;
      me.hp = Number.isFinite(Number(data.hp)) ? Math.max(0, Number(data.hp)) : me.hp;
      broadcast({ type: 'state', id, x: me.x, y: me.y, z: me.z, rotY: me.rotY, hp: me.hp }, id);
    } else if (data.type === 'action') {
      broadcast({ type: 'action', id, action: data.action, data: data.data }, id);
    } else if (data.type === 'chat') {
      broadcast({ type: 'chat', id, name: me.name, text: String(data.text || '').slice(0, 140) });
    }
  });

  ws.on('close', () => {
    players.delete(id);
    broadcast({ type: 'leave', id });
    console.log(`[LAN] ${id} left (${players.size}/${MAX_PLAYERS})`);
  });
});

function getLocalIps() {
  const ips = [];
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) ips.push(net.address);
    }
  }
  return ips;
}

server.listen(PORT, '0.0.0.0', () => {
  const ips = getLocalIps();
  console.log('===============================================');
  console.log(' PROLOY: BEHALA TO ESPLANADE — 4P LAN SERVER');
  console.log(` Local:   ws://127.0.0.1:${PORT}`);
  for (const ip of ips) console.log(` LAN/WiFi: ws://${ip}:${PORT}`);
  console.log('===============================================');
});
