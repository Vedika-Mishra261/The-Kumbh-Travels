import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';

export default function RegisterPage() {
  const { register } = useAuth();
  const nav = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 8) return setError('Password must be at least 8 characters.');
    setLoading(true);
    try {
      await register(form);
      nav('/dashboard', { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <h1 className="font-display text-4xl font-bold text-navy">Create your account</h1>
      <p className="mt-2 text-sm text-navy/70">Save details and manage your pilgrimage bookings.</p>
      <form onSubmit={onSubmit} className="mt-8 space-y-4 rounded-2xl border border-navy/10 bg-white p-6 shadow-soft">
        {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}
        <label className="block"><span className="mb-1 block text-sm font-medium text-navy">Full name</span><input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full rounded-xl border border-navy/15 px-4 py-3 text-sm outline-none focus:border-saffron" /></label>
        <label className="block"><span className="mb-1 block text-sm font-medium text-navy">Email</span><input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="w-full rounded-xl border border-navy/15 px-4 py-3 text-sm outline-none focus:border-saffron" /></label>
        <label className="block"><span className="mb-1 block text-sm font-medium text-navy">Phone (optional)</span><input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full rounded-xl border border-navy/15 px-4 py-3 text-sm outline-none focus:border-saffron" /></label>
        <label className="block"><span className="mb-1 block text-sm font-medium text-navy">Password</span><input type="password" required minLength={8} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="w-full rounded-xl border border-navy/15 px-4 py-3 text-sm outline-none focus:border-saffron" /></label>
        <button disabled={loading} className="w-full rounded-xl bg-navy px-4 py-3 text-sm font-semibold text-white hover:bg-saffron disabled:opacity-60">{loading ? 'Creating account...' : 'Create account'}</button>
        <p className="text-sm text-navy/70">Already have an account? <Link to="/login" className="text-saffron hover:text-navy">Login</Link></p>
      </form>
    </div>
  );
}
