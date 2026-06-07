# Dialga — Development & Build Guide

## Prerequisites

- Node.js v20.11.1 (current) — note: Expo SDK 56+ requires ≥20.19.4, stay on SDK 54
- Android Studio installed (for local builds)
- EAS CLI: `npm install -g eas-cli`
- Expo account: `johncalimoso` (already logged in)

---

## Running Locally (Expo Go)

```bash
cd Dialga
npm start
```

Scan the QR code with **Expo Go** on your Android phone. Hot reload works — save a file and the app updates instantly.

> The current stack (AsyncStorage, React Navigation, Google Fonts, DateTimePicker) is fully compatible with Expo Go — no native build required for development.

---

## Local Build with Android Studio

Since Android Studio is installed, you can build entirely offline:

```bash
# Step 1 — generate the native android/ folder (only needed once, or after adding native modules)
npx expo prebuild --platform android

# Step 2a — build debug + install directly on a connected phone (USB)
npx expo run:android

# Step 2b — build a release APK without a connected phone
cd android
./gradlew assembleRelease
# Output: android/app/build/outputs/apk/release/app-release.apk
```

> After `prebuild`, the `android/` folder is a standard Android Studio project. You can open it in Android Studio and use its build tools directly.

---

## Cloud Build with EAS

Builds happen on Expo's servers — no Android Studio required on the machine running the command.

### Preview build (APK — for testing / sideloading)
```bash
eas build --platform android --profile preview
```
Downloads as an `.apk`. Share the download link or install directly.

### Production build (AAB — for Play Store)
```bash
eas build --platform android --profile production
```
Outputs an `.aab` (Android App Bundle) for Google Play submission.

### Build profiles (eas.json)
```json
{
  "build": {
    "preview":    { "android": { "buildType": "apk" } },
    "production": { "android": { "buildType": "app-bundle" } }
  }
}
```

### Tracking builds
- Dashboard: https://expo.dev/accounts/johncalimoso/projects/Dialga
- EAS Project ID: `a678b623-1515-48c0-8d83-23e565db63ad`

---

## Installing an APK on Android

1. Download the `.apk` file on the phone (browser or Google Drive)
2. **Settings → Apps → Special app access → Install unknown apps** → allow your browser/files app
3. Open the APK → Install

> **After a breaking change to the data format:** uninstall the old app first, then install the new APK. This clears AsyncStorage so stale data (e.g. logs with old UTC-based date keys) doesn't mix with new local-time date keys.

---

## Gotchas

- **`expo-splash-screen` must be installed** — imported in `App.js` and listed in `app.json` plugins. If missing after a clean `npm install`, run `npx expo install expo-splash-screen`.
- **`@react-native-community/datetimepicker` must be installed** — used in `ManualLogModal.js`. Listed in `app.json` plugins. Run `npx expo install @react-native-community/datetimepicker` if missing.
- **Do not add `edgeToEdgeEnabled: true`** to `app.json` unless all screens have proper bottom inset handling — without it the system navigation bar (back/home buttons) gets covered by app content.
- **Always use local-time `fmtKey`** — never use `toISOString().split('T')[0]` for date keys. It returns UTC and will cause a 1-day shift for non-UTC timezones. See the Date Key Convention section in architecture.md.
- **AsyncStorage is schema-free** — no migration step when adding fields. Old installs get `undefined` for new fields; always handle with defaults.

---

## Adding a New Screen

1. Create `src/screens/NewScreen.js`
2. Import and add a `<Tab.Screen>` in `App.js`
3. Add the tab icon/label to `TAB_ICONS` and `TAB_LABELS` in `App.js`

## Adding a New Data Field

1. Update the data model shape in `src/db/store.js` (the mutation functions)
2. Update any relevant save call in `src/db/database.js`
3. No migration needed — AsyncStorage is schema-free; handle missing fields with defaults in the store or screen

---

## Known Limitations

| Limitation | Notes |
|---|---|
| No cloud sync | Data lives in AsyncStorage on-device only. No account, no backup. |
| Export requires share sheet | Excel/CSV export uses the OS share sheet — can't save directly to Downloads silently. |
| History capped at 50 | Only the 50 most recent sessions are shown in the History list. All records are still exported when using Export. |
| Android only | iOS builds not configured. |
