import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { complaintsAPI, departmentsAPI } from '../services/api';
import ComplaintsMap from '../components/ComplaintsMap';
import QuickTrackModal from '../components/QuickTrackModal';
import { 
  Building2, 
  Search, 
  PlusCircle, 
  CheckCircle2, 
  Clock, 
  MapPin, 
  ShieldCheck, 
  ArrowRight,
  TrendingUp
} from 'lucide-react';

const HomePage = () => {
  const { isAuthenticated, user } = useAuth();
  const [complaints, setComplaints] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [isTrackModalOpen, setIsTrackModalOpen] = useState(false);
  const [quickTrackId, setQuickTrackId] = useState('');

  useEffect(() => {
    // Load public recent complaints for map view
    const loadData = async () => {
      try {
        const [compRes, deptRes] = await Promise.all([
          complaintsAPI.list(),
          departmentsAPI.list(),
        ]);
        if (compRes.data.success) {
          setComplaints(compRes.data.complaints || []);
        }
        if (deptRes.data.success) {
          setDepartments(deptRes.data.departments || []);
        }
      } catch (err) {
        console.warn('Could not load public complaints data:', err);
      }
    };
    loadData();
  }, []);

  const totalComplaints = complaints.length;
  const resolvedComplaints = complaints.filter(c => c.status === 'Resolved' || c.status === 'Verified').length;
  const resolutionRate = totalComplaints > 0 ? Math.round((resolvedComplaints / totalComplaints) * 100) : 0;

  return (
    <div>
      {/* Hero Section */}
      <section style={{ backgroundColor: '#ffffff', borderBottom: '1px solid var(--gray-200)', padding: '3.5rem 0 3rem' }}>
        <div className="container" style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '2rem', textAlign: 'center', maxWidth: '850px' }}>
          <div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem', backgroundColor: 'var(--primary-light)', color: 'var(--primary)', padding: '0.35rem 0.85rem', borderRadius: 'var(--radius-full)', fontSize: '0.825rem', fontWeight: 700, marginBottom: '1.25rem' }}>
              <Building2 size={15} /> Transparent Municipal Issue Resolution
            </div>
            
            <h1 style={{ fontSize: '2.75rem', fontWeight: 800, color: 'var(--gray-900)', marginBottom: '1rem', letterSpacing: '-0.03em' }}>
              Report Local Civic Issues. <br />
              <span style={{ color: 'var(--primary)' }}>Track Resolutions in Real Time.</span>
            </h1>
            
            <p style={{ fontSize: '1.15rem', color: 'var(--gray-600)', marginBottom: '2rem', lineHeight: 1.6 }}>
              CivicTrack empowers citizens to report potholes, garbage dumps, water leaks, and broken streetlights directly to responsible municipal departments with rule-based SLA deadlines.
            </p>

            {/* Quick Actions */}
            <div style={{ display: 'flex', justifyContent: 'center', gap: '1rem', flexWrap: 'wrap' }}>
              <Link to="/complaints/new" className="btn btn-primary" style={{ padding: '0.85rem 1.75rem', fontSize: '1rem' }}>
                <PlusCircle size={18} /> Report a Civic Problem
              </Link>
              
              <button 
                onClick={() => setIsTrackModalOpen(true)} 
                className="btn btn-outline" 
                style={{ padding: '0.85rem 1.75rem', fontSize: '1rem' }}
              >
                <Search size={18} /> Track Existing Issue
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Metrics Row */}
      <section className="container" style={{ marginTop: '-1.5rem', marginBottom: '3rem' }}>
        <div className="grid grid-cols-4 gap-4">
          <div className="stat-card card-hover">
            <div className="stat-icon" style={{ backgroundColor: 'var(--primary-light)', color: 'var(--primary)' }}>
              <Building2 size={24} />
            </div>
            <div>
              <div className="stat-val">{totalComplaints}</div>
              <div className="stat-label">Total Reported</div>
            </div>
          </div>

          <div className="stat-card card-hover">
            <div className="stat-icon" style={{ backgroundColor: 'var(--success-light)', color: 'var(--success)' }}>
              <CheckCircle2 size={24} />
            </div>
            <div>
              <div className="stat-val">{resolvedComplaints}</div>
              <div className="stat-label">Resolved Issues</div>
            </div>
          </div>

          <div className="stat-card card-hover">
            <div className="stat-icon" style={{ backgroundColor: 'var(--warning-light)', color: 'var(--warning)' }}>
              <Clock size={24} />
            </div>
            <div>
              <div className="stat-val">24h - 7d</div>
              <div className="stat-label">Rule-Based SLAs</div>
            </div>
          </div>

          <div className="stat-card card-hover">
            <div className="stat-icon" style={{ backgroundColor: 'var(--secondary-light)', color: 'var(--secondary)' }}>
              <TrendingUp size={24} />
            </div>
            <div>
              <div className="stat-val">{resolutionRate}%</div>
              <div className="stat-label">Resolution Rate</div>
            </div>
          </div>
        </div>
      </section>

      {/* Live Map Section */}
      <section className="container" style={{ marginBottom: '3.5rem' }}>
        <div className="card">
          <div className="card-header">
            <div>
              <h3>Interactive Civic Issue Map</h3>
              <p style={{ fontSize: '0.875rem', marginTop: '0.2rem' }}>
                Explore open and resolved civic problems reported across the municipality.
              </p>
            </div>
            <Link to="/complaints/new" className="btn btn-primary btn-sm">
              <PlusCircle size={14} /> Add Your Issue
            </Link>
          </div>

          <ComplaintsMap complaints={complaints} height="420px" />
        </div>
      </section>

      {/* Departments Grid */}
      <section className="container" style={{ marginBottom: '4rem' }}>
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <h2>Covered Municipal Departments</h2>
          <p style={{ marginTop: '0.35rem' }}>
            Complaints are automatically routed to the respective departments using deterministic business rules.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-4">
          {departments.map((dept) => (
            <div key={dept.id} className="card card-hover">
              <h4 style={{ color: 'var(--primary)', marginBottom: '0.5rem' }}>{dept.name}</h4>
              <p style={{ fontSize: '0.875rem', color: 'var(--gray-600)', minHeight: '40px' }}>
                {dept.description || 'Public service and maintenance department.'}
              </p>
              <div style={{ marginTop: '1rem', paddingTop: '0.75rem', borderTop: '1px solid var(--gray-100)', display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', color: 'var(--gray-500)' }}>
                <span>Active Issues: <strong>{dept.active_complaints || 0}</strong></span>
                <span>Total: <strong>{dept.total_complaints || 0}</strong></span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <QuickTrackModal isOpen={isTrackModalOpen} onClose={() => setIsTrackModalOpen(false)} />
    </div>
  );
};

export default HomePage;
