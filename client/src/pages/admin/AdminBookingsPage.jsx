import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { bookingApi, BOOKING_STATUS_LABELS, BOOKING_STATUS_STYLES } from '../../services/booking.service.js';
import { formatINR } from '../../components/ui/PackageCard.jsx';

const fmtDay = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const ALLOWED = {
  pending: ['payment_pending', 'confirmed', 'cancelled'],
  payment_pending: ['pending', 'confirmed', 'cancelled'],
  confirmed: ['refund_pending', 'cancelled'],
  refund_pending: ['refunded', 'confirmed'],
  cancelled: [],
  refunded: [],
};

export default function AdminBookingsPage() {
  const [filters, setFilters] = useState({ status: 'all', search: '', from: '', to: '' });
  const [applied, setApplied] = useState(filters);
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ bookings: [], pagination: { pages: 1, total: 0 }, statusCounts: {}, summary: { revenue: 0 } });
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = () => {
    setLoading(true);
    bookingApi.adminAll({ ...applied, page, limit: 15 })
      .then(setData)
      .catch((e) => setErr(e.response?.data?.message || 'Could not load bookings'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [applied, page]);

  const changeStatus = async (booking, status) => {
    setErr(''); setMsg('');
    try {
      const note = window.prompt('Optional note for status change:', `Updated to ${BOOKING_STATUS_LABELS[status]}`);
      await bookingApi.adminUpdateStatus(booking._id, status, note || '');
      setMsg(`Booking ${booking.bookingId} updated to ${BOOKING_STATUS_LABELS[status]}.`);
      load();
    } catch (e) {
      setErr(e.response?.data?.message || 'Status update failed');
    }
  };

  const downloadPdf = async (b) => {
    try { await bookingApi.downloadInvoice(b._id, b.bookingId); } catch (e) { setErr(e.message); }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold tracking-[0.18em] text-saffron uppercase">Admin</p>
          <h1 className="mt-1 font-display text-4xl font-bold text-navy">Manage Bookings</h1>
        </div>
        <div className="flex gap-2 text-xs">
          <Link to="/admin/packages" className="rounded-lg bg-white px-3 py-2 font-semibold text-navy hover:bg-cream">Packages</Link>
          <Link to="/admin/inventory" className="rounded-lg bg-white px-3 py-2 font-semibold text-navy hover:bg-cream">Stays & Transport</Link>
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl bg-navy p-5 text-white shadow-soft">
          <div className="text-xs text-white/70">Total Bookings</div>
          <div className="mt-1 font-display text-3xl font-bold text-gold">{Object.values(data.statusCounts || {}).reduce((s, v) => s + v, 0)}</div>
        </div>
        <div className="rounded-2xl bg-white p-5 shadow-soft">
          <div className="text-xs text-navy/60">Payment Pending</div>
          <div className="mt-1 font-display text-2xl font-bold text-orange-700">{data.statusCounts?.payment_pending || 0}</div>
        </div>
        <div className="rounded-2xl bg-white p-5 shadow-soft">
          <div className="text-xs text-navy/60">Confirmed</div>
          <div className="mt-1 font-display text-2xl font-bold text-emerald-700">{data.statusCounts?.confirmed || 0}</div>
        </div>
        <div className="rounded-2xl bg-white p-5 shadow-soft">
          <div className="text-xs text-navy/60">Refund Pending</div>
          <div className="mt-1 font-display text-2xl font-bold text-purple-700">{data.statusCounts?.refund_pending || 0}</div>
        </div>
      </div>

      <form onSubmit={(e) => { e.preventDefault(); setPage(1); setApplied(filters); }} className="mt-6 grid gap-3 rounded-2xl bg-white p-4 shadow-soft sm:grid-cols-5">
        <select value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })} className="rounded-xl border border-navy/15 px-3 py-2.5 text-sm">
          <option value="all">All statuses</option>
          {Object.entries(BOOKING_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <input placeholder="Search ID, name, email, mobile" value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} className="rounded-xl border border-navy/15 px-3 py-2.5 text-sm sm:col-span-2" />
        <div className="flex gap-2 sm:col-span-1">
          <input type="date" title="From travel date" value={filters.from} onChange={(e) => setFilters({ ...filters, from: e.target.value })} className="w-full rounded-xl border border-navy/15 px-2 py-2 text-xs" />
        </div>
        <div className="flex gap-2">
          <input type="date" title="To travel date" value={filters.to} onChange={(e) => setFilters({ ...filters, to: e.target.value })} className="w-full rounded-xl border border-navy/15 px-2 py-2 text-xs" />
          <button className="rounded-xl bg-navy px-4 text-xs font-semibold text-white hover:bg-saffron">Filter</button>
        </div>
      </form>

      {msg && <div className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{msg}</div>}
      {err && <div className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{err}</div>}

      {loading ? (
        <p className="mt-8 text-sm text-navy/60">Loading bookings...</p>
      ) : data.bookings.length === 0 ? (
        <p className="mt-8 rounded-2xl bg-white p-10 text-center text-sm text-navy/60">No bookings match these filters.</p>
      ) : (
        <div className="mt-6 space-y-4">
          {data.bookings.map((b) => (
            <div key={b._id} className="rounded-2xl border border-navy/10 bg-white p-5 shadow-soft">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-mono text-sm font-bold text-navy">{b.bookingId}</span>
                    <span className={`rounded-full px-3 py-0.5 text-xs font-semibold ${BOOKING_STATUS_STYLES[b.status] || ''}`}>{BOOKING_STATUS_LABELS[b.status]}</span>
                    <Link to={`/bookings/${b._id}`} className="text-xs font-semibold text-saffron hover:underline">Full detail →</Link>
                  </div>
                  <div className="mt-2 text-sm font-semibold text-navy">{b.packageSnapshot?.title || 'Stays / Transport Booking'} • Travel {fmtDay(b.travelDate)}</div>
                  <div className="mt-1 text-xs text-navy/70">
                    {b.passengers.fullName} • {b.passengers.email} • {b.passengers.mobile} • {b.passengers.totalGuests} traveller(s)
                  </div>
                  {b.passengers.specialRequirements && <div className="mt-1 text-xs text-amber-800">Note: {b.passengers.specialRequirements}</div>}
                </div>
                <div className="text-right">
                  <div className="font-display text-xl font-bold text-navy">{formatINR(b.pricing.totalAmount)}</div>
                  <button onClick={() => downloadPdf(b)} className="mt-1 text-xs font-semibold text-navy/70 hover:text-saffron">Invoice PDF</button>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-navy/5 pt-3">
                <div className="text-xs text-navy/60">
                  {(b.rooms || []).length} room item(s), {(b.transports || []).length} transport item(s)
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {(ALLOWED[b.status] || []).length === 0 && <span className="text-xs text-navy/40">Final status</span>}
                  {(ALLOWED[b.status] || []).map((s) => (
                    <button key={s} onClick={() => changeStatus(b, s)} className="rounded-lg border border-navy/15 px-2.5 py-1 text-xs font-medium text-navy hover:border-saffron hover:text-saffron">
                      Mark {BOOKING_STATUS_LABELS[s]}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ))}
          {data.pagination.pages > 1 && (
            <div className="flex items-center justify-center gap-4 pt-2 text-sm">
              <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="rounded-lg bg-white px-3 py-1.5 disabled:opacity-40">Prev</button>
              <span className="text-xs text-navy/70">Page {data.pagination.page} of {data.pagination.pages}</span>
              <button disabled={page >= data.pagination.pages} onClick={() => setPage(page + 1)} className="rounded-lg bg-white px-3 py-1.5 disabled:opacity-40">Next</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
