import { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { reviewApi } from '../../services/review.service.js';
import { useAuth } from '../../context/AuthContext.jsx';
import StarRating from '../ui/StarRating.jsx';

const fmtDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export default function ReviewsSection({ packageId, onSummaryChange }) {
  const { isAuthed } = useAuth();
  const location = useLocation();
  const [data, setData] = useState({
    reviews: [],
    summary: { averageRating: 0, reviewsCount: 0, distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } },
    myReview: null,
    pagination: { page: 1, pages: 1, total: 0 },
  });
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const [elig, setElig] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ rating: 5, comment: '' });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadReviews = useCallback(async () => {
    try {
      const res = await reviewApi.listByPackage(packageId, { sort, page, limit: 6 });
      setData(res);
      if (onSummaryChange) onSummaryChange(res.summary);
    } catch {
      setErr('Could not load reviews.');
    }
  }, [packageId, sort, page]);

  const loadEligibility = useCallback(async () => {
    if (!isAuthed) { setElig(null); return; }
    try {
      const res = await reviewApi.eligibility(packageId);
      setElig(res);
    } catch {
      setElig(null);
    }
  }, [packageId, isAuthed]);

  useEffect(() => { loadReviews(); }, [loadReviews]);
  useEffect(() => { loadEligibility(); }, [loadEligibility]);

  const openNewForm = () => {
    setEditingId(null);
    setForm({ rating: 5, comment: '' });
    setShowForm(true);
    setMsg(''); setErr('');
  };

  const openEditForm = (r) => {
    setEditingId(r.id || data.myReview?.id || null);
    setForm({ rating: r.rating, comment: r.comment });
    setShowForm(true);
    setMsg(''); setErr('');
  };

  const submitReview = async (e) => {
    e.preventDefault();
    setBusy(true); setMsg(''); setErr('');
    try {
      const targetId = editingId || data.myReview?.id;
      const res = targetId
        ? await reviewApi.update(targetId, { rating: Number(form.rating), comment: form.comment })
        : await reviewApi.create({ packageId, rating: Number(form.rating), comment: form.comment });
      setMsg(res.message || 'Review saved.');
      setShowForm(false);
      setEditingId(null);
      await Promise.all([loadReviews(), loadEligibility()]);
    } catch (e2) {
      setErr(e2.response?.data?.message || 'Could not save review.');
    } finally {
      setBusy(false);
    }
  };

  const deleteReview = async (r) => {
    if (!window.confirm('Delete your review? This cannot be undone.')) return;
    setBusy(true); setErr(''); setMsg('');
    try {
      await reviewApi.remove(r.id);
      setMsg('Your review has been deleted.');
      setShowForm(false);
      if (page > 1) setPage(page - 1);
      await Promise.all([loadReviews(), loadEligibility()]);
    } catch (e2) {
      setErr(e2.response?.data?.message || 'Could not delete review.');
    } finally {
      setBusy(false);
    }
  };

  const onHelpful = async (r) => {
    if (!isAuthed) { setErr('Please log in to mark a review as helpful.'); return; }
    try {
      const res = await reviewApi.toggleHelpful(r.id);
      setData((prev) => ({
        ...prev,
        reviews: prev.reviews.map((x) => (x.id === r.id ? { ...x, helpfulCount: res.helpfulCount, isHelpful: res.isHelpful } : x)),
      }));
    } catch (e2) {
      setErr(e2.response?.data?.message || 'Could not update vote.');
    }
  };

  const { summary, reviews, myReview, pagination } = data;

  return (
    <div className="mt-10 rounded-2xl border border-navy/10 bg-white p-6 shadow-soft" id="reviews">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-navy">Traveller Reviews</h2>
          <p className="mt-1 text-xs text-navy/60">Only travellers with a confirmed booking for this package can review it.</p>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-xs text-navy/60">Sort</label>
          <select value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }} className="rounded-xl border border-navy/15 px-3 py-2 text-xs outline-none focus:border-saffron">
            <option value="newest">Newest</option>
            <option value="helpful">Most Helpful</option>
            <option value="highest">Highest Rated</option>
            <option value="lowest">Lowest Rated</option>
          </select>
        </div>
      </div>

      <div className="mt-5 grid gap-6 rounded-2xl bg-cream p-5 sm:grid-cols-3">
        <div className="text-center sm:border-r sm:border-navy/10">
          <div className="font-display text-4xl font-bold text-navy">{summary.reviewsCount > 0 ? Number(summary.averageRating).toFixed(1) : '—'}</div>
          <div className="mt-2 flex justify-center"><StarRating value={summary.averageRating} size={18} /></div>
          <div className="mt-2 text-xs text-navy/60">{summary.reviewsCount} verified {summary.reviewsCount === 1 ? 'review' : 'reviews'}</div>
        </div>
        <div className="space-y-1.5 sm:col-span-2">
          {[5, 4, 3, 2, 1].map((star) => {
            const count = summary.distribution?.[star] || 0;
            const pct = summary.reviewsCount ? Math.round((count / summary.reviewsCount) * 100) : 0;
            return (
              <div key={star} className="flex items-center gap-2 text-xs">
                <span className="w-8 text-navy/70">{star} star</span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-white">
                  <div className="h-full rounded-full bg-amber-400 transition-all" style={{ width: `${pct}%` }} />
                </div>
                <span className="w-7 text-right text-navy/60">{count}</span>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-5">
        {msg && <div className="mb-3 rounded-xl bg-emerald-50 px-4 py-3 text-xs text-emerald-800">{msg}</div>}
        {err && <div className="mb-3 rounded-xl bg-red-50 px-4 py-3 text-xs text-red-700">{err}</div>}

        {!isAuthed ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-navy/10 bg-cream/50 px-4 py-3 text-sm">
            <span className="text-navy/75">Have you travelled on this package? Log in to write a verified review.</span>
            <Link to="/login" state={{ from: location.pathname + location.search }} className="rounded-lg bg-navy px-4 py-2 text-xs font-semibold text-white hover:bg-saffron">Login to Review</Link>
          </div>
        ) : !showForm ? (
          <div className="rounded-xl border border-navy/10 bg-cream/50 px-4 py-3 text-sm">
            {myReview && myReview.status === 'hidden' && (
              <p className="mb-2 text-xs text-amber-800">Note: your review is currently hidden from public view by our moderation team.</p>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-navy/75">
                {myReview ? 'You have reviewed this package.' : elig?.eligible ? 'Your confirmed booking is eligible for review.' : elig?.reason || 'Checking review eligibility...'}
              </span>
              {myReview ? (
                <button type="button" onClick={() => openEditForm(myReview)} className="rounded-lg bg-navy px-4 py-2 text-xs font-semibold text-white hover:bg-saffron">Edit My Review</button>
              ) : elig?.eligible ? (
                <button type="button" onClick={openNewForm} className="rounded-lg bg-saffron px-4 py-2 text-xs font-semibold text-white hover:bg-navy">Write a Review</button>
              ) : null}
            </div>
          </div>
        ) : null}

        {showForm && (
          <form onSubmit={submitReview} className="mt-4 rounded-xl border border-saffron/30 bg-cream/40 p-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-navy">{editingId || myReview ? 'Edit Your Review' : 'Write Your Review'}</span>
              <button type="button" onClick={() => setShowForm(false)} className="text-xs text-navy/60 hover:text-navy">Cancel</button>
            </div>
            <div className="mt-3 flex items-center gap-3">
              <StarRating value={form.rating} onChange={(n) => setForm({ ...form, rating: n })} size={26} />
              <span className="text-sm font-semibold text-navy">{form.rating} / 5</span>
            </div>
            <textarea
              required
              minLength={10}
              maxLength={1500}
              rows={4}
              placeholder="Share details about stays, transport, guides, and the overall journey (min 10 characters)..."
              value={form.comment}
              onChange={(e) => setForm({ ...form, comment: e.target.value })}
              className="mt-3 w-full rounded-xl border border-navy/15 bg-white px-3 py-2.5 text-sm text-navy outline-none focus:border-saffron"
            />
            <div className="mt-1 flex items-center justify-between text-[11px] text-navy/50">
              <span>Posted under your verified booking. Do not include phone numbers or personal IDs.</span>
              <span>{form.comment.length}/1500</span>
            </div>
            <button disabled={busy} className="mt-3 rounded-xl bg-saffron px-5 py-2.5 text-xs font-semibold text-white hover:bg-navy disabled:opacity-60">
              {busy ? 'Saving...' : editingId || myReview ? 'Save Changes' : 'Submit Review'}
            </button>
          </form>
        )}
      </div>

      <div className="mt-6 space-y-4">
        {reviews.length === 0 ? (
          <p className="rounded-xl bg-cream/60 px-4 py-8 text-center text-sm text-navy/60">No traveller reviews yet. Be the first verified traveller to review this package.</p>
        ) : (
          reviews.map((r) => (
            <div key={r.id} className={`rounded-xl border p-4 ${r.isMine ? 'border-saffron/40 bg-cream/30' : 'border-navy/10'}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-navy">{r.reviewerName}</span>
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">Verified Traveller</span>
                  {r.isMine && <span className="rounded-full bg-saffron/10 px-2 py-0.5 text-[10px] font-semibold text-saffron">Your review</span>}
                </div>
                <span className="text-xs text-navy/50">{fmtDate(r.createdAt)}</span>
              </div>
              <div className="mt-2"><StarRating value={r.rating} size={15} /></div>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-navy/80">{r.comment}</p>

              {r.adminReply && (
                <div className="mt-3 rounded-xl bg-cream px-4 py-3 text-xs text-navy/80">
                  <div className="font-semibold text-navy">Response from THE Kumbh Travels</div>
                  <p className="mt-1 whitespace-pre-wrap">{r.adminReply}</p>
                </div>
              )}

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-navy/5 pt-3">
                <button
                  type="button"
                  onClick={() => onHelpful(r)}
                  disabled={r.isMine}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${r.isHelpful ? 'bg-saffron text-white' : 'bg-cream text-navy/75 hover:bg-saffron/10 disabled:opacity-50'}`}
                  title={r.isMine ? 'You cannot mark your own review as helpful' : 'Mark as helpful'}
                >
                  Helpful ({r.helpfulCount})
                </button>
                {r.isMine && (
                  <div className="flex gap-3 text-xs">
                    <button type="button" onClick={() => openEditForm(r)} className="font-semibold text-saffron hover:underline">Edit</button>
                    <button type="button" disabled={busy} onClick={() => deleteReview(r)} className="font-semibold text-red-600 hover:underline">Delete</button>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {pagination.pages > 1 && (
        <div className="mt-5 flex items-center justify-center gap-4 text-xs text-navy/70">
          <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)} className="rounded-lg bg-cream px-3 py-1.5 disabled:opacity-40">Previous</button>
          <span>Page {pagination.page} of {pagination.pages}</span>
          <button type="button" disabled={page >= pagination.pages} onClick={() => setPage(page + 1)} className="rounded-lg bg-cream px-3 py-1.5 disabled:opacity-40">Next</button>
        </div>
      )}
    </div>
  );
}
