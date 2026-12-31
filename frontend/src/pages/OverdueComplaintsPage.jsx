import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { complaintsAPI, workflowAPI, departmentsAPI } from '../services/api';
import StatusBadge from '../components/StatusBadge';
import SeverityBadge from '../components/SeverityBadge';
import { 
  AlertTriangle, 
  Clock, 
  ArrowLeft, 
  Flame, 
  UserCheck, 
  ExternalLink,
  CheckCircle2
} from 'lucide-react';

const OverdueComplaintsPage = () => {
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Escalation modal state
  const [escalatingComplaint, setEscalatingComplaint] = useState(null);
  const [escalationNote, setEscalationNote] = useState('');
  const [submittingEscalate, setSubmittingEscalate] = useState(false);

  const fetchOverdue = async () => {
    setLoading(true);
    try {
      const res = await complaintsAPI.list({ overdue: 'true' });
      if (res.data.success) {
        setComplaints(res.data.complaints || []);
      }
    } catch (err) {
      setError('Failed to load overdue complaints.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOverdue();
  }, []);

  const handleEscalateSubmit = async (e) => {
    e.preventDefault();
    setSubmittingEscalate(true);
    setError('');
    try {
      const res = await workflowAPI.escalate(
        escalatingComplaint.id,
        escalationNote.trim() || 'Escalated by supervisor due to SLA delay.'
      );
      if (res.data.success) {
        setSuccess(`Complaint ${escalatingComplaint.tracking_id} escalated successfully.`);
        setEscalatingComplaint(null);
        setEscalationNote('');
        fetchOverdue();
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to escalate complaint.');
    } finally {
      setSubmittingEscalate(false);
    }
  };

  return (
    <div className="container">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
            <Link to="/supervisor/dashboard" className="btn btn-outline btn-sm" style={{ padding: '0.2rem 0.5rem' }}>
              <ArrowLeft size={14} />
            </Link>
            <h2 style={{ color: 'var(--danger)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Clock size={24} /> Overdue SLA Complaints Desk
            </h2>
          </div>
          <p style={{ marginTop: '0.25rem' }}>
            Civic issues that have exceeded their target resolution SLA. Issue escalations and expedite resolution.
          </p>
        </div>

        <button onClick={fetchOverdue} className="btn btn-outline btn-sm">
          Refresh List
        </button>
      </div>

      {success && <div className="alert alert-success">{success}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      <div className="card">
        {loading ? (
          <div style={{ textAlign: 'center', padding: '3rem' }}>
            <p>Scanning for overdue SLA complaints...</p>
          </div>
        ) : complaints.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3rem 1rem' }}>
            <CheckCircle2 size={40} color="var(--success)" style={{ margin: '0 auto 1rem' }} />
            <h3>No Overdue Complaints</h3>
            <p style={{ color: 'var(--gray-500)', marginTop: '0.5rem' }}>
              All municipal departments are resolving reported civic problems within their target SLA windows.
            </p>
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
                  <th>Deadline</th>
                  <th>Overdue Duration</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {complaints.map((c) => (
                  <tr key={c.id} style={{ backgroundColor: c.is_escalated ? '#fff5f5' : 'transparent' }}>
                    <td>
                      <code style={{ fontWeight: 'bold', color: 'var(--primary)' }}>
                        {c.tracking_id}
                      </code>
                      {c.is_escalated && (
                        <div style={{ fontSize: '0.65rem', fontWeight: 800, color: 'var(--danger)', textTransform: 'uppercase', marginTop: '0.2rem' }}>
                          🔥 Escalated
                        </div>
                      )}
                    </td>
                    <td>
                      <div style={{ fontWeight: 600, color: 'var(--gray-900)' }}>{c.title}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--gray-500)' }}>{c.location_text}</div>
                    </td>
                    <td>{c.department_name || 'General Admin'}</td>
                    <td><SeverityBadge severity={c.severity} /></td>
                    <td style={{ fontSize: '0.8rem', color: 'var(--gray-700)' }}>
                      {new Date(c.deadline).toLocaleString()}
                    </td>
                    <td>
                      <span className="badge badge-overdue">
                        {c.sla?.message || 'Overdue'}
                      </span>
                    </td>
                    <td><StatusBadge status={c.status} /></td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.4rem' }}>
                        {!c.is_escalated ? (
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            style={{ fontSize: '0.75rem', padding: '0.25rem 0.5rem' }}
                            onClick={() => { setEscalatingComplaint(c); setEscalationNote(''); }}
                          >
                            <Flame size={12} /> Escalate
                          </button>
                        ) : (
                          <span style={{ fontSize: '0.75rem', color: 'var(--danger)', fontWeight: 600 }}>
                            Escalated
                          </span>
                        )}
                        <Link 
                          to={`/complaints/${c.tracking_id}`} 
                          className="btn btn-outline btn-sm"
                          style={{ fontSize: '0.75rem', padding: '0.25rem 0.5rem' }}
                        >
                          Inspect
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Escalation Modal */}
      {escalatingComplaint && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '500px' }}>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--danger)', marginBottom: '0.5rem' }}>
              <Flame size={20} /> Escalate Overdue Complaint
            </h3>
            <p style={{ fontSize: '0.9rem', color: 'var(--gray-600)', marginBottom: '1.25rem' }}>
              Issue an urgent escalation alert for <strong>{escalatingComplaint.tracking_id}</strong> ({escalatingComplaint.title}).
            </p>

            <form onSubmit={handleEscalateSubmit}>
              <div className="form-group">
                <label className="form-label">Escalation Directives / Instructions</label>
                <textarea
                  className="form-control"
                  rows={3}
                  placeholder="e.g. Target SLA exceeded by 10 hours. Deploy reserve field crew immediately."
                  value={escalationNote}
                  onChange={(e) => setEscalationNote(e.target.value)}
                  required
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button 
                  type="button" 
                  className="btn btn-outline" 
                  onClick={() => setEscalatingComplaint(null)}
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="btn btn-danger" 
                  disabled={submittingEscalate}
                >
                  {submittingEscalate ? 'Escalating...' : 'Confirm Escalation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};

export default OverdueComplaintsPage;
