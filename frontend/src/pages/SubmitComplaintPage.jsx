import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { complaintsAPI } from '../services/api';
import LocationPicker from '../components/LocationPicker';
import { 
  PlusCircle, 
  Upload, 
  MapPin, 
  AlertTriangle, 
  CheckCircle2, 
  Info, 
  Search, 
  X,
  ExternalLink
} from 'lucide-react';

const CATEGORY_MAP = {
  'Potholes and road damage': 'Roads and Infrastructure',
  'Garbage accumulation': 'Sanitation and Waste Management',
  'Water leakage': 'Water Supply',
  'Broken streetlights': 'Electrical Department',
  'Blocked drains': 'Drainage and Sewerage',
  'Other civic problems': 'General Administration',
};

const SubmitComplaintPage = () => {
  const [category, setCategory] = useState('Potholes and road damage');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [severity, setSeverity] = useState('Medium');
  const [locationText, setLocationText] = useState('');
  const [coordinates, setCoordinates] = useState({ latitude: null, longitude: null });
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Duplicate warning modal state
  const [duplicateWarning, setDuplicateWarning] = useState(null);
  const [pendingFormData, setPendingFormData] = useState(null);

  const navigate = useNavigate();

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        setError('Image file exceeds the 5MB size limit.');
        return;
      }
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
      setError('');
    }
  };

  const handleLocationCoordsChange = (coords) => {
    setCoordinates(coords);
  };

  const buildFormData = () => {
    const formData = new FormData();
    formData.append('category', category);
    formData.append('title', title.trim());
    formData.append('description', description.trim());
    formData.append('severity', severity);
    formData.append('location_text', locationText.trim());

    if (coordinates.latitude && coordinates.longitude) {
      formData.append('latitude', coordinates.latitude);
      formData.append('longitude', coordinates.longitude);
    }
    if (imageFile) {
      formData.append('complaint_image', imageFile);
    }
    return formData;
  };

  const checkDuplicatesBeforeSubmit = async () => {
    try {
      const res = await complaintsAPI.checkDuplicates({
        category,
        title: title.trim(),
        description: description.trim(),
        location_text: locationText.trim(),
        latitude: coordinates.latitude,
        longitude: coordinates.longitude,
      });

      if (res.data.success && res.data.count > 0) {
        setDuplicateWarning(res.data.duplicates);
        return true;
      }
    } catch (err) {
      console.warn('Could not check duplicates:', err);
    }
    return false;
  };

  const handleSubmit = async (e, forceSubmit = false) => {
    if (e) e.preventDefault();
    setError('');

    if (title.trim().length < 5) {
      setError('Title must be at least 5 characters long.');
      return;
    }
    if (description.trim().length < 10) {
      setError('Please provide a detailed description (minimum 10 characters).');
      return;
    }
    if (!locationText.trim()) {
      setError('Please enter the street or landmark location.');
      return;
    }

    setLoading(true);

    // If citizen hasn't seen duplicate warning yet, run rule-based check first
    if (!forceSubmit) {
      const hasDuplicates = await checkDuplicatesBeforeSubmit();
      if (hasDuplicates) {
        setLoading(false);
        return;
      }
    }

    try {
      const formData = buildFormData();
      const response = await complaintsAPI.create(formData);

      if (response.data.success) {
        const trackingId = response.data.tracking_id;
        navigate(`/complaints/${trackingId}`, { 
          state: { newSubmitted: true, message: 'Complaint submitted successfully!' } 
        });
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to submit complaint. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const mappedDepartment = CATEGORY_MAP[category] || 'General Administration';

  return (
    <div className="container" style={{ maxWidth: '800px' }}>
      <div style={{ marginBottom: '1.5rem' }}>
        <h2>Report a Civic Problem</h2>
        <p style={{ marginTop: '0.25rem' }}>
          Submit details of the civic issue. It will be routed directly to the municipal department under strict SLA deadlines.
        </p>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      <div className="card">
        <form onSubmit={(e) => handleSubmit(e, false)}>
          
          {/* Category & Mapped Department */}
          <div className="grid grid-cols-2 gap-4" style={{ marginBottom: '1.25rem' }}>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Issue Category *</label>
              <select
                className="form-control"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                required
              >
                {Object.keys(CATEGORY_MAP).map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Auto-Assigned Department</label>
              <div 
                className="form-control" 
                style={{ backgroundColor: 'var(--primary-light)', color: 'var(--primary)', fontWeight: 600, display: 'flex', alignItems: 'center' }}
              >
                {mappedDepartment}
              </div>
            </div>
          </div>

          {/* Title */}
          <div className="form-group">
            <label className="form-label">Complaint Title *</label>
            <input
              type="text"
              className="form-control"
              placeholder="e.g. Deep pothole on 4th Main Crossroad causing accidents"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
            <small style={{ color: 'var(--gray-500)', fontSize: '0.8rem' }}>
              Keep it concise and descriptive. Minimum 5 characters.
            </small>
          </div>

          {/* Description */}
          <div className="form-group">
            <label className="form-label">Detailed Description *</label>
            <textarea
              className="form-control"
              rows={4}
              placeholder="Explain the problem, duration, hazards, and exact spot details..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
            />
          </div>

          {/* Severity & SLA Info */}
          <div className="form-group">
            <label className="form-label">Severity Level & Target SLA *</label>
            <div className="grid grid-cols-3 gap-3">
              {[
                { val: 'High', label: 'High Severity', desc: 'Target: 24 Hours SLA (Urgent safety hazard)' },
                { val: 'Medium', label: 'Medium Severity', desc: 'Target: 72 Hours SLA (Disruptive problem)' },
                { val: 'Low', label: 'Low Severity', desc: 'Target: 7 Days SLA (Minor or routine issue)' },
              ].map((s) => (
                <label 
                  key={s.val} 
                  style={{ 
                    border: severity === s.val ? '2px solid var(--primary)' : '1px solid var(--gray-300)',
                    backgroundColor: severity === s.val ? 'var(--primary-light)' : '#ffffff',
                    borderRadius: 'var(--radius-sm)',
                    padding: '0.75rem',
                    cursor: 'pointer',
                    display: 'block'
                  }}
                >
                  <input
                    type="radio"
                    name="severity"
                    value={s.val}
                    checked={severity === s.val}
                    onChange={(e) => setSeverity(e.target.value)}
                    style={{ marginRight: '0.5rem' }}
                  />
                  <strong style={{ color: 'var(--gray-900)' }}>{s.label}</strong>
                  <div style={{ fontSize: '0.75rem', color: 'var(--gray-600)', marginTop: '0.25rem' }}>
                    {s.desc}
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* Location Text */}
          <div className="form-group">
            <label className="form-label">Location Address / Landmark *</label>
            <input
              type="text"
              className="form-control"
              placeholder="e.g. Near Ameerpet Metro Gate 2, Banjara Hills, Hyderabad"
              value={locationText}
              onChange={(e) => setLocationText(e.target.value)}
              required
            />
          </div>

          {/* Map Location Picker */}
          <div className="form-group">
            <label className="form-label">Pinpoint on Map (Optional)</label>
            <LocationPicker 
              latitude={coordinates.latitude} 
              longitude={coordinates.longitude} 
              onLocationChange={handleLocationCoordsChange} 
            />
          </div>

          {/* Photograph Upload */}
          <div className="form-group">
            <label className="form-label">Complaint Photograph (Optional)</label>
            <div style={{ border: '2px dashed var(--gray-300)', borderRadius: 'var(--radius-md)', padding: '1.25rem', textAlign: 'center', backgroundColor: 'var(--gray-50)' }}>
              <input
                type="file"
                id="complaint-photo"
                accept="image/png, image/jpeg, image/jpg, image/webp"
                onChange={handleImageChange}
                style={{ display: 'none' }}
              />
              <label htmlFor="complaint-photo" style={{ cursor: 'pointer', display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: '0.35rem' }}>
                <Upload size={24} color="var(--primary)" />
                <span style={{ fontWeight: 600, color: 'var(--primary)', fontSize: '0.9rem' }}>
                  Choose Image File
                </span>
                <span style={{ fontSize: '0.75rem', color: 'var(--gray-500)' }}>
                  PNG, JPG, JPEG, WEBP up to 5MB
                </span>
              </label>

              {imagePreview && (
                <div style={{ marginTop: '1rem', position: 'relative', display: 'inline-block' }}>
                  <img 
                    src={imagePreview} 
                    alt="Complaint Preview" 
                    style={{ maxHeight: '180px', borderRadius: 'var(--radius-sm)', border: '1px solid var(--gray-300)' }} 
                  />
                  <button
                    type="button"
                    onClick={() => { setImageFile(null); setImagePreview(null); }}
                    style={{ position: 'absolute', top: '-8px', right: '-8px', background: 'var(--danger)', color: '#fff', border: 'none', borderRadius: '50%', width: '22px', height: '22px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                  >
                    <X size={14} />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Submit Actions */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '2rem', paddingTop: '1.25rem', borderTop: '1px solid var(--gray-200)' }}>
            <Link to="/citizen/dashboard" className="btn btn-outline">
              Cancel
            </Link>
            
            <button
              type="submit"
              className="btn btn-primary"
              style={{ minWidth: '180px' }}
              disabled={loading}
            >
              {loading ? 'Submitting...' : 'Submit Complaint'}
            </button>
          </div>
        </form>
      </div>

      {/* Duplicate Warning Modal */}
      {duplicateWarning && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '600px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--warning)', marginBottom: '0.75rem' }}>
              <AlertTriangle size={24} />
              <h3>Possible Duplicate Civic Issue Detected</h3>
            </div>

            <p style={{ fontSize: '0.9rem', color: 'var(--gray-700)', marginBottom: '1.25rem' }}>
              Our rule-based system noticed that similar complaints have recently been reported in this vicinity. 
              Review the existing complaint below to avoid reporting redundant issues:
            </p>

            <div style={{ maxHeight: '250px', overflowY: 'auto', marginBottom: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              {duplicateWarning.map((item, idx) => (
                <div key={idx} style={{ padding: '0.85rem', border: '1px solid var(--warning-border)', backgroundColor: 'var(--warning-light)', borderRadius: 'var(--radius-sm)' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.25rem' }}>
                    <code style={{ fontWeight: 'bold', color: 'var(--primary)' }}>
                      {item.complaint.tracking_id}
                    </code>
                    <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--warning)' }}>
                      {Math.round(item.similarity_score * 100)}% Match
                    </span>
                  </div>
                  <div style={{ fontWeight: 600, color: 'var(--gray-900)', fontSize: '0.9rem' }}>
                    {item.complaint.title}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--gray-600)', marginTop: '0.2rem' }}>
                    Location: {item.complaint.location_text} • Status: <strong>{item.complaint.status}</strong>
                  </div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--gray-500)', marginTop: '0.35rem', fontStyle: 'italic' }}>
                    Reason: {item.reason}
                  </div>
                  <div style={{ marginTop: '0.5rem' }}>
                    <Link 
                      to={`/complaints/${item.complaint.tracking_id}`} 
                      target="_blank" 
                      className="btn btn-outline btn-sm"
                      style={{ fontSize: '0.75rem', padding: '0.2rem 0.5rem' }}
                    >
                      View Existing Issue <ExternalLink size={11} style={{ marginLeft: '4px' }} />
                    </Link>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
              <button 
                type="button" 
                className="btn btn-outline" 
                onClick={() => setDuplicateWarning(null)}
              >
                Go Back & Edit
              </button>
              <button 
                type="button" 
                className="btn btn-primary" 
                onClick={(e) => {
                  setDuplicateWarning(null);
                  handleSubmit(e, true);
                }}
              >
                Proceed & Submit Anyway
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default SubmitComplaintPage;
