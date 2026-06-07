# Dialga

A mobile time tracking app — sole purpose is to track time for your specified activity.

Named after the Pokémon that controls time.

---

## Screenshots

<table>
  <tr>
    <td align="center"><b>Today</b></td>
    <td align="center"><b>Activities</b></td>
    <td align="center"><b>New Activity</b></td>
  </tr>
  <tr>
    <td><img src="public/screenshot/1000108251.jpg" width="220"/></td>
    <td><img src="public/screenshot/1000108239.jpg" width="220"/></td>
    <td><img src="public/screenshot/1000108252.jpg" width="220"/></td>
  </tr>
  <tr>
    <td align="center"><b>Activity Detail</b></td>
    <td align="center"><b>Add Session</b></td>
    <td align="center"><b>History</b></td>
  </tr>
  <tr>
    <td><img src="public/screenshot/1000108240.jpg" width="220"/></td>
    <td><img src="public/screenshot/1000108223.jpg" width="220"/></td>
    <td><img src="public/screenshot/1000108253.jpg" width="220"/></td>
  </tr>
</table>

---

## Features

- **Clock in / Clock out** with a single toggle button
- **Custom activities** with emoji, color, and category
- **Session notes** — quick note prompt on every clock-out
- **Manual session entry** — add or edit past sessions with a native date/time picker
- **Session persistence** — active session survives app kills and restores on reopen
- **History** — weekly bar chart + 50 most recent session cards
- **Export** — CSV (all logs) or Excel (.xlsx) with one sheet per activity
- **Local time** — all dates use device local time, timezone-safe

## Tech Stack

- [Expo](https://expo.dev) SDK 54 (React Native 0.81.5)
- [@react-native-async-storage/async-storage](https://github.com/react-native-async-storage/async-storage) — local storage
- [React Navigation](https://reactnavigation.org) v7 — bottom tabs
- [SheetJS (xlsx)](https://sheetjs.com) — Excel export
- [Press Start 2P](https://fonts.google.com/specimen/Press+Start+2P) + [Nunito](https://fonts.google.com/specimen/Nunito) — fonts

---

## Getting Started

### Prerequisites
- Node.js v20.x
- [Expo Go](https://expo.dev/go) app on your Android phone
- (Optional) Android Studio for local native builds

### Run locally

```bash
npm install
npm start
```

Scan the QR code with Expo Go.

### Build APK (cloud)

```bash
eas build --platform android --profile preview
```

See [docs/building.md](docs/building.md) for full build instructions.

---

## Project Structure

```
src/
├── db/          # AsyncStorage layer + React Context store
├── screens/     # TodayScreen, ActivitiesScreen, HistoryScreen
├── components/  # Toast, ManualLogModal
├── utils/       # CSV + Excel export helpers
└── theme/       # Color palette
docs/
├── overview.md     # Full feature list
├── architecture.md # Tech stack, data model, state flow
└── building.md     # Dev setup, build commands, gotchas
```

---

## License

MIT
