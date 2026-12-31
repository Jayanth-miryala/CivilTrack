import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { duplicatesAPI } from '../services/api';
import StatusBadge from '../components/StatusBadge';
import { 
  CopyCheck, 
  ArrowLeft, 
  CheckCircle2, 
  XCircle, 
  AlertTriangle, 
  ExternalLink,
  ShieldAlert
} from 'lucide-react';

const DuplicateReviewPage = () => {
  const [reviews, setReviews] = useState([]);
  const [filter, setFilter] = useState('pending');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [processingId, setProcessingId] = useState(null);

  const fetchReviews = async () => {
    setLoading(true);
    try {
      const res = await duplicatesAPI.list(filter);
      if (res.data.success) {
        setReviews(res.data.reviews || []);
      }
    } catch (err) {
      setError('Failed to load duplicate review records.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReviews();
  }, [filter]);

  const handleDecision = async (reviewId, decision) => {
    setProcessingId(reviewId);
    setError('');
    setSuccess('');
    try {
      const res = await duplicatesAPI.resolve(reviewId, {
        decision,
        notes: decision === 'confirmed_duplicate' 
          ? 'Confirmed by supervisor. Newer complaint rejected as duplicate of earlier issue.' 
          : 'Verified as independent distinct issue by supervisor.',
      });

      if (res.data.success) {
        setSuccess(`Review updated as '${decision}'.`);
        fetchReviews();
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to update review decision.');
    } finally {
      setProcessingId(null);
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
            <h2>Duplicate Complaint Review Desk</h2>
          </div>
          <p style={{ marginTop: '0.25rem' }}>
            Rule-based duplicate suggestions matching geographic coordinates and keywords from the past 30 days.
          </p>
        </div>

        <div>
          <select 
            className="form-control" 
            style={{ width: 'auto' }}
            value={filter} 
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="pending">Pending Supervisor Review</option>
            <option value="confirmed_duplicate">Confirmed Duplicates</option>
            <option value="false_positive">Marked False Positives</option>
            <option value="all">All Records</option>
          </select>
        </div>
      </div>

      {success && <div className="alert alert-success">{success}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      {loading ? (
        <div style={{ textAlign: 'center', padding: '3rem' }}>
          <p>Loading duplicate review pairs...</p>
        </div>
      ) : reviews.length === 0 ? (
        <div className="card" style={{ textAlign: 'center', padding: '3rem 1rem' }}>
          <CheckCircle2 size={40} color="var(--success)" style={{ margin: '0 auto 1rem' }} />
          <h3>No Duplicate Reviews in this Queue</h3>
          <p style={{ color: 'var(--gray-500)', marginTop: '0.5rem' }}>
            There are currently no complaints flagged under '{filter}'.
          </p>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {reviews.map((rev) => (
            <div key={rev.review_id} className="card" style={{ borderLeft: rev.decision === 'pending' ? '4px solid var(--warning)' : '4px solid var(--gray-300)' }}>
              
              {/* Review Header Banner */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--gray-200)', paddingBottom: '0.75rem', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                  <span className="badge badge-sev-medium">
                    {Math.round(rev.similarity_score * 100)}% Similarity
                  </span>
                  <span style={{ fontSize: '0.85rem', color: 'var(--gray-700)', fontWeight: 600 }}>
                    {rev.review_notes || 'Matching location and title keywords.'}
                  </span>
                </div>

                <div>
                  <span className={`badge ${rev.decision === 'confirmed_duplicate' ? 'badge-rejected' : rev.decision === 'false_positive' ? 'badge-verified' : 'badge-reported'}`}>
                    Decision: {rev.decision}
                  </span>
                </div>
              </div>

              {/* Side-by-side comparison */}
              <div className="grid grid-cols-2 gap-4" style={{ marginBottom: '1.25rem' }}>
                
                {/* Newer Complaint */}
                <div style={{ backgroundColor: 'var(--gray-50)', padding: '1rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--gray-200)' }}>
                  <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--primary)', marginBottom: '0.25rem' }}>
                    [NEWER REPORT] {rev.c1_tracking_id}
                  </div>
                  <h4 style={{ marginBottom: '0.35rem' }}>{rev.c1_title}</h4>
                  <p style={{ fontSize: '0.85rem', color: 'var(--gray-600)', marginBottom: '0.5rem' }}>
                    {rev.c1_description}
                  </p>
                  <div style={{ fontSize: '0.75rem', color: 'var(--gray-500)' }}>
                    Location: <strong>{rev.c1_location}</strong>
                  </div>
                  <div style={{ marginTop: '0.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <StatusBadge status={rev.c1_status} />
                    <Link to={`/complaints/${rev.c1_tracking_id}`} target="_blank" className="btn btn-outline btn-sm" style={{ fontSize: '0.75rem', padding: '0.2rem 0.5rem' }}>
                      Inspect <ExternalLink size={11} style={{ marginLeft: '3px' }} />
                    </Link>
                  </div>
                </div>

                {/* Existing Earlier Complaint */}
                <div style={{ backgroundColor: 'var(--gray-50)', padding: '1rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--gray-200)' }}>
                  <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--secondary)', marginBottom: '0.25rem' }}>
                    [EARLIER REPORT] {rev.c2_tracking_id}
                  </div>
                  <h4 style={{ marginBottom: '0.35rem' }}>{rev.c2_title}</h4>
                  <p style={{ fontSize: '0.85rem', color: 'var(--gray-600)', marginBottom: '0.5rem' }}>
                    {rev.c2_description}
                  </p>
                  <div style={{ fontSize: '0.75rem', color: 'var(--gray-500)' }}>
                    Location: <strong>{rev.c2_location}</strong>
                  </div>
                  <div style={{ marginTop: '0.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <StatusBadge status={rev.c2_status} />
                    <Link to={`/complaints/${rev.c2_tracking_id}`} target="_blank" className="btn btn-outline btn-sm" style={{ fontSize: '0.75rem', padding: '0.2rem 0.5rem' }}>
                      Inspect <ExternalLink size={11} style={{ marginLeft: '3px' }} />
                    </Link>
                  </div>
                </div>

              </div>

              {/* Action Buttons for Pending items */}
              {rev.decision === 'pending' && (
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', borderTop: '1px solid var(--gray-200)', paddingTop: '0.75rem' }}>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    disabled={processingId === rev.review_id}
                    onClick={() => handleDecision(rev.review_id, 'false_positive')}
                  >
                    <CheckCircle2 size={14} color="var(--success)" /> Mark as False Positive (Keep Both)
                  </button>

                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    disabled={processingId === rev.review_id}
                    onClick={() => handleDecision(rev.review_id, 'confirmed_duplicate')}
                  >
                    <XCircle size={14} /> Confirm Duplicate (Reject Newer)
                  </button>
                </div>
              )}

            </div>
          ))}
        </div>
      )}

    </div>
  );
};

export default DuplicateReviewPage;
