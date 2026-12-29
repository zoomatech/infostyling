# InfoStyling for iPhone and Android (0.14.0)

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

## Build

Android test app: GitHub Actions workflow "Phone apps" builds `InfoStyling.apk` on every push (Actions tab › latest run › Artifacts).

By hand (needs Node 24, Android Studio 2026.1.4+, Xcode 27+):

```
cd InfoStyling_Mobile
npm ci
npm run sync
npx cap open android
npx cap open ios
```
