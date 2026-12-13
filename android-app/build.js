// Copies the game into www/ for the Android app.
//   node build.js                                   -> online play asks for a server address
//   node build.js wss://jet-squad.onrender.com      -> online play connects to your hosted server by default
// After "npx cap add android" it also locks the app to landscape and allows home Wi-Fi servers.
const fs = require('fs'), path = require('path');
const src = path.join(__dirname, '..', 'public'), out = path.join(__dirname, 'www');
const server = (process.argv[2] || process.env.JETSQUAD_SERVER || '').trim();
if (server && !/^[a-z0-9.:\/-]+$/i.test(server)) { console.error('That server address has odd characters in it: ' + server); process.exit(1); }

fs.mkdirSync(out, { recursive: true });
let html = fs.readFileSync(path.join(src, 'index.html'), 'utf8');
if (!html.includes("const DEFAULT_SERVER = '';")) { console.error('index.html has no DEFAULT_SERVER line; is it the right version?'); process.exit(1); }
html = html.replace("const DEFAULT_SERVER = '';", 'const DEFAULT_SERVER = ' + JSON.stringify(server) + ';');
fs.writeFileSync(path.join(out, 'index.html'), html);
for (const f of ['icon-192.png', 'icon-512.png', 'manifest.webmanifest']) fs.copyFileSync(path.join(src, f), path.join(out, f));
console.log('www/ ready' + (server ? ' (default server ' + server + ')' : ' (no default server)'));

// landscape + no title bar, once the Android project exists
const manifest = path.join(__dirname, 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
if (fs.existsSync(manifest)) {
  let x = fs.readFileSync(manifest, 'utf8');
  let changed = false;
  if (!x.includes('screenOrientation')) { x = x.replace(/<activity\b/, '<activity android:screenOrientation="sensorLandscape"'); changed = true; console.log('Android app locked to landscape'); }
  // lets the app reach a server on your home Wi-Fi (ws://192.168.x.x:3000); hosted servers use secure wss:// anyway
  if (!x.includes('usesCleartextTraffic')) { x = x.replace(/<application\b/, '<application android:usesCleartextTraffic="true"'); changed = true; }
  if (changed) fs.writeFileSync(manifest, x);
}
