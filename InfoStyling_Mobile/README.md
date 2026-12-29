# InfoStyling for iPhone, iPad, Mac and Android (0.14.0)

Phone version of the InfoStyling Photoshop plugin v0.14.0. Pictures it makes are read by the InfoStyling Chrome plugin (0.13.0 and 0.14.0), the Photoshop plugin, GIMP and ImageMagick versions.

## What it does

1. **Your text**: type or paste text, or load a text file (.txt, .md) or a DRM-free EPUB book. Optional "Sign as (your name)" adds the signed seal (same as Photoshop; the app has its own key ID).
2. **Your picture**: choose a photo from Photos or Files. The original is never changed.
3. **Look**: the same 11 looks as Photoshop (Invisible, Glyph hatch, Color Pop, Tract ink, Engraving, Impressionist, Cubist, Surreal, Pen sketch, Stipple, Fractal) with live previews, **Shareable (JPEG)** or **Full resolution (PNG)**, bytes available / your text takes for each look, one **Apply filter** button. After hiding, the app reads the saved file back to check it, saves it (iPhone: Files › On My iPhone › InfoStyling; Android: Documents/InfoStyling) and opens the share sheet (Save Image to Photos, Messages, mail, social media).
4. **Read hidden text**: choose a picture and the hidden text (and seal check) appears. "Save decoded text…" saves it as a .txt file.

Left out from the Photoshop panel (they need Photoshop layers or the advanced section): Read using source layer, Filter only inside the active selection, Read photo of a print, Cover effects, Seed.

Same limits as Photoshop: Tract ink is for black-and-white comic art (it fails its check on colorful photos); Color Pop is often too small for signed text; Invisible survives a social-media resize to 2048 px but not other resizes.

## How it is built

- `www/infostyling/`: unchanged copies of the Photoshop v0.14.0 `core/`, `lib/`, `config.js`, `engine.js`, `codec.js`.
- `www/js/worker.js`: does what the Photoshop panel's `app.js` does (hide, check, read), off the screen thread.
- `www/js/png.js`: lossless PNG writer for Full resolution. `www/vendor/`: jpeg-js (Shareable JPEG at quality 95, full colour).
- `tools/bundle.js`: rebuilds `www/js/infostyling-core.js` after any change to `www/infostyling` or `www/vendor`.
- Native apps: Capacitor 9 (`android/`, `ios/`). Plugins: @capacitor/filesystem, @capacitor/share.

## Install on an Android phone

1. On the phone, turn on Developer options: Settings › About phone › tap **Build number** 7 times.
2. Settings › System › Developer options › turn on **Allow apps from unverified developers** and follow the prompts (Google adds a 24-hour wait the first time).
3. Open `InfoStyling.apk` on the phone (download it on the phone, or send it to yourself) and tap **Install anyway**.

## Install on an iPhone (needs a Mac with Xcode and a free Apple ID)

1. Unzip the app folder on the Mac and double-click **Open iPhone app in Xcode.command**. It installs Node with Homebrew if needed, prepares the app and opens it in Xcode. The first time, macOS warns that the file is not signed: open **System Settings > Privacy & Security**, scroll down, click **Open Anyway** next to its name, then enter your Mac password.
2. In Xcode, click **App** (blue icon, top left) › **Signing & Capabilities** › **Team** › **Add an Account…**, sign in with your Apple ID, then pick **(Your Name) (Personal Team)**. If Xcode says the bundle identifier is taken, change `com.zoomatech.infostyling` to something of your own, such as `com.zoomatech.infostyling.steve`.
3. Plug the iPhone into the Mac with a cable, unlock it and tap **Trust**.
4. On the iPhone: Settings › Privacy & Security › **Developer Mode** › on › Restart › after restart tap **Turn On** and enter your passcode.
5. In Xcode, pick your iPhone at the top of the window and press **Run** (▶).
6. If the iPhone says "Untrusted Developer": Settings › General › VPN & Device Management › your Apple ID › **Trust**. Then open InfoStyling.

With a free Apple ID the app stops opening after 7 days; press Run in Xcode again to renew it. A paid Apple Developer account (99 USD/year) lasts a year and allows TestFlight and the App Store.

## iPad and Mac

- **iPad**: the iPhone app is one app for iPhone and iPad. Follow the iPhone steps with the iPad plugged in.
- **Mac (Apple M1 or later)**: the same iPad app runs on the Mac. After iPhone step 2, pick **My Mac (Designed for iPad)** at the top of the Xcode window and press **Run** (▶). Intel Macs are not supported.

## Build

GitHub Actions workflow "Phone apps" builds the Android `InfoStyling.apk` and an iPhone Simulator build on every push (Actions tab › latest run › Artifacts). The iPhone build was checked with Xcode 26.6.

By hand (needs Node 24 or later, Android Studio, Xcode):

```
cd InfoStyling_Mobile
npm ci
npm run sync
npx cap open android
npx cap open ios
```
