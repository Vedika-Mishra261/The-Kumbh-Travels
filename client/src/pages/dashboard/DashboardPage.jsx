import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { authApi } from '../../services/auth.service.js';
import { bookingApi } from '../../services/booking.service.js';

export default function DashboardPage() {
  const { user, logout, refreshMe, isAdmin } = useAuth();
  const [bStats, setBStats] = useState({ totalBookings: 0, upcomingTrips: 0 });
  useEffect(() => { bookingApi.stats().then(setBStats).catch(() => {}); }, []);
  const [profile, setProfile] = useState({ name: user?.name || '', phone: user?.phone || '' });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const saveProfile = async (e) => {
    e.preventDefault(); setMsg(''); setErr('');
    try { await authApi.updateProfile(profile); await refreshMe(); setMsg('Profile updated.'); }
    catch (e2) { setErr(e2.response?.data?.message || 'Update failed'); }
  };
  const changePw = async (e) => {
    e.preventDefault(); setMsg(''); setErr('');
    try { await authApi.changePassword(pw); setPw({ currentPassword: '', newPassword: '' }); setMsg('Password changed.'); }
    catch (e2) { setErr(e2.response?.data?.message || 'Password change failed'); }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold tracking-[0.18em] text-saffron uppercase">Customer Dashboard</p>
          <h1 className="mt-2 font-display text-4xl font-bold text-navy">Namaste, {user?.name?.split(' ')[0] || 'Traveller'}</h1>
          <p className="mt-2 text-sm text-navy/70">Manage your profile, account security, and pilgrimage bookings.</p>
          <div className="mt-3 flex flex-wrap gap-2 text-xs">
            <Link to="/my-bookings" className="rounded-lg bg-navy px-3 py-2 font-semibold text-white hover:bg-saffron">My Bookings</Link>
            <Link to="/wishlist" className="rounded-lg bg-white px-3 py-2 font-semibold text-navy hover:bg-saffron/10">Wishlist</Link>
            <Link to="/my-enquiries" className="rounded-lg bg-white px-3 py-2 font-semibold text-navy hover:bg-saffron/10">My Enquiries</Link>
            {isAdmin && <Link to="/admin/bookings" className="rounded-lg bg-saffron/15 px-3 py-2 font-semibold text-saffron hover:bg-saffron/25">Admin Bookings</Link>}
          </div>
        </div>
        <button onClick={logout} className="rounded-full border border-navy/15 px-4 py-2 text-sm font-medium text-navy hover:bg-white">Logout</button>
      </div>

      {(msg || err) && <div className={`mt-6 rounded-xl px-4 py-3 text-sm ${err ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-800'}`}>{err || msg}</div>}

      <div className="mt-8 grid gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-navy/10 bg-white p-6 shadow-soft">
          <div className="text-sm text-navy/60">Account</div>
          <div className="mt-2 font-semibold text-navy">{user?.email}</div>
          <div className="mt-1 text-sm text-navy/70">Role: {user?.role}</div>
          <div className="mt-6 grid grid-cols-2 gap-3 text-center">
            <div className="rounded-xl bg-cream p-4"><div className="font-display text-2xl font-bold text-navy">{bStats.totalBookings}</div><div className="text-xs text-navy/60">Bookings</div></div>
            <div className="rounded-xl bg-cream p-4"><div className="font-display text-2xl font-bold text-navy">{bStats.upcomingTrips}</div><div className="text-xs text-navy/60">Upcoming</div></div>
          </div>
        </div>

        <form onSubmit={saveProfile} className="rounded-2xl border border-navy/10 bg-white p-6 shadow-soft">
          <h2 className="font-display text-xl font-semibold text-navy">Profile</h2>
          <div className="mt-4 space-y-3">
            <label className="block"><span className="mb-1 block text-sm text-navy/80">Name</span><input value={profile.name} onChange={(e)=>setProfile({...profile,name:e.target.value})} className="w-full rounded-xl border border-navy/15 px-4 py-3 text-sm outline-none focus:border-saffron" /></label>
            <label className="block"><span className="mb-1 block text-sm text-navy/80">Phone</span><input value={profile.phone} onChange={(e)=>setProfile({...profile,phone:e.target.value})} className="w-full rounded-xl border border-navy/15 px-4 py-3 text-sm outline-none focus:border-saffron" /></label>
            <button className="rounded-xl bg-navy px-4 py-3 text-sm font-semibold text-white hover:bg-saffron">Save profile</button>
          </div>
        </form>

        <form onSubmit={changePw} className="rounded-2xl border border-navy/10 bg-white p-6 shadow-soft">
          <h2 className="font-display text-xl font-semibold text-navy">Change password</h2>
          <div className="mt-4 space-y-3">
            <label className="block"><span className="mb-1 block text-sm text-navy/80">Current password</span><input type="password" required value={pw.currentPassword} onChange={(e)=>setPw({...pw,currentPassword:e.target.value})} className="w-full rounded-xl border border-navy/15 px-4 py-3 text-sm outline-none focus:border-saffron" /></label>
            <label className="block"><span className="mb-1 block text-sm text-navy/80">New password</span><input type="password" required minLength={8} value={pw.newPassword} onChange={(e)=>setPw({...pw,newPassword:e.target.value})} className="w-full rounded-xl border border-navy/15 px-4 py-3 text-sm outline-none focus:border-saffron" /></label>
            <button className="rounded-xl bg-saffron px-4 py-3 text-sm font-semibold text-white hover:bg-marigold">Update password</button>
          </div>
        </form>
      </div>
    </div>
  );
}

