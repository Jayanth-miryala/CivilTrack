/**
 * Protected Route Component
 * Restricts access to authenticated users and specific allowed roles.
 */

import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const ProtectedRoute = ({ children, allowedRoles }) => {
  const { user, isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="container" style={{ padding: '4rem 0', textAlign: 'center' }}>
        <p>Verifying secure session...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    // If authenticated but unauthorized for this role, redirect to their home portal
    const roleHomeMap = {
      citizen: '/citizen/dashboard',
      officer: '/officer/dashboard',
      supervisor: '/supervisor/dashboard',
      admin: '/admin/dashboard',
    };
    return <Navigate to={roleHomeMap[user.role] || '/'} replace />;
  }

  return children;
};

export default ProtectedRoute;
