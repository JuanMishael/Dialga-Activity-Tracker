# Dialga — Architecture

## Tech Stack

| Layer | Choice | Why |
|---|---|---|
| Framework | Expo SDK 54 (React Native 0.81.5) | Matches existing MarketPulse project; compatible with Node 20.11.1 |
| Storage | `@react-native-async-storage/async-storage` | Works in Expo Go without a native build; SQLite (expo-sqlite v15) requires a dev build |
| Navigation | React Navigation v7 — Bottom Tabs | Standard, lightweight |
| Fonts | `@expo-google-fonts/press-start-2p` + `@expo-google-fonts/nunito` | Pixel aesthetic for labels/stats; Nunito for readable body text |
| Date/Time Picker | `@react-native-community/datetimepicker` | Native Android clock/calendar dialogs for manual session entry — no text input needed |
| Export | `xlsx` (SheetJS) + `expo-file-system` + `expo-sharing` | Multi-sheet Excel with timestamped filenames; CSV fallback |
| Safe Area | `react-native-safe-area-context` | Dynamic top padding per screen header for notch/dynamic island |
| Splash Screen | `expo-splash-screen` | Holds splash until fonts + AsyncStorage are loaded, preventing the default Expo UI flash |

---

## Folder Structure

```
Dialga/
├── App.js                        # Root: fonts, SafeAreaProvider, StoreProvider, Tab navigator
├── app.json                      # Expo config (package name, icons, plugins, EAS project ID)
├── eas.json                      # EAS build profiles (preview → APK, production → AAB)
├── assets/
│   ├── icon.png                  # App icon (1024x1024, Dialga)
│   ├── header-logo.png           # Small logo shown in Today screen header (48px)
│   ├── android-icon-foreground.png  # Adaptive icon foreground (512px)
│   └── splash-icon.png
├── public/icons/                 # Original Dialga icon source files (various sizes)
├── src/
│   ├── theme/
│   │   └── colors.js             # C.* color constants (dark Pokémon palette)
│   ├── db/
│   │   ├── database.js           # AsyncStorage read/write (activities, logs, active session)
│   │   └── store.js              # React Context — global state + all mutation functions
│   ├── screens/
│   │   ├── TodayScreen.js        # Clock in/out, activity picker, session log, midnight reset
│   │   ├── ActivitiesScreen.js   # Activity management, multi-select, detail + manual log modal
│   │   └── HistoryScreen.js      # Weekly chart, 50 recent session cards, CSV export
│   ├── components/
│   │   ├── Toast.js              # Animated bottom notification
│   │   └── ManualLogModal.js     # Native date/time picker form for adding or editing sessions
│   └── utils/
│       └── exportCsv.js          # exportActivityLog() CSV + exportExcelMultiSheet() XLSX
└── docs/                         # This folder
```

---

## Data Model

Stored as JSON in AsyncStorage under three keys: `dialga_activities`, `dialga_logs`, and `dialga_active_session`.

### Activity
```js
{
  id: 'act_1234567890',     // 'act_' + Date.now()
  name: 'PDR-RND',
  emoji: '💻',
  color: '#4fc3f7',
  category: 'Work',
  created_at: 1234567890    // Unix ms
}
```

### Log
```js
{
  id: 'log_1234567890',     // 'log_' + Date.now()
  act_id: 'act_1234567890',
  date: '2026-06-07',       // YYYY-MM-DD in LOCAL time (not UTC)
  date_label: 'Sat, Jun 7, 2026',  // device locale string (for display)
  time_in: '09:00 AM',
  time_out: '11:30 AM',
  hours: 2.5,               // decimal hours, rounded to 2dp
  note: 'finished API spec',
  created_at: 1234567890
}
```

> **Important:** `date` uses local time (`getFullYear/getMonth/getDate`), not UTC (`toISOString`). Using UTC caused a 1-day shift for UTC+8 users — Saturday sessions appeared on Sunday in the bar chart.

### Active Session (ephemeral — cleared on clock-out)
```js
{
  actId: 'act_1234567890',
  clockInTime: 1234567890   // Unix ms — elapsed is always Date.now() - clockInTime
}
```
Written on clock-in, deleted on clock-out. If the app is killed and reopened, this key is read on mount and the session is restored. No background task, no battery drain.

---

## State Flow

```
AsyncStorage (persisted)
       ↓ load on mount
   StoreContext
  (activities, logs, activeSession)
       ↓ read
  Screen components
       ↓ user action
  Store mutation fn  →  updates React state  →  saves full array to AsyncStorage
```

All mutations are optimistic — state updates immediately, AsyncStorage write follows in the same synchronous call. No loading states needed for mutations.

**Store mutation functions:**
| Function | Description |
|---|---|
| `addActivity(a)` | Appends to activities array |
| `editActivity(a)` | Replaces matching activity by id |
| `removeActivity(id)` | Removes activity + all its logs |
| `addLog(l)` | Prepends to logs array |
| `editLog(id, updates)` | Merges updates into matching log |
| `deleteLog(id)` | Removes a single log entry |
| `startSession(actId, clockInTime)` | Persists active session to AsyncStorage |
| `endSession()` | Clears active session from AsyncStorage |

**Session restore flow:**
```
App opens → StoreContext loads activeSession from AsyncStorage
         → TodayScreen sees activeSession + matching activity
         → restores clockedIn = true, clockInTime = stored timestamp
         → timer shows correct elapsed (Date.now() - clockInTime)
         → no background task, no battery drain
```

**Midnight reset flow:**
```
1-second interval in TodayScreen → computes fmtKey(now) on each tick
→ if date changed → setTodayKey(newKey)
→ todayLogs filter re-runs → log list and stats clear automatically
```

---

## Date Key Convention

All date keys are `YYYY-MM-DD` in **local time**:

```js
function fmtKey(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
```

This is used consistently in TodayScreen, HistoryScreen, ManualLogModal, and exportCsv. Do not use `toISOString().split('T')[0]` for date keys — that's UTC and will shift dates for users in non-UTC timezones.

---

## Color Palette (`src/theme/colors.js`)

| Token | Hex | Usage |
|---|---|---|
| `C.bg` | `#1a1c2c` | Screen background |
| `C.surface` | `#16213e` | Cards, inputs |
| `C.surface2` | `#0f3460` | Secondary surfaces |
| `C.yellow` | `#f7d51d` | Primary accent, active state |
| `C.yellowDark` | `#b8990a` | Button shadow |
| `C.green` | `#69d14f` | Active/running state |
| `C.red` | `#e74c3c` | Destructive actions |
| `C.purple` | `#b39ddb` | History bar chart |
| `C.text` | `#f0f0ee` | Primary text |
| `C.text2` | `#a0a8b8` | Secondary text |
| `C.text3` | `#555f78` | Placeholder / disabled |
| `C.border` | `rgba(247,213,29,0.15)` | Subtle borders |
| `C.border2` | `rgba(247,213,29,0.3)` | Prominent borders |

---

## Typography

| Font | Family key | Usage |
|---|---|---|
| Press Start 2P | `PressStart2P` | App titles, section labels, stat values, buttons |
| Nunito | `Nunito` | Body text, names, descriptions, notes |

Pixel font sizes are kept small (6–11px) intentionally — stylistic choice. `numberOfLines={1}` is set on all pixel font text to prevent wrapping.
