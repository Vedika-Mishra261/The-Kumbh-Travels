import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { wishlistApi } from '../../services/wishlist.service.js';
import { useWishlist } from '../../context/WishlistContext.jsx';
import PackageCard from '../../components/ui/PackageCard.jsx';

export default function WishlistPage() {
  const { savedIds } = useWishlist();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    wishlistApi.list()
      .then((res) => setItems(res.items || []))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, []);

  const visible = items.filter((p) => savedIds.includes(String(p._id)));

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <p className="text-sm font-semibold tracking-[0.18em] text-saffron uppercase">Saved Journeys</p>
      <h1 className="mt-1 font-display text-4xl font-bold text-navy">My Wishlist</h1>
      <p className="mt-2 text-sm text-navy/70">Packages you have saved for your pilgrimage planning. Live prices and seats apply at booking.</p>

      {loading ? (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{[1, 2, 3].map((i) => <div key={i} className="h-80 animate-pulse rounded-2xl bg-white" />)}</div>
      ) : visible.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-navy/10 bg-white p-12 text-center shadow-soft">
          <p className="font-display text-xl font-semibold text-navy">Your wishlist is empty</p>
          <p className="mt-2 text-sm text-navy/65">Tap the heart icon on any package to save it here for later.</p>
          <Link to="/packages" className="mt-5 inline-block rounded-xl bg-saffron px-5 py-3 text-sm font-semibold text-white hover:bg-navy">Browse Packages</Link>
        </div>
      ) : (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((pkg) => <PackageCard key={pkg._id} pkg={pkg} />)}
        </div>
      )}
    </div>
  );
}
