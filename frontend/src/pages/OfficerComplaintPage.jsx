import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { complaintsAPI, workflowAPI, getImageUrl } from '../services/api';
import StatusBadge from '../components/StatusBadge';
import SeverityBadge from '../components/SeverityBadge';
import { 
  ArrowLeft, 
  Wrench, 
  CheckCircle, 
  XCircle, 
  Upload, 
  X, 
  Clock, 
  MapPin, 
  User, 
  Send 
} from 'lucide-react';

const OfficerComplaintPage = () => {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [complaint, setComplaint] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Status update form state
  const [newStatus, setNewStatus] = useState('In Progress');
  const [workNotes, setWorkNotes] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [resolutionFile, setResolutionFile] = useState(null);
  const [resolutionPreview, setResolutionPreview] = useState(null);
  const [updating, setUpdating] = useState(false);

  const fetchComplaint = async () => {
    try {
      const response = await complaintsAPI.getDetails(id);
      if (response.data.success) {
        const comp = response.data.complaint;
        setComplaint(comp);

        // Pre-select next logical status
        if (comp.status === 'Assigned' || comp.status === 'Reported' || comp.status === 'Reopened') {
          setNewStatus('In Progress');
        } else if (comp.status === 'In Progress') {
          setNewStatus('Resolved');
        }
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Could not load complaint details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchComplaint();
  }, [id]);

  const handleResolutionImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        setError('Resolution image exceeds 5MB.');
        return;
      }
      setResolutionFile(file);
      setResolutionPreview(URL.createObjectURL(file));
      setError('');
    }
  };

  const handleAcceptWork = async () => {
    setUpdating(true);
    setError('');
    try {
      const res = await workflowAPI.updateStatus(complaint.id, {
        status: 'In Progress',
        note: `Work accepted and initiated by officer ${user.name}.`,
      });
      if (res.data.success) {
        setSuccess('Complaint status moved to In Progress.');
        fetchComplaint();
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to accept complaint.');
    } finally {
      setUpdating(false);
    }
  };

  const handleStatusSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (newStatus === 'Rejected' && !rejectionReason.trim()) {
      setError('A rejection reason is required.');
      return;
    }
    if (newStatus === 'Resolved' && !workNotes.trim()) {
      setError('Please provide notes explaining how the issue was resolved.');
      return;
    }

    setUpdating(true);
    try {
      const formData = new FormData();
      formData.append('status', newStatus);
      formData.append('note', workNotes.trim());
      if (rejectionReason.trim()) {
        formData.append('rejection_reason', rejectionReason.trim());
      }
      if (resolutionFile) {
        formData.append('resolution_image', resolutionFile);
      }

      const res = await workflowAPI.updateStatus(complaint.id, formData);
      if (res.data.success) {
        setSuccess(`Status updated to '${newStatus}' successfully!`);
        setResolutionFile(null);
        setResolutionPreview(null);
        setWorkNotes('');
        setRejectionReason('');
        fetchComplaint();
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to update status.');
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return (
      <div className="container" style={{ padding: '3rem 0', textAlign: 'center' }}>
        <p>Loading complaint workspace...</p>
      </div>
    );
  }

  if (!complaint) {
    return (
      <div className="container" style={{ textAlign: 'center', padding: '3rem 0' }}>
        <div className="alert alert-danger">{error || 'Complaint not found.'}</div>
        <Link to="/officer/dashboard" className="btn btn-outline">Back to Dashboard</Link>
      </div>
    );
  }

  return (
    <div className="container" style={{ maxWidth: '960px' }}>
      
      <div style={{ marginBottom: '1rem' }}>
        <Link to="/officer/dashboard" className="btn btn-outline btn-sm">
          <ArrowLeft size={14} /> Back to Officer Queue
        </Link>
      </div>

      {success && <div className="alert alert-success">{success}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      {/* Main Details Card */}
      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', borderBottom: '1px solid var(--gray-200)', paddingBottom: '1.25rem', marginBottom: '1.25rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.5rem' }}>
              <code style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--primary)' }}>
                {complaint.tracking_id}
              </code>
              <SeverityBadge severity={complaint.severity} />
            </div>
            <h2>{complaint.title}</h2>
          </div>

          <div style={{ textAlign: 'right' }}>
            <StatusBadge status={complaint.status} isOverdue={complaint.sla?.is_overdue} />
            <div style={{ fontSize: '0.8rem', color: complaint.sla?.is_overdue ? 'var(--danger)' : 'var(--gray-600)', fontWeight: 600, marginTop: '0.35rem' }}>
              {complaint.sla?.message}
            </div>
          </div>
        </div>

        {/* Quick Details */}
        <div className="grid grid-cols-3 gap-4" style={{ marginBottom: '1.25rem', backgroundColor: 'var(--gray-50)', padding: '1rem', borderRadius: 'var(--radius-sm)' }}>
          <div>
            <div style={{ fontSize: '0.75rem', color: 'var(--gray-500)', fontWeight: 700 }}>CITIZEN</div>
            <div style={{ fontWeight: 600 }}>{complaint.citizen_name} ({complaint.citizen_email})</div>
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', color: 'var(--gray-500)', fontWeight: 700 }}>LOCATION</div>
            <div style={{ fontWeight: 500 }}>{complaint.location_text}</div>
          </div>
          <div>
            <div style={{ fontSize: '0.75rem', color: 'var(--gray-500)', fontWeight: 700 }}>TARGET SLA</div>
            <div style={{ fontWeight: 600, color: complaint.sla?.is_overdue ? 'var(--danger)' : 'var(--gray-800)' }}>
              {complaint.deadline ? new Date(complaint.deadline).toLocaleString() : 'N/A'}
            </div>
          </div>
        </div>

        {/* Citizen Description & Photo */}
        <div style={{ marginBottom: '1.25rem' }}>
          <h4 style={{ marginBottom: '0.5rem' }}>Description from Citizen</h4>
          <p style={{ lineHeight: 1.6, color: 'var(--gray-800)' }}>
            {complaint.description}
          </p>
        </div>

        {complaint.complaint_image && (
          <div style={{ marginBottom: '1.5rem' }}>
            <h4 style={{ marginBottom: '0.5rem', fontSize: '0.9rem' }}>Citizen Uploaded Photograph</h4>
            <a href={getImageUrl(complaint.complaint_image)} target="_blank" rel="noopener noreferrer">
              <img 
                src={getImageUrl(complaint.complaint_image)} 
                alt="Complaint evidence" 
                style={{ maxHeight: '200px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--gray-300)' }} 
              />
            </a>
          </div>
        )}

        {/* Quick Action: Accept work if Assigned */}
        {complaint.status === 'Assigned' && (
          <div style={{ padding: '1rem', backgroundColor: 'var(--primary-light)', borderRadius: 'var(--radius-sm)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <strong>Ready to begin work on this complaint?</strong>
              <div style={{ fontSize: '0.85rem', color: 'var(--gray-600)' }}>
                Accepting transitions status from 'Assigned' to 'In Progress' and sets you as the lead officer.
              </div>
            </div>
            <button 
              type="button" 
              className="btn btn-primary" 
              onClick={handleAcceptWork}
              disabled={updating}
            >
              <Wrench size={16} /> Accept & Start Work
            </button>
          </div>
        )}

      </div>

      {/* Officer Status Update Panel */}
      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <div className="card-header">
          <h3>Update Resolution Status & Work Notes</h3>
        </div>

        <form onSubmit={handleStatusSubmit}>
          <div className="grid grid-cols-2 gap-4">
            
            <div className="form-group">
              <label className="form-label">Next Status *</label>
              <select
                className="form-control"
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value)}
                required
              >
                <option value="In Progress">In Progress (Work underway)</option>
                <option value="Resolved">Resolved (Work completed on-site)</option>
                <option value="Rejected">Rejected (Out of scope / invalid)</option>
              </select>
            </div>

            {newStatus === 'Rejected' && (
              <div className="form-group">
                <label className="form-label">Rejection Reason *</label>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Reason for rejecting this complaint..."
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  required
                />
              </div>
            )}
          </div>

          <div className="form-group">
            <label className="form-label">Work Progress Notes *</label>
            <textarea
              className="form-control"
              rows={3}
              placeholder="e.g. Dispatched asphalt patching team. Repaved 12 square meters of damaged tarmac."
              value={workNotes}
              onChange={(e) => setWorkNotes(e.target.value)}
              required
            />
          </div>

          {/* Resolution Evidence Photo (Upload when marking Resolved) */}
          {newStatus === 'Resolved' && (
            <div className="form-group">
              <label className="form-label">
                Resolution Photograph Evidence (Recommended)
              </label>
              <div style={{ border: '2px dashed var(--gray-300)', borderRadius: 'var(--radius-sm)', padding: '1rem', textAlign: 'center', backgroundColor: 'var(--gray-50)' }}>
                <input
                  type="file"
                  id="resolution-photo"
                  accept="image/png, image/jpeg, image/jpg, image/webp"
                  onChange={handleResolutionImageChange}
                  style={{ display: 'none' }}
                />
                <label htmlFor="resolution-photo" style={{ cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '0.4rem', color: 'var(--primary)', fontWeight: 600 }}>
                  <Upload size={18} /> Upload Photo of Completed Work
                </label>

                {resolutionPreview && (
                  <div style={{ marginTop: '0.75rem', position: 'relative', display: 'inline-block' }}>
                    <img 
                      src={resolutionPreview} 
                      alt="Resolution Preview" 
                      style={{ maxHeight: '160px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--gray-300)' }} 
                    />
                    <button
                      type="button"
                      onClick={() => { setResolutionFile(null); setResolutionPreview(null); }}
                      style={{ position: 'absolute', top: '-6px', right: '-6px', background: 'var(--danger)', color: '#fff', border: 'none', borderRadius: '50%', width: '20px', height: '20px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                    >
                      <X size={12} />
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1.25rem' }}>
            <button 
              type="submit" 
              className={`btn ${newStatus === 'Resolved' ? 'btn-success' : 'btn-primary'}`}
              disabled={updating}
            >
              <Send size={15} /> {updating ? 'Submitting Update...' : `Confirm '${newStatus}' Update`}
            </button>
          </div>
        </form>
      </div>

      {/* History Timeline */}
      <div className="card">
        <div className="card-header">
          <h3>Prior History & Activity Log</h3>
        </div>

        {complaint.history && complaint.history.length > 0 ? (
          <div className="timeline">
            {complaint.history.map((h, i) => (
              <div key={h.id || i} className="timeline-item">
                <div className="timeline-dot" />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <span style={{ fontWeight: 700, color: 'var(--gray-900)' }}>{h.new_status}</span>
                  <span style={{ fontSize: '0.75rem', color: 'var(--gray-500)' }}>
                    {new Date(h.created_at).toLocaleString()}
                  </span>
                </div>
                <div style={{ fontSize: '0.85rem', color: 'var(--gray-700)', marginTop: '0.2rem' }}>
                  {h.note || 'Status updated'}
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--gray-500)', marginTop: '0.2rem' }}>
                  By: {h.changed_by_name} ({h.changed_by_role})
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p style={{ color: 'var(--gray-500)' }}>No history entries yet.</p>
        )}
      </div>

    </div>
  );
};

export default OfficerComplaintPage;
