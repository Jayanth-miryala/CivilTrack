import React, { useState, useEffect } from 'react';
import { useParams, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { complaintsAPI, workflowAPI, feedbackAPI, getImageUrl } from '../services/api';
import StatusBadge from '../components/StatusBadge';
import SeverityBadge from '../components/SeverityBadge';
import ComplaintsMap from '../components/ComplaintsMap';
import { 
  Clock, 
  MapPin, 
  Building2, 
  User, 
  Calendar, 
  CheckCircle2, 
  AlertTriangle, 
  Star, 
  RotateCcw, 
  ArrowLeft,
  ImageIcon,
  Send
} from 'lucide-react';

const ComplaintDetailPage = () => {
  const { idOrTracking } = useParams();
  const location = useLocation();
  const { user, isAuthenticated } = useAuth();

  const [complaint, setComplaint] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState(location.state?.message || '');

  // Feedback form state
  const [rating, setRating] = useState(5);
  const [feedbackComments, setFeedbackComments] = useState('');
  const [submittingFeedback, setSubmittingFeedback] = useState(false);
  const [feedbackSubmitted, setFeedbackSubmitted] = useState(false);

  // Reopen modal state
  const [isReopenModalOpen, setIsReopenModalOpen] = useState(false);
  const [reopenReason, setReopenReason] = useState('');
  const [submittingReopen, setSubmittingReopen] = useState(false);

  const fetchComplaint = async () => {
    try {
      const response = await complaintsAPI.getDetails(idOrTracking);
      if (response.data.success) {
        setComplaint(response.data.complaint);
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load complaint details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchComplaint();
  }, [idOrTracking]);

  const handleFeedbackSubmit = async (e) => {
    e.preventDefault();
    setSubmittingFeedback(true);
    try {
      const res = await feedbackAPI.submit(complaint.id, {
        rating,
        comments: feedbackComments.trim(),
      });
      if (res.data.success) {
        setFeedbackSubmitted(true);
        setSuccessMessage('Thank you for rating our resolution!');
        fetchComplaint();
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Could not submit feedback.');
    } finally {
      setSubmittingFeedback(false);
    }
  };

  const handleReopenSubmit = async (e) => {
    e.preventDefault();
    if (reopenReason.trim().length < 5) {
      setError('Please provide a reason with at least 5 characters.');
      return;
    }
    setSubmittingReopen(true);
    try {
      const res = await workflowAPI.reopen(complaint.id, reopenReason.trim());
      if (res.data.success) {
        setIsReopenModalOpen(false);
        setSuccessMessage('Complaint reopened successfully. Assigned team has been alerted.');
        fetchComplaint();
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to reopen complaint.');
    } finally {
      setSubmittingReopen(false);
    }
  };

  if (loading) {
    return (
      <div className="container" style={{ padding: '3rem 0', textAlign: 'center' }}>
        <p>Loading complaint tracking record...</p>
      </div>
    );
  }

  if (error || !complaint) {
    return (
      <div className="container" style={{ maxWidth: '600px', padding: '3rem 0', textAlign: 'center' }}>
        <div className="card">
          <AlertTriangle size={40} color="var(--danger)" style={{ margin: '0 auto 1rem' }} />
          <h3>Complaint Not Found</h3>
          <p style={{ marginTop: '0.5rem', marginBottom: '1.5rem' }}>
            {error || 'The tracking ID or record does not exist.'}
          </p>
          <Link to="/" className="btn btn-primary">
            Return to Homepage
          </Link>
        </div>
      </div>
    );
  }

  const isOwner = user && user.id === complaint.citizen_id;
  const canReopen = (isOwner || user?.role === 'supervisor') && (complaint.status === 'Resolved' || complaint.status === 'Verified');
  const canRate = isOwner && (complaint.status === 'Resolved' || complaint.status === 'Verified') && !complaint.feedback_rating;

  return (
    <div className="container" style={{ maxWidth: '960px' }}>
      
      {/* Back button */}
      <div style={{ marginBottom: '1rem' }}>
        <button 
          onClick={() => window.history.back()} 
          className="btn btn-outline btn-sm"
          style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}
        >
          <ArrowLeft size={14} /> Back
        </button>
      </div>

      {successMessage && <div className="alert alert-success">{successMessage}</div>}

      {/* Escalation Alert Banner */}
      {complaint.is_escalated && (
        <div className="alert alert-danger" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', fontWeight: 600 }}>
          <AlertTriangle size={20} />
          <span>[ESCALATED ISSUE] This complaint has been officially escalated by municipal supervisors due to SLA delay.</span>
        </div>
      )}

      {/* Main Details Card */}
      <div className="card" style={{ marginBottom: '1.5rem' }}>
        
        {/* Header with Tracking ID & Status */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem', borderBottom: '1px solid var(--gray-200)', paddingBottom: '1.25rem', marginBottom: '1.25rem' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '0.5rem' }}>
              <code style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--primary)', fontFamily: 'var(--font-mono)' }}>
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

        {/* Metadata Grid */}
        <div className="grid grid-cols-3 gap-4" style={{ marginBottom: '1.5rem', backgroundColor: 'var(--gray-50)', padding: '1rem', borderRadius: 'var(--radius-sm)' }}>
          <div>
            <div style={{ fontSize: '0.75rem', color: 'var(--gray-500)', textTransform: 'uppercase', fontWeight: 700 }}>
              Category
            </div>
            <div style={{ fontWeight: 600, color: 'var(--gray-900)' }}>
              {complaint.category}
            </div>
          </div>

          <div>
            <div style={{ fontSize: '0.75rem', color: 'var(--gray-500)', textTransform: 'uppercase', fontWeight: 700 }}>
              Department
            </div>
            <div style={{ fontWeight: 600, color: 'var(--primary)' }}>
              {complaint.department_name || 'General Administration'}
            </div>
          </div>

          <div>
            <div style={{ fontSize: '0.75rem', color: 'var(--gray-500)', textTransform: 'uppercase', fontWeight: 700 }}>
              Assigned Officer
            </div>
            <div style={{ fontWeight: 600, color: 'var(--gray-900)' }}>
              {complaint.assigned_officer_name || 'Department Pool (Unassigned)'}
            </div>
          </div>

          <div>
            <div style={{ fontSize: '0.75rem', color: 'var(--gray-500)', textTransform: 'uppercase', fontWeight: 700 }}>
              Reported Date
            </div>
            <div style={{ fontSize: '0.875rem', color: 'var(--gray-800)' }}>
              {new Date(complaint.created_at).toLocaleString()}
            </div>
          </div>

          <div>
            <div style={{ fontSize: '0.75rem', color: 'var(--gray-500)', textTransform: 'uppercase', fontWeight: 700 }}>
              Target Resolution Deadline
            </div>
            <div style={{ fontSize: '0.875rem', color: complaint.sla?.is_overdue ? 'var(--danger)' : 'var(--gray-800)', fontWeight: complaint.sla?.is_overdue ? 700 : 500 }}>
              {complaint.deadline ? new Date(complaint.deadline).toLocaleString() : 'Not Set'}
            </div>
          </div>

          <div>
            <div style={{ fontSize: '0.75rem', color: 'var(--gray-500)', textTransform: 'uppercase', fontWeight: 700 }}>
              Citizen
            </div>
            <div style={{ fontSize: '0.875rem', color: 'var(--gray-800)' }}>
              {complaint.citizen_name} {complaint.citizen_email ? `(${complaint.citizen_email})` : ''}
            </div>
          </div>
        </div>

        {/* Description */}
        <div style={{ marginBottom: '1.5rem' }}>
          <h4 style={{ marginBottom: '0.5rem' }}>Problem Description</h4>
          <p style={{ lineHeight: 1.6, color: 'var(--gray-800)', whiteSpace: 'pre-line' }}>
            {complaint.description}
          </p>
        </div>

        {/* Location & Coordinates */}
        <div style={{ marginBottom: '1.5rem' }}>
          <h4 style={{ marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
            <MapPin size={18} color="var(--primary)" /> Location Details
          </h4>
          <p style={{ color: 'var(--gray-700)', fontWeight: 500, marginBottom: '0.75rem' }}>
            {complaint.location_text}
          </p>

          {complaint.latitude && complaint.longitude && (
            <ComplaintsMap complaints={[complaint]} height="250px" />
          )}
        </div>

        {/* Images: Citizen Complaint Photo & Resolution Evidence Photo */}
        <div className="grid grid-cols-2 gap-4" style={{ marginTop: '1.5rem', borderTop: '1px solid var(--gray-200)', paddingTop: '1.5rem' }}>
          
          {/* Complaint Photo */}
          <div>
            <h4 style={{ marginBottom: '0.5rem', fontSize: '0.95rem' }}>Citizen Complaint Photo</h4>
            {complaint.complaint_image ? (
              <a href={getImageUrl(complaint.complaint_image)} target="_blank" rel="noopener noreferrer">
                <img 
                  src={getImageUrl(complaint.complaint_image)} 
                  alt="Citizen complaint evidence" 
                  style={{ width: '100%', maxHeight: '240px', objectFit: 'cover', borderRadius: 'var(--radius-sm)', border: '1px solid var(--gray-200)' }} 
                />
              </a>
            ) : (
              <div style={{ height: '140px', backgroundColor: 'var(--gray-100)', borderRadius: 'var(--radius-sm)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--gray-500)', fontSize: '0.85rem' }}>
                No photograph was uploaded during submission.
              </div>
            )}
          </div>

          {/* Resolution Photo */}
          <div>
            <h4 style={{ marginBottom: '0.5rem', fontSize: '0.95rem', color: complaint.resolution_image ? 'var(--success)' : 'var(--gray-900)' }}>
              Officer Resolution Photo
            </h4>
            {complaint.resolution_image ? (
              <a href={getImageUrl(complaint.resolution_image)} target="_blank" rel="noopener noreferrer">
                <img 
                  src={getImageUrl(complaint.resolution_image)} 
                  alt="Officer resolution evidence" 
                  style={{ width: '100%', maxHeight: '240px', objectFit: 'cover', borderRadius: 'var(--radius-sm)', border: '2px solid var(--success-border)' }} 
                />
              </a>
            ) : (
              <div style={{ height: '140px', backgroundColor: 'var(--gray-100)', borderRadius: 'var(--radius-sm)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--gray-500)', fontSize: '0.85rem', textAlign: 'center', padding: '1rem' }}>
                {complaint.status === 'Resolved' || complaint.status === 'Verified' 
                  ? 'No resolution photo provided by department officer.' 
                  : 'Work pending. Resolution photo will be attached once work is completed.'}
              </div>
            )}
          </div>

        </div>

      </div>

      {/* Status History & Audit Trail */}
      <div className="card" style={{ marginBottom: '1.5rem' }}>
        <div className="card-header">
          <h3>Resolution Progress & Audit Timeline</h3>
        </div>

        {complaint.history && complaint.history.length > 0 ? (
          <div className="timeline">
            {complaint.history.map((h, i) => (
              <div key={h.id || i} className="timeline-item">
                <div className="timeline-dot" />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <span style={{ fontWeight: 700, color: 'var(--gray-900)', fontSize: '0.95rem' }}>
                    Status: <span style={{ color: 'var(--primary)' }}>{h.new_status}</span>
                  </span>
                  <span style={{ fontSize: '0.75rem', color: 'var(--gray-500)' }}>
                    {new Date(h.created_at).toLocaleString()}
                  </span>
                </div>
                <div style={{ fontSize: '0.85rem', color: 'var(--gray-700)', marginTop: '0.25rem' }}>
                  {h.note || 'Status updated.'}
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--gray-500)', marginTop: '0.25rem', fontStyle: 'italic' }}>
                  Logged by: {h.changed_by_name || 'System'} ({h.changed_by_role || 'System'})
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p style={{ color: 'var(--gray-500)' }}>No status history records available.</p>
        )}
      </div>

      {/* Citizen Feedback Section */}
      {(complaint.status === 'Resolved' || complaint.status === 'Verified') && (
        <div className="card" style={{ marginBottom: '1.5rem' }}>
          <div className="card-header">
            <h3>Citizen Resolution Feedback</h3>
          </div>

          {complaint.feedback_rating ? (
            <div style={{ backgroundColor: 'var(--success-light)', border: '1px solid var(--success-border)', borderRadius: 'var(--radius-sm)', padding: '1.25rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginBottom: '0.5rem' }}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star 
                    key={star} 
                    size={20} 
                    fill={star <= complaint.feedback_rating ? 'var(--accent)' : 'none'} 
                    color={star <= complaint.feedback_rating ? 'var(--accent)' : 'var(--gray-400)'} 
                  />
                ))}
                <span style={{ fontWeight: 700, marginLeft: '0.5rem', color: 'var(--success)' }}>
                  {complaint.feedback_rating} / 5 Stars
                </span>
              </div>
              <p style={{ color: 'var(--gray-800)', fontSize: '0.95rem' }}>
                "{complaint.feedback_comments || 'No written comments.'}"
              </p>
            </div>
          ) : canRate ? (
            <form onSubmit={handleFeedbackSubmit}>
              <p style={{ fontSize: '0.9rem', color: 'var(--gray-600)', marginBottom: '1rem' }}>
                The department has marked this problem as resolved. How satisfied are you with the resolution work?
              </p>

              <div className="form-group">
                <label className="form-label">Rating (1 to 5 Stars)</label>
                <div style={{ display: 'flex', gap: '0.5rem', cursor: 'pointer' }}>
                  {[1, 2, 3, 4, 5].map((s) => (
                    <button
                      type="button"
                      key={s}
                      onClick={() => setRating(s)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '0.2rem' }}
                    >
                      <Star 
                        size={28} 
                        fill={s <= rating ? 'var(--accent)' : 'none'} 
                        color={s <= rating ? 'var(--accent)' : 'var(--gray-400)'} 
                      />
                    </button>
                  ))}
                  <span style={{ fontWeight: 600, alignSelf: 'center', marginLeft: '0.5rem' }}>
                    {rating} Star{rating !== 1 ? 's' : ''}
                  </span>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Comments (Optional)</label>
                <textarea
                  className="form-control"
                  rows={2}
                  placeholder="Share feedback on cleanliness, speed, or technician conduct..."
                  value={feedbackComments}
                  onChange={(e) => setFeedbackComments(e.target.value)}
                />
              </div>

              <button type="submit" className="btn btn-success" disabled={submittingFeedback}>
                <Send size={15} /> {submittingFeedback ? 'Submitting...' : 'Submit Resolution Feedback'}
              </button>
            </form>
          ) : (
            <p style={{ color: 'var(--gray-500)', fontSize: '0.9rem' }}>
              Feedback has not been submitted for this issue.
            </p>
          )}

          {/* Reopen Button if unsatisfied */}
          {canReopen && (
            <div style={{ marginTop: '1.5rem', paddingTop: '1.25rem', borderTop: '1px solid var(--gray-200)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <span style={{ fontWeight: 600, color: 'var(--gray-800)' }}>Unsatisfied with the work?</span>
                <p style={{ fontSize: '0.8rem', color: 'var(--gray-500)' }}>
                  If the issue remains unresolved, you can reopen it for re-investigation.
                </p>
              </div>
              <button 
                type="button" 
                className="btn btn-outline" 
                style={{ color: 'var(--danger)', borderColor: 'var(--danger-border)' }}
                onClick={() => setIsReopenModalOpen(true)}
              >
                <RotateCcw size={15} /> Reopen Complaint
              </button>
            </div>
          )}

        </div>
      )}

      {/* Reopen Modal */}
      {isReopenModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '500px' }}>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--danger)', marginBottom: '0.75rem' }}>
              <RotateCcw size={20} /> Reopen Civic Complaint
            </h3>
            <p style={{ fontSize: '0.9rem', color: 'var(--gray-600)', marginBottom: '1.25rem' }}>
              Please specify why the resolution is incomplete or unsatisfactory:
            </p>
            <form onSubmit={handleReopenSubmit}>
              <div className="form-group">
                <textarea
                  className="form-control"
                  rows={3}
                  placeholder="e.g. The pothole was only partially filled with gravel and has collapsed again..."
                  value={reopenReason}
                  onChange={(e) => setReopenReason(e.target.value)}
                  required
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                <button 
                  type="button" 
                  className="btn btn-outline" 
                  onClick={() => setIsReopenModalOpen(false)}
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="btn btn-danger" 
                  disabled={submittingReopen}
                >
                  {submittingReopen ? 'Reopening...' : 'Confirm Reopen'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};

export default ComplaintDetailPage;
