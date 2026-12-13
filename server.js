'use strict';
// Jet Squad server: static files + WebSocket rooms, with a security layer:
//  - strict HTTP headers (CSP pinned to the page's own script hash, no framing, no sniffing), GET/HEAD only, no dotfiles
//  - WebSocket origin check, per-IP and global connection caps, room cap, idle timeout
//  - per-connection rate limits and message whitelisting
//  - server-side sanity checks (anti-cheat): movement speed, fire rate, bullet origin/speed/pellets, grenade count/throw speed,
//    knife rate/position, kill claims (no credit for team kills)
//  - strike system: repeated violations get the client kicked
// Also: a lobby (public room list), private rooms, quick chat, ping, and saved player profiles with XP, ranks and a leaderboard
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');

const PORT = +process.env.PORT || 3000;
const MAX_PLAYERS = 8;
const MAX_ROOMS = +process.env.MAX_ROOMS || 100;
const MAX_CONN_TOTAL = +process.env.MAX_CONN || 400;
const MAX_CONN_PER_IP = +process.env.MAX_CONN_PER_IP || 8;
const IDLE_MS = 60000;
const MAX_STRIKES = 25;
const KILL_LIMIT = +process.env.KILL_LIMIT || 15;
const TEAM_LIMIT = +process.env.TEAM_LIMIT || 25;
const NADES_PER_LIFE = 3;
const RESET_MS = +process.env.RESET_MS || 8000;
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
// the Android app (Capacitor) loads the game from these origins; set ALLOW_APP=0 to refuse them
const APP_ORIGINS = process.env.ALLOW_APP === '0' ? [] : ['https://localhost', 'http://localhost', 'capacitor://localhost'];
const COLORS = ['#3ba9ff', '#ff5b5b', '#7ed957', '#c77dff', '#ffd23f', '#ff9f43', '#2ee6c5', '#ff6fb5'];
const TEAM_COLORS = {A: ['#3ba9ff', '#2ee6c5', '#5f8bff', '#7ed957'], B: ['#ff5b5b', '#ff9f43', '#ff6fb5', '#ffd23f']};
// weapons (must match the client's WEAPONS, same order): fire interval, bullet speed, pellets per shot.
// Everyone starts with the first three; the rest come from airdrops and from guns dropped by fallen players.
const WEP = [
  {rate: .11, spd: 1100, pellets: 1}, {rate: .7, spd: 900, pellets: 7}, {rate: 1.0, spd: 2200, pellets: 1},
  {rate: .10, spd: 1150, pellets: 1}, {rate: .075, spd: 1250, pellets: 1}, {rate: .45, spd: 1900, pellets: 1}, {rate: .055, spd: 1000, pellets: 1},
  {rate: .38, spd: 1500, pellets: 1}, {rate: .045, spd: 1000, pellets: 1}, {rate: .45, spd: 950, pellets: 9}, {rate: 1.3, spd: 2900, pellets: 1},
  {rate: .8, spd: 950, pellets: 8}, {rate: .065, spd: 1000, pellets: 1}, {rate: .08, spd: 1100, pellets: 1}, {rate: .3, spd: 1900, pellets: 1},
  {rate: 1.5, spd: 720, pellets: 1}
];
const BASE_GUNS = [0, 1, 2];
const DROP_LIFE_MS = 30000, AIRDROP_MS = +process.env.AIRDROP_MS || 25000, MAX_DROPS = 24;
// must match the client's online arena (ARENA in public/index.html)
const WORLD = {w: 3600, h: 1700};
// grenades: fastest legal throw (throw speed plus the thrower's own motion)
const NADE_MAX_SPEED = 1150;

// ---------- player profiles: XP, ranks, leaderboard ----------
// Each device keeps a random secret token; the server only stores its SHA-256 hash with the stats.
// Saved to DATA_DIR/players.json. On hosts without a persistent disk (Render's free plan) the file resets when the server restarts.
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'players.json');
const MAX_PROFILES = 50000;
const RANKS = [[0, 'Recruit', 'REC'], [100, 'Private', 'PVT'], [300, 'Corporal', 'CPL'], [600, 'Sergeant', 'SGT'], [1000, 'Lieutenant', 'LT'],
  [1600, 'Captain', 'CPT'], [2500, 'Major', 'MAJ'], [4000, 'Colonel', 'COL'], [6000, 'Brigadier', 'BRIG'], [9000, 'General', 'GEN']];
const XP = {kill: 10, match: 5, win: 50, teamWin: 30};
const rankOf = xp => { let r = 0; for (let i = 0; i < RANKS.length; i++) if (xp >= RANKS[i][0]) r = i; return r; };
let profiles = {}, profDirty = false;
try { const raw = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8')); if (raw && raw.v === 1 && raw.players && typeof raw.players === 'object') profiles = raw.players; } catch (e) {}
function saveProfiles() {
  if (!profDirty) return; profDirty = false;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = DATA_FILE + '.tmp'; fs.writeFileSync(tmp, JSON.stringify({ v: 1, players: profiles })); fs.renameSync(tmp, DATA_FILE);
  } catch (e) { console.log('Could not save player profiles: ' + e.message); }
}
setInterval(saveProfiles, 10000);
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { saveProfiles(); process.exit(0); });
const newProfiles = new Map();   // ip -> {n, t}: at most 20 new profiles an hour from one address
function profileFor(tok, ip, name) {
  if (typeof tok !== 'string' || !/^[a-f0-9]{32,64}$/.test(tok)) return null;
  const key = crypto.createHash('sha256').update(tok).digest('hex').slice(0, 40);
  let pr = profiles[key];
  if (!pr) {
    const now = Date.now(), c = newProfiles.get(ip) || { n: 0, t: now };
    if (now - c.t > 3600000) { c.n = 0; c.t = now; }
    if (c.n >= 20) return null;
    c.n++; newProfiles.set(ip, c);
    const keys = Object.keys(profiles);
    if (keys.length >= MAX_PROFILES) { keys.sort((a, b) => profiles[a].seen - profiles[b].seen); for (const k of keys.slice(0, 1000)) delete profiles[k]; }
    pr = profiles[key] = { name, xp: 0, kills: 0, deaths: 0, wins: 0, matches: 0, created: now, seen: now };
  }
  pr.name = name; pr.seen = Date.now(); profDirty = true;
  return pr;
}
function addXp(p, n, field) { if (!p.prof) return; p.prof.xp += n; if (field) p.prof[field]++; p.gain = (p.gain || 0) + n; profDirty = true; }
function leaderboard() {
  return Object.values(profiles).filter(p => p.xp > 0).sort((a, b) => b.xp - a.xp).slice(0, 25)
    .map(p => ({ name: p.name, xp: p.xp, r: rankOf(p.xp), kills: p.kills, deaths: p.deaths, wins: p.wins }));
}

const rooms = new Map();
const perIp = new Map();
let nextId = 1;

// ---------- HTTP ----------
const PUB = path.join(__dirname, 'public');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.ico': 'image/x-icon'
};
let cspCache = {mtime: 0, value: ''};
function csp() {
  // pin script-src to the hash of the page's inline <script>, so injected scripts cannot run
  try {
    const st = fs.statSync(path.join(PUB, 'index.html'));
    if (st.mtimeMs !== cspCache.mtime) {
      const html = fs.readFileSync(path.join(PUB, 'index.html'), 'utf8');
      const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => "'sha256-" + crypto.createHash('sha256').update(m[1]).digest('base64') + "'");
      cspCache = {mtime: st.mtimeMs, value: [
        "default-src 'self'", "script-src 'self' " + hashes.join(' '), "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com", "img-src 'self' data: blob:", "connect-src 'self' ws: wss:", "worker-src 'self'",
        "manifest-src 'self'", "object-src 'none'", "base-uri 'none'", "form-action 'none'", "frame-ancestors 'self'"].join('; ')};
    }
  } catch (e) {}
  return cspCache.value;
}
function secHeaders(extra) {
  return Object.assign({
    'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'SAMEORIGIN', 'Referrer-Policy': 'no-referrer',
    'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Resource-Policy': 'same-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()'
  }, extra || {});
}
const server = http.createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, secHeaders({Allow: 'GET, HEAD'})); return res.end(); }
  let url;
  try { url = decodeURIComponent(req.url.split('?')[0]); } catch (e) { res.writeHead(400, secHeaders()); return res.end('Bad request'); }
  if (url.length > 200 || url.includes('\0')) { res.writeHead(400, secHeaders()); return res.end('Bad request'); }
  if (url === '/health') { res.writeHead(200, secHeaders()); return res.end('ok'); }
  if (url === '/rooms' || url === '/leaderboard') {
    // read-only public data for the lobby; open to other origins so the phone app and local files can read it
    if (!take(apiBucket(clientIp(req)))) { res.writeHead(429, secHeaders()); return res.end('Too many requests'); }
    const body = url === '/rooms'
      ? { rooms: [...rooms.values()].filter(r => !r.private && r.players.size).map(r => ({ name: r.name, mode: r.mode, players: r.players.size, max: MAX_PLAYERS, over: r.over })).sort((a, b) => b.players - a.players).slice(0, 50), ranks: RANKS.map(r => [r[1], r[2]]) }
      : { top: leaderboard(), ranks: RANKS.map(r => [r[1], r[2], r[0]]) };
    res.writeHead(200, secHeaders({ 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*', 'Cross-Origin-Resource-Policy': 'cross-origin' }));
    return res.end(req.method === 'HEAD' ? undefined : JSON.stringify(body));
  }
  if (url === '/') url = '/index.html';
  if (url.split('/').some(seg => seg.startsWith('.'))) { res.writeHead(404, secHeaders()); return res.end('Not found'); }
  const file = path.normalize(path.join(PUB, url));
  if (!file.startsWith(PUB + path.sep)) { res.writeHead(403, secHeaders()); return res.end('Forbidden'); }
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404, secHeaders()); return res.end('Not found'); }
    const ext = path.extname(file).toLowerCase(), h = {'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': ext === '.png' ? 'public, max-age=86400' : 'no-cache'};
    if (ext === '.html') h['Content-Security-Policy'] = csp();
    if (req.headers['x-forwarded-proto'] === 'https') h['Strict-Transport-Security'] = 'max-age=15552000';
    res.writeHead(200, secHeaders(h));
    res.end(req.method === 'HEAD' ? undefined : data);
  });
});
server.headersTimeout = 15000; server.requestTimeout = 20000;
const apiBuckets = new Map();
function apiBucket(ip) { let b = apiBuckets.get(ip); if (!b) { b = bucket(3, 10); apiBuckets.set(ip, b); } return b; }
setInterval(() => apiBuckets.clear(), 600000);

// ---------- WebSocket ----------
function originOk(req) {
  const origin = req.headers.origin;
  if (!origin) return true;                       // native clients
  if (origin === 'null') return true;             // the game opened as a local file (file://) on a phone
  if (APP_ORIGINS.includes(origin)) return true;  // the Android app
  if (ALLOWED_ORIGINS.length) return ALLOWED_ORIGINS.includes(origin);
  try { return new URL(origin).host === req.headers.host; } catch (e) { return false; }
}
// behind a hosting proxy (Render, Railway, Fly), every player arrives from the proxy's address; TRUST_PROXY=1 reads the
// real address from X-Forwarded-For instead (the entry added by the nearest proxy, which players cannot fake)
const TRUST_PROXY = Math.max(0, +process.env.TRUST_PROXY || 0);
function clientIp(req) {
  if (TRUST_PROXY) {
    const xf = String(req.headers['x-forwarded-for'] || '').split(',').map(s => s.trim()).filter(Boolean);
    if (xf.length) return xf[Math.max(0, xf.length - TRUST_PROXY)].replace(/^::ffff:/, '');
  }
  return (req.socket.remoteAddress || '').replace(/^::ffff:/, '');
}

const wss = new WebSocketServer({
  server, path: '/ws', maxPayload: 4096, perMessageDeflate: false,
  verifyClient: (info, done) => {
    const ip = clientIp(info.req);
    if (!originOk(info.req)) return done(false, 403, 'Forbidden origin');
    if (wss.clients.size >= MAX_CONN_TOTAL) return done(false, 503, 'Server full');
    if ((perIp.get(ip) || 0) >= MAX_CONN_PER_IP) return done(false, 429, 'Too many connections');
    done(true);
  }
});

const num = (v, lo, hi) => { v = +v; return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : 0; };
const pub = p => ({ id: p.id, name: p.name, color: p.color, kills: p.kills, deaths: p.deaths, team: p.team, r: p.prof ? rankOf(p.prof.xp) : 0 });
const scores = room => [...room.players.values()].map(p => [p.id, p.kills, p.deaths]);
function bcast(room, obj, except) {
  const s = JSON.stringify(obj);
  for (const p of room.players.values()) if (p !== except && p.ws.readyState === 1 && p.ws.bufferedAmount < 1 << 20) p.ws.send(s);
}
// token bucket: refill rate per second, burst size
function bucket(rate, burst) { return {rate, burst, tokens: burst, t: Date.now()}; }
function take(b) { const now = Date.now(); b.tokens = Math.min(b.burst, b.tokens + (now - b.t) / 1000 * b.rate); b.t = now; if (b.tokens < 1) return false; b.tokens -= 1; return true; }

wss.on('connection', (ws, req) => {
  const ip = clientIp(req);
  perIp.set(ip, (perIp.get(ip) || 0) + 1);
  const q = new URL(req.url, 'http://x').searchParams;
  const roomName = (q.get('room') || 'public').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 20) || 'public';
  const name = (q.get('name') || 'Pilot').normalize('NFKC').replace(/[^\p{L}\p{N} _.\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14) || 'Pilot';
  let released = false;
  const release = () => { if (released) return; released = true; const n = (perIp.get(ip) || 1) - 1; if (n <= 0) perIp.delete(ip); else perIp.set(ip, n); };

  let room = rooms.get(roomName);
  if (!room && rooms.size >= MAX_ROOMS) { ws.send(JSON.stringify({ t: 'kick', why: 'Server is busy, try again soon' })); ws.close(); release(); return; }
  // the first player in a room picks free-for-all or team play; later players join whatever the room is
  if (!room) { room = { name: roomName, players: new Map(), over: false, timer: null, mode: q.get('mode') === 'team' ? 'team' : 'ffa', private: q.get('priv') === '1', drops: new Map(), dropSeq: 0, nextAir: Date.now() + Math.min(8000, AIRDROP_MS) }; rooms.set(roomName, room); }
  if (room.players.size >= MAX_PLAYERS) { ws.send(JSON.stringify({ t: 'full' })); ws.close(); release(); return; }

  const used = new Set([...room.players.values()].map(p => p.color));
  let team = null, color;
  if (room.mode === 'team') {
    const n = {A: 0, B: 0}; for (const o of room.players.values()) n[o.team]++;
    team = n.A <= n.B ? 'A' : 'B';
    color = TEAM_COLORS[team].find(c => !used.has(c)) || TEAM_COLORS[team][0];
  } else color = COLORS.find(c => !used.has(c)) || COLORS[0];
  const now0 = Date.now();
  const p = { id: nextId++, ws, name, color, team, kills: 0, deaths: 0, lastDeath: 0, strikes: 0, lastMsg: now0,
    pos: null, posT: 0, teleportOk: now0 + 5000, prof: null, gain: 0, lastShot: 0, w: 0, owned: new Set(BASE_GUNS), lastNade: 0, lastMelee: 0, nades: NADES_PER_LIFE, shotBucket: WEP.map(w => bucket(1 / w.rate * 1.25, 3)),
    rl: {s: bucket(30, 45), b: bucket(25, 30), d: bucket(1, 3), g: bucket(1 / .45, 2), m: bucket(1 / .5, 2), p: bucket(4, 4), qc: bucket(.5, 2), ping: bucket(2, 4), hello: bucket(.2, 1), all: bucket(60, 90)} };
  room.players.set(p.id, p);

  const strike = (n, why) => {
    p.strikes += n;
    if (p.strikes >= MAX_STRIKES && ws.readyState === 1) { ws.send(JSON.stringify({ t: 'kick', why: 'Removed by anti-cheat (' + why + ')' })); ws.close(4001, 'kicked'); }
  };
  // strikes slowly heal, so honest lag spikes never add up to a kick
  const heal = setInterval(() => { p.strikes = Math.max(0, p.strikes - 2); }, 5000);

  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });
  ws.send(JSON.stringify({ t: 'welcome', id: p.id, name: p.name, color: p.color, team: p.team, mode: room.mode, players: [...room.players.values()].map(pub), s: scores(room), drops: liveDrops(room) }));
  bcast(room, { t: 'join', p: pub(p) }, p);

  ws.on('message', (raw, isBinary) => {
    if (isBinary || raw.length > 4096) return strike(5, 'bad packet');
    if (!take(p.rl.all)) return strike(1, 'flooding');
    let m; try { m = JSON.parse(raw); } catch (e) { return strike(2, 'bad packet'); }
    if (!m || typeof m !== 'object' || Array.isArray(m) || typeof m.t !== 'string') return strike(2, 'bad packet');
    p.lastMsg = Date.now();

    if (m.t === 'hello') {
      // attach the device's saved profile (once per connection)
      if (p.prof || !take(p.rl.hello)) return;
      const pr = profileFor(m.tok, ip, p.name); if (!pr) return;
      p.prof = pr;
      ws.send(JSON.stringify({ t: 'me', xp: pr.xp, r: rankOf(pr.xp), kills: pr.kills, deaths: pr.deaths, wins: pr.wins, matches: pr.matches }));
      bcast(room, { t: 'prof', id: p.id, r: rankOf(pr.xp) });
    } else if (m.t === 'ping') {
      if (!take(p.rl.ping)) return;
      ws.send(JSON.stringify({ t: 'pong', c: num(m.c, 0, 1e13) }));
    } else if (m.t === 'qc') {
      // quick chat: preset messages only, so there is nothing to moderate
      if (!take(p.rl.qc)) return;
      const i = num(m.i, 0, 7) | 0;
      bcast(room, { t: 'qc', id: p.id, i });
    } else if (m.t === 's') {
      if (!take(p.rl.s)) return;
      const x = num(m.x, -100, WORLD.w + 100), y = num(m.y, -100, WORLD.h + 100), now = Date.now(), dead = m.d ? 1 : 0;
      // movement sanity: no teleporting (except right after joining or respawning)
      if (p.pos && !dead && now > p.teleportOk) {
        const dt = Math.max(.05, (now - p.posT) / 1000), dist = Math.hypot(x - p.pos.x, y - p.pos.y);
        if (dist > 1500 * dt + 140) { strike(3, 'speed'); return; }
      }
      p.pos = {x, y}; p.posT = now;
      const w = num(m.w, 0, WEP.length - 1) | 0; p.w = p.owned.has(w) ? w : 0;
      bcast(room, { t: 's', id: p.id, x, y, vx: num(m.vx, -1500, 1500), vy: num(m.vy, -1500, 1500),
        a: num(m.a, -7, 7), w: p.w, hp: num(m.hp, 0, 100), d: dead, th: m.th ? 1 : 0, g: m.g ? 1 : 0 }, p);
    } else if (m.t === 'b') {
      if (!take(p.rl.b) || !Array.isArray(m.b)) return strike(1, 'fire rate');
      const wi = num(m.w, 0, WEP.length - 1) | 0, W = WEP[wi];
      if (!p.owned.has(wi)) return strike(2, 'weapon not owned');
      if (!take(p.shotBucket[wi])) return strike(2, 'fire rate');
      if (m.b.length > W.pellets) return strike(3, 'pellets');
      const out = [];
      for (const r of m.b) {
        if (!Array.isArray(r) || r.length < 4) return strike(2, 'bad packet');
        const bx = num(r[0], -100, WORLD.w + 100), by = num(r[1], -100, WORLD.h + 100), vx = num(r[2], -3000, 3000), vy = num(r[3], -3000, 3000);
        if (Math.hypot(vx, vy) > W.spd * 1.08) return strike(3, 'bullet speed');
        if (p.pos && Math.hypot(bx - (p.pos.x + 12), by - (p.pos.y + 18)) > 260) return strike(2, 'bullet origin');
        out.push([bx, by, vx, vy]);
      }
      p.lastShot = Date.now();
      bcast(room, { t: 'b', id: p.id, w: wi, b: out }, p);
    } else if (m.t === 'g') {
      // grenade: limited per life, thrown from where the player is, no faster than a real throw
      if (!take(p.rl.g)) return strike(1, 'grenade rate');
      if (p.nades <= 0) return strike(2, 'grenade count');
      const x = num(m.x, -100, WORLD.w + 100), y = num(m.y, -100, WORLD.h + 100), vx = num(m.vx, -3000, 3000), vy = num(m.vy, -3000, 3000);
      if (Math.hypot(vx, vy) > NADE_MAX_SPEED) return strike(3, 'grenade speed');
      if (p.pos && Math.hypot(x - (p.pos.x + 12), y - (p.pos.y + 18)) > 200) return strike(2, 'grenade origin');
      p.nades--; p.lastNade = Date.now();
      bcast(room, { t: 'g', id: p.id, x, y, vx, vy }, p);
    } else if (m.t === 'm') {
      // knife: rate-limited and must be swung from where the player actually is
      if (!take(p.rl.m)) return strike(1, 'knife rate');
      const x = num(m.x, -100, WORLD.w + 100), y = num(m.y, -100, WORLD.h + 100);
      if (p.pos && Math.hypot(x - p.pos.x, y - p.pos.y) > 200) return strike(2, 'knife origin');
      p.lastMelee = Date.now();
      bcast(room, { t: 'm', id: p.id, x, y, dir: +m.dir < 0 ? -1 : 1 }, p);
    } else if (m.t === 'p') {
      // pick up a dropped gun: it must still be there and the player must be standing near where it fell
      if (!take(p.rl.p)) return;
      const d = room.drops.get(+m.id), now = Date.now();
      if (!d || now - d.t > DROP_LIFE_MS || !p.pos) return;
      if (Math.abs(p.pos.x + 12 - d.x) > 170 || p.pos.y < d.y - 220) return strike(1, 'pickup range');
      room.drops.delete(d.id); p.owned.add(d.wi);
      bcast(room, { t: 'pk', id: d.id, by: p.id, wi: d.wi });
    } else if (m.t === 'd') {
      if (!take(p.rl.d)) return;
      const now = Date.now();
      if (room.over || now - p.lastDeath < 1500) return;
      p.lastDeath = now; p.deaths++; p.teleportOk = now + 5000; p.nades = NADES_PER_LIFE;
      // the gun in their hands falls where they died (Mini Militia style); they respawn with the starting guns
      const drop = p.pos && p.w >= BASE_GUNS.length && p.owned.has(p.w) ? addDrop(room, p.w, p.pos.x + 12, p.pos.y + 24, false) : null;
      p.owned = new Set(BASE_GUNS); p.w = 0;
      let k = room.players.get(+m.k);
      // a kill only counts if the named killer really attacked recently (gun, grenade or knife) and was within range
      const attacked = k && (now - k.lastShot < 3000 || now - k.lastNade < 5000 || now - k.lastMelee < 2000);
      if (k && k !== p && (!attacked || (k.pos && p.pos && Math.hypot(k.pos.x - p.pos.x, k.pos.y - p.pos.y) > 2600))) k = null;
      if (k && k !== p && room.mode === 'team' && k.team === p.team) k = null;   // no credit for hitting your own team
      if (k && k !== p) { k.kills++; addXp(k, XP.kill, 'kills'); }
      if (p.prof) { p.prof.deaths++; profDirty = true; }
      bcast(room, { t: 'k', v: p.id, k: k && k !== p ? k.id : 0, s: scores(room), drop: drop || undefined });
      const teamKills = t => [...room.players.values()].filter(o => o.team === t).reduce((a, o) => a + o.kills, 0);
      const won = k && k !== p && (room.mode === 'team' ? teamKills(k.team) >= TEAM_LIMIT : k.kills >= KILL_LIMIT);
      if (won) {
        room.over = true;
        for (const o of room.players.values()) {
          addXp(o, XP.match, 'matches');
          if (room.mode === 'team' ? o.team === k.team : o === k) addXp(o, room.mode === 'team' ? XP.teamWin : XP.win, 'wins');
        }
        bcast(room, { t: 'over', w: k.id, team: room.mode === 'team' ? k.team : undefined, s: scores(room), xp: [...room.players.values()].map(o => [o.id, o.gain || 0, o.prof ? rankOf(o.prof.xp) : 0]) });
        for (const o of room.players.values()) if (o.prof) { o.ws.readyState === 1 && o.ws.send(JSON.stringify({ t: 'me', xp: o.prof.xp, r: rankOf(o.prof.xp), kills: o.prof.kills, deaths: o.prof.deaths, wins: o.prof.wins, matches: o.prof.matches })); }
        room.timer = setTimeout(() => {
          room.over = false;
          room.drops.clear(); for (const q2 of room.players.values()) { q2.kills = 0; q2.deaths = 0; q2.gain = 0; q2.nades = NADES_PER_LIFE; q2.owned = new Set(BASE_GUNS); q2.w = 0; q2.teleportOk = Date.now() + 5000; }
          bcast(room, { t: 'reset', s: scores(room) });
        }, RESET_MS);
      }
    } else strike(2, 'unknown message');
  });

  ws.on('close', () => {
    clearInterval(heal); release();
    room.players.delete(p.id);
    if (room.players.size === 0) { clearTimeout(room.timer); rooms.delete(room.name); }
    else bcast(room, { t: 'leave', id: p.id });
  });
  ws.on('error', () => {});
});

// ---------- dropped guns and airdrops ----------
function liveDrops(room) { const now = Date.now(); return [...room.drops.values()].filter(d => now - d.t < DROP_LIFE_MS).map(d => ({ id: d.id, wi: d.wi, x: d.x, y: d.y, air: d.air, age: now - d.t })); }
function addDrop(room, wi, x, y, air) {
  const d = { id: ++room.dropSeq, wi, x: Math.round(x), y: Math.round(y), air, t: Date.now() };
  room.drops.set(d.id, d);
  for (const [id, o] of room.drops) if (room.drops.size > MAX_DROPS || Date.now() - o.t > DROP_LIFE_MS) room.drops.delete(id);
  return { id: d.id, wi, x: d.x, y: d.y, air };
}
setInterval(() => {
  const now = Date.now();
  for (const room of rooms.values()) {
    if (room.over || now < room.nextAir || !room.players.size) continue;
    room.nextAir = now + AIRDROP_MS * (.8 + Math.random() * .4);
    if ([...room.drops.values()].filter(d => d.air && now - d.t < DROP_LIFE_MS).length >= 3) continue;
    const wi = BASE_GUNS.length + Math.floor(Math.random() * (WEP.length - BASE_GUNS.length));
    bcast(room, { t: 'drop', d: addDrop(room, wi, 250 + Math.random() * (WORLD.w - 500), 40, true) });
  }
}, 1000);

// drop dead or idle connections (also keeps hosting proxies from idling the socket)
setInterval(() => {
  const now = Date.now();
  for (const r of rooms.values()) for (const p of r.players.values()) if (now - p.lastMsg > IDLE_MS && p.ws.readyState === 1) { p.ws.send(JSON.stringify({ t: 'kick', why: 'Disconnected for being idle' })); p.ws.close(4000, 'idle'); }
  for (const ws of wss.clients) {
    if (!ws.isAlive) { ws.terminate(); continue; }
    ws.isAlive = false; ws.ping();
  }
}, 20000);

server.listen(PORT, '0.0.0.0', () => {
  console.log('Jet Squad server running.');
  console.log('  This computer:  http://localhost:' + PORT);
  for (const list of Object.values(os.networkInterfaces()))
    for (const i of list || []) if (i.family === 'IPv4' && !i.internal) console.log('  Same Wi-Fi:     http://' + i.address + ':' + PORT);
});
