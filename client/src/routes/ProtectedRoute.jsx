import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { hasPermission } from '../utils/permissions';

export const ProtectedRoute = ({ allowedRoles, requiredPermission, children }) => {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center text-ink-secondary">
        सत्यापन हो रहा है...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if ((allowedRoles && !allowedRoles.includes(user.role)) ||
      (requiredPermission && !hasPermission(user, requiredPermission))) {
    return (
      <div className="max-w-xl mx-auto my-16 p-8 bg-white border border-paper-border text-center">
        <h1 className="text-2xl font-bold text-brand mb-2">पहुँच अस्वीकृत</h1>
        <p className="text-ink-secondary">
          आपके खाते ({user.role}) को इस अनुभाग तक पहुँचने की अनुमति नहीं है।
        </p>
      </div>
    );
  }

  return children;
};
