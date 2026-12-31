import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { dashboardsAPI } from '../services/api';
import { 
  BarChart, Bar, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, 
  PieChart, Pie, Cell 
} from 'recharts';
import { 
  Building2, 
  Clock, 
  CopyCheck, 
  CheckCircle, 
  AlertTriangle, 
  ArrowRight,
  TrendingUp,
  ShieldCheck
} from 'lucide-react';

const COLORS = ['#1e40af', '#0f766e', '#f59e0b', '#b91c1c', '#7c3aed', '#64748b'];

const SupervisorDashboard = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const res = await dashboardsAPI.getSupervisor();
        if (res.data.success) {
          setData(res.data);
        }
      } catch (err) {
        setError('Failed to fetch supervisor analytics.');
      } finally {
        setLoading(false);
      }
    };

    fetchDashboard();
  }, []);

  if (loading) {
    return (
      <div className="container" style={{ padding: '3rem 0', textAlign: 'center' }}>
        <p>Loading supervisor oversight portal...</p>
      </div>
    );
  }

  const metrics = data?.metrics || { total: 0, pending: 0, overdue: 0, completed: 0, pending_duplicates: 0 };
  const departmentWorkload = data?.department_workload || [];
  const categoryBreakdown = data?.category_breakdown || [];

  return (
    <div className="container">
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2>Supervisor Oversight Dashboard</h2>
          <p style={{ marginTop: '0.25rem' }}>
            Monitor inter-department workloads, SLA overdue risks, duplicate flags, and resolution verifications.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
          <Link to="/supervisor/overdue" className="btn btn-outline" style={{ color: 'var(--danger)', borderColor: 'var(--danger-border)' }}>
            <Clock size={16} /> Overdue Alerts ({metrics.overdue})
          </Link>
          <Link to="/supervisor/duplicates" className="btn btn-outline" style={{ color: 'var(--primary)' }}>
            <CopyCheck size={16} /> Duplicate Reviews ({metrics.pending_duplicates})
          </Link>
          <Link to="/supervisor/complaints" className="btn btn-primary">
            All Complaints
          </Link>
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}

      {/* Metrics Row */}
      <div className="grid grid-cols-4 gap-4" style={{ marginBottom: '2.5rem' }}>
        <div className="stat-card">
          <div className="stat-icon" style={{ backgroundColor: 'var(--primary-light)', color: 'var(--primary)' }}>
            <Building2 size={24} />
          </div>
          <div>
            <div className="stat-val">{metrics.total}</div>
            <div className="stat-label">Total System Issues</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon" style={{ backgroundColor: '#fff7ed', color: '#c2410c' }}>
            <TrendingUp size={24} />
          </div>
          <div>
            <div className="stat-val">{metrics.pending}</div>
            <div className="stat-label">Active / In Progress</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon" style={{ backgroundColor: metrics.overdue > 0 ? 'var(--danger-light)' : 'var(--gray-100)', color: metrics.overdue > 0 ? 'var(--danger)' : 'var(--gray-600)' }}>
            <Clock size={24} />
          </div>
          <div>
            <div className="stat-val">{metrics.overdue}</div>
            <div className="stat-label">Overdue SLAs</div>
          </div>
        </div>

        <div className="stat-card">
          <div className="stat-icon" style={{ backgroundColor: 'var(--success-light)', color: 'var(--success)' }}>
            <CheckCircle size={24} />
          </div>
          <div>
            <div className="stat-val">{metrics.completed}</div>
            <div className="stat-label">Resolved & Verified</div>
          </div>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-2 gap-6" style={{ marginBottom: '2.5rem' }}>
        
        {/* Department Workload Bar Chart */}
        <div className="card">
          <div className="card-header">
            <div>
              <h3>Department Workload Comparison</h3>
              <p style={{ fontSize: '0.8rem', marginTop: '0.2rem' }}>Active vs Completed issues across departments</p>
            </div>
          </div>

          <div style={{ height: '320px', width: '100%' }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={departmentWorkload} margin={{ top: 20, right: 20, left: -10, bottom: 40 }}>
                <XAxis 
                  dataKey="department_name" 
                  angle={-25} 
                  textAnchor="end" 
                  interval={0} 
                  tick={{ fontSize: 11 }} 
                />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Legend verticalAlign="top" wrapperStyle={{ paddingBottom: '10px' }} />
                <Bar dataKey="active_count" name="Active / Pending" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                <Bar dataKey="resolved_count" name="Completed" fill="#15803d" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Complaints by Category Pie Chart */}
        <div className="card">
          <div className="card-header">
            <div>
              <h3>Complaints by Civic Category</h3>
              <p style={{ fontSize: '0.8rem', marginTop: '0.2rem' }}>Distribution of reported urban problems</p>
            </div>
          </div>

          <div style={{ height: '320px', width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categoryBreakdown}
                  dataKey="count"
                  nameKey="category"
                  cx="50%"
                  cy="50%"
                  outerRadius={100}
                  innerRadius={40}
                  paddingAngle={3}
                  label={({ name, percent }) => `${name.split(' ')[0]} (${(percent * 100).toFixed(0)}%)`}
                  labelLine={false}
                >
                  {categoryBreakdown.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

      </div>

      {/* Quick Supervisor Action Modules */}
      <div className="grid grid-cols-2 gap-6">
        <div className="card card-hover" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--primary)', marginBottom: '0.5rem' }}>
              <CopyCheck size={20} />
              <h4>Rule-Based Duplicate Reviews</h4>
            </div>
            <p style={{ fontSize: '0.9rem', color: 'var(--gray-600)', marginBottom: '1rem' }}>
              Review complaints automatically flagged for having identical locations and matching keywords within the last 30 days. Confirm duplicates to prevent double-spending resources.
            </p>
          </div>
          <Link to="/supervisor/duplicates" className="btn btn-outline" style={{ alignSelf: 'flex-start' }}>
            Open Duplicate Review Desk ({metrics.pending_duplicates}) <ArrowRight size={14} />
          </Link>
        </div>

        <div className="card card-hover" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--danger)', marginBottom: '0.5rem' }}>
              <AlertTriangle size={20} />
              <h4>Overdue SLA Escalation Desk</h4>
            </div>
            <p style={{ fontSize: '0.9rem', color: 'var(--gray-600)', marginBottom: '1rem' }}>
              Inspect complaints that exceeded their 24h, 72h, or 7-day target resolution SLAs. Reassign to senior officers or issue official escalation orders.
            </p>
          </div>
          <Link to="/supervisor/overdue" className="btn btn-outline" style={{ alignSelf: 'flex-start', color: 'var(--danger)', borderColor: 'var(--danger-border)' }}>
            Inspect Overdue Issues ({metrics.overdue}) <ArrowRight size={14} />
          </Link>
        </div>
      </div>

    </div>
  );
};

export default SupervisorDashboard;
