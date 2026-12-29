import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export function ProtectedRoute() {
  const { isAuthed, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div className="mx-auto max-w-5xl px-4 py-16 text-sm text-navy/70">Loading...</div>;
  if (!isAuthed) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  return <Outlet />;
}

export function AdminRoute() {
  const { isAuthed, isAdmin, loading } = useAuth();
  if (loading) return <div className="mx-auto max-w-5xl px-4 py-16 text-sm text-navy/70">Loading...</div>;
  if (!isAuthed) return <Navigate to="/login" replace />;
  if (!isAdmin) return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}

export function GuestRoute() {
  const { isAuthed, loading } = useAuth();
  if (loading) return <div className="mx-auto max-w-5xl px-4 py-16 text-sm text-navy/70">Loading...</div>;
  if (isAuthed) return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}
