import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Spinner from './Spinner';

/** Renders child routes only for signed-in users; otherwise redirects to /login. */
export function ProtectedRoute() {
  const { isAuthenticated, initializing } = useAuth();
  const location = useLocation();

  if (initializing) return <Spinner label="Loading your account…" />;
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location }} />;
  return <Outlet />;
}

/** Keeps signed-in users away from the login/register pages. */
export function GuestRoute() {
  const { isAuthenticated, initializing } = useAuth();

  if (initializing) return <Spinner label="Loading…" />;
  if (isAuthenticated) return <Navigate to="/groups" replace />;
  return <Outlet />;
}
