import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { enquiryApi, ENQUIRY_STATUS_LABELS, ENQUIRY_STATUS_STYLES } from '../../services/enquiry.service.js';

const fmtDateTime = (d) => new Date(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

function EnquiryEditor({ enquiry, onSaved }) {
  const [status, setStatus] = useState(enquiry.status);
  const [customerReply, setCustomerReply] = useState(enquiry.customerReply || '');
  const [internalNote, setInternalNote] = useState('');
  const [notifyCustomer, setNotifyCustomer] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [warn, setWarn] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true); setMsg(''); setWarn(false);
    try {
      const res = await enquiryApi.adminUpdate(enquiry._id, {
        status,
        customerReply,
        internalNote: internalNote.trim() || undefined,
        notifyCustomer,
      });
      setMsg(res.message);
      setWarn(Boolean(res.data.notificationRequested && !res.data.emailSent));
      setInternalNote('');
      onSaved();
    } catch (e2) {
      setMsg(e2.response?.data?.message || 'Failed to update enquiry');
      setWarn(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} className="mt-5 space-y-4 border-t border-navy/10 pt-5">
      {msg && (
        <div className={`rounded-xl px-4 py-3 text-xs font-medium ${warn ? 'bg-amber-50 text-amber-900' : 'bg-emerald-50 text-emerald-800'}`}>
          {msg}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-xs font-semibold text-navy">Status</span>
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="w-full rounded-xl border border-navy/15 bg-white px-3 py-2.5 text-xs outline-none focus:border-saffron">
            {Object.entries(ENQUIRY_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
        <label className="flex items-end gap-2 pb-2 text-xs text-navy/80">
          <input type="checkbox" checked={notifyCustomer} onChange={(e) => setNotifyCustomer(e.target.checked)} className="h-4 w-4 accent-saffron" />
          Email this update to the customer
        </label>
      </div>

      <label className="block">
        <span className="mb-1 block text-xs font-semibold text-navy">Reply to Customer (visible in customer portal & email)</span>
        <textarea rows={4} maxLength={3000} value={customerReply} onChange={(e) => setCustomerReply(e.target.value)} placeholder="Write a helpful response to the traveller's question..." className="w-full rounded-xl border border-navy/15 px-3 py-2.5 text-xs outline-none focus:border-saffron" />
      </label>

      <label className="block">
        <span className="mb-1 block text-xs font-semibold text-navy">Internal Staff Note (never shown to customer or emailed)</span>
        <textarea rows={2} maxLength={1000} value={internalNote} onChange={(e) => setInternalNote(e.target.value)} placeholder="Add an internal follow-up note..." className="w-full rounded-xl border border-navy/15 px-3 py-2.5 text-xs outline-none focus:border-saffron" />
      </label>

      {(enquiry.internalNotes || []).length > 0 && (
        <div className="rounded-xl bg-cream p-3">
          <div className="text-xs font-semibold text-navy">Internal Notes History</div>
          <ul className="mt-2 space-y-2">
            {enquiry.internalNotes.map((n, i) => (
              <li key={i} className="text-xs text-navy/75">
                <span className="font-mono text-[10px] text-navy/50">{fmtDateTime(n.createdAt)} — </span>{n.note}
              </li>
            ))}
          </ul>
        </div>
      )}

      <button disabled={busy} className="rounded-xl bg-saffron px-5 py-2.5 text-xs font-semibold text-white hover:bg-navy disabled:opacity-60">
        {busy ? 'Saving...' : 'Save Update'}
      </button>
    </form>
  );
}

export default function AdminEnquiriesPage() {
  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ enquiries: [], pagination: { page: 1, pages: 1, total: 0 }, statusCounts: {} });
  const [openId, setOpenId] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    enquiryApi.adminAll({ status, search: appliedSearch, page, limit: 10 })
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [status, appliedSearch, page]);

  const tabs = [['all', 'All'], ['new', 'New'], ['in_progress', 'In Progress'], ['resolved', 'Resolved'], ['closed', 'Closed']];

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold tracking-[0.18em] text-saffron uppercase">Admin</p>
          <h1 className="mt-1 font-display text-4xl font-bold text-navy">Customer Enquiries</h1>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          <Link to="/admin/bookings" className="rounded-lg bg-white px-3 py-2 font-semibold text-navy hover:bg-cream">Bookings</Link>
          <Link to="/admin/reviews" className="rounded-lg bg-white px-3 py-2 font-semibold text-navy hover:bg-cream">Reviews</Link>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {tabs.map(([val, label]) => (
            <button key={val} onClick={() => { setStatus(val); setPage(1); }} className={`rounded-full px-4 py-2 text-xs font-semibold transition ${status === val ? 'bg-navy text-white' : 'bg-white text-navy hover:bg-cream'}`}>
              {label}{val !== 'all' && data.statusCounts?.[val] ? ` (${data.statusCounts[val]})` : ''}
            </button>
          ))}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); setAppliedSearch(search.trim()); setPage(1); }} className="flex gap-2">
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search ref, name, email, subject" className="rounded-xl border border-navy/15 px-3 py-2 text-xs outline-none focus:border-saffron" />
          <button className="rounded-xl bg-navy px-3 py-2 text-xs font-semibold text-white">Search</button>
        </form>
      </div>

      {loading ? (
        <p className="mt-10 text-sm text-navy/60">Loading enquiries...</p>
      ) : data.enquiries.length === 0 ? (
        <div className="mt-8 rounded-2xl bg-white p-12 text-center text-sm text-navy/65 shadow-soft">No enquiries match these filters.</div>
      ) : (
        <div className="mt-6 space-y-4">
          {data.enquiries.map((enq) => {
            const open = openId === enq._id;
            return (
              <div key={enq._id} className="rounded-2xl border border-navy/10 bg-white p-6 shadow-soft">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-navy">{enq.referenceId}</span>
                      <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${ENQUIRY_STATUS_STYLES[enq.status]}`}>{ENQUIRY_STATUS_LABELS[enq.status]}</span>
                      {enq.customerReply && <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700">Replied</span>}
                    </div>
                    <div className="mt-2 font-display text-lg font-bold text-navy">{enq.subject}</div>
                    <div className="mt-1 text-xs text-navy/65">
                      {enq.name} • <a href={`mailto:${enq.email}`} className="text-saffron underline">{enq.email}</a>
                      {enq.phone && <span> • {enq.phone}</span>}
                    </div>
                    {enq.packageTitle && <div className="mt-1 text-xs font-medium text-saffron">Package: {enq.packageTitle}</div>}
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <span className="text-[11px] text-navy/50">{fmtDateTime(enq.createdAt)}</span>
                    <button type="button" onClick={() => setOpenId(open ? null : enq._id)} className="rounded-lg bg-cream px-3 py-1.5 text-xs font-semibold text-navy hover:bg-saffron/15">
                      {open ? 'Close' : 'Open & Reply'}
                    </button>
                  </div>
                </div>
                <p className={`mt-3 whitespace-pre-wrap text-sm text-navy/80 ${open ? 'rounded-xl bg-cream/50 p-4' : 'line-clamp-2'}`}>{enq.message}</p>
                {open && <EnquiryEditor key={`${enq._id}-${enq.updatedAt}`} enquiry={enq} onSaved={load} />}
              </div>
            );
          })}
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
