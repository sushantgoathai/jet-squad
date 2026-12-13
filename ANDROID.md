# Jet Squad as an Android app

There are two ways to get the game onto Android as a real app with its own icon. Both need a computer.

## Way A: from your hosted game (easiest, no coding)

This wraps your hosted website in an app, so do [HOSTING.md](HOSTING.md) first.

1. Go to https://www.pwabuilder.com and paste your game's address (for example `https://jet-squad-xxxx.onrender.com`).
2. Press **Package for stores → Android → Generate package**.
3. You download a zip with:
   - a test **.apk** you can copy to your phone and install (allow "install unknown apps" when the phone asks), and
   - an **.aab** file plus signing key for the Google Play Store. **Keep the signing key safe**, because you need it for every update.
4. The app always loads the latest game from your server, so updating the server updates the app.

## Way B: the Capacitor project in `android-app/` (works offline)

This bundles the whole game inside the app. Story mode, game modes and quick battle work with no internet, and online play connects to your server.

### What to install (once)
- Node.js 18 or newer: https://nodejs.org
- Android Studio: https://developer.android.com/studio (during setup let it install the Android SDK)

### Build it
In a terminal, inside the `android-app` folder:

```
npm install
node build.js wss://jet-squad-xxxx.onrender.com
npx cap add android
node build.js wss://jet-squad-xxxx.onrender.com
npx cap open android
```

- Replace the address with your own hosted server. You can leave the address out, and players then type a server address in the game.
- `build.js` runs twice on purpose. The second run locks the app to landscape and allows servers on your home Wi-Fi, which it can only do once the Android project exists.
- Android Studio opens. Wait for "Gradle sync" to finish, then choose **Build → Build App Bundle(s) / APK(s) → Build APK(s)**.
- The APK appears in `android/app/build/outputs/apk/debug/`. Copy it to your phone and install it.

### After you change the game
```
node build.js wss://jet-squad-xxxx.onrender.com
npx cap sync android
```
Then build again in Android Studio.

### Release for the Play Store
In Android Studio choose **Build → Generate Signed App Bundle / APK**, create a key (keep it safe), and upload the `.aab` file in the Google Play Console. Google charges a one-time fee for a developer account.

### Notes
- The app ID is `com.jetsquad.game`. Change `appId` in `capacitor.config.json` **before** running `npx cap add android` if you want your own.
- The app icon comes from Android Studio's default. To use the Jet Squad icon, right-click `app/res` → **New → Image Asset** and pick `public/icon-512.png`.
- Progress (stars, coins, shop items) is saved inside the app. Use **Settings → Save code** to move it between the website and the app.
