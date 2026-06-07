import React, { useState, useMemo, useEffect, useRef } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { exportActivityLog } from '../utils/exportCsv';
import { C } from '../theme/colors';
import { useStore } from '../db/store';
import Toast from '../components/Toast';

function fmtKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function fmtShort(d) {
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}
function fmtHoursMin(hrs) {
  const totalMin = Math.round(hrs * 60);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const LOG_LIMIT = 50;

export default function HistoryScreen() {
  const insets = useSafeAreaInsets();
  const { logs, getAct } = useStore();
  const [weekOffset, setWeekOffset] = useState(0);
  const [toast, setToast] = useState({ msg: '', visible: false });
  const toastTimer = useRef(null);

  const showToast = (msg) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ msg, visible: true });
    toastTimer.current = setTimeout(() => setToast(t => ({ ...t, visible: false })), 2800);
  };

  useEffect(() => {
    return () => { if (toastTimer.current) clearTimeout(toastTimer.current); };
  }, []);

  const { dayTotals, weekRange, weekTotal, maxH } = useMemo(() => {
    const now = new Date();
    const mon = new Date(now);
    const dow = mon.getDay() || 7;
    mon.setDate(mon.getDate() - dow + 1 + weekOffset * 7);
    mon.setHours(0, 0, 0, 0);
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(mon);
      d.setDate(d.getDate() + i);
      return d;
    });
    const dayTotals = days.map(d => {
      const k = fmtKey(d);
      const t = logs.filter(l => l.date === k).reduce((s, l) => s + l.hours, 0);
      return { d, k, t };
    });
    const weekRange = `${fmtShort(days[0])} – ${fmtShort(days[6])}`;
    const weekTotal = dayTotals.reduce((s, x) => s + x.t, 0);
    const maxH = Math.max(...dayTotals.map(x => x.t), 0.5);
    return { dayTotals, weekRange, weekTotal, maxH };
  }, [weekOffset, logs]);

  const todayKey = fmtKey(new Date());

  // 50 most recent individual logs
  const recentLogs = useMemo(() => logs.slice(0, LOG_LIMIT), [logs]);

  // Total stats
  const totalAllTime = useMemo(() => logs.reduce((s, l) => s + l.hours, 0), [logs]);

  const handleExportCSV = async () => {
    if (!logs.length) { showToast('no records to export!'); return; }
    try {
      const count = await exportActivityLog(logs, getAct);
      showToast(`exported ${count} records!`);
    } catch (e) {
      showToast('export failed — try again');
    }
  };

  return (
    <View style={s.root}>
      <View style={[s.header, { paddingTop: insets.top + 14 }]}>
        <View style={{ flex: 1 }}>
          <Text style={s.appTitle} numberOfLines={1}>HISTORY</Text>
          <Text style={s.headerSub} numberOfLines={1}>your records</Text>
        </View>
        {/* All-time summary pill */}
        {logs.length > 0 && (
          <View style={s.totalPill}>
            <Text style={s.totalPillVal} numberOfLines={1}>{fmtHoursMin(totalAllTime)}</Text>
            <Text style={s.totalPillLbl} numberOfLines={1}>all time</Text>
          </View>
        )}
      </View>

      <ScrollView contentContainerStyle={s.scroll}>
        {/* Week nav */}
        <View style={s.weekCtrl}>
          <View style={s.weekNav}>
            <TouchableOpacity style={s.wbtn} onPress={() => setWeekOffset(o => o - 1)}>
              <Text style={s.wbtnTxt}>‹</Text>
            </TouchableOpacity>
            <Text style={s.weekLbl} numberOfLines={1}>{weekRange}</Text>
            <TouchableOpacity
              style={s.wbtn}
              onPress={() => setWeekOffset(o => Math.min(o + 1, 0))}
              disabled={weekOffset >= 0}
            >
              <Text style={[s.wbtnTxt, weekOffset >= 0 && { opacity: 0.3 }]}>›</Text>
            </TouchableOpacity>
          </View>
          <Text style={s.weekTotal} numberOfLines={1}>{fmtHoursMin(weekTotal)} this week</Text>
        </View>

        {/* Bar chart */}
        <View style={s.barsWrap}>
          {dayTotals.map((x, i) => {
            const pct = Math.max((x.t / maxH) * 72, x.t > 0 ? 4 : 3);
            const isToday = x.k === todayKey;
            return (
              <View key={i} style={s.barCol}>
                {x.t > 0 && (
                  <Text style={[s.barVal, isToday && { color: C.yellow }]} numberOfLines={1}>
                    {fmtHoursMin(x.t)}
                  </Text>
                )}
                <View style={[s.bar, isToday ? s.barToday : x.t > 0 ? s.barHas : null, { height: pct }]} />
                <Text style={[s.barDLbl, isToday && s.barDLblToday]} numberOfLines={1}>{DAY_LETTERS[i]}</Text>
              </View>
            );
          })}
        </View>

        {/* Recent sessions */}
        <View style={s.sectionRow}>
          <Text style={s.sectionLbl} numberOfLines={1}>RECENT SESSIONS</Text>
          <Text style={s.sectionSub} numberOfLines={1}>
            {logs.length > LOG_LIMIT ? `last ${LOG_LIMIT} of ${logs.length}` : `${logs.length} total`}
          </Text>
        </View>

        {!logs.length ? (
          <Text style={s.empty}>NO RECORDS YET{'\n'}CLOCK IN TO START!</Text>
        ) : (
          recentLogs.map(l => {
            const a = getAct(l.act_id) || { emoji: '?', name: 'Unknown', color: '#888', category: '' };
            return (
              <View key={l.id} style={s.logCard}>
                {/* Left: activity icon */}
                <View style={[s.logIcon, { backgroundColor: a.color + '22' }]}>
                  <Text style={{ fontSize: 18 }}>{a.emoji}</Text>
                </View>

                {/* Center: info */}
                <View style={s.logBody}>
                  <Text style={[s.logActName, { color: a.color }]} numberOfLines={1}>{a.name}</Text>
                  <Text style={s.logDate} numberOfLines={1}>{l.date_label}</Text>
                  <Text style={s.logTime} numberOfLines={1}>{l.time_in} – {l.time_out}</Text>
                  {l.note ? <Text style={s.logNote} numberOfLines={1}>💬 {l.note}</Text> : null}
                </View>

                {/* Right: duration */}
                <View style={s.logDur}>
                  <Text style={s.logDurVal} numberOfLines={1}>{fmtHoursMin(l.hours)}</Text>
                  <Text style={s.logDurLbl} numberOfLines={1}>{a.category}</Text>
                </View>
              </View>
            );
          })
        )}

        {/* Export */}
        <TouchableOpacity style={s.exportBtn} onPress={handleExportCSV} activeOpacity={0.8}>
          <Text style={s.exportTxt}>⬇  EXPORT ALL AS CSV</Text>
        </TouchableOpacity>
        <View style={{ height: 20 }} />
      </ScrollView>

      <Toast message={toast.msg} visible={toast.visible} />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  header: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 20, paddingBottom: 14,
    borderBottomWidth: 2, borderBottomColor: C.border,
  },
  appTitle: { fontFamily: 'PressStart2P', fontSize: 9, color: C.yellow, letterSpacing: 1 },
  headerSub: { fontFamily: 'Nunito', fontSize: 12, color: C.text2, marginTop: 5 },
  totalPill: {
    backgroundColor: C.yellowDim, borderWidth: 2, borderColor: C.border2,
    borderRadius: 12, paddingHorizontal: 12, paddingVertical: 6, alignItems: 'center',
  },
  totalPillVal: { fontFamily: 'PressStart2P', fontSize: 9, color: C.yellow },
  totalPillLbl: { fontFamily: 'Nunito', fontSize: 10, color: C.text2, marginTop: 2 },

  scroll: { paddingBottom: 80 },

  weekCtrl: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 14,
  },
  weekNav: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  wbtn: {
    backgroundColor: C.surface, borderWidth: 2, borderColor: C.border,
    width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center',
  },
  wbtnTxt: { color: C.yellow, fontSize: 18, lineHeight: 22 },
  weekLbl: { fontFamily: 'PressStart2P', fontSize: 6, color: C.text2 },
  weekTotal: { fontFamily: 'Nunito', fontWeight: '700', fontSize: 13, color: C.yellow },

  barsWrap: {
    flexDirection: 'row', alignItems: 'flex-end', gap: 6,
    height: 110, paddingHorizontal: 16, marginBottom: 18,
  },
  barCol: { flex: 1, alignItems: 'center', gap: 3, height: '100%', justifyContent: 'flex-end' },
  barVal: { fontFamily: 'Nunito', fontSize: 9, color: C.text3, textAlign: 'center' },
  bar: { width: '100%', borderRadius: 4, minHeight: 3, backgroundColor: C.surface2 },
  barHas: { backgroundColor: C.purple, opacity: 0.85 },
  barToday: { backgroundColor: C.yellow },
  barDLbl: { fontFamily: 'PressStart2P', fontSize: 6, color: C.text3 },
  barDLblToday: { color: C.yellow },

  sectionRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, marginBottom: 10,
  },
  sectionLbl: { fontFamily: 'PressStart2P', fontSize: 7, color: C.text2, letterSpacing: 1 },
  sectionSub: { fontFamily: 'Nunito', fontSize: 11, color: C.text3 },

  empty: {
    textAlign: 'center', paddingVertical: 28,
    color: C.text3, fontFamily: 'PressStart2P', fontSize: 7, lineHeight: 18,
  },

  logCard: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: C.surface, borderWidth: 2, borderColor: C.border,
    borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12,
    marginHorizontal: 16, marginBottom: 8,
  },
  logIcon: {
    width: 44, height: 44, borderRadius: 22,
    alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  logBody: { flex: 1, minWidth: 0 },
  logActName: { fontFamily: 'Nunito', fontWeight: '800', fontSize: 15 },
  logDate: { fontFamily: 'Nunito', fontSize: 12, color: C.text2, marginTop: 1 },
  logTime: { fontFamily: 'Nunito', fontSize: 12, color: C.text3, marginTop: 1 },
  logNote: { fontFamily: 'Nunito', fontSize: 11, color: C.text2, marginTop: 2, fontStyle: 'italic' },
  logDur: { alignItems: 'flex-end', flexShrink: 0 },
  logDurVal: { fontFamily: 'PressStart2P', fontSize: 10, color: C.yellow },
  logDurLbl: { fontFamily: 'Nunito', fontSize: 10, color: C.text3, marginTop: 3 },

  exportBtn: {
    marginHorizontal: 16, marginTop: 14,
    backgroundColor: C.surface2, borderWidth: 2, borderColor: C.border2,
    borderBottomWidth: 4, borderBottomColor: 'rgba(0,0,0,0.3)',
    borderRadius: 12, paddingVertical: 16, alignItems: 'center',
  },
  exportTxt: { fontFamily: 'PressStart2P', fontSize: 7, color: C.yellow, letterSpacing: 0.5 },
});
