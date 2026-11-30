import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const Context = createContext(null);
const initial = { language: 'English', speechRate: 0.88, onboarded: false, attempts: 0, completed: 0, independent: 0, hints: 0, mistakes: 0, style: 'step-by-step', consent: false };

export function AppProvider({ children }) {
  const [profile, setProfile] = useState(initial);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    AsyncStorage.getItem('sahisuno-profile').then((saved) => { if (saved) setProfile({ ...initial, ...JSON.parse(saved) }); }).catch(() => {}).finally(() => setReady(true));
  }, []);
  useEffect(() => { if (ready) AsyncStorage.setItem('sahisuno-profile', JSON.stringify(profile)).catch(() => {}); }, [profile, ready]);
  const update = (patch) => setProfile((p) => ({ ...p, ...patch }));
  const value = useMemo(() => ({ profile, update, ready }), [profile, ready]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useApp() { return useContext(Context); }
