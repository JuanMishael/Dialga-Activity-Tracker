import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, Modal,
  StyleSheet, ScrollView, KeyboardAvoidingView, Platform, Alert,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { C } from '../theme/colors';

function fmtDisplay(date) {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
}
function fmtDateDisplay(date) {
  return date.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}
function fmtDateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
function parseLocaleTime(localeStr, baseDate) {
  // Convert stored locale string like "09:30 AM" back to a Date on baseDate
  try {
    const match = localeStr.match(/(\d{1,2}):(\d{2})[\s ]*(AM|PM)?/i);
    if (!match) return new Date(baseDate);
    let h = parseInt(match[1], 10);
    const m = parseInt(match[2], 10);
    const period = match[3]?.toUpperCase();
    if (period === 'PM' && h !== 12) h += 12;
    if (period === 'AM' && h === 12) h = 0;
    const d = new Date(baseDate);
    d.setHours(h, m, 0, 0);
    return d;
  } catch { return new Date(baseDate); }
}

function todayMidnight() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

export default function ManualLogModal({ visible, onClose, onSave, activities, existingLog, defaultActId }) {
  const isEdit = !!existingLog;

  const [actId, setActId] = useState('');
  const [selectedDate, setSelectedDate] = useState(todayMidnight());
  const [timeIn, setTimeIn] = useState(new Date());
  const [timeOut, setTimeOut] = useState(new Date());
  const [note, setNote] = useState('');

  const [actDropOpen, setActDropOpen] = useState(false);
  const [actSearch, setActSearch] = useState('');

  // Which picker is currently showing: null | 'date' | 'in' | 'out'
  const [pickerMode, setPickerMode] = useState(null);

  useEffect(() => {
    if (!visible) return;
    if (isEdit) {
      const base = new Date(existingLog.date + 'T00:00:00');
      setActId(existingLog.act_id);
      setSelectedDate(base);
      setTimeIn(parseLocaleTime(existingLog.time_in, base));
      setTimeOut(parseLocaleTime(existingLog.time_out, base));
      setNote(existingLog.note || '');
    } else {
      const now = new Date();
      setActId(defaultActId || '');
      setSelectedDate(todayMidnight());
      setTimeIn(now);
      setTimeOut(now);
      setNote('');
      setActDropOpen(false);
      setActSearch('');
    }
    setPickerMode(null);
  }, [visible, isEdit, existingLog, defaultActId]);

  const selectedAct = activities.find(a => a.id === actId);
  const filteredActs = actSearch.trim()
    ? activities.filter(a => a.name.toLowerCase().includes(actSearch.toLowerCase()))
    : activities;

  const handlePickerChange = (event, picked) => {
    if (!picked || event.type === 'dismissed') { setPickerMode(null); return; }
    if (pickerMode === 'date') {
      const d = new Date(picked);
      d.setHours(0, 0, 0, 0);
      setSelectedDate(d);
    } else if (pickerMode === 'in') {
      setTimeIn(picked);
    } else if (pickerMode === 'out') {
      setTimeOut(picked);
    }
    setPickerMode(null);
  };

  // Build final Date objects combining selectedDate + time hours/minutes
  function buildFinalDate(timePicker) {
    const d = new Date(selectedDate);
    d.setHours(timePicker.getHours(), timePicker.getMinutes(), 0, 0);
    return d;
  }

  const handleSave = () => {
    if (!actId) { Alert.alert('Missing', 'Please select an activity.'); return; }
    const tsIn = buildFinalDate(timeIn);
    const tsOut = buildFinalDate(timeOut);
    if (tsOut <= tsIn) {
      Alert.alert('Invalid range', 'Time Out must be after Time In.'); return;
    }
    const hours = Math.round((tsOut.getTime() - tsIn.getTime()) / 36000) / 100;
    const now = Date.now();
    const dateKey = fmtDateKey(selectedDate);
    const log = {
      id: isEdit ? existingLog.id : 'log_' + now,
      act_id: actId,
      date: dateKey,
      date_label: fmtDateDisplay(selectedDate),
      time_in: fmtDisplay(tsIn),
      time_out: fmtDisplay(tsOut),
      hours,
      note: note.trim(),
      created_at: isEdit ? existingLog.created_at : now,
    };
    onSave(log, isEdit);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={s.overlay}>
          <View style={s.card}>
            <Text style={s.title} numberOfLines={1}>{isEdit ? 'EDIT SESSION' : 'ADD SESSION'}</Text>

            {/* Activity selector */}
            <Text style={s.lbl} numberOfLines={1}>ACTIVITY</Text>
            <TouchableOpacity
              style={[s.actRow, actDropOpen && { borderColor: C.yellow }]}
              onPress={() => { setActDropOpen(o => !o); setActSearch(''); }}
              activeOpacity={0.8}
            >
              <View style={[s.actIconWrap, { backgroundColor: selectedAct ? selectedAct.color + '22' : C.yellowDim }]}>
                <Text style={{ fontSize: 16 }}>{selectedAct ? selectedAct.emoji : '⚡'}</Text>
              </View>
              <Text style={[s.actName, { color: selectedAct ? selectedAct.color : C.text3 }]} numberOfLines={1}>
                {selectedAct ? selectedAct.name : 'Select activity...'}
              </Text>
              <Text style={{ color: C.text2 }}>›</Text>
            </TouchableOpacity>
            {actDropOpen && (
              <View style={s.dropdown}>
                <TextInput
                  style={s.searchInput}
                  value={actSearch}
                  onChangeText={setActSearch}
                  placeholder="search..."
                  placeholderTextColor={C.text3}
                />
                <ScrollView style={{ maxHeight: 140 }} keyboardShouldPersistTaps="handled">
                  {filteredActs.map(a => (
                    <TouchableOpacity key={a.id} style={s.dropRow} onPress={() => { setActId(a.id); setActDropOpen(false); }}>
                      <Text style={{ fontSize: 14, marginRight: 8 }}>{a.emoji}</Text>
                      <Text style={[s.dropName, { color: a.color }]} numberOfLines={1}>{a.name}</Text>
                      {actId === a.id && <Text style={{ color: C.yellow, marginLeft: 'auto' }}>✓</Text>}
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}

            {/* Date picker */}
            <Text style={s.lbl} numberOfLines={1}>DATE</Text>
            <View style={s.row}>
              <TouchableOpacity
                style={[s.pickerBtn, { flex: 1 }]}
                onPress={() => setPickerMode('date')}
                activeOpacity={0.8}
              >
                <Text style={s.pickerIcon}>📅</Text>
                <Text style={s.pickerVal} numberOfLines={1}>{fmtDateDisplay(selectedDate)}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={s.todayBtn} onPress={() => setSelectedDate(todayMidnight())}>
                <Text style={s.todayBtnTxt} numberOfLines={1}>TODAY</Text>
              </TouchableOpacity>
            </View>

            {/* Time pickers */}
            <View style={s.row}>
              <View style={{ flex: 1, marginRight: 8 }}>
                <Text style={s.lbl} numberOfLines={1}>TIME IN</Text>
                <TouchableOpacity style={s.pickerBtn} onPress={() => setPickerMode('in')} activeOpacity={0.8}>
                  <Text style={s.pickerIcon}>🕐</Text>
                  <Text style={s.pickerVal} numberOfLines={1}>{fmtDisplay(timeIn)}</Text>
                </TouchableOpacity>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.lbl} numberOfLines={1}>TIME OUT</Text>
                <TouchableOpacity style={s.pickerBtn} onPress={() => setPickerMode('out')} activeOpacity={0.8}>
                  <Text style={s.pickerIcon}>🕑</Text>
                  <Text style={s.pickerVal} numberOfLines={1}>{fmtDisplay(timeOut)}</Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Note */}
            <Text style={s.lbl} numberOfLines={1}>NOTE (OPTIONAL)</Text>
            <TextInput
              style={[s.input, { minHeight: 56 }]}
              value={note}
              onChangeText={setNote}
              placeholder="What did you work on?"
              placeholderTextColor={C.text3}
              multiline
              maxLength={150}
            />

            {/* Buttons */}
            <View style={s.btns}>
              <TouchableOpacity style={[s.btn, s.btnCancel]} onPress={onClose}>
                <Text style={s.btnCancelTxt} numberOfLines={1}>CANCEL</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.btn, s.btnSave]} onPress={handleSave}>
                <Text style={s.btnSaveTxt} numberOfLines={1}>SAVE ✓</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>

      {/* Native date/time picker dialog (Android shows as dialog, disappears after pick) */}
      {pickerMode !== null && (
        <DateTimePicker
          value={pickerMode === 'date' ? selectedDate : pickerMode === 'in' ? timeIn : timeOut}
          mode={pickerMode === 'date' ? 'date' : 'time'}
          is24Hour={false}
          maximumDate={pickerMode === 'date' ? new Date() : undefined}
          onChange={handlePickerChange}
        />
      )}
    </Modal>
  );
}

const s = StyleSheet.create({
  overlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center', alignItems: 'center', paddingHorizontal: 16,
  },
  card: {
    backgroundColor: C.bg, borderWidth: 2, borderColor: C.border2,
    borderRadius: 20, padding: 20, width: '100%', maxWidth: 420,
  },
  title: {
    fontFamily: 'PressStart2P', fontSize: 9, color: C.yellow,
    textAlign: 'center', letterSpacing: 1, marginBottom: 16,
  },
  lbl: {
    fontFamily: 'PressStart2P', fontSize: 6, color: C.text2,
    letterSpacing: 0.5, marginBottom: 6, marginTop: 12,
  },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },

  pickerBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: C.surface, borderWidth: 2, borderColor: C.border2,
    borderRadius: 10, paddingHorizontal: 12, paddingVertical: 11,
  },
  pickerIcon: { fontSize: 16 },
  pickerVal: { fontFamily: 'Nunito', fontWeight: '700', fontSize: 14, color: C.text, flex: 1 },

  todayBtn: {
    backgroundColor: C.surface2, borderWidth: 2, borderColor: C.border,
    borderRadius: 10, paddingHorizontal: 10, paddingVertical: 11,
  },
  todayBtnTxt: { fontFamily: 'PressStart2P', fontSize: 6, color: C.yellow },

  input: {
    backgroundColor: C.surface, borderWidth: 2, borderColor: C.border,
    borderRadius: 10, color: C.text, fontFamily: 'Nunito', fontSize: 14,
    paddingHorizontal: 12, paddingVertical: 10,
  },

  actRow: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    backgroundColor: C.surface, borderWidth: 2, borderColor: C.border2,
    borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10,
  },
  actIconWrap: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  actName: { flex: 1, fontFamily: 'Nunito', fontWeight: '700', fontSize: 14 },
  dropdown: {
    backgroundColor: C.surface2, borderWidth: 2, borderColor: C.yellow,
    borderTopWidth: 0, borderBottomLeftRadius: 12, borderBottomRightRadius: 12,
    overflow: 'hidden', marginBottom: 4,
  },
  searchInput: {
    fontFamily: 'Nunito', fontSize: 13, color: C.text,
    paddingHorizontal: 12, paddingVertical: 8,
    borderBottomWidth: 1, borderBottomColor: C.border,
  },
  dropRow: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 12, paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: C.border,
  },
  dropName: { fontFamily: 'Nunito', fontWeight: '700', fontSize: 14 },

  btns: { flexDirection: 'row', gap: 10, marginTop: 18 },
  btn: { flex: 1, borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  btnCancel: { backgroundColor: C.surface, borderWidth: 2, borderColor: C.border },
  btnCancelTxt: { fontFamily: 'PressStart2P', fontSize: 7, color: C.text2 },
  btnSave: { backgroundColor: C.yellow, borderBottomWidth: 3, borderBottomColor: C.yellowDark },
  btnSaveTxt: { fontFamily: 'PressStart2P', fontSize: 7, color: '#1a1c2c' },
});
