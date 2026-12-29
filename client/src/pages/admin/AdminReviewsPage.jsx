import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { reviewApi } from '../../services/review.service.js';
import StarRating from '../../components/ui/StarRating.jsx';

function ReviewAdminRow({ review, onDone, onError }) {
  const [reply, setReply] = useState(review.adminReply || '');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  useEffect(() => { setReply(review.adminReply || ''); }, [review.adminReply]);

  const act = async (payload, successText) => {
    setBusy(true); setMsg('');
    try {
      await reviewApi.adminUpdate(review._id, payload);
      setMsg(successText);
      onDone();
    } catch (e) {
      onError(e.response?.data?.message || 'Action failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-navy/10 bg-white p-5 shadow-soft">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            {review.package?.slug ? (
              <Link to={`/packages/${review.package.slug}`} className="font-semibold text-navy hover:text-saffron">{review.package?.title || 'Package'}</Link>
            ) : (
              <span className="font-semibold text-navy">Package removed</span>
            )}
            <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${review.status === 'approved' ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-700'}`}>
              {review.status === 'approved' ? 'Public' : 'Hidden'}
            </span>
          </div>
          <div className="mt-1 text-xs text-navy/60">{review.user?.name} • {review.user?.email}</div>
        </div>
        <StarRating value={review.rating} size={16} />
      </div>

      <p className="mt-3 text-sm leading-6 text-navy/80">{review.comment}</p>

      <div className="mt-4 flex flex-wrap items-end gap-3 rounded-xl bg-cream/60 p-3">
        <label className="min-w-[240px] flex-1">
          <span className="mb-1 block text-[11px] font-semibold text-navy">Public Team Reply</span>
          <input value={reply} onChange={(e) => setReply(e.target.value)} maxLength={1500} placeholder="Optional public response shown under this review" className="w-full rounded-lg border border-navy/15 bg-white px-3 py-2 text-xs outline-none focus:border-saffron" />
        </label>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy} onClick={() => act({ adminReply: reply }, 'Reply saved.')} className="rounded-lg bg-navy px-3 py-2 text-xs font-semibold text-white hover:bg-saffron disabled:opacity-50">Save Reply</button>
          {review.status === 'approved' ? (
            <button type="button" disabled={busy} onClick={() => act({ status: 'hidden' }, 'Review hidden from public.')} className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-50">Hide</button>
          ) : (
            <button type="button" disabled={busy} onClick={() => act({ status: 'approved' }, 'Review approved and visible.')} className="rounded-lg bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50">Approve</button>
          )}
        </div>
      </div>
      {msg && <p className="mt-2 text-xs font-medium text-emerald-700">{msg}</p>}
    </div>
  );
}

export default function AdminReviewsPage() {
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ reviews: [], statusCounts: {}, pagination: { page: 1, pages: 1, total: 0 } });
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    reviewApi.adminAll({ status, search: appliedSearch, page, limit: 12 })
      .then(setData)
      .catch(() => setErr('Could not load reviews'))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [status, appliedSearch, page]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold tracking-[0.18em] text-saffron uppercase">Admin</p>
          <h1 className="mt-1 font-display text-4xl font-bold text-navy">Manage Reviews</h1>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <Link to="/admin/bookings" className="rounded-lg bg-white px-3 py-2 font-semibold text-navy hover:bg-cream">Bookings</Link>
          <Link to="/admin/enquiries" className="rounded-lg bg-white px-3 py-2 font-semibold text-navy hover:bg-cream">Enquiries</Link>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {[['all', 'All'], ['approved', 'Public'], ['hidden', 'Hidden']].map(([v, label]) => (
            <button key={v} onClick={() => { setStatus(v); setPage(1); }} className={`rounded-full px-4 py-2 text-xs font-semibold transition ${status === v ? 'bg-navy text-white' : 'bg-white text-navy hover:bg-cream'}`}>
              {label}{v !== 'all' && data.statusCounts?.[v] ? ` (${data.statusCounts[v]})` : ''}
            </button>
          ))}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); setAppliedSearch(search.trim()); setPage(1); }} className="flex gap-2">
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search review text" className="rounded-xl border border-navy/15 px-3 py-2 text-xs outline-none focus:border-saffron" />
          <button className="rounded-xl bg-navy px-3 py-2 text-xs font-semibold text-white">Search</button>
        </form>
      </div>

      {err && <div className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-xs text-red-700">{err}</div>}
      {loading ? (
        <p className="mt-10 text-sm text-navy/60">Loading reviews...</p>
      ) : data.reviews.length === 0 ? (
        <div className="mt-8 rounded-2xl bg-white p-12 text-center text-sm text-navy/65 shadow-soft">No reviews found.</div>
      ) : (
        <div className="mt-6 space-y-4">
          {data.reviews.map((r) => (
            <ReviewAdminRow key={r._id} review={r} onDone={load} onError={setErr} />
          ))}
          {data.pagination.pages > 1 && (
            <div className="flex items-center justify-center gap-4 pt-4 text-xs text-navy/70">
              <button disabled={page <= 1} onClick={() => setPage(page - 1)} className="rounded-lg bg-white px-3 py-1.5 disabled:opacity-40">Prev</button>
              <span>Page {data.pagination.page} of {data.pagination.pages}</span>
              <button disabled={page >= data.pagination.pages} onClick={() => setPage(page + 1)} className="rounded-lg bg-white px-3 py-1.5 disabled:opacity-40">Next</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
