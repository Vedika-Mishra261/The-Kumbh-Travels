import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { bookingApi, BOOKING_STATUS_LABELS, BOOKING_STATUS_STYLES } from '../../services/booking.service.js';
import { formatINR } from '../../components/ui/PackageCard.jsx';

const FILTERS = [
  ['all', 'All'],
  ['payment_pending', 'Payment Pending'],
  ['confirmed', 'Confirmed'],
  ['refund_pending', 'Refund Pending'],
  ['cancelled', 'Cancelled'],
  ['refunded', 'Refunded'],
];

const fmtDay = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export default function MyBookingsPage() {
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ bookings: [], pagination: { page: 1, pages: 1, total: 0 } });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    bookingApi.my({ status, page, limit: 10 })
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [status, page]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold tracking-[0.18em] text-saffron uppercase">My Journeys</p>
          <h1 className="mt-1 font-display text-4xl font-bold text-navy">My Bookings</h1>
        </div>
        <Link to="/packages" className="rounded-xl bg-saffron px-4 py-2.5 text-xs font-semibold text-white hover:bg-navy">Book a Package →</Link>
      </div>

      <div className="mt-6 flex flex-wrap gap-2">
        {FILTERS.map(([val, label]) => (
          <button key={val} onClick={() => { setStatus(val); setPage(1); }} className={`rounded-full px-4 py-2 text-xs font-semibold transition ${status === val ? 'bg-navy text-white' : 'bg-white text-navy hover:bg-cream'}`}>
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <p className="mt-10 text-sm text-navy/60">Loading your bookings...</p>
      ) : data.bookings.length === 0 ? (
        <div className="mt-8 rounded-2xl bg-white p-12 text-center shadow-soft">
          <p className="text-navy/70">No bookings found for this filter.</p>
          <Link to="/packages" className="mt-4 inline-block text-sm font-semibold text-saffron hover:underline">Explore pilgrimage packages →</Link>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {data.bookings.map((b) => (
            <Link key={b._id} to={`/bookings/${b._id}`} className="block rounded-2xl border border-navy/10 bg-white p-6 shadow-soft transition hover:border-saffron/40">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="font-mono text-sm font-bold text-navy">{b.bookingId}</div>
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${BOOKING_STATUS_STYLES[b.status] || ''}`}>{BOOKING_STATUS_LABELS[b.status] || b.status}</span>
              </div>
              <div className="mt-3 font-display text-lg font-bold text-navy">{b.packageSnapshot?.title || 'Stays & Transport Booking'}</div>
              <div className="mt-1 flex flex-wrap gap-x-5 gap-y-1 text-xs text-navy/60">
                <span>Travel Date: {fmtDay(b.travelDate)}</span>
                <span>Travellers: {b.passengers.totalGuests}</span>
                {b.rooms.length > 0 && <span>+ {b.rooms.length} stay(s)</span>}
                {b.transports.length > 0 && <span>+ {b.transports.length} transport(s)</span>}
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-navy/5 pt-3">
                <span className="text-sm font-bold text-navy">{formatINR(b.pricing.totalAmount)}</span>
                <span className="text-xs font-semibold text-saffron">View Details →</span>
              </div>
            </Link>
          ))}
          {data.pagination.pages > 1 && (
            <div className="flex items-center justify-center gap-4 pt-4 text-sm">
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
