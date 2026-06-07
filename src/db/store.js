import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  getActivities, saveActivities,
  getLogs, saveLogs,
  getActiveSession, saveActiveSession, clearActiveSession,
} from './database';

const StoreContext = createContext(null);

export function StoreProvider({ children }) {
  const [activities, setActivities] = useState([]);
  const [logs, setLogs] = useState([]);
  const [activeSession, setActiveSession] = useState(null); // { actId, clockInTime }
  const [ready, setReady] = useState(false);

  useEffect(() => {
    Promise.all([getActivities(), getLogs(), getActiveSession()])
      .then(([acts, lgz, session]) => {
        setActivities(acts);
        setLogs(lgz);
        setActiveSession(session);
        setReady(true);
      })
      .catch(() => setReady(true));
  }, []);

  const addActivity = useCallback(async (a) => {
    setActivities(prev => {
      const updated = [...prev, a];
      saveActivities(updated);
      return updated;
    });
  }, []);

  const editActivity = useCallback(async (a) => {
    setActivities(prev => {
      const updated = prev.map(x => x.id === a.id ? { ...x, ...a } : x);
      saveActivities(updated);
      return updated;
    });
  }, []);

  const removeActivity = useCallback(async (id) => {
    setActivities(prev => {
      const updated = prev.filter(x => x.id !== id);
      saveActivities(updated);
      return updated;
    });
    setLogs(prev => {
      const updated = prev.filter(l => l.act_id !== id);
      saveLogs(updated);
      return updated;
    });
    // Cancel active session if the deleted activity was being tracked
    setActiveSession(prev => {
      if (prev?.actId === id) {
        clearActiveSession();
        return null;
      }
      return prev;
    });
  }, []);

  const addLog = useCallback(async (l) => {
    setLogs(prev => {
      const updated = [l, ...prev];
      saveLogs(updated);
      return updated;
    });
  }, []);

  const editLog = useCallback(async (logId, updates) => {
    setLogs(prev => {
      const updated = prev.map(l => l.id === logId ? { ...l, ...updates } : l);
      saveLogs(updated);
      return updated;
    });
  }, []);

  const deleteLog = useCallback(async (logId) => {
    setLogs(prev => {
      const updated = prev.filter(l => l.id !== logId);
      saveLogs(updated);
      return updated;
    });
  }, []);

  const startSession = useCallback(async (actId, clockInTime) => {
    const session = { actId, clockInTime };
    await saveActiveSession(actId, clockInTime);
    setActiveSession(session);
  }, []);

  const endSession = useCallback(async () => {
    await clearActiveSession();
    setActiveSession(null);
  }, []);

  const getAct = useCallback((id) => activities.find(a => a.id === id), [activities]);

  return (
    <StoreContext.Provider value={{
      activities, logs, activeSession, ready,
      addActivity, editActivity, removeActivity,
      addLog, editLog, deleteLog, startSession, endSession, getAct,
    }}>
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  return useContext(StoreContext);
}
