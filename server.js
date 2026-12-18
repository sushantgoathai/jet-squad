'use strict';
// Jet Squad server: static files + WebSocket rooms, with a security layer:
//  - strict HTTP headers (CSP pinned to the page's own script hash, no framing, no sniffing), GET/HEAD only, no dotfiles
//  - WebSocket origin check, per-IP and global connection caps, room cap, idle timeout
//  - per-connection rate limits and message whitelisting
//  - server-side sanity checks (anti-cheat): movement speed, fire rate, bullet origin/speed/pellets, grenade count/throw speed,
//    knife rate/position, kill claims (no credit for team kills)
//  - strike system: repeated violations get the client kicked
//  - XP farming limits: no XP for solo matches against bots, for kills of someone who just spawned, for more than
//    XP_PER_VICTIM kills of one person in a match, or past XP_PER_HOUR in an hour; loadouts are locked once set
//  - host checks: bot moves are speed-limited, bot deaths need a nearby attacker, mines only go off with someone on them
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
const CTF_LIMIT = +process.env.CTF_LIMIT || 3;
// match length the room's creator picks: kills to win (all vs all), team kills, flag captures
const LENGTHS = {short: {k: Math.max(5, Math.round(KILL_LIMIT * .67)), t: Math.max(8, Math.round(TEAM_LIMIT * .6)), c: Math.max(1, CTF_LIMIT - 1)}, normal: {k: KILL_LIMIT, t: TEAM_LIMIT, c: CTF_LIMIT}, long: {k: Math.round(KILL_LIMIT * 1.67), t: Math.round(TEAM_LIMIT * 1.6), c: CTF_LIMIT + 2}};
// flag bases in the shared online arena (the lowest spawn at each end; the client works them out the same way)
// flag bases for every arena (from the client's map: lowest spawn near each end). Regenerate if a map's seed changes.
const FLAG_HOMES = {summit: {A: {x: 282, y: 1447}, B: {x: 3456, y: 1319}}, jungle: {A: {x: 558, y: 1383}, B: {x: 3042, y: 1271}},
  desert: {A: {x: 558, y: 1263}, B: {x: 3042, y: 1383}}, caves: {A: {x: 604, y: 1359}, B: {x: 3088, y: 1287}}, neon: {A: {x: 190, y: 1407}, B: {x: 3410, y: 1279}},
  storm: {A: {x: 236, y: 1447}, B: {x: 3318, y: 1239}}, lava: {A: {x: 144, y: 1359}, B: {x: 3410, y: 1431}},
  base: {A: {x: 374, y: 1271}, B: {x: 3180, y: 1351}}, factory: {A: {x: 144, y: 1295}, B: {x: 3042, y: 1383}},
  snowbase: {A: {x: 144, y: 1279}, B: {x: 3180, y: 1359}}, city: {A: {x: 144, y: 1343}, B: {x: 3042, y: 1295}}, bunker: {A: {x: 144, y: 1351}, B: {x: 3456, y: 1351}}};
FLAG_HOMES.festival = FLAG_HOMES.summit;
Object.assign(FLAG_HOMES, {coast: {A: {x: 144, y: 1447}, B: {x: 3410, y: 1359}}, skyfort: {A: {x: 144, y: 1295}, B: {x: 3088, y: 1455}}, harbor: {A: {x: 144, y: 1375}, B: {x: 3364, y: 1303}},
  ember: {A: {x: 604, y: 1399}, B: {x: 3042, y: 1279}}, temple: {A: {x: 144, y: 1415}, B: {x: 3456, y: 1423}}, rift: {A: {x: 282, y: 1391}, B: {x: 3456, y: 1351}}, wildbase: {A: {x: 144, y: 1351}, B: {x: 3180, y: 1303}}});   // Festival Night uses the Mountain Base layout
const FH = room => FLAG_HOMES[room && room.map] || FLAG_HOMES.summit;
const FLAG_RETURN_MS = 15000;
const BOT_MSGS = new Set(['bs', 'bb', 'bd', 'ft', 'fc']);
const ARENA_IDS = ['summit', 'jungle', 'desert', 'caves', 'neon', 'storm', 'lava', 'base', 'factory', 'snowbase', 'city', 'bunker', 'festival', 'coast', 'skyfort', 'harbor', 'ember', 'temple', 'rift', 'wildbase'];
const mapsFor = v => ARENA_IDS.slice(0, v >= 7 ? 12 : v >= 6 ? 9 : v >= 5 ? 7 : 5);   // older game versions only know the maps they shipped with
const isTeam = room => room.mode === 'team' || room.mode === 'ctf' || room.mode === 'surv';   // survival: people are team A, the bot waves are team B
const SURV_REST_MS = +process.env.SURV_REST_MS || 5000;
const newFlags = (room) => { const H = FH(room); return { A: { carrier: 0, x: H.A.x, y: H.A.y, dropT: 0 }, B: { carrier: 0, x: H.B.x, y: H.B.y, dropT: 0 } }; };
const flagHome = f => !f.carrier && !f.dropT;
function flagsPub(room) { return room.flags ? { A: room.flags.A, B: room.flags.B, c: room.caps } : undefined; }
function flagEvent(room, ev, by, f) { bcast(room, { t: 'fl', ev, by, f, fl: flagsPub(room) }); }
function dropFlagOf(room, p) {
  if (!room.flags) return;
  for (const t of ['A', 'B']) { const f = room.flags[t]; if (f.carrier === p.id) { f.carrier = 0; f.x = p.pos ? Math.round(p.pos.x + 12) : FH(room)[t].x; f.y = p.pos ? Math.round(p.pos.y + 44) : FH(room)[t].y; f.dropT = Date.now(); flagEvent(room, 'drop', p.id, t); } }
}
const NADES_PER_LIFE = 3;
const RESET_MS = +process.env.RESET_MS || 8000;
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
// the Android app (Capacitor) loads the game from these origins; set ALLOW_APP=0 to refuse them
const APP_ORIGINS = process.env.ALLOW_APP === '0' ? [] : ['https://localhost', 'http://localhost', 'capacitor://localhost'];
const COLORS = ['#3ba9ff', '#ff5b5b', '#7ed957', '#c77dff', '#ffd23f', '#ff9f43', '#2ee6c5', '#ff6fb5'];
const TEAM_COLORS = {A: ['#3ba9ff', '#2ee6c5', '#5f8bff', '#7ed957'], B: ['#ff5b5b', '#ff9f43', '#ff6fb5', '#ffd23f']};
// weapons (must match the client's WEAPONS, same order): fire interval, bullet speed, pellets per shot.
// Everyone starts with the first three; the rest come from airdrops and from guns dropped by fallen players.
// the last four: flamer, laser, saw, burst rifle (its rate is the gap between shots inside a burst)
const WEP = [
  {rate: .11, spd: 1100, pellets: 1}, {rate: .7, spd: 900, pellets: 7}, {rate: 1.0, spd: 2200, pellets: 1},
  {rate: .10, spd: 1150, pellets: 1}, {rate: .075, spd: 1250, pellets: 1}, {rate: .45, spd: 1900, pellets: 1}, {rate: .055, spd: 1000, pellets: 1},
  {rate: .38, spd: 1500, pellets: 1}, {rate: .045, spd: 1000, pellets: 1}, {rate: .45, spd: 950, pellets: 9}, {rate: 1.3, spd: 2900, pellets: 1},
  {rate: .8, spd: 950, pellets: 8}, {rate: .065, spd: 1000, pellets: 1}, {rate: .08, spd: 1100, pellets: 1}, {rate: .3, spd: 1900, pellets: 1},
  {rate: 1.5, spd: 720, pellets: 1},
  {rate: .05, spd: 560, pellets: 2}, {rate: .3, spd: 3200, pellets: 1}, {rate: .55, spd: 760, pellets: 1}, {rate: .07, spd: 1350, pellets: 1}
];
const BASE_GUNS = [0, 1, 2];
// guns you can hold two of (pick up a second one): double fire rate
const DUAL_GUNS = new Set([6, 12, 13]);
// bots fill a room up to this many fighters while it has few people; the first person in the room runs them
const BOT_FILL = Math.max(0, Math.min(MAX_PLAYERS - 1, +(process.env.BOT_FILL ?? 4)));
const BOT_NAMES = ['Arjun', 'Bheem', 'Karna', 'Nakul', 'Sahdev', 'Shikhandi', 'Drona', 'Ashwa', 'Vikrant', 'Tejas'];
const MAX_MINES = 2, MINE_RADIUS = 110;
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
const XP = {kill: 10, match: 5, win: 50, teamWin: 30, cap: 20};
const XP_PER_HOUR = +process.env.XP_PER_HOUR || 1200, XP_PER_VICTIM = 6, MIN_LIFE_MS = 2500;
const BOT_SPEED = 1000;   // px/s a bot may move between reports (people get 1500 for lag)
const ROOMS_PER_MIN_PER_IP = +process.env.ROOMS_PER_MIN || 12;   // generous: many mobile players share one address (carrier NAT)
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
function addXp(p, n, field) {
  if (!p.prof) return;
  const pr = p.prof, now = Date.now();
  if (!pr.hourT || now - pr.hourT > 3600000) { pr.hourT = now; pr.hourXp = 0; }
  n = Math.max(0, Math.min(n, XP_PER_HOUR - (pr.hourXp || 0)));   // a cap per hour keeps farmed XP off the leaderboard
  pr.hourXp = (pr.hourXp || 0) + n; pr.xp += n; if (field) pr[field]++; p.gain = (p.gain || 0) + n; profDirty = true;
}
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
process.on('uncaughtException', e => console.error('uncaught', e && e.stack || e));
process.on('unhandledRejection', e => console.error('unhandled', e && e.stack || e));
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
      ? { rooms: [...rooms.values()].filter(r => !r.private && r.players.size).map(r => ({ name: r.name, mode: r.mode, map: r.map, who: [...r.players.values()].filter(o => !o.bot).slice(0, 4).map(o => o.name), players: humansIn(r), bots: r.players.size - humansIn(r), max: MAX_PLAYERS, over: r.over })).sort((a, b) => b.players - a.players).slice(0, 50), ranks: RANKS.map(r => [r[1], r[2]]) }
      : { top: leaderboard(), ranks: RANKS.map(r => [r[1], r[2], r[0]]) };
    res.writeHead(200, secHeaders({ 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*', 'Cross-Origin-Resource-Policy': 'cross-origin' }));
    return res.end(req.method === 'HEAD' ? undefined : JSON.stringify(body));
  }
  if (url === '/') url = '/index.html';
  if (url.split('/').some(seg => seg.startsWith('.'))) { res.writeHead(404, secHeaders()); return res.end('Not found'); }
  const file = path.normalize(path.join(PUB, url));
  if (!file.startsWith(PUB + path.sep)) { res.writeHead(403, secHeaders()); return res.end('Forbidden'); }
  readCached(file, (err, data) => {
    if (err) { res.writeHead(404, secHeaders()); return res.end('Not found'); }
    const ext = path.extname(file).toLowerCase(), h = {'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': ext === '.png' ? 'public, max-age=86400' : 'no-cache'};
    if (ext === '.html') h['Content-Security-Policy'] = csp();
    if (req.headers['x-forwarded-proto'] === 'https') h['Strict-Transport-Security'] = 'max-age=15552000';
    res.writeHead(200, secHeaders(h));
    res.end(req.method === 'HEAD' ? undefined : data);
  });
});
server.headersTimeout = 15000; server.requestTimeout = 20000; server.keepAliveTimeout = 5000; server.maxHeadersCount = 60;
// small in-memory cache for the game's files, so a flood of page loads does not hit the disk every time
const fileCache = new Map(), FILE_TTL = 30000, FILE_MAX = 4 * 1024 * 1024;
function readCached(file, cb) {
  const c = fileCache.get(file), now = Date.now();
  if (c && now - c.t < FILE_TTL) return cb(c.err, c.data);
  if (c) fileCache.delete(file);
  if (fileCache.size >= 200) for (const [k, v] of fileCache) if (now - v.t >= FILE_TTL) fileCache.delete(k);
  fs.readFile(file, (err, data) => {
    if (!err && data.length <= FILE_MAX && fileCache.size < 200) fileCache.set(file, {t: now, err: null, data});
    else if (err && fileCache.size < 200) fileCache.set(file, {t: now, err, data: null});   // remember misses too
    cb(err, data);
  });
}
const apiBuckets = new Map(), roomBuckets = new Map(), joinBuckets = new Map();
const JOINS_PER_MIN = +process.env.JOINS_PER_MIN || 60;   // generous: many mobile players can share one address
function apiBucket(ip) { let b = apiBuckets.get(ip); if (!b) { b = bucket(3, 10); apiBuckets.set(ip, b); } return b; }
setInterval(() => { apiBuckets.clear(); roomBuckets.clear(); joinBuckets.clear(); const now = Date.now(); for (const [ip, c] of newProfiles) if (now - c.t > 3600000) newProfiles.delete(ip); }, 600000);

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
    { let jb = joinBuckets.get(ip); if (!jb) { jb = bucket(JOINS_PER_MIN / 60, Math.ceil(JOINS_PER_MIN / 2)); joinBuckets.set(ip, jb); } if (!take(jb)) return done(false, 429, 'Too many joins, wait a minute'); }
    done(true);
  }
});

const num = (v, lo, hi) => { v = +v; return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : 0; };
const pub = p => ({ id: p.id, name: p.name, color: p.color, kills: p.kills, deaths: p.deaths, team: p.team, r: p.prof ? rankOf(p.prof.xp) : 0, b: p.bot ? 1 : undefined, gg: p.gg, lk: p.look || undefined });
const scores = room => [...room.players.values()].map(p => room.mode === 'gg' ? [p.id, p.kills, p.deaths, p.gg | 0] : [p.id, p.kills, p.deaths]);
// Gun Game: every kill moves you to the next gun on this list; a kill with the last one wins; a knife kill knocks the victim back one gun
const GG_LADDER = [4, 3, 9, 6, 19, 13, 1, 10, 12, 7, 0];
function ggArm(p) { p.gg = Math.max(0, Math.min(p.gg | 0, GG_LADDER.length - 1)); const w = GG_LADDER[p.gg]; if (!p.bot) { p.owned = new Set([w]); p.dual = new Set(); } p.w = w; }
function bcast(room, obj, except) {
  const s = JSON.stringify(obj);
  for (const p of room.players.values()) if (p !== except && p.ws && p.ws.readyState === 1 && p.ws.bufferedAmount < 1 << 20) p.ws.send(s);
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
  if (!room) { let rb = roomBuckets.get(ip); if (!rb) { rb = bucket(ROOMS_PER_MIN_PER_IP / 60, ROOMS_PER_MIN_PER_IP); roomBuckets.set(ip, rb); }
    if (!take(rb)) { ws.send(JSON.stringify({ t: 'kick', why: 'Too many new rooms, wait a minute' })); ws.close(); release(); return; } }
  if (!room && rooms.size >= MAX_ROOMS) { ws.send(JSON.stringify({ t: 'kick', why: 'Server is busy, try again soon' })); ws.close(); release(); return; }
  // the first player in a room picks free-for-all or team play; later players join whatever the room is
  // (old clients without a version only know Summit)
  if (!room) { room = { name: roomName, players: new Map(), over: false, timer: null, mode: ['team', 'ctf', 'surv', 'gg'].includes(q.get('mode')) && (q.get('mode') !== 'gg' || +q.get('v') >= 4) ? q.get('mode') : 'ffa', map: !q.get('v') ? 'summit' : mapsFor(+q.get('v')).includes(q.get('map')) ? q.get('map') : mapsFor(+q.get('v'))[Math.floor(Math.random() * mapsFor(+q.get('v')).length)], flags: null, caps: { A: 0, B: 0 }, private: q.get('priv') === '1', noBots: q.get('bots') === '0', drops: new Map(), dropSeq: 0, nextAir: Date.now() + Math.min(8000, AIRDROP_MS), hostId: 0, mines: new Map(), mineSeq: 0 }; room.lim = LENGTHS[q.get('len')] || LENGTHS.normal; if (room.mode === 'ctf') room.flags = newFlags(room); rooms.set(roomName, room); }
  if (room.mode === 'gg' && !(+q.get('v') >= 4)) { ws.send(JSON.stringify({ t: 'kick', why: 'A new version of the game is out. Reload the page to join this Gun Game room.' })); ws.close(); release(); return; }
  if (q.get('v') && !mapsFor(+q.get('v')).includes(room.map)) { ws.send(JSON.stringify({ t: 'kick', why: 'A new version of the game is out. Reload the page to join this room.' })); ws.close(); release(); return; }
  if (!q.get('v') && room.map !== 'summit') { ws.send(JSON.stringify({ t: 'kick', why: 'A new version of the game is out. Reload the page to join this room.' })); ws.close(); release(); return; }
  if (humansIn(room) >= MAX_PLAYERS) { ws.send(JSON.stringify({ t: 'full' })); ws.close(); release(); return; }
  // make room for a person: a bot steps out first
  if (room.players.size >= MAX_PLAYERS) removeBots(room, 1);

  const used = new Set([...room.players.values()].map(p => p.color));
  let team = null, color;
  if (isTeam(room)) {
    const n = {A: 0, B: 0}; for (const o of room.players.values()) n[o.team]++;
    team = room.mode === 'surv' ? 'A' : n.A <= n.B ? 'A' : 'B';
    color = TEAM_COLORS[team].find(c => !used.has(c)) || TEAM_COLORS[team][0];
  } else color = COLORS.find(c => !used.has(c)) || COLORS[0];
  const now0 = Date.now();
  const p = { id: nextId++, ws, name, color, team, kills: 0, deaths: 0, lastDeath: 0, strikes: 0, lastMsg: now0,
    pos: null, posT: 0, teleportOk: now0 + 5000, aliveSince: now0, loSet: false, victims: new Map(), prof: null, gain: 0, loadout: [], dual: new Set(), mines: MAX_MINES, lastShot: 0, w: 0, owned: new Set(BASE_GUNS), lastNade: 0, lastMelee: 0, nades: NADES_PER_LIFE, gas: 1, prox: 1, shotBucket: WEP.map(w => bucket(1 / w.rate * 1.25, 3)), dualBucket: WEP.map(w => bucket(1 / w.rate * 1.25, 3)),
    rl: {s: bucket(30, 45), b: bucket(25, 30), d: bucket(1, 3), g: bucket(1 / .45, 2), m: bucket(1 / .5, 2), p: bucket(4, 4), qc: bucket(.5, 2), ping: bucket(2, 4), f: bucket(4, 6), bots: bucket(35 * MAX_PLAYERS, 50 * MAX_PLAYERS), hello: bucket(.2, 1), all: bucket(60, 90)} };
  if (room.mode === 'gg') { p.gg = 0; ggArm(p); }
  room.players.set(p.id, p);
  if (!room.hostId || !room.players.has(room.hostId)) room.hostId = p.id;

  const strike = (n, why) => {
    p.strikes += n;
    if (p.strikes >= MAX_STRIKES && ws.readyState === 1) { ws.send(JSON.stringify({ t: 'kick', why: 'Removed by anti-cheat (' + why + ')' })); ws.close(4001, 'kicked'); }
  };
  // strikes slowly heal, so honest lag spikes never add up to a kick
  const heal = setInterval(() => { p.strikes = Math.max(0, p.strikes - 2); }, 5000);

  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });
  ws.send(JSON.stringify({ t: 'welcome', host: room.hostId === p.id ? 1 : 0, mines: [...room.mines.values()].map(mn => ({ id: mn.id, x: mn.x, y: mn.y, o: mn.owner })), id: p.id, name: p.name, color: p.color, team: p.team, mode: room.mode, map: room.map, lim: room.lim, flags: flagsPub(room), players: [...room.players.values()].map(pub), s: scores(room), drops: liveDrops(room) }));
  if (room.mode === 'surv') ws.send(JSON.stringify(survPub(room)));
  bcast(room, { t: 'join', p: pub(p) }, p);
  syncBots(room);

  ws.on('message', (raw, isBinary) => { try { onMsg(raw, isBinary); } catch (e) { console.error('message error', p.id, e && e.message); strike(2, 'bad packet'); } });
  const onMsg = (raw, isBinary) => {
    if (isBinary || raw.length > 4096) return strike(5, 'bad packet');
    let m; try { m = JSON.parse(raw); } catch (e) { return strike(2, 'bad packet'); }
    if (!m || typeof m !== 'object' || Array.isArray(m) || typeof m.t !== 'string') return strike(2, 'bad packet');
    // the host also reports for every bot (each bot has its own limits), so bot reports get their own allowance
    const forBot = BOT_MSGS.has(m.t) && m.id && +m.id !== p.id && p.id === room.hostId;
    if (!take(forBot ? p.rl.bots : p.rl.all)) return strike(1, 'flooding');
    p.lastMsg = Date.now();

    if (m.t === 'hello') {
      // attach the device's saved profile (once per connection)
      if (p.prof || !take(p.rl.hello)) return;
      const pr = profileFor(m.tok, ip, p.name); if (!pr) return;
      p.prof = pr;
      // rejoining after a dropped connection: get your kills and deaths back
      const gk = room.ghosts && room.ghosts.get(pr);
      if (gk && Date.now() - gk.t < 120000 && !room.over) { room.ghosts.delete(pr); p.kills = gk.kills; p.deaths = gk.deaths; bcast(room, { t: 'sc', s: scores(room) }); }
      ws.send(JSON.stringify({ t: 'me', xp: pr.xp, r: rankOf(pr.xp), kills: pr.kills, deaths: pr.deaths, wins: pr.wins, matches: pr.matches }));
      bcast(room, { t: 'prof', id: p.id, r: rankOf(pr.xp) });
    } else if (m.t === 'look') {
      // soldier look (hair, face, uniform, backpack, build, skin tone): cosmetic only, so just keep it tidy and pass it on
      if (!take(p.rl.ping) || typeof m.l !== 'string' || m.l.length > 240 || !/^[a-z_,]*$/.test(m.l)) return;
      p.look = m.l; bcast(room, { t: 'look', id: p.id, l: p.look }, p);
    } else if (m.t === 'lo') {
      // loadout: two guns of your choice on top of the starting three, set before you spawn
      if (!take(p.rl.ping) || p.loSet || room.mode === 'gg') return;   // set once: changing it mid-match would hand out every gun (Gun Game: no loadouts)
      p.loSet = true;
      const lo = Array.isArray(m.w) ? m.w.slice(0, 2).map(v => num(v, 0, WEP.length - 1) | 0) : [];
      p.loadout = [...new Set(lo)]; for (const w of p.loadout) p.owned.add(w);
    } else if (m.t === 'ft' || m.t === 'fc') {
      // capture the flag: you (or, for the host, one of its bots) touch a flag or bring one home
      if (!room.flags || room.over) return;
      let a = p;
      if (m.id && +m.id !== p.id) { if (p.id !== room.hostId) return strike(2, 'not the host'); a = room.players.get(+m.id); if (!a || !a.bot) return; }
      if (!take(a.rl.f) || !a.pos || Date.now() - a.lastDeath < 1500) return;
      const ax = a.pos.x + 12, ay = a.pos.y + 44;
      if (m.t === 'ft') {
        const t = m.f === 'A' || m.f === 'B' ? m.f : null; if (!t) return;
        const f = room.flags[t];
        if (f.carrier || Math.hypot(ax - f.x, ay - f.y) > 110) return;
        if (a.team !== t) { f.carrier = a.id; f.dropT = 0; flagEvent(room, 'take', a.id, t); }
        else if (!flagHome(f)) { f.x = FH(room)[t].x; f.y = FH(room)[t].y; f.dropT = 0; flagEvent(room, 'ret', a.id, t); }
      } else {
        const et = a.team === 'A' ? 'B' : 'A', enemy = room.flags[et], own = room.flags[a.team], h = FH(room)[a.team];
        if (enemy.carrier !== a.id || !flagHome(own) || Math.hypot(ax - h.x, ay - h.y) > 120) return;
        enemy.carrier = 0; enemy.x = FH(room)[et].x; enemy.y = FH(room)[et].y; enemy.dropT = 0;
        room.caps[a.team]++; a.lastShot = Date.now();
        if (!a.bot && humansIn(room) >= 2) addXp(a, XP.cap);
        flagEvent(room, 'cap', a.id, et);
        if (room.caps[a.team] >= (room.lim || LENGTHS.normal).c) endMatch(room, a);
      }
    } else if (m.t === 'bs' || m.t === 'bb' || m.t === 'bd') {
      // the room's host runs the bots and reports for them; anyone else sending these is cheating
      if (p.id !== room.hostId) return strike(3, 'not the host');
      const b = room.players.get(+m.id); if (!b || !b.bot) return;
      if (m.t === 'bs') {
        if (!take(b.rl.s)) return;
        const x = num(m.x, -100, WORLD.w + 100), y = num(m.y, -100, WORLD.h + 100), now = Date.now(), dead = m.d ? 1 : 0;
        if (b.pos && !dead && now > b.teleportOk && Math.hypot(x - b.pos.x, y - b.pos.y) > BOT_SPEED * Math.min(.6, Math.max(.05, (now - b.posT) / 1000)) + 100) return;   // ignored, not punished: a laggy host is not a cheater
        if (!dead && b.wasDead) { b.wasDead = false; b.aliveSince = now; }
        b.pos = {x, y}; b.posT = now; b.w = num(m.w, 0, WEP.length - 1) | 0;
        bcast(room, { t: 's', id: b.id, x, y, vx: num(m.vx, -1500, 1500), vy: num(m.vy, -1500, 1500), a: num(m.a, -7, 7), w: b.w, hp: num(m.hp, 0, 100), d: dead, th: m.th ? 1 : 0, g: m.g ? 1 : 0, cr: m.cr && m.g ? 1 : 0 }, p);
      } else if (m.t === 'bb') {
        if (!Array.isArray(m.b)) return;
        const wi = num(m.w, 0, WEP.length - 1) | 0, W = WEP[wi];
        if (!take(b.shotBucket[wi]) || m.b.length > W.pellets) return;
        const out = [];
        for (const r of m.b) {
          if (!Array.isArray(r) || r.length < 4) return;
          const bx = num(r[0], -100, WORLD.w + 100), by = num(r[1], -100, WORLD.h + 100), vx = num(r[2], -3000, 3000), vy = num(r[3], -3000, 3000);
          if (Math.hypot(vx, vy) > W.spd * 1.08 || (b.pos && Math.hypot(bx - (b.pos.x + 12), by - (b.pos.y + 18)) > 260)) return;
          out.push([bx, by, vx, vy]);
        }
        b.lastShot = Date.now();
        bcast(room, { t: 'b', id: b.id, w: wi, b: out }, p);
      } else {
        const now = Date.now(), k = room.players.get(+m.k);
        if (now - (b.aliveSince || 0) < 1500) { b.teleportOk = now + 5000; return; }   // a bot can't die the instant it spawns
        if (k && k !== b && (!k.pos || !b.pos || Math.hypot(k.pos.x - b.pos.x, k.pos.y - b.pos.y) > 1400)) return onDeath(room, b, 0);
        onDeath(room, b, +m.k, m.h === 1, m.kn === 1);
      }
    } else if (m.t === 'mine') {
      // proximity mine: two a life, laid where you stand
      if (!take(p.rl.g) || p.mines <= 0 || !p.pos) return;
      const x = num(m.x, -100, WORLD.w + 100), y = num(m.y, -100, WORLD.h + 100);
      if (Math.hypot(x - (p.pos.x + 12), y - (p.pos.y + 44)) > 120) return strike(2, 'mine origin');
      p.mines--; const id = ++room.mineSeq; room.mines.set(id, { id, x, y, owner: p.id, team: p.team, t: Date.now() });
      if (room.mines.size > 24) room.mines.delete(room.mines.keys().next().value);
      bcast(room, { t: 'mine', id, x, y, o: p.id });
    } else if (m.t === 'mx') {
      // someone (or the host's bot) stepped on a mine: everyone sees it blow
      if (!take(p.rl.p)) return;
      const mn = room.mines.get(+m.id); if (!mn) return;
      const onIt = o => o.id !== mn.owner && o.pos && Math.abs(o.pos.x + 12 - mn.x) < 220 && Math.abs(o.pos.y + 44 - mn.y) < 220;   // room for the last position report to lag a little
      if (!(onIt(p) || (p.id === room.hostId && [...room.players.values()].some(o => o.bot && onIt(o))))) return;   // nobody is standing on it
      room.mines.delete(mn.id); const o = room.players.get(mn.owner); if (o) o.lastNade = Date.now();
      bcast(room, { t: 'mx', id: mn.id, x: mn.x, y: mn.y, o: mn.owner });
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
      if (!dead && p.wasDead) { p.wasDead = false; p.aliveSince = now; }
      const w = num(m.w, 0, WEP.length - 1) | 0; p.w = p.owned.has(w) ? w : 0;
      bcast(room, { t: 's', id: p.id, x, y, vx: num(m.vx, -1500, 1500), vy: num(m.vy, -1500, 1500),
        a: num(m.a, -7, 7), w: p.w, hp: num(m.hp, 0, 100), d: dead, th: m.th ? 1 : 0, g: m.g ? 1 : 0, cr: m.cr && m.g ? 1 : 0 }, p);
    } else if (m.t === 'b') {
      if (!take(p.rl.b) || !Array.isArray(m.b)) return strike(1, 'fire rate');
      const wi = num(m.w, 0, WEP.length - 1) | 0, W = WEP[wi];
      if (!p.owned.has(wi)) return strike(2, 'weapon not owned');
      if (!take(p.shotBucket[wi]) && !(p.dual.has(wi) && take(p.dualBucket[wi]))) return strike(2, 'fire rate');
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
      bcast(room, { t: 'b', id: p.id, w: wi, b: out, ld: num(m.ld, 0, 300) | 0 }, p);   // ld: the shooter's view delay, for fair hit checks
    } else if (m.t === 'g') {
      // grenade: limited per life, thrown from where the player is, no faster than a real throw
      if (!take(p.rl.g)) return strike(1, 'grenade rate');
      const gt = m.gt === 'gas' || m.gt === 'prox' ? m.gt : 'frag', left = gt === 'gas' ? p.gas : gt === 'prox' ? p.prox : p.nades;
      if (!(left > 0)) return strike(2, 'grenade count');
      const x = num(m.x, -100, WORLD.w + 100), y = num(m.y, -100, WORLD.h + 100), vx = num(m.vx, -3000, 3000), vy = num(m.vy, -3000, 3000);
      if (Math.hypot(vx, vy) > NADE_MAX_SPEED) return strike(3, 'grenade speed');
      if (p.pos && Math.hypot(x - (p.pos.x + 12), y - (p.pos.y + 18)) > 200) return strike(2, 'grenade origin');
      if (gt === 'gas') p.gas--; else if (gt === 'prox') p.prox--; else p.nades--; p.lastNade = Date.now();
      bcast(room, { t: 'g', id: p.id, x, y, vx, vy, gt }, p);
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
      room.drops.delete(d.id); if (p.owned.has(d.wi) && DUAL_GUNS.has(d.wi)) p.dual.add(d.wi); p.owned.add(d.wi);
      bcast(room, { t: 'pk', id: d.id, by: p.id, wi: d.wi });
    } else if (m.t === 'd') {
      if (!take(p.rl.d)) return;
      onDeath(room, p, +m.k, m.h === 1, m.kn === 1);
    } else strike(2, 'unknown message');
  };

  ws.on('close', () => {
    clearInterval(heal); release();
    if (p.prof && (p.kills || p.deaths)) { room.ghosts = room.ghosts || new Map(); room.ghosts.set(p.prof, { kills: p.kills, deaths: p.deaths, t: Date.now() }); if (room.ghosts.size > 40) room.ghosts.delete(room.ghosts.keys().next().value); }
    dropFlagOf(room, p);
    room.players.delete(p.id);
    if (humansIn(room) === 0) { clearTimeout(room.timer); rooms.delete(room.name); }
    else { bcast(room, { t: 'leave', id: p.id }); if (room.hostId === p.id) handOverHost(room); syncBots(room); }
  });
  ws.on('error', () => {});
});

// ---------- deaths, kills and match end (people and bots alike) ----------
function onDeath(room, p, killerId, head, knifed) {
  const now = Date.now();
  if (room.over || now - p.lastDeath < 1500) return;
  const lived = now - (p.aliveSince || 0);
  p.lastDeath = now; p.deaths++; p.teleportOk = now + 5000; p.nades = NADES_PER_LIFE; p.gas = 1; p.prox = 1; p.mines = MAX_MINES; p.wasDead = true;
  dropFlagOf(room, p);
  // the gun in their hands falls where they died (Mini Militia style); they respawn with their starting guns
  const drop = room.mode !== 'gg' && p.pos && p.w >= BASE_GUNS.length && p.owned.has(p.w) && !p.loadout.includes(p.w) ? addDrop(room, p.w, p.pos.x + 12, p.pos.y + 24, false) : null;
  if (room.mode === 'gg') ggArm(p);
  else if (!p.bot) { p.owned = new Set(BASE_GUNS.concat(p.loadout)); p.dual = new Set(); p.w = 0; }
  let k = room.players.get(killerId);
  // a kill only counts if the named killer really attacked recently (gun, grenade, mine or knife) and was within range
  const attacked = k && (now - k.lastShot < 3000 || now - k.lastNade < 5000 || now - k.lastMelee < 2000);
  if (k && k !== p && (!attacked || (k.pos && p.pos && Math.hypot(k.pos.x - p.pos.x, k.pos.y - p.pos.y) > 2600))) k = null;
  if (k && k !== p && isTeam(room) && k.team === p.team) k = null;   // no credit for hitting your own team
  if (k && k !== p) {
    k.kills++;
    // XP only for a real fight: a person (not a bot), who had been alive a moment, and not the same victim over and over
    if (!p.bot && lived >= MIN_LIFE_MS) { const n = (k.victims.get(p.id) || 0) + 1; k.victims.set(p.id, n); if (n <= XP_PER_VICTIM) addXp(k, XP.kill, 'kills'); }
  }
  if (p.prof) { p.prof.deaths++; profDirty = true; }
  let ggWin = false;
  if (room.mode === 'gg') {
    if (knifed && (p.gg | 0) > 0) { p.gg--; ggArm(p); }
    if (k && k !== p) { k.gg = (k.gg | 0) + 1; if (k.gg >= GG_LADDER.length) ggWin = true; else ggArm(k); }
  }
  bcast(room, { t: 'k', v: p.id, k: k && k !== p ? k.id : 0, s: scores(room), drop: drop || undefined, h: head && k && k !== p ? 1 : undefined });
  if (room.mode === 'surv') { survDeath(room, p); return; }
  const teamKills = t => [...room.players.values()].filter(o => o.team === t).reduce((a, o) => a + o.kills, 0);
  const won = room.mode === 'gg' ? ggWin : k && k !== p && room.mode !== 'ctf' && (room.mode === 'team' ? teamKills(k.team) >= (room.lim || LENGTHS.normal).t : k.kills >= (room.lim || LENGTHS.normal).k);
  if (won) endMatch(room, k);
}
function endMatch(room, k) {
  room.over = true;
  const rated = humansIn(room) >= 2;   // a match against bots alone earns no match or win XP
  for (const o of room.players.values()) {
    if (!rated) break;
    addXp(o, XP.match, 'matches');
    if (isTeam(room) ? o.team === k.team : o === k) addXp(o, isTeam(room) ? XP.teamWin : XP.win, 'wins');
  }
  bcast(room, { t: 'over', next: RESET_MS, w: k.id, team: isTeam(room) ? k.team : undefined, caps: room.flags ? room.caps : undefined, s: scores(room), xp: [...room.players.values()].map(o => [o.id, o.gain || 0, o.prof ? rankOf(o.prof.xp) : 0]) });
  for (const o of room.players.values()) if (o.prof && o.ws && o.ws.readyState === 1) o.ws.send(JSON.stringify({ t: 'me', xp: o.prof.xp, r: rankOf(o.prof.xp), kills: o.prof.kills, deaths: o.prof.deaths, wins: o.prof.wins, matches: o.prof.matches }));
  room.timer = setTimeout(() => {
    room.over = false;
    room.drops.clear(); room.mines.clear(); room.caps = { A: 0, B: 0 }; if (room.flags) room.flags = newFlags(room);
    for (const q2 of room.players.values()) { q2.kills = 0; q2.deaths = 0; q2.gain = 0; if (q2.victims) q2.victims.clear(); q2.nades = NADES_PER_LIFE; q2.mines = MAX_MINES; if (!q2.bot) { q2.owned = new Set(BASE_GUNS.concat(q2.loadout)); q2.dual = new Set(); } q2.w = 0; q2.teleportOk = Date.now() + 5000; }
    if (room.mode === 'gg') for (const q2 of room.players.values()) { q2.gg = 0; ggArm(q2); }
    bcast(room, { t: 'reset', s: scores(room), flags: flagsPub(room) });
  }, RESET_MS);
}

// ---------- survival co-op: people against waves of bots ----------
// Wave n sends 2 + 2n bots (up to 6 at once). Clear the wave to bring fallen friends back. If everyone is down, the run ends.
function survState(room) { return room.surv || (room.surv = { wave: 0, quota: 0, spawned: 0, killed: 0, phase: 'rest', next: Date.now() + 4000, best: 0 }); }
function survPub(room) { const S = survState(room); return { t: 'wave', n: S.wave, left: Math.max(0, S.quota - S.killed), phase: S.phase, next: Math.max(0, S.next - Date.now()), best: S.best }; }
function survDeath(room, p) {
  const S = survState(room);
  if (p.bot) {
    room.players.delete(p.id); bcast(room, { t: 'leave', id: p.id });
    if (S.phase === 'fight') { S.killed++; bcast(room, survPub(room)); }
  } else p.down = true;
  survCheckEnd(room);
}
function survCheckEnd(room) {
  const S = survState(room), humans = [...room.players.values()].filter(o => !o.bot);
  if (humans.length && humans.every(o => o.down) && !room.over) {   // everyone is down: the run is over
    room.over = true; S.best = Math.max(S.best, S.wave - 1);
    const rated = humans.length >= 2;
    for (const o of humans) if (rated) addXp(o, Math.min(60, 6 * Math.max(0, S.wave - 1)), 'matches');
    for (const b of [...room.players.values()].filter(o => o.bot)) { room.players.delete(b.id); bcast(room, { t: 'leave', id: b.id }); }
    bcast(room, { t: 'over', next: RESET_MS, w: 0, surv: S.wave - 1, s: scores(room), xp: [...room.players.values()].map(o => [o.id, o.gain || 0, o.prof ? rankOf(o.prof.xp) : 0]) });
    for (const o of humans) if (o.prof && o.ws && o.ws.readyState === 1) o.ws.send(JSON.stringify({ t: 'me', xp: o.prof.xp, r: rankOf(o.prof.xp), kills: o.prof.kills, deaths: o.prof.deaths, wins: o.prof.wins, matches: o.prof.matches }));
    room.timer = setTimeout(() => {
      room.over = false; room.drops.clear(); room.mines.clear();
      for (const q2 of room.players.values()) { q2.kills = 0; q2.deaths = 0; q2.gain = 0; q2.down = false; q2.nades = NADES_PER_LIFE; q2.mines = MAX_MINES; if (!q2.bot) { q2.owned = new Set(BASE_GUNS.concat(q2.loadout)); q2.dual = new Set(); } }
      room.surv = { wave: 0, quota: 0, spawned: 0, killed: 0, phase: 'rest', next: Date.now() + 4000, best: S.best };
      bcast(room, { t: 'reset', s: scores(room), flags: null }); bcast(room, survPub(room));
    }, RESET_MS);
  }
}
function survTick(room) {
  if (room.over || !humansIn(room)) return;
  survCheckEnd(room); if (room.over) return;
  const S = survState(room), now = Date.now(), cap = Math.max(1, Math.min(6, MAX_PLAYERS - humansIn(room)));
  if (S.phase === 'rest' && now >= S.next) {
    S.wave++; S.quota = 2 + 2 * S.wave; S.spawned = 0; S.killed = 0; S.phase = 'fight';
    for (const o of room.players.values()) if (!o.bot) o.down = false;
    if (humansIn(room) >= 2 && S.wave > 1) for (const o of room.players.values()) if (!o.bot) addXp(o, 6, 'kills');
    bcast(room, survPub(room));
  }
  if (S.phase !== 'fight') return;
  const alive = [...room.players.values()].filter(o => o.bot).length;
  if (alive < cap && S.spawned < S.quota) {
    const add = [];
    for (let i = alive; i < cap && S.spawned < S.quota; i++) { const b = mkBot(room); b.wave = S.wave; room.players.set(b.id, b); add.push(b); S.spawned++; }
    const hw = hostWs(room);
    for (const b of add) for (const o of room.players.values()) if (o.ws && o.ws.readyState === 1 && o.ws !== hw) o.ws.send(JSON.stringify({ t: 'join', p: pub(b) }));
    if (hw) hw.send(JSON.stringify({ t: 'bots', add: add.map(pub), wave: S.wave }));
  }
  if (S.killed >= S.quota) { S.phase = 'rest'; S.next = now + SURV_REST_MS; bcast(room, survPub(room)); }
}
setInterval(() => { for (const room of rooms.values()) if (room.mode === 'surv') survTick(room); }, 400);

// ---------- bots that fill quiet rooms ----------
function humansIn(room) { let n = 0; for (const p of room.players.values()) if (!p.bot) n++; return n; }
function hostWs(room) { const h = room.players.get(room.hostId); return h && h.ws && h.ws.readyState === 1 ? h.ws : null; }
function mkBot(room) {
  const used = new Set([...room.players.values()].map(p => p.name));
  let team = null, color;
  if (isTeam(room)) { const n = {A: 0, B: 0}; for (const o of room.players.values()) n[o.team]++; team = room.mode === 'surv' ? 'B' : n.A <= n.B ? 'A' : 'B'; color = TEAM_COLORS[team][room.players.size % 4]; }
  else color = COLORS[(room.players.size * 3) % COLORS.length];
  const name = (BOT_NAMES.find(n => !used.has(n + ' (bot)')) || 'Bot') + ' (bot)';
  const now = Date.now();
  return { id: nextId++, bot: true, ws: null, name, color, team, kills: 0, deaths: 0, lastDeath: 0, pos: null, posT: 0, teleportOk: now + 5000,
    lastShot: 0, lastNade: 0, lastMelee: 0, aliveSince: now, victims: new Map(), w: 0, owned: new Set(WEP.map((_, i) => i)), loadout: [], dual: new Set(), nades: 0, mines: 0, prof: null, gain: 0,
    shotBucket: WEP.map(w => bucket(1 / w.rate * 1.25, 3)), rl: { s: bucket(30, 45), f: bucket(4, 6) } };
}
function removeBots(room, n) {
  const bots = [...room.players.values()].filter(p => p.bot).slice(-n);
  for (const b of bots) { dropFlagOf(room, b); room.players.delete(b.id); bcast(room, { t: 'leave', id: b.id }); }
}
function syncBots(room) {
  if (room.mode === 'surv') return;   // survival waves bring their own bots (survTick)
  const humans = humansIn(room), bots = room.players.size - humans;
  const want = humans && !room.noBots ? Math.max(0, Math.min(MAX_PLAYERS - humans, BOT_FILL - humans)) : 0;   // the room's creator can switch bots off
  if (bots > want) removeBots(room, bots - want);
  else if (bots < want) {
    const added = [];
    for (let i = bots; i < want; i++) { const b = mkBot(room); if (room.mode === 'gg') { b.gg = 0; ggArm(b); } room.players.set(b.id, b); added.push(b); }
    const hw = hostWs(room);
    for (const b of added) for (const o of room.players.values()) if (o.ws && o.ws.readyState === 1 && o.ws !== hw) o.ws.send(JSON.stringify({ t: 'join', p: pub(b) }));
    if (hw) hw.send(JSON.stringify({ t: 'bots', add: added.map(pub) }));
  }
}
function handOverHost(room) {
  const next = [...room.players.values()].find(p => !p.bot && p.ws && p.ws.readyState === 1);
  room.hostId = next ? next.id : 0;
  const bots = [...room.players.values()].filter(p => p.bot);
  if (next && bots.length) next.ws.send(JSON.stringify({ t: 'bots', add: bots.map(pub), takeover: 1 }));
}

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
    if (room.flags) for (const t of ['A', 'B']) { const f = room.flags[t]; if (f.dropT && now - f.dropT > FLAG_RETURN_MS) { f.x = FH(room)[t].x; f.y = FH(room)[t].y; f.dropT = 0; flagEvent(room, 'ret', 0, t); } }
    if (room.over || now < room.nextAir || !room.players.size || room.mode === 'gg') continue;
    room.nextAir = now + AIRDROP_MS * (.8 + Math.random() * .4);
    if ([...room.drops.values()].filter(d => d.air && now - d.t < DROP_LIFE_MS).length >= 3) continue;
    const wi = BASE_GUNS.length + Math.floor(Math.random() * (WEP.length - BASE_GUNS.length));
    bcast(room, { t: 'drop', d: addDrop(room, wi, 250 + Math.random() * (WORLD.w - 500), 40, true) });
  }
}, 1000);

// drop dead or idle connections (also keeps hosting proxies from idling the socket)
setInterval(() => {
  const now = Date.now();
  for (const r of rooms.values()) for (const p of r.players.values()) if (p.ws && now - p.lastMsg > IDLE_MS && p.ws.readyState === 1) { p.ws.send(JSON.stringify({ t: 'kick', why: 'Disconnected for being idle' })); p.ws.close(4000, 'idle'); }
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
