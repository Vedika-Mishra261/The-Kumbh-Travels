import { createContext, useContext, useEffect, useMemo, useState } from 'react';

const STORAGE_KEY = 'kumbh_trip_selection_v1';
const SelectionContext = createContext(null);

const loadInitial = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { rooms: [], transports: [] };
    const parsed = JSON.parse(raw);
    return { rooms: parsed.rooms || [], transports: parsed.transports || [] };
  } catch {
    return { rooms: [], transports: [] };
  }
};

export function SelectionProvider({ children }) {
  const [selection, setSelection] = useState(loadInitial);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(selection));
  }, [selection]);

  const addRoom = (item) => {
    const key = `${item.roomId}-${item.checkIn}-${item.checkOut}`;
    setSelection((prev) => ({
      ...prev,
      rooms: [...prev.rooms.filter((r) => r.key !== key), { ...item, key }],
    }));
  };

  const addTransport = (item) => {
    const key = `${item.transportId}-${item.date}-${item.quantity}-${item.passengers}`;
    setSelection((prev) => ({
      ...prev,
      transports: [...prev.transports.filter((t) => t.key !== key), { ...item, key }],
    }));
  };

  const removeRoom = (key) => setSelection((prev) => ({ ...prev, rooms: prev.rooms.filter((r) => r.key !== key) }));
  const removeTransport = (key) => setSelection((prev) => ({ ...prev, transports: prev.transports.filter((t) => t.key !== key) }));
  const clearSelection = () => setSelection({ rooms: [], transports: [] });

  const totalAmount = useMemo(() => {
    return selection.rooms.reduce((s, r) => s + r.totalAmount, 0) + selection.transports.reduce((s, t) => s + t.totalAmount, 0);
  }, [selection]);

  const value = {
    selection,
    addRoom,
    addTransport,
    removeRoom,
    removeTransport,
    clearSelection,
    totalAmount,
    count: selection.rooms.length + selection.transports.length,
  };
  return <SelectionContext.Provider value={value}>{children}</SelectionContext.Provider>;
}

export const useSelection = () => {
  const ctx = useContext(SelectionContext);
  if (!ctx) throw new Error('useSelection must be used inside SelectionProvider');
  return ctx;
};
