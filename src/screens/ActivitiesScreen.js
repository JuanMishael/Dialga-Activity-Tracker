import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, TouchableWithoutFeedback,
  TextInput, Modal, StyleSheet, Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { exportExcelMultiSheet } from '../utils/exportCsv';
import { C } from '../theme/colors';
import { useStore } from '../db/store';
import Toast from '../components/Toast';
import ManualLogModal from '../components/ManualLogModal';

const EMOJIS = ['⚡','📚','💼','🏥','🌱','🎨','🏋️','💻','🎤','🔬','📝','🤝','🎓','🍳','🌍','🎮','📸','🔧','🏃','✏️','🎯','💡','🦺','🌟'];
const COLORS = ['#f7d51d','#e74c3c','#4fc3f7','#69d14f','#b39ddb','#f48fb1','#ffb74d','#4db6ac','#ff8a65','#90caf9','#a5d6a7','#ce93d8'];
const CATS   = ['Work','School','Volunteer','Health','Creative','Personal','Sports','Other'];

const BLANK_FORM = { name: '', emoji: '⚡', color: '#f7d51d', category: 'Work' };

function fmtHoursMin(hrs) {
  const totalMin = Math.round(hrs * 60);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export default function ActivitiesScreen() {
  const insets = useSafeAreaInsets();
  const { activities, logs, addActivity, editActivity, removeActivity, addLog, editLog, deleteLog, getAct } = useStore();
  const [modalOpen, setModalOpen] = useState(false);
  const [detailId, setDetailId] = useState(null);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState(BLANK_FORM);

  // Manual log modal
  const [logModalVisible, setLogModalVisible] = useState(false);
  const [editingLog, setEditingLog] = useState(null);   // null = add new, object = edit existing
  const [logModalActId, setLogModalActId] = useState(null); // pre-select activity when adding

  // Multi-select state
  const [selectMode, setSelectMode] = useState(false);
  const [selected, setSelected] = useState(new Set());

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

  // Exit select mode when all deselected
  const toggleSelect = (id) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      if (next.size === 0) setSelectMode(false);
      return next;
    });
  };

  const enterSelectMode = (id) => {
    setSelectMode(true);
    setSelected(new Set([id]));
  };

  const exitSelectMode = () => {
    setSelectMode(false);
    setSelected(new Set());
  };

  const openAdd = () => {
    setEditId(null);
    setForm(BLANK_FORM);
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.name.trim()) { showToast('enter a name!'); return; }
    try {
      if (editId) {
        await editActivity({ id: editId, ...form });
        showToast('updated!');
      } else {
        await addActivity({ id: 'act_' + Date.now(), ...form, created_at: Date.now() });
        showToast('activity added!');
      }
      setModalOpen(false);
    } catch (e) {
      showToast('error saving — try again');
    }
  };

  const handleDeleteSingle = (id) => {
    Alert.alert('Delete Activity', 'This will also delete all its logs. Continue?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          try {
            await removeActivity(id);
            setDetailId(null);
            showToast('activity deleted');
          } catch (e) {
            showToast('error deleting — try again');
          }
        },
      },
    ]);
  };

  const handleDeleteSelected = () => {
    const count = selected.size;
    Alert.alert(
      'Delete Activities',
      `Delete ${count} activit${count > 1 ? 'ies' : 'y'} and all their logs? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: `Delete ${count}`, style: 'destructive',
          onPress: async () => {
            try {
              for (const id of selected) await removeActivity(id);
              showToast(`deleted ${count} activit${count > 1 ? 'ies' : 'y'}`);
              exitSelectMode();
            } catch (e) {
              showToast('error deleting — try again');
            }
          },
        },
      ]
    );
  };

  const handleExportSelected = async () => {
    const ids = [...selected];
    const hasLogs = ids.some(id => logs.some(l => l.act_id === id));
    if (!hasLogs) { showToast('no logs for selected activities'); return; }
    try {
      const sheetCount = await exportExcelMultiSheet(ids, activities, logs, getAct);
      showToast(`exported ${sheetCount} sheet${sheetCount > 1 ? 's' : ''} to Excel`);
    } catch (e) {
      showToast('export failed — try again');
    }
  };

  const openAddSession = (actId) => {
    setEditingLog(null);
    setLogModalActId(actId);
    setLogModalVisible(true);
  };

  const openEditSession = (log) => {
    setEditingLog(log);
    setLogModalActId(log.act_id);
    setLogModalVisible(true);
  };

  const handleSaveLog = async (log, isEdit) => {
    try {
      if (isEdit) {
        await editLog(log.id, log);
        showToast('session updated!');
      } else {
        await addLog(log);
        showToast('session added!');
      }
      setLogModalVisible(false);
    } catch (e) {
      showToast('error saving — try again');
    }
  };

  const handleDeleteLog = (logId) => {
    Alert.alert('Delete Session', 'Remove this session? This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete', style: 'destructive',
        onPress: async () => {
          try {
            await deleteLog(logId);
            showToast('session deleted');
          } catch (e) {
            showToast('error deleting — try again');
          }
        },
      },
    ]);
  };

  const actLogs = (id) => logs.filter(l => l.act_id === id);
  const detailAct = detailId ? activities.find(a => a.id === detailId) : null;

  return (
    <View style={s.root}>
      {/* Header */}
      <View style={[s.header, { paddingTop: insets.top + 14 }]}>
        <View style={{ flex: 1 }}>
          <Text style={s.appTitle} numberOfLines={1}>
            {selectMode ? `${selected.size} SELECTED` : 'ACTIVITIES'}
          </Text>
          <Text style={s.headerSub} numberOfLines={1}>
            {selectMode ? 'long-press to add more' : 'manage your activity types'}
          </Text>
        </View>
        {selectMode && (
          <TouchableOpacity onPress={exitSelectMode} style={s.exitSelectBtn}>
            <Text style={s.exitSelectTxt}>✕</Text>
          </TouchableOpacity>
        )}
      </View>

      <ScrollView contentContainerStyle={s.scroll}>
        {!activities.length ? (
          <Text style={s.empty}>NO ACTIVITIES YET{'\n\n'}TAP + TO ADD ONE!</Text>
        ) : (
          activities.map(a => {
            const al = actLogs(a.id);
            const total = al.reduce((sum, l) => sum + l.hours, 0);
            const days = new Set(al.map(l => l.date)).size;
            const avg = al.length ? total / al.length : 0;
            const isSelected = selected.has(a.id);

            return (
              <TouchableOpacity
                key={a.id}
                style={[s.card, selectMode && isSelected && s.cardSelected]}
                onPress={() => {
                  if (selectMode) { toggleSelect(a.id); return; }
                  setDetailId(a.id);
                }}
                onLongPress={() => enterSelectMode(a.id)}
                delayLongPress={350}
                activeOpacity={0.8}
              >
                <View style={s.cardTop}>
                  {/* Checkbox in select mode */}
                  {selectMode && (
                    <View style={[s.checkbox, isSelected && s.checkboxChecked]}>
                      {isSelected && <Text style={s.checkmark}>✓</Text>}
                    </View>
                  )}
                  <View style={[s.cardIcon, { backgroundColor: a.color + '22' }]}>
                    <Text style={{ fontSize: 22 }}>{a.emoji}</Text>
                  </View>
                  <View style={s.cardInfo}>
                    <Text style={[s.cardName, { color: a.color }]} numberOfLines={1}>{a.name}</Text>
                    <Text style={[s.cardType, { color: a.color + '99' }]} numberOfLines={1}>{a.category}</Text>
                  </View>
                  {!selectMode && (
                    <TouchableOpacity
                      onPress={() => handleDeleteSingle(a.id)}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Text style={s.deleteBtn}>🗑</Text>
                    </TouchableOpacity>
                  )}
                </View>
                <View style={s.cardStats}>
                  {[
                    { val: fmtHoursMin(total), lbl: 'total hrs' },
                    { val: al.length, lbl: 'sessions' },
                    { val: days, lbl: 'days' },
                    { val: al.length ? fmtHoursMin(avg) : '—', lbl: 'avg/session' },
                  ].map(({ val, lbl }) => (
                    <View key={lbl} style={s.actStat}>
                      <Text style={s.actStatVal} numberOfLines={1}>{val}</Text>
                      <Text style={s.actStatLbl} numberOfLines={1}>{lbl}</Text>
                    </View>
                  ))}
                </View>
              </TouchableOpacity>
            );
          })
        )}
        <View style={{ height: selectMode ? 110 : 100 }} />
      </ScrollView>

      {/* FAB — hidden in select mode */}
      {!selectMode && (
        <TouchableOpacity style={s.fab} onPress={openAdd} activeOpacity={0.85}>
          <Text style={s.fabTxt}>+</Text>
        </TouchableOpacity>
      )}

      {/* Multi-select action bar — sits above tab bar using insets */}
      {selectMode && (
        <View style={[s.actionBar, { bottom: 64 + insets.bottom + 8 }]}>
          <TouchableOpacity
            style={[s.actionBtn, s.actionBtnExport]}
            onPress={handleExportSelected}
            activeOpacity={0.75}
          >
            <Text style={s.actionBtnTxt}>⬇  EXPORT</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[s.actionBtn, s.actionBtnDelete]}
            onPress={handleDeleteSelected}
            activeOpacity={0.75}
          >
            <Text style={[s.actionBtnTxt, { color: C.red }]}>🗑  DELETE</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Add/Edit Modal */}
      <Modal visible={modalOpen} transparent animationType="slide" onRequestClose={() => setModalOpen(false)}>
        <View style={s.overlay}>
          <View style={s.modal}>
            <Text style={s.modalTitle} numberOfLines={1}>{editId ? 'EDIT ACTIVITY' : 'NEW ACTIVITY'}</Text>

            <Text style={s.modalLbl} numberOfLines={1}>NAME</Text>
            <TextInput
              style={s.modalInput}
              value={form.name}
              onChangeText={v => setForm(f => ({ ...f, name: v }))}
              placeholder="e.g. OJT, Volunteering..."
              placeholderTextColor={C.text3}
              maxLength={30}
            />

            <Text style={s.modalLbl} numberOfLines={1}>ICON</Text>
            <View style={s.emojiGrid}>
              {EMOJIS.map(e => (
                <TouchableOpacity
                  key={e}
                  style={[s.emojiOpt, form.emoji === e && s.emojiSel]}
                  onPress={() => setForm(f => ({ ...f, emoji: e }))}
                >
                  <Text style={{ fontSize: 20 }}>{e}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={s.modalLbl} numberOfLines={1}>COLOR</Text>
            <View style={s.colorGrid}>
              {COLORS.map(c => (
                <TouchableOpacity
                  key={c}
                  style={[s.colorOpt, { backgroundColor: c }, form.color === c && s.colorSel]}
                  onPress={() => setForm(f => ({ ...f, color: c }))}
                />
              ))}
            </View>

            <Text style={s.modalLbl} numberOfLines={1}>CATEGORY</Text>
            <View style={s.typeGrid}>
              {CATS.map(cat => (
                <TouchableOpacity
                  key={cat}
                  style={[s.typeOpt, form.category === cat && s.typeSel]}
                  onPress={() => setForm(f => ({ ...f, category: cat }))}
                >
                  <Text style={[s.typeOptTxt, form.category === cat && { color: C.yellow }]} numberOfLines={1}>{cat}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={s.modalBtns}>
              <TouchableOpacity style={[s.mbtn, s.mbtnCancel]} onPress={() => setModalOpen(false)}>
                <Text style={s.mbtnCancelTxt} numberOfLines={1}>CANCEL</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[s.mbtn, s.mbtnSave]} onPress={handleSave}>
                <Text style={s.mbtnSaveTxt} numberOfLines={1}>SAVE ✓</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Detail Modal */}
      {detailAct && (
        <Modal visible={!!detailId} transparent animationType="slide" onRequestClose={() => setDetailId(null)}>
          <View style={s.overlay}>
            <View style={s.modal}>
              <View style={s.detailHead}>
                <View style={[s.detailIcon, { backgroundColor: detailAct.color + '22' }]}>
                  <Text style={{ fontSize: 28 }}>{detailAct.emoji}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[s.detailName, { color: detailAct.color }]} numberOfLines={1}>{detailAct.name}</Text>
                  <Text style={s.detailType} numberOfLines={1}>{detailAct.category}</Text>
                </View>
              </View>

              {(() => {
                const al = actLogs(detailAct.id);
                const total = al.reduce((sum, l) => sum + l.hours, 0);
                const days = new Set(al.map(l => l.date)).size;
                const avg = al.length ? total / al.length : 0;
                return (
                  <>
                    <View style={s.detailStats}>
                      {[
                        { val: fmtHoursMin(total), lbl: 'total hours' },
                        { val: al.length, lbl: 'sessions' },
                        { val: days, lbl: 'days active' },
                        { val: al.length ? fmtHoursMin(avg) : '—', lbl: 'avg/session' },
                      ].map(({ val, lbl }) => (
                        <View key={lbl} style={s.dstat}>
                          <Text style={s.dstatVal} numberOfLines={1}>{val}</Text>
                          <Text style={s.dstatLbl} numberOfLines={1}>{lbl}</Text>
                        </View>
                      ))}
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                      <Text style={s.modalLbl} numberOfLines={1}>SESSIONS</Text>
                      <TouchableOpacity
                        style={s.addSessionBtn}
                        onPress={() => openAddSession(detailAct.id)}
                      >
                        <Text style={s.addSessionTxt} numberOfLines={1}>+ ADD</Text>
                      </TouchableOpacity>
                    </View>
                    <ScrollView style={{ maxHeight: 200 }}>
                      {!al.length ? (
                        <Text style={s.empty}>NO SESSIONS YET</Text>
                      ) : (
                        al.slice(0, 20).map(l => (
                          <View key={l.id} style={s.dLogItem}>
                            <View style={{ flex: 1, marginRight: 6 }}>
                              <Text style={s.dliDate} numberOfLines={1}>{l.date_label}</Text>
                              <Text style={s.dliTime} numberOfLines={1}>{l.time_in} – {l.time_out}{l.note ? ' · ' + l.note : ''}</Text>
                            </View>
                            <Text style={s.dliHrs} numberOfLines={1}>{fmtHoursMin(l.hours)}</Text>
                            <TouchableOpacity
                              style={s.logActionBtn}
                              onPress={() => openEditSession(l)}
                              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                            >
                              <Text style={{ fontSize: 14 }}>✏️</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              style={s.logActionBtn}
                              onPress={() => handleDeleteLog(l.id)}
                              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                            >
                              <Text style={{ fontSize: 14 }}>🗑</Text>
                            </TouchableOpacity>
                          </View>
                        ))
                      )}
                    </ScrollView>
                  </>
                );
              })()}

              <View style={s.modalBtns}>
                <TouchableOpacity style={[s.mbtn, s.mbtnCancel]} onPress={() => setDetailId(null)}>
                  <Text style={s.mbtnCancelTxt} numberOfLines={1}>CLOSE</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[s.mbtn, { backgroundColor: C.redDim, borderWidth: 2, borderColor: 'rgba(231,76,60,0.4)' }]}
                  onPress={() => handleDeleteSingle(detailAct.id)}
                >
                  <Text style={[s.mbtnCancelTxt, { color: C.red }]} numberOfLines={1}>DELETE</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      )}

      {/* Manual log add / edit */}
      <ManualLogModal
        visible={logModalVisible}
        onClose={() => setLogModalVisible(false)}
        onSave={handleSaveLog}
        activities={activities}
        existingLog={editingLog}
        defaultActId={logModalActId}
      />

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
  exitSelectBtn: {
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: C.surface2, borderWidth: 2, borderColor: C.border,
    alignItems: 'center', justifyContent: 'center', marginLeft: 12,
  },
  exitSelectTxt: { color: C.text2, fontSize: 16, fontWeight: '700' },

  scroll: { padding: 16, paddingTop: 12 },
  empty: {
    textAlign: 'center', paddingVertical: 40,
    color: C.text3, fontFamily: 'PressStart2P', fontSize: 7, lineHeight: 20,
  },

  card: {
    backgroundColor: C.surface, borderWidth: 2, borderColor: C.border,
    borderRadius: 16, padding: 16, marginBottom: 10,
  },
  cardSelected: { borderColor: C.yellow, backgroundColor: C.yellowDim },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  checkbox: {
    width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: C.border2,
    alignItems: 'center', justifyContent: 'center', flexShrink: 0,
  },
  checkboxChecked: { backgroundColor: C.yellow, borderColor: C.yellow },
  checkmark: { fontSize: 13, color: '#1a1c2c', fontWeight: '900' },
  cardIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  cardInfo: { flex: 1, minWidth: 0 },
  cardName: { fontFamily: 'Nunito', fontWeight: '800', fontSize: 16 },
  cardType: { fontFamily: 'Nunito', fontSize: 12, marginTop: 2 },
  deleteBtn: { fontSize: 18, padding: 4 },
  cardStats: {
    flexDirection: 'row', gap: 16, marginTop: 12,
    paddingTop: 12, borderTopWidth: 1, borderTopColor: C.border,
  },
  actStat: { flexDirection: 'column', gap: 2 },
  actStatVal: { fontFamily: 'PressStart2P', fontSize: 9, color: C.yellow },
  actStatLbl: { fontFamily: 'Nunito', fontSize: 11, color: C.text2 },

  fab: {
    position: 'absolute', bottom: 82, right: 16,
    width: 50, height: 50, backgroundColor: C.yellow,
    borderRadius: 25, borderBottomWidth: 4, borderBottomColor: C.yellowDark,
    alignItems: 'center', justifyContent: 'center',
  },
  fabTxt: { fontSize: 30, color: '#1a1c2c', lineHeight: 34 },

  actionBar: {
    position: 'absolute', left: 16, right: 16,
    flexDirection: 'row', gap: 12,
    zIndex: 20, elevation: 20,
  },
  actionBtn: {
    flex: 1, paddingVertical: 16, borderRadius: 14,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderBottomWidth: 4, borderBottomColor: 'rgba(0,0,0,0.4)',
    minHeight: 56,
  },
  actionBtnExport: {
    backgroundColor: C.surface2, borderColor: C.border2,
  },
  actionBtnDelete: {
    backgroundColor: C.redDim, borderColor: 'rgba(231,76,60,0.4)',
    borderBottomColor: 'rgba(0,0,0,0.3)',
  },
  actionBtnTxt: { fontFamily: 'PressStart2P', fontSize: 7, color: C.yellow, letterSpacing: 0.5 },

  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.75)', justifyContent: 'flex-end', alignItems: 'center' },
  modal: {
    backgroundColor: C.bg, borderWidth: 2, borderColor: C.border2,
    borderTopLeftRadius: 20, borderTopRightRadius: 20,
    padding: 20, paddingBottom: 32, width: '100%', maxWidth: 420,
  },
  modalTitle: {
    fontFamily: 'PressStart2P', fontSize: 9, color: C.yellow,
    marginBottom: 18, textAlign: 'center', letterSpacing: 1,
  },
  modalLbl: { fontFamily: 'PressStart2P', fontSize: 7, color: C.text2, marginBottom: 8, letterSpacing: 0.5 },
  modalInput: {
    backgroundColor: C.surface, borderWidth: 2, borderColor: C.border, borderRadius: 10,
    color: C.text, fontFamily: 'Nunito', fontSize: 14,
    paddingHorizontal: 12, paddingVertical: 10, marginBottom: 14,
  },
  emojiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 14 },
  emojiOpt: {
    backgroundColor: C.surface, borderWidth: 2, borderColor: C.border,
    borderRadius: 8, padding: 8, alignItems: 'center', justifyContent: 'center', width: 44,
  },
  emojiSel: { borderColor: C.yellow, backgroundColor: C.yellowDim },
  colorGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 14 },
  colorOpt: { width: 32, height: 32, borderRadius: 16, borderWidth: 3, borderColor: 'transparent' },
  colorSel: { borderColor: 'white', transform: [{ scale: 1.1 }] },
  typeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 14 },
  typeOpt: {
    backgroundColor: C.surface, borderWidth: 2, borderColor: C.border,
    borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8, minWidth: 80, alignItems: 'center',
  },
  typeSel: { borderColor: C.yellow, backgroundColor: C.yellowDim },
  typeOptTxt: { fontFamily: 'Nunito', fontSize: 13, fontWeight: '600', color: C.text2 },
  modalBtns: { flexDirection: 'row', gap: 10, marginTop: 18 },
  mbtn: { flex: 1, borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  mbtnCancel: { backgroundColor: C.surface, borderWidth: 2, borderColor: C.border },
  mbtnCancelTxt: { fontFamily: 'PressStart2P', fontSize: 7, color: C.text2 },
  mbtnSave: { backgroundColor: C.yellow, borderBottomWidth: 3, borderBottomColor: C.yellowDark },
  mbtnSaveTxt: { fontFamily: 'PressStart2P', fontSize: 7, color: '#1a1c2c' },

  detailHead: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 18 },
  detailIcon: { width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  detailName: { fontFamily: 'Nunito', fontWeight: '800', fontSize: 18 },
  detailType: { fontFamily: 'Nunito', fontSize: 13, color: C.text2, marginTop: 2 },
  detailStats: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 16 },
  dstat: { backgroundColor: C.surface2, borderRadius: 10, padding: 12, width: '47%' },
  dstatVal: { fontFamily: 'PressStart2P', fontSize: 13, color: C.yellow },
  dstatLbl: { fontFamily: 'Nunito', fontSize: 11, color: C.text2, marginTop: 4 },
  dLogItem: {
    backgroundColor: C.surface, borderWidth: 1, borderColor: C.border,
    borderRadius: 8, paddingHorizontal: 10, paddingVertical: 10,
    flexDirection: 'row', alignItems: 'center', marginBottom: 6, gap: 6,
  },
  dliDate: { fontFamily: 'Nunito', fontSize: 13, fontWeight: '600', color: C.text },
  dliTime: { fontFamily: 'Nunito', fontSize: 11, color: C.text2 },
  dliHrs: { fontFamily: 'PressStart2P', fontSize: 8, color: C.yellow, flexShrink: 0 },
  logActionBtn: { padding: 2, flexShrink: 0 },
  addSessionBtn: {
    backgroundColor: C.yellowDim, borderWidth: 1, borderColor: C.border2,
    borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5,
  },
  addSessionTxt: { fontFamily: 'PressStart2P', fontSize: 6, color: C.yellow },
});
