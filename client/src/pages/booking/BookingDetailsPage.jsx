import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { bookingApi, BOOKING_STATUS_LABELS, BOOKING_STATUS_STYLES } from '../../services/booking.service.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatINR } from '../../components/ui/PackageCard.jsx';
import PaymentBox from '../../components/booking/PaymentBox.jsx';

const fmtDay = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '-');
const ALL_STATUSES = Object.keys(BOOKING_STATUS_LABELS);

export default function BookingDetailsPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [booking, setBooking] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [showCancel, setShowCancel] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [adminNote, setAdminNote] = useState('');
  const [adminStatus, setAdminStatus] = useState('');

  const load = () => {
    setLoading(true);
    bookingApi.byId(id)
      .then((b) => { setBooking(b); setAdminStatus(b.status); setError(''); })
      .catch((e) => setError(e.response?.data?.message || 'Booking not found'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [id]);

  const doCancel = async (e) => {
    e.preventDefault();
    setBusy(true); setError(''); setNotice('');
    try {
      const res = await bookingApi.cancel(booking._id, reason || 'Customer requested cancellation');
      setNotice(res.message);
      setShowCancel(false);
      setReason('');
      load();
    } catch (e2) {
      setError(e2.response?.data?.message || 'Cancellation failed');
    } finally {
      setBusy(false);
    }
  };

  const doInvoice = async () => {
    try { await bookingApi.downloadInvoice(booking._id, booking.bookingId); }
    catch (e) { setError(e.message); }
  };

  const doAdminStatus = async () => {
    setBusy(true); setError(''); setNotice('');
    try {
      await bookingApi.adminUpdateStatus(booking._id, adminStatus, adminNote || `Updated to ${BOOKING_STATUS_LABELS[adminStatus]}`);
      setAdminNote('');
      setNotice('Status updated.');
      load();
    } catch (e) {
      setError(e.response?.data?.message || 'Status update failed');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <div className="mx-auto max-w-4xl px-4 py-20 text-sm text-navy/70">Loading booking...</div>;
  if (error && !booking) return <div className="mx-auto max-w-4xl px-4 py-20 text-navy"><p>{error}</p><Link to="/my-bookings" className="mt-3 inline-block text-saffron">My Bookings</Link></div>;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <Link to={user?.role === 'admin' ? '/admin/bookings' : '/my-bookings'} className="text-sm text-saffron hover:text-navy">← Back to bookings</Link>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-navy/10 bg-white p-6 shadow-soft">
        <div>
          <div className="text-xs text-navy/60">Booking Reference</div>
          <h1 className="mt-1 font-mono text-2xl font-bold text-navy">{booking.bookingId}</h1>
          <div className="mt-2 text-sm text-navy/70">Travel Date: <span className="font-semibold text-navy">{fmtDay(booking.travelDate)}</span> • Booked {fmtDay(booking.createdAt)}</div>
        </div>
        <span className={`rounded-full px-4 py-1.5 text-xs font-bold ${BOOKING_STATUS_STYLES[booking.status] || 'bg-gray-100'}`}>
          {BOOKING_STATUS_LABELS[booking.status] || booking.status}
        </span>
      </div>

      {notice && <div className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</div>}
      {error && <div className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      {(booking.status === 'payment_pending' || booking.status === 'pending') && (
        <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
          <div className="font-bold">Your booking is NOT confirmed yet — payment is pending.</div>
          <p className="mt-1 text-xs leading-5">Seats/rooms/units are reserved for this booking right now. Complete payment in the Payment section below to confirm. If you don't wish to proceed, cancel below to release inventory immediately.</p>
        </div>
      )}

      <PaymentBox booking={booking} onUpdated={load} isAdmin={user?.role === 'admin'} />

      {booking.status === 'refund_pending' && (
        <div className="mt-6 rounded-2xl border border-purple-200 bg-purple-50 p-5 text-sm text-purple-900">
          <div className="font-bold">Refund Pending</div>
          <p className="mt-1 text-xs">Your cancellation has been recorded. Refund will be processed via the payment gateway / admin review.</p>
        </div>
      )}

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <section className="rounded-2xl border border-navy/10 bg-white p-6 shadow-soft">
          <h2 className="font-display text-lg font-bold text-navy">Passenger Details</h2>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-navy/60">Lead traveller</dt><dd className="font-medium text-navy">{booking.passengers.fullName}</dd></div>
            <div className="flex justify-between"><dt className="text-navy/60">Email</dt><dd className="font-medium text-navy">{booking.passengers.email}</dd></div>
            <div className="flex justify-between"><dt className="text-navy/60">Mobile</dt><dd className="font-medium text-navy">{booking.passengers.mobile}</dd></div>
            <div className="flex justify-between"><dt className="text-navy/60">Group</dt><dd className="font-medium text-navy">{booking.passengers.adults} adult(s), {booking.passengers.children} child(ren)</dd></div>
          </dl>
          {booking.passengers.specialRequirements && (
            <p className="mt-4 rounded-xl bg-cream p-3 text-xs text-navy/80"><strong>Notes:</strong> {booking.passengers.specialRequirements}</p>
          )}
        </section>

        <section className="rounded-2xl border border-navy/10 bg-white p-6 shadow-soft">
          <h2 className="font-display text-lg font-bold text-navy">Price Summary</h2>
          <div className="mt-4 space-y-2 text-sm">
            {booking.pricing.packageAmount > 0 && <div className="flex justify-between"><span className="text-navy/60">Package</span><span>{formatINR(booking.pricing.packageAmount)}</span></div>}
            {booking.pricing.hotelAmount > 0 && <div className="flex justify-between"><span className="text-navy/60">Accommodation</span><span>{formatINR(booking.pricing.hotelAmount)}</span></div>}
            {booking.pricing.transportAmount > 0 && <div className="flex justify-between"><span className="text-navy/60">Transport</span><span>{formatINR(booking.pricing.transportAmount)}</span></div>}
            <div className="flex justify-between border-t border-navy/10 pt-3 text-base font-bold text-navy">
              <span>Total</span><span>{formatINR(booking.pricing.totalAmount)}</span>
            </div>
          </div>
          <button onClick={doInvoice} className="mt-5 w-full rounded-xl bg-navy px-4 py-2.5 text-xs font-semibold text-white hover:bg-saffron">Download Invoice PDF</button>
          {booking.canCancel && user?.role !== 'admin' && (
            <button onClick={() => setShowCancel(!showCancel)} className="mt-3 w-full rounded-xl border border-red-200 px-4 py-2.5 text-xs font-semibold text-red-600 hover:bg-red-50">
              {showCancel ? 'Close Cancellation' : 'Cancel Booking'}
            </button>
          )}
        </section>
      </div>

      <section className="mt-6 rounded-2xl border border-navy/10 bg-white p-6 shadow-soft">
        <h2 className="font-display text-lg font-bold text-navy">Booked Services</h2>
        <div className="mt-4 divide-y divide-navy/10 text-sm">
          {booking.packageSnapshot?.title && (
            <div className="flex flex-wrap justify-between gap-2 py-3">
              <div>
                <div className="font-semibold text-navy">{booking.packageSnapshot.title}</div>
                <div className="text-xs text-navy/60">Package • {booking.packageSnapshot.durationDays}D/{booking.packageSnapshot.durationNights}N • {booking.passengers.totalGuests} travellers</div>
              </div>
              <div className="font-semibold text-navy">{formatINR(booking.pricing.packageAmount)}</div>
            </div>
          )}
          {booking.rooms.map((r, i) => (
            <div key={i} className="flex flex-wrap justify-between gap-2 py-3">
              <div>
                <div className="font-semibold text-navy">{r.hotelName} — {r.roomType}</div>
                <div className="text-xs text-navy/60">{fmtDay(r.checkIn)} → {fmtDay(r.checkOut)} • {r.roomsRequested} room(s) • {r.nights} night(s)</div>
              </div>
              <div className="font-semibold text-navy">{formatINR(r.totalAmount)}</div>
            </div>
          ))}
          {booking.transports.map((t, i) => (
            <div key={i} className="flex flex-wrap justify-between gap-2 py-3">
              <div>
                <div className="font-semibold text-navy">{t.name}</div>
                <div className="text-xs text-navy/60">{fmtDay(t.date)} • {t.pickupLocation} → {t.dropLocation} • {t.quantity} unit(s)</div>
              </div>
              <div className="font-semibold text-navy">{formatINR(t.totalAmount)}</div>
            </div>
          ))}
        </div>
        {booking.packageSnapshot?.cancellationPolicy && (
          <p className="mt-4 rounded-xl bg-cream p-3 text-xs text-navy/70"><strong>Cancellation policy:</strong> {booking.packageSnapshot.cancellationPolicy}</p>
        )}
      </section>

      {showCancel && (
        <form onSubmit={doCancel} className="mt-6 rounded-2xl border border-red-200 bg-white p-6 shadow-soft">
          <h3 className="font-semibold text-red-700">Confirm Cancellation</h3>
          <p className="mt-1 text-xs text-navy/70">{booking.status === 'confirmed' ? 'Since payment is already confirmed, your booking will move to Refund Pending for admin review.' : 'Your held seats/rooms/transport will be released immediately and the booking marked Cancelled.'}</p>
          <textarea required minLength={3} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Please share your reason for cancellation..." className="mt-3 w-full rounded-xl border border-navy/15 p-3 text-sm outline-none focus:border-red-400" />
          <button disabled={busy} className="mt-3 rounded-xl bg-red-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60">{busy ? 'Cancelling...' : 'Confirm Cancellation'}</button>
        </form>
      )}

      <section className="mt-6 rounded-2xl border border-navy/10 bg-white p-6 shadow-soft">
        <h2 className="font-display text-lg font-bold text-navy">Status History</h2>
        <ul className="mt-4 space-y-3">
          {(booking.statusHistory || []).slice().reverse().map((h, i) => (
            <li key={i} className="flex items-start gap-3 text-sm">
              <span className="mt-1.5 h-2 w-2 rounded-full bg-saffron" />
              <div>
                <span className="font-semibold text-navy">{BOOKING_STATUS_LABELS[h.status] || h.status}</span>
                <span className="text-xs text-navy/60"> — {new Date(h.at).toLocaleString('en-IN')}</span>
                {h.note && <p className="text-xs text-navy/70">{h.note}</p>}
              </div>
            </li>
          ))}
        </ul>
      </section>

      {user?.role === 'admin' && (
        <section className="mt-6 rounded-2xl border border-saffron/30 bg-white p-6 shadow-soft">
          <h2 className="font-display text-lg font-bold text-navy">Admin Status Control</h2>
          <div className="mt-3 flex flex-wrap gap-3">
            <select value={adminStatus} onChange={(e) => setAdminStatus(e.target.value)} className="rounded-xl border border-navy/15 bg-white px-3 py-2 text-sm">
              {ALL_STATUSES.map((s) => <option key={s} value={s}>{BOOKING_STATUS_LABELS[s]}</option>)}
            </select>
            <input placeholder="Admin note (optional)" value={adminNote} onChange={(e) => setAdminNote(e.target.value)} className="flex-1 rounded-xl border border-navy/15 px-3 py-2 text-sm" />
            <button type="button" disabled={busy || adminStatus === booking.status} onClick={doAdminStatus} className="rounded-xl bg-navy px-4 py-2 text-xs font-semibold text-white hover:bg-saffron disabled:opacity-50">Apply Status</button>
          </div>
        </section>
      )}
    </div>
  );
}
