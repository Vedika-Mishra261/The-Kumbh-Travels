import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSelection } from '../../context/SelectionContext.jsx';
import { bookingApi } from '../../services/booking.service.js';
import { catalogApi } from '../../services/catalog.service.js';
import { formatINR } from '../../components/ui/PackageCard.jsx';

const todayISO = () => new Date().toISOString().slice(0, 10);
const fmtDay = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export default function BookingCheckoutPage() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const { user } = useAuth();
  const { selection, removeRoom, removeTransport } = useSelection();

  const [packageId, setPackageId] = useState(params.get('packageId') || '');
  const [pkg, setPkg] = useState(null);
  const [allPackages, setAllPackages] = useState([]);
  const [travelDate, setTravelDate] = useState(params.get('travelDate') || '');
  const [passengers, setPassengers] = useState({
    fullName: user?.name || '',
    email: user?.email || '',
    mobile: user?.phone || '',
    adults: Number(params.get('adults')) || 2,
    children: Number(params.get('children')) || 0,
    specialRequirements: '',
  });
  const [roomKeys, setRoomKeys] = useState(() => selection.rooms.map((r) => r.key));
  const [transportKeys, setTransportKeys] = useState(() => selection.transports.map((t) => t.key));

  const [quote, setQuote] = useState(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  useEffect(() => {
    catalogApi.packages({ limit: 50 }).then((d) => setAllPackages(d.packages || [])).catch(() => {});
  }, []);

  useEffect(() => {
    if (!packageId) { setPkg(null); return; }
    catalogApi.packageById(packageId)
      .then((d) => {
        setPkg(d.package);
        const future = (d.package.availableDates || []).map((x) => new Date(x).toISOString().slice(0, 10)).filter((x) => x >= todayISO());
        setTravelDate((prev) => prev || future[0] || '');
      })
      .catch(() => setPkg(null));
  }, [packageId]);

  const chosenRooms = useMemo(() => selection.rooms.filter((r) => roomKeys.includes(r.key)), [selection.rooms, roomKeys]);
  const chosenTransports = useMemo(() => selection.transports.filter((t) => transportKeys.includes(t.key)), [selection.transports, transportKeys]);

  const buildPayload = () => ({
    packageId: packageId || undefined,
    travelDate: travelDate || chosenRooms[0]?.checkIn || todayISO(),
    passengers: {
      fullName: passengers.fullName.trim(),
      email: passengers.email.trim(),
      mobile: passengers.mobile.trim(),
      adults: Number(passengers.adults),
      children: Number(passengers.children),
      specialRequirements: passengers.specialRequirements || '',
    },
    rooms: chosenRooms.map((r) => ({
      roomId: r.roomId,
      roomsRequested: Number(r.roomsRequested),
      checkIn: r.checkIn,
      checkOut: r.checkOut,
      guests: Number(r.guests),
    })),
    transports: chosenTransports.map((t) => ({
      transportId: t.transportId,
      quantity: Number(t.quantity),
      date: t.date,
      passengers: Number(t.passengers),
    })),
  });

  useEffect(() => {
    let active = true;
    const hasItems = packageId || chosenRooms.length > 0 || chosenTransports.length > 0;
    if (!hasItems || passengers.fullName.trim().length < 2 || !passengers.email.includes('@')) {
      setQuote(null);
      return;
    }
    setQuoteLoading(true);
    setQuoteError('');
    const timer = setTimeout(() => {
      bookingApi.quote(buildPayload())
        .then((q) => { if (active) { setQuote(q); setQuoteError(''); } })
        .catch((err) => { if (active) { setQuote(null); setQuoteError(err.response?.data?.message || 'Could not verify availability for these dates'); } })
        .finally(() => { if (active) setQuoteLoading(false); });
    }, 450);
    return () => { active = false; clearTimeout(timer); };
  }, [packageId, travelDate, passengers.fullName, passengers.email, passengers.mobile, passengers.adults, passengers.children, roomKeys.join(','), transportKeys.join(',')]);

  const toggleRoom = (key) => setRoomKeys((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  const toggleTransport = (key) => setTransportKeys((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));

  const onSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    setSubmitting(true);
    try {
      const booking = await bookingApi.create(buildPayload());
      chosenRooms.forEach((r) => removeRoom(r.key));
      chosenTransports.forEach((t) => removeTransport(t.key));
      nav(`/bookings/${booking._id}`, { replace: true });
    } catch (err) {
      setSubmitError(err.response?.data?.message || 'Could not create booking');
      setSubmitting(false);
    }
  };

  const futureDates = useMemo(() => {
    if (!pkg) return [];
    return (pkg.availableDates || []).map((x) => new Date(x).toISOString().slice(0, 10)).filter((x) => x >= todayISO());
  }, [pkg]);

  const hasAnySelection = Boolean(packageId) || chosenRooms.length > 0 || chosenTransports.length > 0;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <p className="text-sm font-semibold tracking-[0.18em] text-saffron uppercase">Checkout</p>
      <h1 className="mt-1 font-display text-4xl font-bold text-navy">Review Your Journey</h1>
      <p className="mt-2 text-sm text-navy/70">Every price and seat is verified on the server. Your booking will be held as <span className="font-semibold">Payment Pending</span> until payment is completed.</p>

      <form onSubmit={onSubmit} className="mt-8 grid gap-8 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <section className="rounded-2xl border border-navy/10 bg-white p-6 shadow-soft">
            <h2 className="font-display text-xl font-bold text-navy">1. Package & Travel Date</h2>
            <div className="mt-4 space-y-4">
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-navy">Package (optional if booking stays/transport only)</span>
                <select value={packageId} onChange={(e) => { setPackageId(e.target.value); setTravelDate(''); }} className="w-full rounded-xl border border-navy/15 bg-white px-4 py-3 text-sm outline-none focus:border-saffron">
                  <option value="">No package — stays / transport only</option>
                  {allPackages.map((p) => <option key={p._id} value={p._id}>{p.title} — {formatINR(p.pricePerPerson)}/person</option>)}
                </select>
              </label>
              {pkg && (
                <div className="rounded-xl bg-cream p-4 text-sm">
                  <div className="font-semibold text-navy">{pkg.title}</div>
                  <div className="mt-1 text-xs text-navy/70">{pkg.durationDays} Days / {pkg.durationNights} Nights • {pkg.destinationName} • {pkg.availableSeats} seats left</div>
                </div>
              )}
              <label className="block max-w-xs">
                <span className="mb-1 block text-sm font-medium text-navy">Travel date</span>
                {pkg && futureDates.length > 0 ? (
                  <select value={travelDate} onChange={(e) => setTravelDate(e.target.value)} required className="w-full rounded-xl border border-navy/15 bg-white px-4 py-3 text-sm outline-none focus:border-saffron">
                    {futureDates.map((d) => <option key={d} value={d}>{fmtDay(d)}</option>)}
                  </select>
                ) : (
                  <input type="date" min={todayISO()} value={travelDate} onChange={(e) => setTravelDate(e.target.value)} required className="w-full rounded-xl border border-navy/15 px-4 py-3 text-sm outline-none focus:border-saffron" />
                )}
              </label>
            </div>
          </section>

          <section className="rounded-2xl border border-navy/10 bg-white p-6 shadow-soft">
            <h2 className="font-display text-xl font-bold text-navy">2. Passenger Information</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <label className="block sm:col-span-2">
                <span className="mb-1 block text-sm font-medium text-navy">Full name (lead traveller)</span>
                <input required minLength={2} value={passengers.fullName} onChange={(e) => setPassengers({ ...passengers, fullName: e.target.value })} className="w-full rounded-xl border border-navy/15 px-4 py-3 text-sm outline-none focus:border-saffron" />
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-navy">Email address</span>
                <input type="email" required value={passengers.email} onChange={(e) => setPassengers({ ...passengers, email: e.target.value })} className="w-full rounded-xl border border-navy/15 px-4 py-3 text-sm outline-none focus:border-saffron" />
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-navy">Mobile number</span>
                <input required placeholder="+91 98765 43210" value={passengers.mobile} onChange={(e) => setPassengers({ ...passengers, mobile: e.target.value })} className="w-full rounded-xl border border-navy/15 px-4 py-3 text-sm outline-none focus:border-saffron" />
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-navy">Adults</span>
                <input type="number" min={1} max={100} value={passengers.adults} onChange={(e) => setPassengers({ ...passengers, adults: Math.max(1, Number(e.target.value) || 1) })} className="w-full rounded-xl border border-navy/15 px-4 py-3 text-sm outline-none focus:border-saffron" />
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-medium text-navy">Children</span>
                <input type="number" min={0} max={100} value={passengers.children} onChange={(e) => setPassengers({ ...passengers, children: Math.max(0, Number(e.target.value) || 0) })} className="w-full rounded-xl border border-navy/15 px-4 py-3 text-sm outline-none focus:border-saffron" />
              </label>
              <label className="block sm:col-span-2">
                <span className="mb-1 block text-sm font-medium text-navy">Special requirements (optional)</span>
                <textarea rows={3} maxLength={1000} placeholder="Dietary preferences, mobility assistance, senior citizen needs..." value={passengers.specialRequirements} onChange={(e) => setPassengers({ ...passengers, specialRequirements: e.target.value })} className="w-full rounded-xl border border-navy/15 px-4 py-3 text-sm outline-none focus:border-saffron" />
              </label>
            </div>
          </section>

          <section className="rounded-2xl border border-navy/10 bg-white p-6 shadow-soft">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-xl font-bold text-navy">3. Stays & Transport Add-ons</h2>
              <div className="flex gap-3 text-xs">
                <Link to="/accommodation" className="font-semibold text-saffron hover:underline">+ Add Stays</Link>
                <Link to="/transport" className="font-semibold text-saffron hover:underline">+ Add Transport</Link>
              </div>
            </div>
            {selection.rooms.length === 0 && selection.transports.length === 0 ? (
              <p className="mt-4 text-sm text-navy/60">No stay or transport services selected. You can add verified rooms and cabs/buses above.</p>
            ) : (
              <div className="mt-4 space-y-3">
                {selection.rooms.map((r) => (
                  <label key={r.key} className="flex cursor-pointer items-start gap-3 rounded-xl border border-navy/10 p-4 hover:bg-cream/50">
                    <input type="checkbox" checked={roomKeys.includes(r.key)} onChange={() => toggleRoom(r.key)} className="mt-1" />
                    <div className="flex-1">
                      <div className="text-sm font-semibold text-navy">{r.hotelName} • {r.roomType}</div>
                      <div className="text-xs text-navy/60">{r.checkIn} → {r.checkOut} • {r.roomsRequested} room(s) • {r.guests} guest(s)</div>
                    </div>
                    <div className="text-sm font-semibold text-navy">{formatINR(r.totalAmount)}</div>
                  </label>
                ))}
                {selection.transports.map((t) => (
                  <label key={t.key} className="flex cursor-pointer items-start gap-3 rounded-xl border border-navy/10 p-4 hover:bg-cream/50">
                    <input type="checkbox" checked={transportKeys.includes(t.key)} onChange={() => toggleTransport(t.key)} className="mt-1" />
                    <div className="flex-1">
                      <div className="text-sm font-semibold text-navy">{t.name}</div>
                      <div className="text-xs text-navy/60">{t.date} • {t.pickupLocation} → {t.dropLocation} • {t.quantity} unit(s)</div>
                    </div>
                    <div className="text-sm font-semibold text-navy">{formatINR(t.totalAmount)}</div>
                  </label>
                ))}
              </div>
            )}
          </section>
        </div>

        <aside className="lg:col-span-1">
          <div className="sticky top-24 rounded-2xl border border-navy/10 bg-white p-6 shadow-soft">
            <h3 className="font-display text-xl font-bold text-navy">Booking Summary</h3>
            {quoteError && <div className="mt-4 rounded-xl bg-red-50 p-3 text-xs text-red-700">{quoteError}</div>}
            {!quoteError && quoteLoading && <p className="mt-4 text-xs text-navy/60">Verifying live availability...</p>}
            {quote ? (
              <div className="mt-5 space-y-3 text-sm">
                {quote.pricing.packageAmount > 0 && (
                  <div className="flex justify-between">
                    <span className="text-navy/70">Package ({quote.passengers.totalGuests} guests)</span>
                    <span className="font-semibold text-navy">{formatINR(quote.pricing.packageAmount)}</span>
                  </div>
                )}
                {quote.rooms.map((r, i) => (
                  <div key={i} className="flex justify-between gap-2">
                    <span className="text-navy/70">{r.roomType} ({r.roomsRequested} × {r.nights}N)</span>
                    <span className="font-semibold text-navy">{formatINR(r.totalAmount)}</span>
                  </div>
                ))}
                {quote.transports.map((t, i) => (
                  <div key={i} className="flex justify-between gap-2">
                    <span className="text-navy/70">{t.name} ({t.quantity})</span>
                    <span className="font-semibold text-navy">{formatINR(t.totalAmount)}</span>
                  </div>
                ))}
                <div className="flex items-center justify-between border-t border-navy/10 pt-4">
                  <span className="font-semibold text-navy">Total Amount</span>
                  <span className="font-display text-2xl font-bold text-navy">{formatINR(quote.pricing.totalAmount)}</span>
                </div>
                <p className="text-xs text-emerald-700">✓ Availability & prices verified by server</p>
              </div>
            ) : (
              <p className="mt-4 text-xs text-navy/60">{hasAnySelection ? 'Fill in traveller name & valid email to get a live server quote.' : 'Select a package or at least one stay/transport service.'}</p>
            )}

            {submitError && <div className="mt-4 rounded-xl bg-red-50 p-3 text-xs text-red-700">{submitError}</div>}

            <button
              type="submit"
              disabled={submitting || !quote || quoteLoading || Boolean(quoteError)}
              className="mt-6 w-full rounded-xl bg-saffron px-4 py-3.5 text-sm font-semibold text-white shadow-soft transition hover:bg-navy disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? 'Reserving your booking...' : 'Confirm Booking Details →'}
            </button>
            <p className="mt-3 text-center text-xs text-navy/60">Next: complete online payment to confirm your booking. No payment is charged on this step.</p>
          </div>
        </aside>
      </form>
    </div>
  );
}
