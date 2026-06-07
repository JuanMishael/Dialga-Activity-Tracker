import AsyncStorage from '@react-native-async-storage/async-storage';

const ACTS_KEY    = 'dialga_activities';
const LOGS_KEY    = 'dialga_logs';
const SESSION_KEY = 'dialga_active_session';

export async function getActivities() {
  const raw = await AsyncStorage.getItem(ACTS_KEY);
  return raw ? JSON.parse(raw) : [];
}

export async function saveActivities(acts) {
  await AsyncStorage.setItem(ACTS_KEY, JSON.stringify(acts));
}

export async function getLogs() {
  const raw = await AsyncStorage.getItem(LOGS_KEY);
  return raw ? JSON.parse(raw) : [];
}

export async function saveLogs(logs) {
  await AsyncStorage.setItem(LOGS_KEY, JSON.stringify(logs));
}

// Active session — persists clock-in across app kills
export async function getActiveSession() {
  const raw = await AsyncStorage.getItem(SESSION_KEY);
  return raw ? JSON.parse(raw) : null;
}

export async function saveActiveSession(actId, clockInTime) {
  await AsyncStorage.setItem(SESSION_KEY, JSON.stringify({ actId, clockInTime }));
}

export async function clearActiveSession() {
  await AsyncStorage.removeItem(SESSION_KEY);
}
