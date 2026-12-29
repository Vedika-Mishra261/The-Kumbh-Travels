import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { authApi } from '../../services/auth.service.js';

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const [token, setToken] = useState(params.get('token') || '');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const onSubmit = async (e) => {
    e.preventDefault(); setLoading(true); setMsg(''); setError('');
    try { const res = await authApi.resetPassword({ token, password }); setMsg(res.message); }
    catch (err) { setError(err.response?.data?.message || 'Reset failed'); }
    finally { setLoading(false); }
  };
  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <h1 className="font-display text-4xl font-bold text-navy">Set a new password</h1>
      <form onSubmit={onSubmit} className="mt-8 space-y-4 rounded-2xl border border-navy/10 bg-white p-6 shadow-soft">
        {msg && <div className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{msg} <Link to="/login" className="underline">Login</Link></div>}
        {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
        <label className="block"><span className="mb-1 block text-sm font-medium text-navy">Reset token</span><input required value={token} onChange={(e) => setToken(e.target.value)} className="w-full rounded-xl border border-navy/15 px-4 py-3 text-sm outline-none focus:border-saffron" /></label>
        <label className="block"><span className="mb-1 block text-sm font-medium text-navy">New password</span><input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="w-full rounded-xl border border-navy/15 px-4 py-3 text-sm outline-none focus:border-saffron" /></label>
        <button disabled={loading} className="w-full rounded-xl bg-navy px-4 py-3 text-sm font-semibold text-white hover:bg-saffron disabled:opacity-60">{loading ? 'Updating...' : 'Reset password'}</button>
      </form>
    </div>
  );
}
