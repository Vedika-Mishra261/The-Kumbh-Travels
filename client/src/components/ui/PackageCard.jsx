import { Link, useLocation, useNavigate } from 'react-router-dom';
import { CATEGORY_LABELS } from '../../services/catalog.service.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useWishlist } from '../../context/WishlistContext.jsx';
import StarRating from './StarRating.jsx';

export const formatINR = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');

export default function PackageCard({ pkg }) {
  const { isAuthed } = useAuth();
  const { isSaved, toggle } = useWishlist();
  const nav = useNavigate();
  const location = useLocation();
  const saved = isSaved(pkg._id);

  const onWishlist = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isAuthed) {
      nav('/login', { state: { from: location.pathname + location.search } });
      return;
    }
    try {
      await toggle(pkg._id);
    } catch {
      // Context rolls back optimistic state on failure.
    }
  };

  return (
    <article className="group overflow-hidden rounded-2xl border border-navy/10 bg-white shadow-soft transition hover:-translate-y-0.5">
      <div className="relative aspect-[16/10] overflow-hidden bg-navy/10">
        <Link to={'/packages/' + pkg.slug} className="block h-full w-full">
          {pkg.coverImage && <img src={pkg.coverImage} alt={pkg.title} loading="lazy" className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />}
        </Link>
        <button
          type="button"
          onClick={onWishlist}
          aria-label={saved ? 'Remove from wishlist' : 'Save to wishlist'}
          title={saved ? 'Saved to wishlist' : 'Save to wishlist'}
          className={`absolute right-3 top-3 rounded-full p-2 shadow-md transition ${saved ? 'bg-saffron text-white' : 'bg-white/95 text-navy hover:text-saffron'}`}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill={saved ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2">
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
          </svg>
        </button>
        {pkg.isSample && <span className="absolute bottom-3 left-3 rounded-full bg-white/95 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-800">Sample</span>}
      </div>
      <div className="p-5">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full bg-saffron/10 px-2.5 py-1 font-semibold text-saffron">{CATEGORY_LABELS[pkg.category] || pkg.category}</span>
          <span className="text-navy/60">{pkg.durationDays}D / {pkg.durationNights}N</span>
        </div>
        <h3 className="mt-3 font-display text-xl font-bold text-navy line-clamp-2">
          <Link to={'/packages/' + pkg.slug} className="hover:text-saffron">{pkg.title}</Link>
        </h3>
        <p className="mt-1 text-xs font-medium text-navy/60">{pkg.destinationName || pkg.destination?.name} • {pkg.availableSeats} seats left</p>
        <div className="mt-2 flex items-center gap-1.5 text-xs">
          <StarRating value={pkg.averageRating || 0} size={13} />
          {pkg.reviewsCount > 0 ? (
            <span className="font-semibold text-navy/80">{Number(pkg.averageRating).toFixed(1)} <span className="font-normal text-navy/50">({pkg.reviewsCount})</span></span>
          ) : (
            <span className="text-navy/45">No reviews yet</span>
          )}
        </div>
        <div className="mt-4 flex items-center justify-between">
          <div>
            <div className="text-xs text-navy/60">Starting from</div>
            <div className="text-lg font-bold text-navy">{formatINR(pkg.pricePerPerson)}<span className="text-xs font-normal text-navy/60"> / person</span></div>
          </div>
          <Link to={'/packages/' + pkg.slug} className="rounded-full bg-navy px-4 py-2 text-xs font-semibold text-white hover:bg-saffron">View Details</Link>
        </div>
      </div>
    </article>
  );
}
