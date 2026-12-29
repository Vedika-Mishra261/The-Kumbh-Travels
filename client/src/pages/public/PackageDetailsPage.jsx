import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { catalogApi, CATEGORY_LABELS } from '../../services/catalog.service.js';
import { formatINR } from '../../components/ui/PackageCard.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useWishlist } from '../../context/WishlistContext.jsx';
import StarRating from '../../components/ui/StarRating.jsx';
import ReviewsSection from '../../components/reviews/ReviewsSection.jsx';

const todayISO = () => new Date().toISOString().slice(0, 10);
const fmtDay = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export default function PackageDetailsPage() {
  const { slug } = useParams();
  const nav = useNavigate();
  const { isAuthed } = useAuth();
  const { isSaved, toggle } = useWishlist();
  const [wishErr, setWishErr] = useState('');
  const [pkg, setPkg] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [travelDate, setTravelDate] = useState('');
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);

  useEffect(() => {
    if (!pkg) return;
    const future = (pkg.availableDates || []).map((d) => new Date(d).toISOString().slice(0, 10)).filter((d) => d >= todayISO());
    setTravelDate((prev) => prev || future[0] || '');
  }, [pkg]);

  const futureDates = useMemo(() => {
    if (!pkg) return [];
    return (pkg.availableDates || []).map((d) => new Date(d).toISOString().slice(0, 10)).filter((d) => d >= todayISO());
  }, [pkg]);

  const startBooking = (e) => {
    e.preventDefault();
    if (!travelDate || !pkg) return;
    const q = new URLSearchParams({ packageId: pkg._id, travelDate, adults: String(adults), children: String(children) }).toString();
    const target = `/checkout?${q}`;
    if (isAuthed) nav(target);
    else nav('/login', { state: { from: target } });
  };

  useEffect(() => {
    setLoading(true);
    catalogApi.packageBySlug(slug)
      .then((d) => setPkg(d.package))
      .catch(() => setError('Package not found.'))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) return <div className="mx-auto max-w-6xl px-4 py-20 text-sm text-navy/70">Loading package...</div>;
  if (error || !pkg) return <div className="mx-auto max-w-6xl px-4 py-20 text-navy"><p>{error}</p><Link to="/packages" className="mt-3 inline-block text-saffron">Back to packages</Link></div>;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <Link to="/packages" className="text-sm text-saffron hover:text-navy">← All packages</Link>
      <div className="mt-4 grid gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2">
          {pkg.coverImage && <img src={pkg.coverImage} alt={pkg.title} className="h-72 w-full rounded-3xl object-cover sm:h-96" />}
          <div className="mt-5 flex flex-wrap items-center gap-2 text-xs">
            <span className="rounded-full bg-saffron/10 px-3 py-1 font-semibold text-saffron">{CATEGORY_LABELS[pkg.category] || pkg.category}</span>
            <span className="rounded-full bg-cream px-3 py-1 text-navy">{pkg.durationDays} Days / {pkg.durationNights} Nights</span>
            <span className="rounded-full bg-cream px-3 py-1 text-navy">{pkg.destinationName}</span>
            {pkg.isSample && <span className="rounded-full bg-amber-100 px-3 py-1 font-semibold text-amber-800">Sample Listing</span>}
          </div>
          <h1 className="mt-4 font-display text-4xl font-bold text-navy">{pkg.title}</h1>
          <a href="#reviews" className="mt-3 inline-flex items-center gap-2 text-sm text-navy/75 hover:text-saffron">
            <StarRating value={pkg.averageRating || 0} size={16} />
            {pkg.reviewsCount > 0 ? <span className="font-semibold">{Number(pkg.averageRating).toFixed(1)} ({pkg.reviewsCount} reviews)</span> : <span>No reviews yet</span>}
          </a>
          <p className="mt-4 leading-7 text-navy/80">{pkg.description}</p>

          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-navy/10 bg-white p-5 shadow-soft">
              <h3 className="font-semibold text-navy">Accommodation</h3>
              <p className="mt-2 text-sm text-navy/75">{pkg.accommodationDetails || 'Details provided on booking.'}</p>
            </div>
            <div className="rounded-2xl border border-navy/10 bg-white p-5 shadow-soft">
              <h3 className="font-semibold text-navy">Transportation</h3>
              <p className="mt-2 text-sm text-navy/75">{pkg.transportationDetails || 'Details provided on booking.'}</p>
            </div>
          </div>

          <div className="mt-8 rounded-2xl border border-navy/10 bg-white p-6 shadow-soft">
            <h2 className="font-display text-2xl font-bold text-navy">Itinerary</h2>
            <div className="mt-4 space-y-4">
              {(pkg.itinerary || []).map((d) => (
                <div key={d.day} className="rounded-xl bg-cream p-4">
                  <div className="text-sm font-semibold text-saffron">Day {d.day}</div>
                  <div className="font-semibold text-navy">{d.title}</div>
                  {d.description && <p className="mt-1 text-sm text-navy/70">{d.description}</p>}
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 grid gap-6 sm:grid-cols-2">
            <div className="rounded-2xl border border-navy/10 bg-white p-6 shadow-soft">
              <h3 className="font-semibold text-navy">Inclusions</h3>
              <ul className="mt-3 space-y-2 text-sm text-navy/75">{(pkg.inclusions || []).map((i) => <li key={i}>• {i}</li>)}</ul>
            </div>
            <div className="rounded-2xl border border-navy/10 bg-white p-6 shadow-soft">
              <h3 className="font-semibold text-navy">Exclusions</h3>
              <ul className="mt-3 space-y-2 text-sm text-navy/75">{(pkg.exclusions || []).map((i) => <li key={i}>• {i}</li>)}</ul>
            </div>
          </div>

          <div className="mt-6 rounded-2xl border border-navy/10 bg-white p-6 shadow-soft">
            <h3 className="font-semibold text-navy">Cancellation Policy</h3>
            <p className="mt-2 text-sm text-navy/75">{pkg.cancellationPolicy}</p>
          </div>

          <ReviewsSection
            packageId={pkg._id}
            onSummaryChange={(s) => setPkg((prev) => (prev ? { ...prev, averageRating: s.averageRating, reviewsCount: s.reviewsCount } : prev))}
          />
        </div>

        <aside className="lg:col-span-1">
          <div className="sticky top-24 rounded-2xl border border-navy/10 bg-white p-6 shadow-soft">
            <div className="text-xs text-navy/60">Starting price</div>
            <div className="font-display text-3xl font-bold text-navy">{formatINR(pkg.pricePerPerson)} <span className="text-sm font-normal text-navy/60">/ person</span></div>
            <div className="mt-2 text-xs text-saffron">{pkg.availableSeats} of {pkg.totalSeats} seats available</div>
            <div className="mt-5 text-sm font-semibold text-navy">Available dates</div>
            <div className="mt-2 flex flex-wrap gap-2">
              {(pkg.availableDates || []).map((d) => <span key={d} className="rounded-lg bg-cream px-2.5 py-1.5 text-xs text-navy">{fmtDay(d)}</span>)}
            </div>

            <form onSubmit={startBooking} className="mt-6 space-y-3 border-t border-navy/10 pt-5">
              <label className="block">
                <span className="mb-1 block text-xs font-semibold text-navy">Travel date</span>
                {futureDates.length > 0 ? (
                  <select value={travelDate} onChange={(e) => setTravelDate(e.target.value)} required className="w-full rounded-xl border border-navy/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-saffron">
                    {futureDates.map((d) => <option key={d} value={d}>{fmtDay(d)}</option>)}
                  </select>
                ) : (
                  <input type="date" min={todayISO()} value={travelDate} onChange={(e) => setTravelDate(e.target.value)} required className="w-full rounded-xl border border-navy/15 px-3 py-2.5 text-sm outline-none focus:border-saffron" />
                )}
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-navy">Adults</span>
                  <input type="number" min={1} max={50} value={adults} onChange={(e) => setAdults(Math.max(1, Number(e.target.value) || 1))} className="w-full rounded-xl border border-navy/15 px-3 py-2.5 text-sm outline-none focus:border-saffron" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-navy">Children</span>
                  <input type="number" min={0} max={50} value={children} onChange={(e) => setChildren(Math.max(0, Number(e.target.value) || 0))} className="w-full rounded-xl border border-navy/15 px-3 py-2.5 text-sm outline-none focus:border-saffron" />
                </label>
              </div>
              <div className="rounded-xl bg-cream p-3 text-sm flex items-center justify-between">
                <span className="text-navy/70">Package ({adults + children} pax)</span>
                <span className="font-bold text-navy">{formatINR(pkg.pricePerPerson * (adults + children))}</span>
              </div>
              {pkg.availableSeats < adults + children && (
                <p className="text-xs text-red-600">Only {pkg.availableSeats} seats remaining.</p>
              )}
              <button disabled={pkg.availableSeats === 0 || !travelDate} className="w-full rounded-xl bg-saffron px-4 py-3 text-sm font-semibold text-white shadow-soft transition hover:bg-navy disabled:cursor-not-allowed disabled:opacity-50">
                Book This Package →
              </button>
            </form>
            <button
              type="button"
              onClick={async () => {
                setWishErr('');
                if (!isAuthed) { nav('/login', { state: { from: `/packages/${pkg.slug}` } }); return; }
                try { await toggle(pkg._id); } catch (e) { setWishErr(e.response?.data?.message || 'Could not update wishlist'); }
              }}
              className={`mt-3 flex w-full items-center justify-center gap-2 rounded-xl border py-2.5 text-xs font-semibold transition ${isSaved(pkg._id) ? 'border-saffron bg-saffron/10 text-saffron' : 'border-navy/15 text-navy hover:bg-cream'}`}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill={isSaved(pkg._id) ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" /></svg>
              {isSaved(pkg._id) ? 'Saved to Wishlist' : 'Save to Wishlist'}
            </button>
            {wishErr && <p className="mt-1.5 text-center text-xs text-red-600">{wishErr}</p>}
            <div className="mt-4 grid grid-cols-2 gap-2 text-center text-xs">
              <Link to="/accommodation" className="rounded-lg border border-navy/15 py-2 font-medium text-navy hover:bg-cream">+ Add Stays</Link>
              <Link to="/transport" className="rounded-lg border border-navy/15 py-2 font-medium text-navy hover:bg-cream">+ Add Transport</Link>
            </div>
            <Link to={`/contact?package=${pkg._id}`} className="mt-3 block text-center text-sm font-medium text-saffron hover:text-navy">Ask about this package</Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
