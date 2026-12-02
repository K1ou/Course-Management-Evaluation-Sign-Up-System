// Protected Route Component - Handles route authentication and authorization
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

// Component to protect routes that require authentication
export const ProtectedRoute = ({ children, requireRole }) => {
  const { isAuthenticated, user, loading, requiresPasswordChange } = useAuth();
  const location = useLocation();

  // Show loading while checking auth state
  if (loading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <div className="spinner">Loading...</div>
      </div>
    );
  }

  // Not authenticated - redirect to login
  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // First login - redirect to change password (except if already on that page)
  if (requiresPasswordChange && location.pathname !== '/change-password') {
    return <Navigate to="/change-password" replace />;
  }

  // Check role requirement
  if (requireRole) {
    const hasRequiredRole = Array.isArray(requireRole)
      ? requireRole.includes(user?.role)
      : user?.role === requireRole;

    if (!hasRequiredRole) {
      return <Navigate to="/unauthorized" replace />;
    }
  }

  return children;
};

// Component for public routes (redirect to dashboard if already logged in)
export const PublicRoute = ({ children }) => {
  const { isAuthenticated, requiresPasswordChange } = useAuth();

  if (isAuthenticated) {
    if (requiresPasswordChange) {
      return <Navigate to="/change-password" replace />;
    }
    return <Navigate to="/dashboard" replace />;
  }

  return children;
};

export default ProtectedRoute;
