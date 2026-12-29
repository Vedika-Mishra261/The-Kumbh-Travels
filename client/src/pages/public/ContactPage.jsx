import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { enquiryApi, ENQUIRY_STATUS_LABELS, ENQUIRY_STATUS_STYLES } from '../../services/enquiry.service.js';
import { catalogApi } from '../../services/catalog.service.js';
import { useAuth } from '../../context/AuthContext.jsx';

const FAQS = [
  {
    q: 'How does booking a pilgrimage package work?',
    a: 'Choose a package, pick an available travel date and traveller count, and click "Book This Package". Optionally add hotel rooms and transport from your Trip Plan, then submit booking details on the checkout page. Your inventory is reserved under "Payment Pending" until payment is completed and verified.',
  },
  {
    q: 'Are prices shown on the website final, and how do I pay?',
    a: 'All package, room, and transport prices are calculated on our server from live database rates and multiplied by your travellers, nights, or quantities. Online payment uses Razorpay (UPI, cards, netbanking) when the site owner has configured Razorpay keys. We never mark an unpaid booking as paid.',
  },
  {
    q: 'How do cancellation and refunds work?',
    a: 'You can cancel an active booking from the Booking Details page. Unpaid bookings move directly to "Cancelled" and release inventory. Confirmed bookings move to "Refund Pending" — a refund is NOT instant or automatic. Once our admin reviews and processes an eligible refund through Razorpay, the status updates to "Refunded". Please also check the package-specific Cancellation Policy.',
  },
  {
    q: 'Can I download an invoice for my booking?',
    a: 'Yes. Open any of your bookings from "My Bookings" and click "Download Invoice (PDF)" to generate an invoice for that booking reference.',
  },
  {
    q: 'What does the "Sample" label on a package mean?',
    a: 'Listings marked Sample are demonstration catalog entries seeded for preview. Sample packages carry sample pricing and policies and are clearly labelled on cards and detail pages so you can distinguish them from operator-curated listings.',
  },
  {
    q: 'Who can write a traveller review?',
    a: 'Only travellers whose booking for that package has reached "Confirmed" (verified payment) status can post a review. Each traveller can post one review per package, and our team may respond to or moderate inappropriate content.',
  },
  {
    q: 'How will I receive booking or enquiry updates by email?',
    a: 'The site supports email notifications for registration, password resets, booking status changes, payment confirmation, and enquiry replies. Email delivery requires SMTP credentials to be configured by the site owner — when email is disabled, your booking status and enquiry replies are always visible inside your customer dashboard and enquiry tracking page.',
  },
  {
    q: 'Are you affiliated with the government or official Kumbh organizers?',
    a: 'No. THE Kumbh Travels is an independent travel agency. We are not a government portal or official Kumbh Mela organizer. Never share your passwords, OTPs, or full card details over chat, email, or enquiry messages.',
  },
];

const fmtDate = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export default function ContactPage() {
  const { user, isAuthed } = useAuth();
  const [searchParams] = useSearchParams();
  const initialPkg = /^[a-fA-F0-9]{24}$/.test(searchParams.get('package') || '') ? searchParams.get('package') : '';

  const [packages, setPackages] = useState([]);
  const [form, setForm] = useState({
    name: user?.name || '',
    email: user?.email || '',
    phone: user?.phone || '',
    subject: '',
    message: '',
    packageId: initialPkg,
  });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [result, setResult] = useState(null);
  const [submittedEmail, setSubmittedEmail] = useState('');
  const [copied, setCopied] = useState(false);

  const [trackForm, setTrackForm] = useState({ referenceId: '', email: '' });
  const [trackBusy, setTrackBusy] = useState(false);
  const [trackErr, setTrackErr] = useState('');
  const [tracked, setTracked] = useState(null);

  const [openFaq, setOpenFaq] = useState(0);

  useEffect(() => {
    catalogApi.packages({ limit: 50 }).then((d) => setPackages(d.packages || [])).catch(() => {});
  }, []);

  useEffect(() => {
    if (!user) return;
    setForm((f) => ({
      ...f,
      name: f.name || user.name || '',
      email: f.email || user.email || '',
      phone: f.phone || user.phone || '',
    }));
  }, [user]);

  const runTrack = async (ref, email) => {
    setTrackBusy(true); setTrackErr(''); setTracked(null);
    try {
      const t = await enquiryApi.track(ref, email);
      setTracked(t);
    } catch (e) {
      setTrackErr(e.response?.data?.message || 'Could not find that enquiry.');
    } finally {
      setTrackBusy(false);
    }
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    setBusy(true); setErr(''); setResult(null); setCopied(false);
    try {
      const payload = {
        name: form.name,
        email: form.email,
        phone: form.phone,
        subject: form.subject,
        message: form.message,
        packageId: form.packageId || '',
      };
      const res = await enquiryApi.submit(payload);
      setResult(res);
      setSubmittedEmail(form.email);
      setTrackForm({ referenceId: res.data.referenceId, email: form.email });
      setForm((f) => ({ ...f, subject: '', message: '' }));
    } catch (e2) {
      setErr(e2.response?.data?.message || 'Could not submit your enquiry. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const onTrack = (e) => {
    e.preventDefault();
    runTrack(trackForm.referenceId.trim(), trackForm.email.trim());
  };

  const copyRef = async () => {
    try {
      await navigator.clipboard.writeText(result.data.referenceId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <div className="max-w-3xl">
        <p className="text-sm font-semibold tracking-[0.18em] text-saffron uppercase">We Are Here to Help</p>
        <h1 className="mt-2 font-display text-4xl font-bold text-navy sm:text-5xl">Contact & Trip Support</h1>
        <p className="mt-4 text-base leading-7 text-navy/75">
          Planning a pilgrimage for yourself or your family? Send our travel team your questions about packages, stays, transport, or existing bookings. Every enquiry is stored in our support desk with a trackable reference ID.
        </p>
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <div className="rounded-3xl border border-navy/10 bg-white p-6 shadow-soft sm:p-8">
            <h2 className="font-display text-2xl font-bold text-navy">Send an Enquiry</h2>

            {err && <div className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{err}</div>}

            {result ? (
              <div className="mt-6 space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6">
                <div className="font-display text-xl font-bold text-emerald-900">Enquiry Received</div>
                <p className="text-sm leading-6 text-emerald-900/85">{result.message}</p>
                <div className="rounded-xl bg-white p-4">
                  <div className="text-xs font-semibold uppercase tracking-wider text-navy/55">Your Reference ID</div>
                  <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-lg font-bold text-navy">{result.data.referenceId}</span>
                    <button type="button" onClick={copyRef} className="rounded-lg border border-navy/15 px-3 py-1.5 text-xs font-semibold text-navy hover:bg-cream">
                      {copied ? 'Copied' : 'Copy ID'}
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => runTrack(result.data.referenceId, submittedEmail)}
                    className="rounded-xl bg-navy px-4 py-2.5 text-xs font-semibold text-white hover:bg-saffron"
                  >
                    Track Status Now
                  </button>
                  <button type="button" onClick={() => setResult(null)} className="rounded-xl border border-navy/20 px-4 py-2.5 text-xs font-semibold text-navy hover:bg-white">
                    Send Another Enquiry
                  </button>
                  {isAuthed && (
                    <Link to="/my-enquiries" className="rounded-xl px-3 py-2.5 text-xs font-semibold text-saffron hover:underline">View My Enquiries →</Link>
                  )}
                </div>
              </div>
            ) : (
              <form onSubmit={onSubmit} className="mt-6 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-navy">Full Name *</span>
                    <input required minLength={2} maxLength={80} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-xl border border-navy/15 px-3.5 py-2.5 text-sm outline-none focus:border-saffron" placeholder="Your full name" />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-navy">Email Address *</span>
                    <input required type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full rounded-xl border border-navy/15 px-3.5 py-2.5 text-sm outline-none focus:border-saffron" placeholder="you@example.com" />
                  </label>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-navy">Phone / WhatsApp (optional)</span>
                    <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full rounded-xl border border-navy/15 px-3.5 py-2.5 text-sm outline-none focus:border-saffron" placeholder="+91 ..." />
                  </label>
                  <label className="block">
                    <span className="mb-1 block text-xs font-semibold text-navy">Package of Interest (optional)</span>
                    <select value={form.packageId} onChange={(e) => setForm({ ...form, packageId: e.target.value })} className="w-full rounded-xl border border-navy/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-saffron">
                      <option value="">General / Custom trip planning</option>
                      {packages.map((p) => (
                        <option key={p._id} value={p._id}>{p.title}{p.isSample ? ' (Sample)' : ''}</option>
                      ))}
                    </select>
                  </label>
                </div>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-navy">Subject *</span>
                  <input required minLength={3} maxLength={120} value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="w-full rounded-xl border border-navy/15 px-3.5 py-2.5 text-sm outline-none focus:border-saffron" placeholder="e.g. Group booking for 6 family members in Prayagraj" />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-navy">Message *</span>
                  <textarea required minLength={10} maxLength={2000} rows={5} value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} className="w-full rounded-xl border border-navy/15 px-3.5 py-2.5 text-sm outline-none focus:border-saffron" placeholder="Tell us your preferred dates, group size, budget, and any special assistance needed (wheelchair, senior care, etc.)" />
                  <span className="mt-1 block text-right text-[11px] text-navy/45">{form.message.length}/2000</span>
                </label>
                <p className="rounded-xl bg-cream px-4 py-3 text-xs leading-5 text-navy/65">
                  For your safety, never include passwords, card numbers, or OTPs in your message. This form is limited to prevent spam.
                </p>
                <button disabled={busy} className="rounded-xl bg-saffron px-6 py-3 text-sm font-semibold text-white shadow-soft transition hover:bg-navy disabled:opacity-60">
                  {busy ? 'Submitting...' : 'Submit Enquiry →'}
                </button>
              </form>
            )}
          </div>
        </div>

        <aside className="space-y-6 lg:col-span-2">
          <div className="rounded-3xl border border-navy/10 bg-white p-6 shadow-soft">
            <h2 className="font-display text-xl font-bold text-navy">Track an Enquiry</h2>
            <p className="mt-1 text-xs text-navy/65">Enter your Reference ID and the email address used in the enquiry.</p>
            <form onSubmit={onTrack} className="mt-4 space-y-3">
              <input required value={trackForm.referenceId} onChange={(e) => setTrackForm({ ...trackForm, referenceId: e.target.value })} placeholder="ENQ-YYYYMMDD-XXXXXX" className="w-full rounded-xl border border-navy/15 px-3.5 py-2.5 font-mono text-xs outline-none focus:border-saffron" />
              <input required type="email" value={trackForm.email} onChange={(e) => setTrackForm({ ...trackForm, email: e.target.value })} placeholder="Email address" className="w-full rounded-xl border border-navy/15 px-3.5 py-2.5 text-xs outline-none focus:border-saffron" />
              <button disabled={trackBusy} className="w-full rounded-xl bg-navy px-4 py-2.5 text-xs font-semibold text-white hover:bg-saffron disabled:opacity-60">
                {trackBusy ? 'Checking...' : 'Check Status'}
              </button>
            </form>
            {trackErr && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{trackErr}</p>}
            {tracked && (
              <div className="mt-4 rounded-xl border border-navy/10 bg-cream/60 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[11px] font-bold text-navy">{tracked.referenceId}</span>
                  <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${ENQUIRY_STATUS_STYLES[tracked.status]}`}>{ENQUIRY_STATUS_LABELS[tracked.status]}</span>
                </div>
                <div className="mt-2 text-sm font-semibold text-navy">{tracked.subject}</div>
                {tracked.packageTitle && <div className="mt-0.5 text-xs text-saffron">{tracked.packageTitle}</div>}
                <div className="mt-1 text-[11px] text-navy/55">Submitted {fmtDate(tracked.createdAt)}</div>
                {tracked.customerReply ? (
                  <div className="mt-3 rounded-lg bg-white p-3 text-xs leading-5 text-navy">
                    <div className="font-semibold text-emerald-700">Team Reply</div>
                    <p className="mt-1 whitespace-pre-wrap">{tracked.customerReply}</p>
                  </div>
                ) : (
                  <p className="mt-3 text-xs text-navy/60">No reply posted yet. Check back here or log in to view replies under My Enquiries.</p>
                )}
              </div>
            )}
          </div>

          <div className="rounded-3xl bg-navy p-6 text-white shadow-soft">
            <h3 className="font-display text-lg font-bold text-gold">About Our Contact Details</h3>
            <p className="mt-3 text-xs leading-6 text-white/80">
              The phone number and email address in the website footer are placeholders until the business owner adds official contact details. Right now, this enquiry form is the verified way to reach our team — every submission appears immediately in our admin dashboard.
            </p>
            <p className="mt-3 text-xs leading-6 text-white/80">
              THE Kumbh Travels is an independent travel agency and is not affiliated with any government or Kumbh Mela authority.
            </p>
          </div>
        </aside>
      </div>

      <section className="mt-16">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold tracking-[0.18em] text-saffron uppercase">FAQs</p>
          <h2 className="mt-2 font-display text-3xl font-bold text-navy">Frequently Asked Questions</h2>
        </div>
        <div className="mt-6 space-y-3">
          {FAQS.map((f, i) => {
            const open = openFaq === i;
            return (
              <div key={f.q} className="rounded-2xl border border-navy/10 bg-white shadow-soft">
                <button
                  type="button"
                  onClick={() => setOpenFaq(open ? -1 : i)}
                  aria-expanded={open}
                  className="flex w-full items-center justify-between gap-4 px-6 py-4 text-left text-sm font-semibold text-navy sm:text-base"
                >
                  <span>{f.q}</span>
                  <span className="text-saffron text-lg">{open ? '−' : '+'}</span>
                </button>
                {open && <p className="border-t border-navy/5 px-6 py-4 text-sm leading-7 text-navy/75">{f.a}</p>}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
