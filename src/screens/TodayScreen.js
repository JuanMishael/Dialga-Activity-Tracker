import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, TextInput,
  StyleSheet, Modal, Image, KeyboardAvoidingView, Platform, TouchableWithoutFeedback, Keyboard,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C } from '../theme/colors';
import { useStore } from '../db/store';
import Toast from '../components/Toast';

// Use device locale for all formatting
function fmtTime(ts) {
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
}
function fmtDate(ts) {
  return new Date(ts).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}
function fmtKey(ts) {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function elapsed(a, b) {
  return Math.round((b - a) / 36000) / 100;
}
function pad(n) { return String(n).padStart(2, '0'); }
function fmtHoursMin(hrs) {
  const totalMin = Math.round(hrs * 60);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export default function TodayScreen() {
  const insets = useSafeAreaInsets();
  const { activities, logs, activeSession, getAct, addLog, startSession, endSession } = useStore();

  const [clock, setClock] = useState('--:--');
  const [clockedIn, setClockedIn] = useState(false);
  const clockInTime = useRef(null);
  const [sessionLabel, setSessionLabel] = useState('tap the button to start');
  const [selectedAct, setSelectedAct] = useState(null);
  const [dropOpen, setDropOpen] = useState(false);
  const [actSearch, setActSearch] = useState('');

  // Tracks today's date key — updates at midnight so the log list resets automatically
  const [todayKey, setTodayKey] = useState(fmtKey(Date.now()));

  // Quick note modal (shown on clock-out)
  const [noteModalVisible, setNoteModalVisible] = useState(false);
  const [pendingNote, setPendingNote] = useState('');

  const [toast, setToast] = useState({ msg: '', visible: false });
  const toastTimer = useRef(null);

  const showToast = useCallback((msg) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ msg, visible: true });
    toastTimer.current = setTimeout(() => setToast(t => ({ ...t, visible: false })), 2800);
  }, []);

  useEffect(() => {
    return () => { if (toastTimer.current) clearTimeout(toastTimer.current); };
  }, []);

  // Restore session after app kill — runs once when store finishes loading
  const sessionRestored = useRef(false);
  useEffect(() => {
    if (sessionRestored.current || !activeSession || !activities.length) return;
    sessionRestored.current = true;
    const act = activities.find(a => a.id === activeSession.actId);
    if (!act) {
      endSession();
      return;
    }
    setSelectedAct(act);
    clockInTime.current = activeSession.clockInTime;
    setClockedIn(true);
    showToast('session restored — still tracking ' + act.name);
  }, [activeSession, activities, endSession, showToast]);

  useEffect(() => {
    const iv = setInterval(() => {
      const now = new Date();
      setClock(`${pad(now.getHours())}:${pad(now.getMinutes())}`);
      // Auto-reset today's log list at midnight
      const newKey = fmtKey(now.getTime());
      setTodayKey(prev => (prev !== newKey ? newKey : prev));
      if (clockedIn && clockInTime.current) {
        const diff = Date.now() - clockInTime.current;
        const hh = Math.floor(diff / 3600000);
        const mm = Math.floor((diff % 3600000) / 60000);
        const ss = Math.floor((diff % 60000) / 1000);
        setSessionLabel(`${pad(hh)}:${pad(mm)}:${pad(ss)}`);
      }
    }, 1000);
    return () => clearInterval(iv);
  }, [clockedIn]);

  // Cancel session if selected activity gets deleted while clocked in
  useEffect(() => {
    if (!selectedAct) return;
    if (!activities.find(a => a.id === selectedAct.id)) {
      setSelectedAct(null);
      if (clockedIn) {
        clockInTime.current = null;
        setClockedIn(false);
        setSessionLabel('tap the button to start');
        showToast('activity was deleted — session cancelled');
      }
    }
  }, [activities, selectedAct, clockedIn, showToast]);

  const handleClockIn = async () => {
    if (!selectedAct) {
      showToast('select an activity first!');
      return;
    }
    const now = Date.now();
    clockInTime.current = now;
    setClockedIn(true);
    await startSession(selectedAct.id, now);
    showToast('clocked in at ' + fmtTime(now));
  };

  const promptClockOut = () => {
    setPendingNote('');
    setNoteModalVisible(true);
  };

  const confirmClockOut = async () => {
    const now = Date.now();
    const hrs = elapsed(clockInTime.current, now);
    // Attribute session to the clock-IN date so overnight sessions don't
    // spill into the next day's log
    const clockInDate = fmtKey(clockInTime.current);
    const l = {
      id: 'log_' + now,
      act_id: selectedAct.id,
      date: clockInDate,
      date_label: fmtDate(clockInTime.current),
      time_in: fmtTime(clockInTime.current),
      time_out: fmtTime(now),
      hours: hrs,
      note: pendingNote.trim(),
      created_at: now,
    };
    try {
      await addLog(l);
      await endSession();
      clockInTime.current = null;
      setClockedIn(false);
      setSessionLabel('tap the button to start');
      setNoteModalVisible(false);
      showToast('logged ' + fmtHoursMin(hrs) + ' — nice work!');
    } catch (e) {
      showToast('error saving — try again');
    }
  };

  const cancelClockOut = () => setNoteModalVisible(false);

  const todayLogs = logs.filter(l => l.date === todayKey);
  const totalHrs = todayLogs.reduce((s, l) => s + l.hours, 0);

  const filteredActivities = actSearch.trim()
    ? activities.filter(a => a.name.toLowerCase().includes(actSearch.toLowerCase()) || a.category.toLowerCase().includes(actSearch.toLowerCase()))
    : activities;

  const noActivitySelected = !selectedAct;

  return (
    <View style={s.root}>
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">

        {/* Header */}
        <View style={[s.header, { paddingTop: insets.top + 14 }]}>
          <View>
            <Text style={s.appTitle} numberOfLines={1}>DIALGA</Text>
            <Text style={s.headerDate} numberOfLines={1}>{fmtDate(Date.now())}</Text>
          </View>
          <Image
            source={require('../../assets/header-logo.png')}
            style={s.headerLogo}
            resizeMode="contain"
          />
        </View>

        {/* Clock card */}
        <View style={s.clockCard}>
          <View style={s.clockTop}>
            <Text style={s.clockLbl} numberOfLines={1}>TIME TRACKER</Text>
            <View style={s.statusPill}>
              <View style={[s.dot, clockedIn ? s.dotActive : s.dotIdle]} />
              <Text style={[s.statusTxt, { color: clockedIn ? C.green : C.text2 }]} numberOfLines={1}>
                {clockedIn ? 'ACTIVE' : 'IDLE'}
              </Text>
            </View>
          </View>
          <Text style={s.timeBig} numberOfLines={1}>{clock}</Text>
          <Text style={[s.sessionTimer, clockedIn && { color: C.green }]} numberOfLines={1}>
            {clockedIn ? `session: ${sessionLabel}` : sessionLabel}
          </Text>

          {/* Currently tracking label */}
          {clockedIn && selectedAct && (
            <View style={s.trackingBadge}>
              <Text style={s.trackingEmoji}>{selectedAct.emoji}</Text>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={s.trackingName} numberOfLines={1}>{selectedAct.name}</Text>
                <Text style={s.trackingCat} numberOfLines={1}>{selectedAct.category}</Text>
              </View>
              <View style={s.trackingDot} />
            </View>
          )}

          {/* Single toggle button — dims when no activity selected and idle */}
          <TouchableOpacity
            style={[
              s.toggleBtn,
              clockedIn ? s.toggleBtnOut : s.toggleBtnIn,
              (!clockedIn && noActivitySelected) && s.toggleBtnDim,
            ]}
            onPress={clockedIn ? promptClockOut : handleClockIn}
            activeOpacity={0.85}
          >
            <Text style={[s.toggleBtnTxt, clockedIn ? s.toggleBtnTxtOut : s.toggleBtnTxtIn]} numberOfLines={1}>
              {clockedIn ? '■  CLOCK OUT' : '▶  CLOCK IN'}
            </Text>
          </TouchableOpacity>

          {/* Hint when no activity is selected */}
          {!clockedIn && noActivitySelected && (
            <Text style={s.selectHint} numberOfLines={1}>↓ pick an activity below first</Text>
          )}
        </View>

        {/* Activity selector */}
        <Text style={s.sectionLbl} numberOfLines={1}>ACTIVITY</Text>
        <View style={s.actPick}>
          <TouchableOpacity
            style={[s.selectedAct, dropOpen && s.selectedActOpen]}
            onPress={() => { setDropOpen(o => !o); setActSearch(''); }}
            activeOpacity={0.8}
          >
            <View style={[s.actIconWrap, { backgroundColor: selectedAct ? selectedAct.color + '22' : C.yellowDim }]}>
              <Text style={s.actIconTxt}>{selectedAct ? selectedAct.emoji : '⚡'}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[s.actName, { color: selectedAct ? selectedAct.color : C.text2 }]} numberOfLines={1}>
                {selectedAct ? selectedAct.name : 'Select activity...'}
              </Text>
              <Text style={[s.actType, { color: selectedAct ? selectedAct.color + 'cc' : C.text3 }]} numberOfLines={1}>
                {selectedAct ? selectedAct.category : 'tap to choose'}
              </Text>
            </View>
            <Text style={{ color: C.text2, fontSize: 18 }}>{dropOpen ? '›' : '›'}</Text>
          </TouchableOpacity>

          {dropOpen && (
            <View style={s.dropdown}>
              {/* Search box */}
              <View style={s.searchBox}>
                <Text style={s.searchIcon}>🔍</Text>
                <TextInput
                  style={s.searchInput}
                  value={actSearch}
                  onChangeText={setActSearch}
                  placeholder="search activities..."
                  placeholderTextColor={C.text3}
                  autoFocus={false}
                  returnKeyType="done"
                />
                {actSearch.length > 0 && (
                  <TouchableOpacity onPress={() => setActSearch('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                    <Text style={{ color: C.text3, fontSize: 16 }}>✕</Text>
                  </TouchableOpacity>
                )}
              </View>

              {!activities.length ? (
                <Text style={s.emptyDrop}>NO ACTIVITIES YET{'\n'}GO TO ACTS TAB</Text>
              ) : filteredActivities.length === 0 ? (
                <Text style={s.emptyDrop}>NO MATCH FOUND</Text>
              ) : (
                filteredActivities.map((a, idx) => (
                  <TouchableOpacity
                    key={a.id}
                    style={[s.dropOption, idx === filteredActivities.length - 1 && { borderBottomWidth: 0 }]}
                    onPress={() => { setSelectedAct(a); setDropOpen(false); setActSearch(''); }}
                    activeOpacity={0.7}
                  >
                    <View style={[s.dropOptIcon, { backgroundColor: a.color + '22' }]}>
                      <Text style={{ fontSize: 15 }}>{a.emoji}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[s.dropOptName, { color: a.color }]} numberOfLines={1}>{a.name}</Text>
                      <Text style={s.dropOptType} numberOfLines={1}>{a.category}</Text>
                    </View>
                    {selectedAct?.id === a.id && <Text style={{ color: C.yellow, fontSize: 16 }}>✓</Text>}
                  </TouchableOpacity>
                ))
              )}
            </View>
          )}
        </View>

        {/* Stats */}
        <View style={s.statStrip}>
          <View style={s.statBox}>
            <Text style={s.statVal} numberOfLines={1}>{fmtHoursMin(totalHrs)}</Text>
            <Text style={s.statLbl} numberOfLines={1}>today's time</Text>
          </View>
          <View style={s.statBox}>
            <Text style={s.statVal} numberOfLines={1}>{todayLogs.length}</Text>
            <Text style={s.statLbl} numberOfLines={1}>sessions today</Text>
          </View>
        </View>

        {/* Today's log */}
        <Text style={s.sectionLbl} numberOfLines={1}>TODAY'S LOG</Text>
        {!todayLogs.length ? (
          <Text style={s.empty}>NO ENTRIES YET{'\n'}CLOCK IN TO START!</Text>
        ) : (
          todayLogs.map(l => {
            const a = getAct(l.act_id) || { emoji: '?', name: 'Unknown', color: '#888', category: '' };
            return (
              <View key={l.id} style={s.logItem}>
                <View style={[s.logIcon, { backgroundColor: a.color + '22' }]}>
                  <Text style={{ fontSize: 16 }}>{a.emoji}</Text>
                </View>
                <View style={s.logBody}>
                  <Text style={[s.logName, { color: a.color }]} numberOfLines={1}>{a.name}</Text>
                  <Text style={s.logMeta} numberOfLines={1}>{l.time_in} – {l.time_out}{l.note ? ' · ' + l.note : ''}</Text>
                </View>
                <Text style={s.logHrs} numberOfLines={1}>{fmtHoursMin(l.hours)}</Text>
              </View>
            );
          })
        )}

        <View style={{ height: 20 }} />
      </ScrollView>

      {/* Quick note modal (shown on clock-out) */}
      <Modal visible={noteModalVisible} transparent animationType="fade" onRequestClose={cancelClockOut}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
            <View style={s.overlay}>
              <TouchableWithoutFeedback>
                <View style={s.modal}>
                  <Text style={s.modalTitle}>QUICK NOTE</Text>
                  <Text style={s.modalSubtitle}>Add a note before saving your session</Text>
                  <TextInput
                    style={s.noteInput}
                    value={pendingNote}
                    onChangeText={setPendingNote}
                    placeholder="What did you work on? (optional)"
                    placeholderTextColor={C.text3}
                    multiline
                    maxLength={150}
                    autoFocus
                  />
                  <View style={s.modalBtns}>
                    <TouchableOpacity style={[s.mbtn, s.mbtnCancel]} onPress={cancelClockOut}>
                      <Text style={s.mbtnCancelTxt} numberOfLines={1}>CANCEL</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[s.mbtn, s.mbtnSave]} onPress={confirmClockOut}>
                      <Text style={s.mbtnSaveTxt} numberOfLines={1}>SAVE ✓</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </TouchableWithoutFeedback>
            </View>
          </TouchableWithoutFeedback>
        </KeyboardAvoidingView>
      </Modal>

      <Toast message={toast.msg} visible={toast.visible} />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  scroll: { paddingBottom: 80 },

  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingBottom: 14,
    borderBottomWidth: 2, borderBottomColor: C.border,
  },
  appTitle: { fontFamily: 'PressStart2P', fontSize: 11, color: C.yellow, letterSpacing: 1 },
  headerDate: { fontFamily: 'Nunito', fontSize: 12, color: C.text2, marginTop: 5 },
  headerLogo: { width: 38, height: 38 },

  clockCard: {
    marginHorizontal: 16, marginTop: 16, marginBottom: 14,
    backgroundColor: C.surface, borderWidth: 2, borderColor: C.border2,
    borderRadius: 16, padding: 20,
  },
  clockTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  clockLbl: { fontFamily: 'PressStart2P', fontSize: 7, color: C.text2, letterSpacing: 1, flex: 1, marginRight: 8 },
  statusPill: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: 'rgba(0,0,0,0.3)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20,
  },
  dot: { width: 7, height: 7, borderRadius: 4, flexShrink: 0 },
  dotIdle: { backgroundColor: C.text3 },
  dotActive: { backgroundColor: C.green },
  statusTxt: { fontFamily: 'PressStart2P', fontSize: 6 },
  timeBig: { fontFamily: 'PressStart2P', fontSize: 30, color: C.yellow, letterSpacing: 2, marginBottom: 6 },
  sessionTimer: { fontFamily: 'PressStart2P', fontSize: 8, color: C.text2, marginBottom: 20, minHeight: 18 },

  toggleBtn: { paddingVertical: 14, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  toggleBtnIn: { backgroundColor: C.yellow, borderBottomWidth: 4, borderBottomColor: C.yellowDark },
  toggleBtnOut: {
    backgroundColor: C.surface2, borderWidth: 2, borderColor: 'rgba(231,76,60,0.5)',
    borderBottomWidth: 4, borderBottomColor: 'rgba(0,0,0,0.3)',
  },
  toggleBtnDim: { opacity: 0.45 },
  toggleBtnTxt: { fontFamily: 'PressStart2P', fontSize: 9, letterSpacing: 1 },
  toggleBtnTxtIn: { color: '#1a1c2c' },
  toggleBtnTxtOut: { color: C.red },
  trackingBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: 'rgba(105,209,79,0.08)', borderWidth: 1, borderColor: 'rgba(105,209,79,0.3)',
    borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, marginBottom: 16,
  },
  trackingEmoji: { fontSize: 18, flexShrink: 0 },
  trackingName: { fontFamily: 'Nunito', fontWeight: '700', fontSize: 13, color: C.green },
  trackingCat: { fontFamily: 'Nunito', fontSize: 11, color: C.text2 },
  trackingDot: {
    width: 8, height: 8, borderRadius: 4, backgroundColor: C.green,
    flexShrink: 0,
  },

  selectHint: {
    fontFamily: 'Nunito', fontSize: 12, color: C.text3,
    textAlign: 'center', marginTop: 8, fontStyle: 'italic',
  },

  sectionLbl: {
    fontFamily: 'PressStart2P', fontSize: 7, color: C.text2, letterSpacing: 1,
    paddingHorizontal: 20, marginBottom: 10,
  },
  actPick: { paddingHorizontal: 16, paddingBottom: 14 },
  selectedAct: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: C.surface, borderWidth: 2, borderColor: C.border2,
    borderRadius: 14, paddingHorizontal: 14, paddingVertical: 13,
  },
  selectedActOpen: { borderColor: C.yellow, borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
  actIconWrap: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  actIconTxt: { fontSize: 18 },
  actName: { fontFamily: 'Nunito', fontWeight: '700', fontSize: 15 },
  actType: { fontFamily: 'Nunito', fontSize: 12, marginTop: 2 },

  dropdown: {
    backgroundColor: C.surface, borderWidth: 2, borderTopWidth: 0, borderColor: C.yellow,
    borderBottomLeftRadius: 14, borderBottomRightRadius: 14, overflow: 'hidden',
  },
  searchBox: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 14, paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: C.border,
    backgroundColor: C.surface2,
  },
  searchIcon: { fontSize: 14 },
  searchInput: {
    flex: 1, fontFamily: 'Nunito', fontSize: 14, color: C.text,
    paddingVertical: 2,
  },
  dropOption: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingHorizontal: 14, paddingVertical: 11,
    borderBottomWidth: 1, borderBottomColor: C.border,
  },
  dropOptIcon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  dropOptName: { fontFamily: 'Nunito', fontWeight: '700', fontSize: 14 },
  dropOptType: { fontFamily: 'Nunito', fontSize: 12, color: C.text2 },
  emptyDrop: {
    textAlign: 'center', paddingVertical: 16,
    fontFamily: 'PressStart2P', fontSize: 7, color: C.text2, lineHeight: 18,
  },

  statStrip: { flexDirection: 'row', gap: 12, paddingHorizontal: 16, paddingBottom: 16 },
  statBox: {
    flex: 1, backgroundColor: C.surface, borderWidth: 2, borderColor: C.border,
    borderRadius: 14, paddingHorizontal: 14, paddingVertical: 14,
  },
  statVal: { fontFamily: 'PressStart2P', fontSize: 16, color: C.yellow, marginBottom: 6 },
  statLbl: { fontFamily: 'Nunito', fontSize: 12, color: C.text2 },

  empty: {
    textAlign: 'center', paddingVertical: 28,
    color: C.text3, fontFamily: 'PressStart2P', fontSize: 7, lineHeight: 18,
  },
  logItem: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    backgroundColor: C.surface, borderWidth: 2, borderColor: C.border,
    borderRadius: 14, paddingHorizontal: 14, paddingVertical: 13,
    marginHorizontal: 16, marginBottom: 8,
  },
  logIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  logBody: { flex: 1, minWidth: 0 },
  logName: { fontFamily: 'Nunito', fontWeight: '700', fontSize: 14 },
  logMeta: { fontFamily: 'Nunito', fontSize: 12, color: C.text2, marginTop: 2 },
  logHrs: { fontFamily: 'PressStart2P', fontSize: 10, color: C.yellow, flexShrink: 0 },

  overlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center', alignItems: 'center',
    paddingHorizontal: 20,
  },
  modal: {
    backgroundColor: C.bg, borderWidth: 2, borderColor: C.border2,
    borderRadius: 20, padding: 24, width: '100%', maxWidth: 420,
  },
  modalTitle: {
    fontFamily: 'PressStart2P', fontSize: 9, color: C.yellow,
    textAlign: 'center', letterSpacing: 1, marginBottom: 6,
  },
  modalSubtitle: {
    fontFamily: 'Nunito', fontSize: 13, color: C.text2,
    textAlign: 'center', marginBottom: 18,
  },
  noteInput: {
    backgroundColor: C.surface, borderWidth: 2, borderColor: C.border,
    borderRadius: 12, color: C.text, fontFamily: 'Nunito', fontSize: 14,
    paddingHorizontal: 14, paddingVertical: 12, minHeight: 80, marginBottom: 18,
  },
  modalBtns: { flexDirection: 'row', gap: 12 },
  mbtn: { flex: 1, borderRadius: 10, paddingVertical: 13, alignItems: 'center' },
  mbtnCancel: { backgroundColor: C.surface, borderWidth: 2, borderColor: C.border },
  mbtnCancelTxt: { fontFamily: 'PressStart2P', fontSize: 7, color: C.text2 },
  mbtnSave: { backgroundColor: C.yellow, borderBottomWidth: 3, borderBottomColor: C.yellowDark },
  mbtnSaveTxt: { fontFamily: 'PressStart2P', fontSize: 7, color: '#1a1c2c' },
});
