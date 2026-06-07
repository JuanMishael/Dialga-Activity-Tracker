# Dialga — Overview

Named after the Pokémon that controls time, **Dialga** is a personal activity time tracker for Android. Clock into any activity, log sessions with notes, review your history, and export records to Excel or CSV.

---

## Features

### Today Tab
- **Single toggle button** — one button alternates between CLOCK IN and CLOCK OUT
- **Live session timer** — shows elapsed HH:MM:SS while clocked in
- **Session persistence** — closing or killing the app does not lose an active session; it is restored automatically on reopen with the correct elapsed time and a "session restored" toast
- **Currently tracking badge** — green badge below the timer showing the active activity (emoji + name + category) while a session is running
- **Activity dropdown with search** — type to filter by name or category; checkmark on the selected item; clock-in button dims if no activity is selected
- **Clock-out note modal** — pressing CLOCK OUT opens a centered floating prompt for a quick note; CANCEL aborts the clock-out (session keeps running); modal floats above the keyboard
- **Today's log** — lists all sessions for the current day with time range, note, and duration in `Xh Ym` format
- **Stats strip** — shows today's total time and session count
- **Auto midnight reset** — today's log and stats reset automatically at local midnight without restarting the app
- **Overnight sessions** — if you clock in one day and clock out the next, the session is attributed to the clock-in date

### Activities Tab
- **Add / edit / delete** activity types — name, emoji icon, color, category (Work / School / Volunteer / Health / Creative / Personal / Sports / Other)
- **Activity detail modal** — tap a card to see total hours, session count, days active, avg per session, and recent sessions
- **Manual session entry** — in the detail modal, tap **+ ADD** to log a past session using a native date picker + time picker; no typing required
- **Edit / delete individual sessions** — each session row in the detail modal has ✏️ (edit times/note) and 🗑 (delete with confirm) buttons
- **Long-press multi-select** — long-press any card to enter selection mode; tap more to add; ✕ in header to exit
- **Bulk delete** — delete selected activities and all their logs (confirmation alert showing count)
- **Bulk Excel export** — exports selected activities as a `.xlsx` file with one sheet per activity, a TOTAL row, and a timestamped filename (e.g. `dialga_export_2026-06-07_14-30.xlsx`)

### History Tab
- **All-time total pill** — header shows the cumulative total across all logged sessions
- **Weekly bar chart** — current week with today in yellow, past days in purple; hour labels above each bar; navigate back week by week
- **Recent sessions list** — 50 most recent individual session cards, each showing activity name (in its color), date, time in → out, duration, and note
- **Export to CSV** — all logs exported as a flat CSV with a timestamped filename (e.g. `dialga_log_2026-06-07_14-30.csv`)

---

## Time & Locale
All date keys, timestamps, and display values use the **device's local time** — no hardcoded region, no UTC shift. Works correctly for any timezone including cross-timezone use (e.g. PH + US).

---

## Categories
`Work` · `School` · `Volunteer` · `Health` · `Creative` · `Personal` · `Sports` · `Other`
