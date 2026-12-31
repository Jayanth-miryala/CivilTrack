import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { dashboardsAPI } from '../services/api';
import StatusBadge from '../components/StatusBadge';
import SeverityBadge from '../components/SeverityBadge';
import ComplaintsMap from '../components/ComplaintsMap';
import { 
  PlusCircle, 
  ListFilter, 
  Clock, 
  CheckCircle, 
  Wrench, 
  AlertCircle,
  FileText,
  ArrowRight
} from 'lucide-react';

const CitizenDashboard = () => {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const response = await dashboardsAPI.getCitizen();
        if (response.data.success) {
          setData(response.data);
        }
      } catch (err) {
        setError('Failed to load dashboard data. Please try again.');
      } finally {
        setLoading(false);
      }
    };

    fetchDashboard();
  }, []);

  if (loading) {
    return (
      <div className="container" style={{ padding: '3rem 0', textAlign: 'center' }}>
        <p>Loading your citizen dashboard...</p>
      </div>
    );
  }

  const metrics = data?.metrics || { total: 0, open: 0, in_progress: 0, resolved: 0, verified: 0, reopened: 0 };
  const recentComplaints = data?.recent_complaints || [];

  return (
    <div className="container">
      {/* Welcome Banner */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2>Citizen Portal</h2>
          <p style={{ marginTop: '0.25rem' }}>
            Welcome back, <strong>{user?.name}</strong>. Track your submitted issues and civic services.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <Link to="/citizen/complaints" className="btn btn-outline">
            <ListFilter size={16} /> All My Complaints
          </Link>
          <Link to="/complaints/new" className="btn btn-primary">
            <PlusCircle size={16} /> Report Problem
          </Link>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      {/* Metrics Row */}
      <div className="grid grid-cols-4 gap-4" style={{ marginBottom: '2.5rem' }}>
        <div className="stat-card">
          <div className="stat-icon" style={{ backgroundColor: 'var(--primary-light)', color: 'var(--primary)' }}>
            <FileText size={24} />
          </div>
          <div>
            <div className="stat-val">{metrics.total}</div>
            <div className="stat-label">Total Submitted</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon" style={{ backgroundColor: 'var(--warning-light)', color: 'var(--warning)' }}>
            <Clock size={24} />
          </div>
          <div>
            <div className="stat-val">{metrics.open}</div>
            <div className="stat-label">Pending Assignment</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon" style={{ backgroundColor: '#fff7ed', color: '#c2410c' }}>
            <Wrench size={24} />
          </div>
          <div>
            <div className="stat-val">{metrics.in_progress}</div>
            <div className="stat-label">Work In Progress</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon" style={{ backgroundColor: 'var(--success-light)', color: 'var(--success)' }}>
            <CheckCircle size={24} />
          </div>
          <div>
            <div className="stat-val">{metrics.resolved + metrics.verified}</div>
            <div className="stat-label">Resolved & Closed</div>
          </div>
        </div>
      </div>

      {/* Recent Complaints Section */}
      <div className="card" style={{ marginBottom: '2.5rem' }}>
        <div className="card-header">
          <div>
            <h3>Recent Complaints</h3>
            <p style={{ fontSize: '0.85rem', marginTop: '0.2rem' }}>
              Your latest submitted civic reports and their live resolution status.
            </p>
          </div>
          <Link to="/citizen/complaints" className="btn btn-outline btn-sm">
            View All ({metrics.total}) <ArrowRight size={14} />
          </Link>
        </div>

        {recentComplaints.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3rem 1rem' }}>
            <p style={{ color: 'var(--gray-500)', marginBottom: '1rem' }}>
              You haven't reported any civic issues yet.
            </p>
            <Link to="/complaints/new" className="btn btn-primary">
              <PlusCircle size={16} /> Submit Your First Issue
            </Link>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Tracking ID</th>
                  <th>Issue Details</th>
                  <th>Department</th>
                  <th>Severity</th>
                  <th>Status</th>
                  <th>Target SLA</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {recentComplaints.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <code style={{ fontWeight: 'bold', color: 'var(--primary)', fontFamily: 'var(--font-mono)' }}>
                        {c.tracking_id}
                      </code>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, color: 'var(--gray-900)' }}>{c.title}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--gray-500)' }}>{c.location_text}</div>
                    </td>
                    <td>{c.department_name || 'Pending'}</td>
                    <td><SeverityBadge severity={c.severity} /></td>
                    <td><StatusBadge status={c.status} isOverdue={c.sla?.is_overdue} /></td>
                    <td style={{ fontSize: '0.825rem', color: c.sla?.is_overdue ? 'var(--danger)' : 'var(--gray-600)', fontWeight: c.sla?.is_overdue ? 700 : 500 }}>
                      {c.sla?.message || 'Standard'}
                    </td>
                    <td>
                      <Link to={`/complaints/${c.tracking_id}`} className="btn btn-outline btn-sm">
                        Details
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Map of Citizen's Complaints */}
      {recentComplaints.some(c => c.latitude && c.longitude) && (
        <div className="card">
          <div className="card-header">
            <h3>Locations of Your Reported Issues</h3>
          </div>
          <ComplaintsMap complaints={recentComplaints} height="320px" />
        </div>
      )}

    </div>
  );
};

export default CitizenDashboard;
