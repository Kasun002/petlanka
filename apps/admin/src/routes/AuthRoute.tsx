import { Navigate } from 'react-router-dom';
import type { RoleName } from '@petlanka/types';
import { useAuth } from '../context/AuthContext';
import { hasRole } from '../utils/roles';

interface Props {
  /** Omit for pages every admin role may open. */
  roles?: readonly RoleName[];
  children: React.ReactNode;
}

export default function AuthRoute({ roles, children }: Readonly<Props>) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !hasRole(user.role, roles)) return <Navigate to="/" replace />;
  return <>{children}</>;
}
