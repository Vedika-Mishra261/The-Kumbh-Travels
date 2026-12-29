import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { inventoryApi, TRANSPORT_TYPE_LABELS } from '../../services/inventory.service.js';
import { formatINR } from '../../components/ui/PackageCard.jsx';
import { useSelection } from '../../context/SelectionContext.jsx';

function TransportCard({ item }) {
  const [form, setForm] = useState({
    date: item.availableDates?.[0] ? new Date(item.availableDates[0]).toISOString().slice(0, 10) : '',
    passengers: Math.min(item.passengerCapacity, 4),
    quantity: 1,
  });
  const [quote, setQuote] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [added, setAdded] = useState(false);
  const { addTransport } = useSelection();

  const verify = async (e) => {
    e.preventDefault();
    setError(''); setQuote(null); setAdded(false); setLoading(true);
    try {
      const res = await inventoryApi.verifyTransport({
        transportId: item._id,
        date: form.date,
        passengers: Number(form.passengers),
        quantity: Number(form.quantity),
      });
      setQuote(res);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not verify transport');
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    if (!quote?.available) return;
    addTransport({
      transportId: item._id,
      name: item.name,
      type: item.type,
      pickupLocation: item.pickupLocation,
      dropLocation: item.dropLocation,
      date: form.date,
      passengers: Number(form.passengers),
      quantity: Number(form.quantity),
      pricingType: quote.pricingType,
      price: quote.price,
      totalAmount: quote.totalAmount,
      isSample: item.isSample,
    });
    setAdded(true);
  };

  return (
    <article className="rounded-2xl border border-navy/10 bg-white p-6 shadow-soft">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-saffron/10 px-2.5 py-1 font-semibold text-saffron">{TRANSPORT_TYPE_LABELS[item.type]}</span>
          <span className="text-navy/60">{item.journeyDurationHours}h journey</span>
          {item.isSample && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">Sample</span>}
        </div>
        <span className="font-bold text-navy">{formatINR(item.price)} <span className="font-normal text-navy/60">/{item.pricingType === 'per_seat' ? 'seat' : 'vehicle'}</span></span>
      </div>
      <h3 className="mt-3 font-display text-xl font-bold text-navy">{item.name}</h3>
      <p className="mt-2 text-sm text-navy/75"><strong>Pickup:</strong> {item.pickupLocation} → <strong>Drop:</strong> {item.dropLocation}</p>
      <p className="mt-1 text-xs text-navy/60">Capacity: {item.passengerCapacity} passengers • Available units: {item.availableUnits}</p>
      <p className="mt-2 text-xs text-navy/70">{item.description}</p>

      <form onSubmit={verify} className="mt-4 grid gap-3 rounded-xl bg-cream/70 p-4 sm:grid-cols-4">
        <label className="text-xs text-navy/70">Travel date
          <input type="date" required value={form.date} onChange={(e) => { setForm({ ...form, date: e.target.value }); setQuote(null); setAdded(false); }} className="mt-1 w-full rounded-lg border border-navy/15 bg-white px-3 py-2 text-sm" />
        </label>
        <label className="text-xs text-navy/70">Passengers
          <input type="number" min="1" value={form.passengers} onChange={(e) => { setForm({ ...form, passengers: e.target.value }); setQuote(null); setAdded(false); }} className="mt-1 w-full rounded-lg border border-navy/15 bg-white px-3 py-2 text-sm" />
        </label>
        <label className="text-xs text-navy/70">{item.pricingType === 'per_seat' ? 'Seats' : 'Vehicles'}
          <input type="number" min="1" value={form.quantity} onChange={(e) => { setForm({ ...form, quantity: e.target.value }); setQuote(null); setAdded(false); }} className="mt-1 w-full rounded-lg border border-navy/15 bg-white px-3 py-2 text-sm" />
        </label>
        <div className="flex items-end">
          <button disabled={loading} className="w-full rounded-lg bg-navy px-3 py-2.5 text-xs font-semibold text-white hover:bg-saffron disabled:opacity-50">{loading ? 'Verifying...' : 'Verify'}</button>
        </div>
      </form>

      {error && <div className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{error}</div>}
      {quote && (
        <div className={`mt-3 rounded-xl px-4 py-3 text-sm ${quote.available ? 'bg-emerald-50 text-emerald-900' : 'bg-amber-50 text-amber-900'}`}>
          {quote.available ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span>Verified total: <strong>{formatINR(quote.totalAmount)}</strong></span>
              <button type="button" onClick={handleAdd} className="rounded-xl bg-saffron px-4 py-2 text-xs font-semibold text-white hover:bg-marigold">{added ? 'Added ✓ (Update)' : 'Add to Selection'}</button>
            </div>
          ) : (
            <span>Unavailable: {quote.reason}</span>
          )}
          {added && <div className="mt-2 text-xs font-medium">Added to your selection. <Link to="/selection" className="underline">Review selection</Link></div>}
        </div>
      )}
    </article>
  );
}

export default function TransportPage() {
  const [transports, setTransports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({ type: '', pickup: '', drop: '', date: '', passengers: '' });
  const [applied, setApplied] = useState({});
  const { count, totalAmount } = useSelection();

  useEffect(() => {
    setLoading(true);
    inventoryApi.transports(applied)
      .then((d) => setTransports(d.transports))
      .catch(() => setTransports([]))
      .finally(() => setLoading(false));
  }, [JSON.stringify(applied)]);

  const submit = (e) => {
    e.preventDefault();
    const clean = {};
    Object.entries(filters).forEach(([k, v]) => { if (v) clean[k] = v; });
    setApplied(clean);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <p className="text-sm font-semibold tracking-[0.18em] text-saffron uppercase">Travel</p>
      <h1 className="mt-2 font-display text-4xl font-bold text-navy">Transportation Services</h1>
      <p className="mt-2 max-w-2xl text-sm text-navy/70">Buses, private cars, and tempo travellers for pilgrimage routes. Availability and fares are verified by our backend.</p>

      <form onSubmit={submit} className="mt-8 grid gap-3 rounded-2xl border border-navy/10 bg-white p-5 shadow-soft md:grid-cols-6">
        <select value={filters.type} onChange={(e) => setFilters({ ...filters, type: e.target.value })} className="rounded-xl border border-navy/15 px-3 py-3 text-sm">
          <option value="">All types</option>
          {Object.entries(TRANSPORT_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <input placeholder="Pickup city/area" value={filters.pickup} onChange={(e) => setFilters({ ...filters, pickup: e.target.value })} className="rounded-xl border border-navy/15 px-3 py-3 text-sm" />
        <input placeholder="Drop city/area" value={filters.drop} onChange={(e) => setFilters({ ...filters, drop: e.target.value })} className="rounded-xl border border-navy/15 px-3 py-3 text-sm" />
        <input type="date" value={filters.date} onChange={(e) => setFilters({ ...filters, date: e.target.value })} className="rounded-xl border border-navy/15 px-3 py-3 text-sm" />
        <input type="number" min="1" placeholder="Passengers" value={filters.passengers} onChange={(e) => setFilters({ ...filters, passengers: e.target.value })} className="rounded-xl border border-navy/15 px-3 py-3 text-sm" />
        <button className="rounded-xl bg-navy px-4 py-3 text-sm font-semibold text-white hover:bg-saffron">Search</button>
      </form>

      {count > 0 && (
        <Link to="/selection" className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-navy px-5 py-4 text-white shadow-soft">
          <span className="text-sm">You have <strong>{count}</strong> service(s) in your trip selection</span>
          <span className="text-sm font-semibold text-gold">Est. total: {formatINR(totalAmount)} → Review selection</span>
        </Link>
      )}

      {loading ? (
        <div className="mt-8 space-y-4">{[1,2,3].map((i) => <div key={i} className="h-56 animate-pulse rounded-2xl bg-white" />)}</div>
      ) : transports.length === 0 ? (
        <div className="mt-8 rounded-2xl bg-white p-10 text-center text-sm text-navy/70">No transport services match your search.</div>
      ) : (
        <div className="mt-8 grid gap-6 lg:grid-cols-2">{transports.map((t) => <TransportCard key={t._id} item={t} />)}</div>
      )}
    </div>
  );
}
