import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { enquiryApi, ENQUIRY_STATUS_LABELS, ENQUIRY_STATUS_STYLES } from '../../services/enquiry.service.js';

const fmtDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export default function MyEnquiriesPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    enquiryApi.my()
      .then(setItems)
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold tracking-[0.18em] text-saffron uppercase">Support Desk</p>
          <h1 className="mt-1 font-display text-4xl font-bold text-navy">My Enquiries</h1>
        </div>
        <Link to="/contact" className="rounded-xl bg-saffron px-4 py-2.5 text-xs font-semibold text-white hover:bg-navy">New Enquiry →</Link>
      </div>

      {loading ? (
        <p className="mt-10 text-sm text-navy/60">Loading your enquiries...</p>
      ) : items.length === 0 ? (
        <div className="mt-8 rounded-2xl bg-white p-12 text-center shadow-soft">
          <p className="text-navy/70">You have not submitted any enquiries yet.</p>
          <Link to="/contact" className="mt-3 inline-block text-sm font-semibold text-saffron hover:underline">Ask our travel team a question →</Link>
        </div>
      ) : (
        <div className="mt-8 space-y-4">
          {items.map((enq) => (
            <div key={enq.id} className="rounded-2xl border border-navy/10 bg-white p-6 shadow-soft">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="font-mono text-xs font-bold text-navy">{enq.referenceId}</span>
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${ENQUIRY_STATUS_STYLES[enq.status]}`}>{ENQUIRY_STATUS_LABELS[enq.status]}</span>
              </div>
              <div className="mt-2 font-display text-lg font-bold text-navy">{enq.subject}</div>
              <div className="mt-1 text-xs text-navy/55">
                Submitted {fmtDate(enq.createdAt)}
                {enq.packageTitle && <span> • Package: {enq.packageTitle}</span>}
              </div>
              <p className="mt-3 whitespace-pre-wrap rounded-xl bg-cream/60 p-4 text-sm text-navy/80">{enq.message}</p>
              {enq.customerReply ? (
                <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm text-navy">
                  <div className="text-xs font-semibold text-emerald-800">Reply from THE Kumbh Travels</div>
                  <p className="mt-1 whitespace-pre-wrap">{enq.customerReply}</p>
                </div>
              ) : (
                <p className="mt-3 text-xs text-navy/50">No team reply posted yet. We will update this page and email you when SMTP email is configured.</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
