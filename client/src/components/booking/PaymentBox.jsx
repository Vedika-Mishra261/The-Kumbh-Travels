import { useEffect, useState } from 'react';
import { paymentApi, loadRazorpayScript, PAYMENT_STATUS_LABELS } from '../../services/payment.service.js';
import { formatINR } from '../ui/PackageCard.jsx';

export default function PaymentBox({ booking, onUpdated, isAdmin }) {
  const [config, setConfig] = useState(null);
  const [payments, setPayments] = useState([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [refundAmount, setRefundAmount] = useState('');
  const [refundReason, setRefundReason] = useState('');

  const loadPayments = () => {
    paymentApi.forBooking(booking._id).then(setPayments).catch(() => {});
  };

  useEffect(() => {
    paymentApi.config().then(setConfig).catch(() => setConfig({ enabled: false }));
    loadPayments();
  }, [booking._id]);

  const canPay = !isAdmin && ['payment_pending', 'pending'].includes(booking.status);

  const startCheckout = async () => {
    setErr(''); setMsg(''); setBusy(true);
    try {
      const [order, RazorpayClass] = await Promise.all([
        paymentApi.createOrder(booking._id),
        loadRazorpayScript(),
      ]);
      const rzp = new RazorpayClass({
        key: order.keyId,
        amount: order.payment.amountInPaise,
        currency: order.payment.currency,
        name: 'THE Kumbh Travels',
        description: booking.packageSnapshot?.title || 'Journey Booking',
        order_id: order.payment.razorpayOrderId,
        prefill: {
          name: booking.passengers.fullName,
          email: booking.passengers.email,
          contact: booking.passengers.mobile,
        },
        theme: { color: '#F26B1D' },
        modal: {
          ondismiss: () => setBusy(false),
        },
        handler: async (response) => {
          setBusy(true);
          setErr(''); setMsg('Verifying payment with server...');
          try {
            const res = await paymentApi.verify({
              bookingId: booking._id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            setMsg(res.message || 'Payment verified. Booking confirmed!');
            loadPayments();
            onUpdated?.();
          } catch (e2) {
            setErr(e2.response?.data?.message || 'Payment verification failed. Please contact support with your payment reference.');
            loadPayments();
          } finally {
            setBusy(false);
          }
        },
      });
      rzp.on('payment.failed', async (response) => {
        setBusy(false);
        const desc = response?.error?.description || 'Payment failed';
        setErr(`Payment failed: ${desc}`);
        try {
          await paymentApi.failure({ bookingId: booking._id, razorpayOrderId: order.payment.razorpayOrderId, reason: desc });
        } catch {}
        loadPayments();
      });
      setMsg('Razorpay checkout opened. Complete payment in the popup...');
      rzp.open();
    } catch (e) {
      setErr(e.response?.data?.message || e.message || 'Could not start payment');
      setBusy(false);
    }
  };

  const submitRefund = async (e) => {
    e.preventDefault();
    setErr(''); setMsg(''); setBusy(true);
    try {
      const res = await paymentApi.refund(booking._id, refundAmount ? Number(refundAmount) : undefined, refundReason || 'Refund processed by admin');
      setMsg(res.message || 'Refund processed.');
      setRefundAmount(''); setRefundReason('');
      loadPayments();
      onUpdated?.();
    } catch (e2) {
      setErr(e2.response?.data?.message || 'Refund failed');
    } finally {
      setBusy(false);
    }
  };

  const paidPayment = payments.find((p) => ['paid', 'refund_pending', 'refunded'].includes(p.status));
  const showRefundForm = isAdmin && ['confirmed', 'refund_pending'].includes(booking.status) && Boolean(paidPayment);

  return (
    <section className="mt-6 rounded-2xl border border-navy/10 bg-white p-6 shadow-soft">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-lg font-bold text-navy">Payment</h2>
        {config && (
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${config.enabled ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-100 text-gray-700'}`}>
            Razorpay {config.mode === 'live' ? 'Live' : 'Test Mode'} • {config.enabled ? 'Active' : 'Keys Not Configured'}
          </span>
        )}
      </div>

      {msg && <div className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-xs text-emerald-800">{msg}</div>}
      {err && <div className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-xs text-red-700">{err}</div>}

      {canPay && config && (
        <div className="mt-4">
          {config.enabled ? (
            <div className="rounded-xl border border-saffron/25 bg-saffron/5 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-navy">Complete payment to confirm your booking</div>
                  <div className="mt-1 text-xs text-navy/70">Secured by Razorpay. You will be charged only after backend signature verification confirms your booking.</div>
                </div>
                <button disabled={busy} onClick={startCheckout} className="rounded-xl bg-saffron px-5 py-3 text-sm font-semibold text-white shadow-soft hover:bg-navy disabled:opacity-50">
                  {busy ? 'Processing...' : `Pay ${formatINR(booking.pricing.totalAmount)} via Razorpay`}
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-5 text-amber-900">
              <strong>Online payment is not active yet on this server.</strong>
              <p className="mt-1">To accept test payments, add your Razorpay <strong>Test Mode</strong> API keys in <code className="font-mono">server/.env</code>:</p>
              <pre className="mt-2 overflow-x-auto rounded-lg bg-white/80 p-2 font-mono text-[11px]">RAZORPAY_KEY_ID=rzp_test_xxxxxxxxxx{'\n'}RAZORPAY_KEY_SECRET=your_test_secret</pre>
              <p className="mt-1">Restart the backend after adding keys. No fake payment is allowed — this booking remains unconfirmed until a real gateway payment is verified.</p>
            </div>
          )}
        </div>
      )}

      {showRefundForm && (
        <form onSubmit={submitRefund} className="mt-5 rounded-xl border border-purple-200 bg-purple-50/50 p-4">
          <div className="text-sm font-bold text-purple-900">Admin Refund via Razorpay</div>
          <p className="mt-1 text-xs text-purple-900/80">Remaining refundable: {formatINR(Math.max(0, paidPayment.amount - (paidPayment.refundedAmount || 0)))}</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <input type="number" step="0.01" min="0.01" placeholder="Amount (blank = full)" value={refundAmount} onChange={(e) => setRefundAmount(e.target.value)} className="rounded-xl border border-navy/15 bg-white px-3 py-2 text-xs" />
            <input placeholder="Refund reason" value={refundReason} onChange={(e) => setRefundReason(e.target.value)} className="rounded-xl border border-navy/15 bg-white px-3 py-2 text-xs sm:col-span-2" />
          </div>
          <button disabled={busy || !config?.enabled} className="mt-3 rounded-xl bg-purple-700 px-4 py-2 text-xs font-semibold text-white hover:bg-purple-800 disabled:opacity-50">
            {busy ? 'Processing...' : config?.enabled ? 'Initiate Razorpay Refund' : 'Razorpay keys required for refund'}
          </button>
        </form>
      )}

      {payments.length > 0 && (
        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-navy/10 text-navy/50">
                <th className="py-2 pr-3">Order ID</th>
                <th className="py-2 pr-3">Amount</th>
                <th className="py-2 pr-3">Method</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2">Refunded</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-navy/5">
              {payments.map((p) => (
                <tr key={p.id}>
                  <td className="py-2.5 pr-3 font-mono">{p.razorpayOrderId || '-'}</td>
                  <td className="py-2.5 pr-3 font-semibold">{formatINR(p.amount)}</td>
                  <td className="py-2.5 pr-3 uppercase">{p.method || '-'}</td>
                  <td className="py-2.5 pr-3">
                    <span className="rounded-full bg-cream px-2 py-0.5 font-semibold text-navy">{PAYMENT_STATUS_LABELS[p.status] || p.status}</span>
                    {p.failureReason && <div className="mt-1 max-w-[220px] text-[10px] text-red-600">{p.failureReason}</div>}
                  </td>
                  <td className="py-2.5">{p.refundedAmount ? formatINR(p.refundedAmount) : '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
