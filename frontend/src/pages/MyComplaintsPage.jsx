import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { complaintsAPI } from '../services/api';
import StatusBadge from '../components/StatusBadge';
import SeverityBadge from '../components/SeverityBadge';
import { Search, Filter, PlusCircle, ArrowUpDown, FileText } from 'lucide-react';

const MyComplaintsPage = () => {
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [statusFilter, setStatusFilter] = useState('All');
  const [severityFilter, setSeverityFilter] = useState('All');
  const [search, setSearch] = useState('');

  const fetchComplaints = async () => {
    setLoading(true);
    try {
      const params = {};
      if (statusFilter !== 'All') params.status = statusFilter;
      if (severityFilter !== 'All') params.severity = severityFilter;
      if (search.trim()) params.search = search.trim();

      const response = await complaintsAPI.list(params);
      if (response.data.success) {
        setComplaints(response.data.complaints || []);
      }
    } catch (err) {
      setError('Could not fetch complaints. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchComplaints();
  }, [statusFilter, severityFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchComplaints();
  };

  return (
    <div className="container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2>My Submitted Complaints</h2>
          <p style={{ marginTop: '0.25rem' }}>
            Review, track, and provide feedback on your civic complaints.
          </p>
        </div>

        <Link to="/complaints/new" className="btn btn-primary">
          <PlusCircle size={16} /> Report New Problem
        </Link>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      {/* Filter Toolbar */}
      <div className="card" style={{ padding: '1rem 1.25rem', marginBottom: '1.5rem' }}>
        <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
          
          <div style={{ flex: 1, minWidth: '220px', position: 'relative' }}>
            <input
              type="text"
              className="form-control"
              placeholder="Search by Tracking ID, title, or location..."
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
              <option value="Reported">Reported</option>
              <option value="Assigned">Assigned</option>
              <option value="In Progress">In Progress</option>
              <option value="Resolved">Resolved</option>
              <option value="Verified">Verified</option>
              <option value="Reopened">Reopened</option>
              <option value="Rejected">Rejected</option>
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

      {/* Complaints Table */}
      <div className="card">
        {loading ? (
          <div style={{ textAlign: 'center', padding: '3rem' }}>
            <p>Loading complaints...</p>
          </div>
        ) : complaints.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3rem 1rem' }}>
            <p style={{ color: 'var(--gray-500)', marginBottom: '1rem' }}>
              No complaints found matching your search or filter.
            </p>
            <button 
              className="btn btn-outline btn-sm"
              onClick={() => { setStatusFilter('All'); setSeverityFilter('All'); setSearch(''); }}
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Tracking ID</th>
                  <th>Issue Title & Location</th>
                  <th>Category</th>
                  <th>Department</th>
                  <th>Severity</th>
                  <th>Status</th>
                  <th>Target SLA</th>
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
                    <td>{c.category}</td>
                    <td>{c.department_name || 'General Admin'}</td>
                    <td><SeverityBadge severity={c.severity} /></td>
                    <td><StatusBadge status={c.status} isOverdue={c.sla?.is_overdue} /></td>
                    <td style={{ fontSize: '0.825rem', color: c.sla?.is_overdue ? 'var(--danger)' : 'var(--gray-600)', fontWeight: c.sla?.is_overdue ? 700 : 500 }}>
                      {c.sla?.message || 'Standard'}
                    </td>
                    <td>
                      <Link to={`/complaints/${c.tracking_id}`} className="btn btn-outline btn-sm">
                        Track Details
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

export default MyComplaintsPage;
