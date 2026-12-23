import { useEffect } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from '../../store';

export function RequireLogin() {
  const status = useAuth((state) => state.status);
  const restore = useAuth((state) => state.restore);
  const { pathname, search } = useLocation();

  useEffect(() => {
    if (status === 'loading') void restore();
  }, [status, restore]);

  if (status === 'loading') return null;
  if (status === 'signed-out') {
    return <Navigate to={`/login?next=${encodeURIComponent(pathname + search)}`} replace />;
  }
  return <Outlet />;
}
