import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { dashboardsAPI, complaintsAPI } from '../services/api';
import StatusBadge from '../components/StatusBadge';
import SeverityBadge from '../components/SeverityBadge';
import { 
  Building2, 
  Clock, 
  AlertTriangle, 
  CheckCircle, 
  Wrench, 
  Search, 
  ArrowRight,
  Filter
} from 'lucide-react';

const OfficerDashboard = () => {
  const { user } = useAuth();
  const [dashboardData, setDashboardData] = useState(null);
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filter state
  const [statusFilter, setStatusFilter] = useState('All');
  const [severityFilter, setSeverityFilter] = useState('All');
  const [search, setSearch] = useState('');

  const loadData = async () => {
    try {
      const [dashRes, compRes] = await Promise.all([
        dashboardsAPI.getOfficer(),
        complaintsAPI.list({
          status: statusFilter !== 'All' ? statusFilter : undefined,
          severity: severityFilter !== 'All' ? severityFilter : undefined,
          search: search.trim() || undefined,
        }),
      ]);

      if (dashRes.data.success) {
        setDashboardData(dashRes.data);
      }
      if (compRes.data.success) {
        setComplaints(compRes.data.complaints || []);
      }
    } catch (err) {
      setError('Could not load officer dashboard data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [statusFilter, severityFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadData();
  };

  if (loading) {
    return (
      <div className="container" style={{ padding: '3rem 0', textAlign: 'center' }}>
        <p>Loading officer department workspace...</p>
      </div>
    );
  }

  const metrics = dashboardData?.metrics || { total: 0, assigned_pending: 0, in_progress: 0, high_priority: 0, overdue: 0, resolved: 0 };

  return (
    <div className="container">
      {/* Department Banner */}
      <div style={{ backgroundColor: 'var(--primary)', color: '#ffffff', borderRadius: 'var(--radius-md)', padding: '1.75rem', marginBottom: '2rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', opacity: 0.9, fontSize: '0.85rem', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.05em' }}>
              <Building2 size={16} /> Department Officer Workspace
            </div>
            <h2 style={{ color: '#ffffff', marginTop: '0.25rem', fontSize: '1.75rem' }}>
              {user?.department_name || 'Municipal Department'}
            </h2>
            <p style={{ color: '#dbeafe', fontSize: '0.9rem', marginTop: '0.2rem' }}>
              Officer: <strong>{user?.name}</strong> • Active Queue Management
            </p>
          </div>

          <div style={{ textAlign: 'right' }}>
            <span style={{ backgroundColor: 'rgba(255,255,255,0.15)', padding: '0.5rem 1rem', borderRadius: 'var(--radius-full)', fontSize: '0.875rem', fontWeight: 600 }}>
              Overdue Target Issues: <strong>{metrics.overdue}</strong>
            </span>
          </div>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      {/* Metrics Row */}
      <div className="grid grid-cols-4 gap-4" style={{ marginBottom: '2rem' }}>
        <div className="stat-card">
          <div className="stat-icon" style={{ backgroundColor: 'var(--primary-light)', color: 'var(--primary)' }}>
            <Building2 size={24} />
          </div>
          <div>
            <div className="stat-val">{metrics.total}</div>
            <div className="stat-label">Total in Dept</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon" style={{ backgroundColor: '#fff7ed', color: '#c2410c' }}>
            <Wrench size={24} />
          </div>
          <div>
            <div className="stat-val">{metrics.in_progress}</div>
            <div className="stat-label">In Progress</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon" style={{ backgroundColor: 'var(--danger-light)', color: 'var(--danger)' }}>
            <AlertTriangle size={24} />
          </div>
          <div>
            <div className="stat-val">{metrics.high_priority}</div>
            <div className="stat-label">High Priority (24h)</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon" style={{ backgroundColor: metrics.overdue > 0 ? 'var(--danger-light)' : 'var(--success-light)', color: metrics.overdue > 0 ? 'var(--danger)' : 'var(--success)' }}>
            <Clock size={24} />
          </div>
          <div>
            <div className="stat-val">{metrics.overdue}</div>
            <div className="stat-label">Overdue SLAs</div>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="card" style={{ padding: '1rem 1.25rem', marginBottom: '1.5rem' }}>
        <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ flex: 1, minWidth: '220px' }}>
            <input
              type="text"
              className="form-control"
              placeholder="Search by Tracking ID, title, or citizen name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <select
              className="form-control"
              style={{ width: 'auto' }}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="All">All Statuses</option>
              <option value="Assigned">Assigned (Pending Start)</option>
              <option value="In Progress">In Progress</option>
              <option value="Resolved">Resolved</option>
              <option value="Verified">Verified</option>
              <option value="Reopened">Reopened</option>
            </select>

            <select
              className="form-control"
              style={{ width: 'auto' }}
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
            >
              <option value="All">All Severities</option>
              <option value="High">High (24h)</option>
              <option value="Medium">Medium (72h)</option>
              <option value="Low">Low (7d)</option>
            </select>

            <button type="submit" className="btn btn-outline">
              <Search size={15} /> Search
            </button>
          </div>
        </form>
      </div>

      {/* Assigned Complaints Table */}
      <div className="card">
        <div className="card-header">
          <h3>Complaints Assigned to {user?.department_name}</h3>
        </div>

        {complaints.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3rem 1rem' }}>
            <p style={{ color: 'var(--gray-500)' }}>
              No complaints found in this department queue matching your criteria.
            </p>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Tracking ID</th>
                  <th>Title & Location</th>
                  <th>Citizen</th>
                  <th>Severity</th>
                  <th>Status</th>
                  <th>SLA Target</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {complaints.map((c) => (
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
                    <td>{c.citizen_name || 'Citizen'}</td>
                    <td><SeverityBadge severity={c.severity} /></td>
                    <td><StatusBadge status={c.status} isOverdue={c.sla?.is_overdue} /></td>
                    <td style={{ fontSize: '0.825rem', color: c.sla?.is_overdue ? 'var(--danger)' : 'var(--gray-600)', fontWeight: c.sla?.is_overdue ? 700 : 500 }}>
                      {c.sla?.message || 'Standard'}
                    </td>
                    <td>
                      <Link to={`/officer/complaints/${c.id}`} className="btn btn-primary btn-sm">
                        Manage & Update
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

    </div>
  );
};

export default OfficerDashboard;
