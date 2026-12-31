import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { dashboardsAPI } from '../services/api';
import { 
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer 
} from 'recharts';
import { 
  ShieldCheck, 
  Users, 
  Building2, 
  FileText, 
  CheckCircle, 
  Star, 
  Settings, 
  ArrowRight,
  Clock
} from 'lucide-react';

const AdminDashboard = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchAdminData = async () => {
      try {
        const res = await dashboardsAPI.getAdmin();
        if (res.data.success) {
          setData(res.data);
        }
      } catch (err) {
        setError('Failed to load administrator metrics.');
      } finally {
        setLoading(false);
      }
    };

    fetchAdminData();
  }, []);

  if (loading) {
    return (
      <div className="container" style={{ padding: '3rem 0', textAlign: 'center' }}>
        <p>Loading administrator control center...</p>
      </div>
    );
  }

  const metrics = data?.metrics || {
    total_users: 0,
    total_citizens: 0,
    total_officers: 0,
    total_departments: 0,
    total_complaints: 0,
    verified_complaints: 0,
    avg_citizen_rating: 0,
    total_feedback_count: 0,
  };

  const statusDistribution = data?.status_distribution || [];

  return (
    <div className="container">
      {/* Admin Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2>System Administration Portal</h2>
          <p style={{ marginTop: '0.25rem' }}>
            System-wide user directories, department configurations, civic health metrics, and audit history.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <Link to="/admin/manage" className="btn btn-primary">
            <Settings size={16} /> Manage Users & Departments
          </Link>
          <Link to="/supervisor/complaints" className="btn btn-outline">
            Browse Complaints
          </Link>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      {/* Metrics Row */}
      <div className="grid grid-cols-4 gap-4" style={{ marginBottom: '2rem' }}>
        <div className="stat-card">
          <div className="stat-icon" style={{ backgroundColor: 'var(--primary-light)', color: 'var(--primary)' }}>
            <Users size={24} />
          </div>
          <div>
            <div className="stat-val">{metrics.total_users}</div>
            <div className="stat-label">Registered Users</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon" style={{ backgroundColor: 'var(--secondary-light)', color: 'var(--secondary)' }}>
            <Building2 size={24} />
          </div>
          <div>
            <div className="stat-val">{metrics.total_departments}</div>
            <div className="stat-label">Municipal Depts</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon" style={{ backgroundColor: 'var(--success-light)', color: 'var(--success)' }}>
            <CheckCircle size={24} />
          </div>
          <div>
            <div className="stat-val">{metrics.verified_complaints}</div>
            <div className="stat-label">Verified Closures</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon" style={{ backgroundColor: 'var(--warning-light)', color: 'var(--accent)' }}>
            <Star size={24} />
          </div>
          <div>
            <div className="stat-val">{metrics.avg_citizen_rating || '5.0'} ★</div>
            <div className="stat-label">Citizen Satisfaction</div>
          </div>
        </div>
      </div>

      {/* Status Distribution Chart */}
      <div className="card" style={{ marginBottom: '2.5rem' }}>
        <div className="card-header">
          <h3>Complaints Status Breakdown Across Municipality</h3>
        </div>

        <div style={{ height: '300px', width: '100%' }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={statusDistribution} margin={{ top: 20, right: 20, left: 0, bottom: 20 }}>
              <XAxis dataKey="status" />
              <YAxis allowDecimals={false} />
              <Tooltip />
              <Bar dataKey="count" name="Total Complaints" fill="#1e40af" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Quick Admin Navigation Cards */}
      <div className="grid grid-cols-3 gap-6">
        <div className="card card-hover">
          <h4 style={{ marginBottom: '0.5rem', color: 'var(--primary)' }}>Staff Account Provisioning</h4>
          <p style={{ fontSize: '0.85rem', color: 'var(--gray-600)', marginBottom: '1.25rem' }}>
            Create Department Officer and Supervisor logins. Assign officers to municipal departments.
          </p>
          <Link to="/admin/manage?tab=users" className="btn btn-outline btn-sm">
            Manage Officers <ArrowRight size={14} />
          </Link>
        </div>

        <div className="card card-hover">
          <h4 style={{ marginBottom: '0.5rem', color: 'var(--secondary)' }}>Department Management</h4>
          <p style={{ fontSize: '0.85rem', color: 'var(--gray-600)', marginBottom: '1.25rem' }}>
            Add new municipal departments, update operational descriptions, and monitor complaint volumes.
          </p>
          <Link to="/admin/manage?tab=departments" className="btn btn-outline btn-sm">
            Manage Departments <ArrowRight size={14} />
          </Link>
        </div>

        <div className="card card-hover">
          <h4 style={{ marginBottom: '0.5rem', color: 'var(--gray-800)' }}>Audit & Compliance Logs</h4>
          <p style={{ fontSize: '0.85rem', color: 'var(--gray-600)', marginBottom: '1.25rem' }}>
            Inspect full chronological history of status changes, reassignments, and officer notes.
          </p>
          <Link to="/admin/manage?tab=audit" className="btn btn-outline btn-sm">
            View Audit Trail <ArrowRight size={14} />
          </Link>
        </div>
      </div>

    </div>
  );
};

export default AdminDashboard;
