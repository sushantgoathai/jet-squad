# Put Jet Squad online

Once the server is hosted, anyone can play from a link, on a phone or a laptop. They don't need to install anything and don't have to be on your Wi-Fi. The hosting service gives you an `https://` address, which also lets phones install the game from the browser.

You need your own (free) account on a hosting site. Pick **one** of the options below. Render is the easiest.

---

## Option 1: Render (free, easiest)

1. **Put the project on GitHub**
   - Make a free account at https://github.com and create a new repository called `jet-squad`.
   - On the repository page, choose **Add file → Upload files**. Drag in everything inside the `jet-squad-online` folder except `node_modules`, then press **Commit changes**.
2. **Create the server on Render**
   - Make a free account at https://render.com and sign in with GitHub.
   - Choose **New → Blueprint** and pick your `jet-squad` repository. Render reads the `render.yaml` file and sets everything up for you.
   - Press **Apply** and wait a few minutes for the first build.
3. **Play**
   - Render shows an address like `https://jet-squad-xxxx.onrender.com`. Open it on your phone and share it with friends.
   - Everyone who types the same **Room** name lands in the same match. Choose **Teams** before joining to play blue against red.

On a free plan the server sleeps when nobody is playing. The first visit after that can take up to a minute while it wakes up, and then it's quick again.

To update the game later, upload the changed files to GitHub again. Render rebuilds on its own.

## Option 2: Railway

1. Put the project on GitHub (step 1 above).
2. At https://railway.app choose **New Project → Deploy from GitHub repo** and pick `jet-squad`.
3. Railway finds `package.json` and runs `npm start`. Under **Settings → Networking**, press **Generate Domain** to get your address.
4. Under **Variables**, add `TRUST_PROXY` = `1`.

## Option 3: Any computer or server with Docker

```
docker build -t jet-squad .
docker run -d -p 80:3000 -e TRUST_PROXY=1 --restart unless-stopped jet-squad
```

To get `https`, put the server behind a reverse proxy such as Caddy or nginx. Without `https` the game still works, but phones can't install it.

## Option 4: Quick test from your own laptop

Run `npm start`, then in a second terminal run `npx localtunnel --port 3000`. You get a temporary public address that works until you close it. It's good for one evening with friends.

---

## Settings (environment variables)

| Name | What it does | Default |
|---|---|---|
| `PORT` | Port to listen on. Hosting sites set this for you. | 3000 |
| `TRUST_PROXY` | Set to `1` when running behind Render, Railway or a reverse proxy, so the per-player limits see each player's real address | off |
| `KILL_LIMIT` | Kills needed to win a free-for-all match | 15 |
| `TEAM_LIMIT` | Team kills needed to win a team match | 25 |
| `CTF_LIMIT` | Captures needed to win capture the flag | 3 |
| `BOT_FILL` | Rooms with people in them are topped up with bots to this many fighters (`0` turns bots off) | 4 |
| `XP_PER_HOUR` | Most XP one player profile can earn in an hour (stops leaderboard farming) | 1200 |
| `SURV_REST_MS` | 5000 | Break between survival waves (ms) |
| `ROOMS_PER_MIN` | New rooms one address can open per minute (kept high because many phones share one address on mobile networks) | 12 |
| `RESET_MS` | Pause between matches, in milliseconds | 8000 |
| `MAX_CONN_PER_IP` | Connections allowed from one address. Raise it (for example to 30) if friends on the same Wi-Fi get "Too many connections". | 8 |
| `ALLOWED_ORIGINS` | Extra websites allowed to connect, comma-separated | none |
| `ALLOW_APP` | Set to `0` to stop the Android app from connecting | on |
| `DATA_DIR` | Folder where player ranks and XP are saved (`players.json`) | `data` next to server.js |

## Player ranks and the leaderboard

The server saves every player's XP, rank and stats in `players.json` inside `DATA_DIR`. Each phone or browser gets its own secret key automatically, so there are no passwords. The server stores only a scrambled form (a hash) of that key.

- **Render free plan:** the file is wiped whenever the server restarts or redeploys, so ranks start again from zero. To keep them, add a **Disk** to the service (a paid Render option), mount it at `/data`, and set `DATA_DIR` to `/data`.
- **Railway:** add a **Volume** mounted at `/data` and set `DATA_DIR` to `/data`.
- **Docker or your own computer:** the `data` folder keeps everything. With Docker, add `-v jetsquad-data:/app/data` to the run command.

The lobby reads two simple addresses, which you can also open in a browser: `/rooms` lists the open public rooms and `/leaderboard` shows the top 25 players.

## Check that it works

- Open `https://your-address/health`. It should say `ok`.
- Open the game on two devices, type the same room name and press **Join** on both.


## Anti-cheat and fair XP

The server checks every message: movement speed, fire rate, bullet speed and origin, grenade count and speed, knife range, gun ownership, flag touches and mine triggers. Repeated violations get a player removed.

XP only comes from real fights. A solo match against bots gives no match or win XP. Killing someone right after they spawn gives no XP, and one player can earn kill XP from the same victim at most 6 times per match. Each profile can earn at most `XP_PER_HOUR` XP an hour. A loadout is set once per connection, so it can't be used to collect every gun. The room's host runs the bots, but bot moves are speed-limited, a bot death only counts for a killer within range, and a mine only goes off when someone is standing on it.
