import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthContext.jsx';
import { wishlistApi } from '../services/wishlist.service.js';

const WishlistContext = createContext(null);

export function WishlistProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id || user?._id;
  const [savedIds, setSavedIds] = useState([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    if (!userId) {
      setSavedIds([]);
      setLoaded(false);
      return undefined;
    }
    wishlistApi.ids()
      .then((ids) => { if (active) { setSavedIds(ids || []); setLoaded(true); } })
      .catch(() => { if (active) setSavedIds([]); });
    return () => { active = false; };
  }, [userId]);

  const isSaved = useCallback(
    (packageId) => savedIds.some((id) => String(id) === String(packageId)),
    [savedIds]
  );

  const toggle = async (packageId) => {
    const id = String(packageId);
    const wasSaved = savedIds.includes(id);
    setSavedIds((prev) => (wasSaved ? prev.filter((x) => x !== id) : [id, ...prev]));
    try {
      const res = wasSaved ? await wishlistApi.remove(id) : await wishlistApi.add(id);
      setSavedIds(res.ids || []);
      return res.saved;
    } catch (err) {
      setSavedIds((prev) => (wasSaved ? (prev.includes(id) ? prev : [...prev, id]) : prev.filter((x) => x !== id)));
      throw err;
    }
  };

  const value = useMemo(() => ({ savedIds, loaded, isSaved, toggle }), [savedIds, loaded, isSaved]);
  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export const useWishlist = () => {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error('useWishlist must be used within WishlistProvider');
  return ctx;
};
