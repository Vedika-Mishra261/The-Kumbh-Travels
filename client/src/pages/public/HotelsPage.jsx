import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { inventoryApi } from '../../services/inventory.service.js';
import HotelCard from '../../components/ui/HotelCard.jsx';
import { useSelection } from '../../context/SelectionContext.jsx';
import { formatINR } from '../../components/ui/PackageCard.jsx';

export default function HotelsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [hotels, setHotels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ city: searchParams.get('city') || '', search: searchParams.get('search') || '' });
  const { count, totalAmount } = useSelection();

  useEffect(() => {
    setLoading(true);
    inventoryApi.hotels({ city: searchParams.get('city') || undefined, search: searchParams.get('search') || undefined })
      .then((d) => setHotels(d.hotels))
      .catch(() => setHotels([]))
      .finally(() => setLoading(false));
  }, [searchParams.toString()]);

  const submit = (e) => {
    e.preventDefault();
    const next = {};
    if (filters.city) next.city = filters.city;
    if (filters.search) next.search = filters.search;
    setSearchParams(next);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <p className="text-sm font-semibold tracking-[0.18em] text-saffron uppercase">Stay</p>
      <h1 className="mt-2 font-display text-4xl font-bold text-navy">Hotels & Accommodation</h1>
      <p className="mt-2 max-w-2xl text-sm text-navy/70">Browse stays with live room availability. Room prices and availability are verified by our server before you add them to your trip selection.</p>

      <form onSubmit={submit} className="mt-8 grid gap-3 rounded-2xl border border-navy/10 bg-white p-5 shadow-soft md:grid-cols-3">
        <select value={filters.city} onChange={(e) => setFilters({ ...filters, city: e.target.value })} className="rounded-xl border border-navy/15 px-4 py-3 text-sm outline-none focus:border-saffron">
          <option value="">All cities</option>
          <option value="Prayagraj">Prayagraj</option>
          <option value="Varanasi">Varanasi</option>
          <option value="Ayodhya">Ayodhya</option>
        </select>
        <input value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} placeholder="Search hotel, area..." className="rounded-xl border border-navy/15 px-4 py-3 text-sm outline-none focus:border-saffron" />
        <div className="flex gap-2">
          <button className="flex-1 rounded-xl bg-navy px-4 py-3 text-sm font-semibold text-white hover:bg-saffron">Search Stays</button>
          <button type="button" onClick={() => { setFilters({ city: '', search: '' }); setSearchParams({}); }} className="rounded-xl border border-navy/15 px-4 py-3 text-sm text-navy">Reset</button>
        </div>
      </form>

      {count > 0 && (
        <Link to="/selection" className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-navy px-5 py-4 text-white shadow-soft">
          <span className="text-sm">You have <strong>{count}</strong> service(s) in your trip selection</span>
          <span className="text-sm font-semibold text-gold">Est. total: {formatINR(totalAmount)} → Review selection</span>
        </Link>
      )}

      {loading ? (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{[1,2,3].map((i) => <div key={i} className="h-80 animate-pulse rounded-2xl bg-white" />)}</div>
      ) : hotels.length === 0 ? (
        <div className="mt-8 rounded-2xl bg-white p-10 text-center text-sm text-navy/70">No stays match your filters.</div>
      ) : (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{hotels.map((h) => <HotelCard key={h._id} hotel={h} />)}</div>
      )}
    </div>
  );
}
