import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import QuickTrackModal from './QuickTrackModal';
import { 
  Building2, 
  Search, 
  PlusCircle, 
  ListFilter, 
  LayoutDashboard, 
  Users, 
  Clock, 
  CopyCheck, 
  LogOut, 
  User as UserIcon,
  Menu,
  X
} from 'lucide-react';

const Navbar = () => {
  const { user, isAuthenticated, logout } = useAuth();
  const [isTrackModalOpen, setIsTrackModalOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <>
      <header style={{ backgroundColor: '#ffffff', borderBottom: '1px solid var(--gray-200)', position: 'sticky', top: 0, zIndex: 100 }}>
        <div className="container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: '68px' }}>
          
          {/* Logo */}
          <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', textDecoration: 'none' }}>
            <div style={{ backgroundColor: 'var(--primary)', color: '#ffffff', padding: '0.45rem', borderRadius: 'var(--radius-sm)', display: 'flex' }}>
              <Building2 size={24} />
            </div>
            <div>
              <span style={{ fontSize: '1.25rem', fontWeight: 800, color: 'var(--gray-900)', letterSpacing: '-0.02em' }}>
                Civic<span style={{ color: 'var(--primary)' }}>Track</span>
              </span>
              <span style={{ display: 'block', fontSize: '0.65rem', color: 'var(--gray-500)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Civic Resolution Portal
              </span>
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          <nav style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
            
            {/* Quick Track Button */}
            <button 
              className="btn btn-outline btn-sm" 
              onClick={() => setIsTrackModalOpen(true)}
              style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}
            >
              <Search size={14} />
              <span>Track Issue</span>
            </button>

            {/* Citizen Links */}
            {isAuthenticated && user?.role === 'citizen' && (
              <>
                <Link to="/citizen/dashboard" className="btn btn-outline btn-sm">
                  <LayoutDashboard size={14} /> Dashboard
                </Link>
                <Link to="/citizen/complaints" className="btn btn-outline btn-sm">
                  <ListFilter size={14} /> My Complaints
                </Link>
                <Link to="/complaints/new" className="btn btn-primary btn-sm">
                  <PlusCircle size={14} /> Report Problem
                </Link>
              </>
            )}

            {/* Officer Links */}
            {isAuthenticated && user?.role === 'officer' && (
              <>
                <Link to="/officer/dashboard" className="btn btn-outline btn-sm">
                  <LayoutDashboard size={14} /> Officer Portal
                </Link>
                <Link to="/officer/complaints" className="btn btn-outline btn-sm">
                  <ListFilter size={14} /> Assigned Issues
                </Link>
              </>
            )}

            {/* Supervisor Links */}
            {isAuthenticated && user?.role === 'supervisor' && (
              <>
                <Link to="/supervisor/dashboard" className="btn btn-outline btn-sm">
                  <LayoutDashboard size={14} /> Workload Dashboard
                </Link>
                <Link to="/supervisor/overdue" className="btn btn-outline btn-sm">
                  <Clock size={14} /> Overdue Alerts
                </Link>
                <Link to="/supervisor/duplicates" className="btn btn-outline btn-sm">
                  <CopyCheck size={14} /> Duplicate Review
                </Link>
              </>
            )}

            {/* Admin Links */}
            {isAuthenticated && user?.role === 'admin' && (
              <>
                <Link to="/admin/dashboard" className="btn btn-outline btn-sm">
                  <LayoutDashboard size={14} /> Admin Overview
                </Link>
                <Link to="/admin/manage" className="btn btn-outline btn-sm">
                  <Users size={14} /> Users & Departments
                </Link>
                <Link to="/supervisor/complaints" className="btn btn-outline btn-sm">
                  <ListFilter size={14} /> All Complaints
                </Link>
              </>
            )}

            {/* Public Unauthenticated Links */}
            {!isAuthenticated && (
              <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                <Link to="/login" className="btn btn-outline btn-sm">
                  Sign In
                </Link>
                <Link to="/register" className="btn btn-primary btn-sm">
                  Register as Citizen
                </Link>
              </div>
            )}

            {/* User Session Info & Logout */}
            {isAuthenticated && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', borderLeft: '1px solid var(--gray-200)', paddingLeft: '1rem' }}>
                <div style={{ textAlign: 'right', lineHeight: 1.2 }}>
                  <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--gray-900)' }}>
                    {user?.name}
                  </div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--primary)', fontWeight: 600, textTransform: 'capitalize' }}>
                    {user?.role} {user?.department_name ? `• ${user.department_name}` : ''}
                  </div>
                </div>
                <button 
                  onClick={handleLogout} 
                  className="btn btn-outline btn-sm" 
                  title="Logout" 
                  style={{ padding: '0.4rem', color: 'var(--danger)' }}
                >
                  <LogOut size={16} />
                </button>
              </div>
            )}

          </nav>
        </div>
      </header>

      {/* Quick Track Modal */}
      <QuickTrackModal isOpen={isTrackModalOpen} onClose={() => setIsTrackModalOpen(false)} />
    </>
  );
};

export default Navbar;
