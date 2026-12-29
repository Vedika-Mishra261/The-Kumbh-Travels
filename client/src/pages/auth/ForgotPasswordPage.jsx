import { useState } from 'react';
import { Link } from 'react-router-dom';
import { authApi } from '../../services/auth.service.js';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');
  const [devToken, setDevToken] = useState('');
  const [loading, setLoading] = useState(false);
  const onSubmit = async (e) => {
    e.preventDefault(); setLoading(true); setMsg(''); setDevToken('');
    try { const res = await authApi.forgotPassword({ email }); setMsg(res.message); if (res.data?.resetToken) setDevToken(res.data.resetToken); }
    catch (err) { setMsg(err.response?.data?.message || 'Request failed'); }
    finally { setLoading(false); }
  };
  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <h1 className="font-display text-4xl font-bold text-navy">Reset password</h1>
      <p className="mt-2 text-sm text-navy/70">Enter your email to receive a reset link.</p>
      <form onSubmit={onSubmit} className="mt-8 space-y-4 rounded-2xl border border-navy/10 bg-white p-6 shadow-soft">
        {msg && <div className="rounded-lg bg-cream px-3 py-2 text-sm text-navy">{msg}</div>}
        {devToken && <div className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 break-all"><div className="font-semibold mb-1">Local dev token (SMTP email is not configured):</div>{devToken}<div className="mt-2"><Link className="text-saffron underline" to={`/reset-password?token=${devToken}`}>Open reset page</Link></div></div>}
        <label className="block"><span className="mb-1 block text-sm font-medium text-navy">Email</span><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full rounded-xl border border-navy/15 px-4 py-3 text-sm outline-none focus:border-saffron" /></label>
        <button disabled={loading} className="w-full rounded-xl bg-navy px-4 py-3 text-sm font-semibold text-white hover:bg-saffron disabled:opacity-60">{loading ? 'Sending...' : 'Send reset link'}</button>
      </form>
    </div>
  );
}

