import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSelection } from '../../context/SelectionContext.jsx';

const navItems = [
  ['Home', '/'],
  ['Packages', '/packages'],
  ['Stays', '/accommodation'],
  ['Transport', '/transport'],
  ['Contact', '/contact'],
];

export default function Navbar() {
  const { isAuthed, user, logout } = useAuth();
  const { count } = useSelection();
  return (
    <header className="sticky top-0 z-30 border-b border-navy/5 bg-cream/90 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-6">
        <NavLink to="/" className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-full bg-saffron text-white font-bold">K</div>
          <div>
            <div className="font-display text-xl font-bold leading-none text-navy">THE Kumbh Travels</div>
            <div className="text-[11px] tracking-[0.18em] text-navy/60 uppercase">Pilgrimage Journeys</div>
          </div>
        </NavLink>
        <nav className="hidden items-center gap-6 lg:flex">
          {navItems.map(([label, to]) => (
            <NavLink key={to} to={to} className={({ isActive }) => `text-sm font-medium transition ${isActive ? "text-saffron" : "text-navy/75 hover:text-navy"}`}>
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-3">
          {user?.role === 'admin' && (
            <details className="relative hidden md:block">
              <summary className="cursor-pointer list-none text-sm font-semibold text-saffron">Admin ▾</summary>
              <div className="absolute right-0 mt-2 w-52 rounded-xl border border-navy/10 bg-white p-2 shadow-soft">
                <Link to="/admin/packages" className="block rounded-lg px-3 py-2 text-xs font-medium text-navy hover:bg-cream">Manage Packages</Link>
                <Link to="/admin/transport" className="block rounded-lg px-3 py-2 text-xs font-medium text-navy hover:bg-cream">Fleet & Transport</Link>
                <Link to="/admin/inventory" className="block rounded-lg px-3 py-2 text-xs font-medium text-navy hover:bg-cream">Stays & Transport</Link>
                <Link to="/admin/bookings" className="block rounded-lg px-3 py-2 text-xs font-medium text-navy hover:bg-cream">Manage Bookings</Link>
                <Link to="/admin/enquiries" className="block rounded-lg px-3 py-2 text-xs font-medium text-navy hover:bg-cream">Enquiries</Link>
                <Link to="/admin/reviews" className="block rounded-lg px-3 py-2 text-xs font-medium text-navy hover:bg-cream">Reviews</Link>
              </div>
            </details>
          )}
          <Link to="/selection" className="hidden rounded-full bg-saffron/10 px-3 py-1.5 text-xs font-semibold text-saffron hover:bg-saffron/20 sm:inline-block">Trip Plan ({count})</Link>
          {isAuthed ? (
            <>
              <Link to="/my-bookings" className="hidden text-sm font-medium text-navy/80 hover:text-navy lg:inline">My Bookings</Link>
              <Link to="/wishlist" className="hidden text-sm font-medium text-navy/80 hover:text-navy lg:inline">Wishlist</Link>
              <Link to="/dashboard" className="hidden text-sm font-medium text-navy/80 hover:text-navy sm:inline">{user?.name?.split(' ')[0] || 'Dashboard'}</Link>
              <button onClick={logout} className="rounded-full border border-navy/15 px-4 py-2.5 text-sm font-semibold text-navy hover:bg-white">Logout</button>
            </>
          ) : (
            <>
              <NavLink to="/login" className="hidden text-sm font-medium text-navy/80 hover:text-navy sm:inline">Login</NavLink>
              <NavLink to="/packages" className="rounded-full bg-navy px-4 py-2.5 text-sm font-semibold text-white shadow-soft transition hover:bg-saffron">Book Your Journey</NavLink>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
