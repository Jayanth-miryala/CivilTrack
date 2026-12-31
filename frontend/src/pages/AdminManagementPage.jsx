import React, { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { adminAPI, departmentsAPI } from '../services/api';
import { 
  Building2, 
  Users, 
  UserPlus, 
  ShieldCheck, 
  PlusCircle, 
  ToggleLeft, 
  ToggleRight, 
  Search, 
  Clock, 
  ArrowLeft,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';

const AdminManagementPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') || 'users';
  const [activeTab, setActiveTab] = useState(initialTab);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Tab 1: Departments
  const [departments, setDepartments] = useState([]);
  const [deptName, setDeptName] = useState('');
  const [deptDesc, setDeptDesc] = useState('');
  const [showAddDept, setShowAddDept] = useState(false);

  // Tab 2: Users & Officers
  const [users, setUsers] = useState([]);
  const [roleFilter, setRoleFilter] = useState('all');
  const [userSearch, setUserSearch] = useState('');
  const [showAddOfficer, setShowAddOfficer] = useState(false);

  // New Officer form
  const [officerName, setOfficerName] = useState('');
  const [officerEmail, setOfficerEmail] = useState('');
  const [officerPassword, setOfficerPassword] = useState('');
  const [officerRole, setOfficerRole] = useState('officer');
  const [officerDeptId, setOfficerDeptId] = useState('');

  // Tab 3: Audit Logs
  const [auditLogs, setAuditLogs] = useState([]);

  const switchTab = (tab) => {
    setActiveTab(tab);
    setSearchParams({ tab });
    setError('');
    setSuccess('');
  };

  const loadDepartments = async () => {
    try {
      const res = await departmentsAPI.list();
      if (res.data.success) {
        setDepartments(res.data.departments || []);
        if (res.data.departments.length > 0 && !officerDeptId) {
          setOfficerDeptId(res.data.departments[0].id);
        }
      }
    } catch (err) {
      setError('Could not load departments.');
    }
  };

  const loadUsers = async () => {
    try {
      const res = await adminAPI.listUsers({
        role: roleFilter !== 'all' ? roleFilter : undefined,
        search: userSearch.trim() || undefined,
      });
      if (res.data.success) {
        setUsers(res.data.users || []);
      }
    } catch (err) {
      setError('Could not load user accounts.');
    }
  };

  const loadAuditLogs = async () => {
    try {
      const res = await adminAPI.getAuditLogs(60);
      if (res.data.success) {
        setAuditLogs(res.data.audit_logs || []);
      }
    } catch (err) {
      setError('Could not load audit logs.');
    }
  };

  useEffect(() => {
    loadDepartments();
  }, []);

  useEffect(() => {
    if (activeTab === 'departments') {
      loadDepartments();
    } else if (activeTab === 'users') {
      loadUsers();
    } else if (activeTab === 'audit') {
      loadAuditLogs();
    }
  }, [activeTab, roleFilter]);

  // Handle Add Department
  const handleAddDeptSubmit = async (e) => {
    e.preventDefault();
    if (deptName.trim().length < 3) {
      setError('Department name must be at least 3 characters.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await departmentsAPI.create({
        name: deptName.trim(),
        description: deptDesc.trim(),
      });
      if (res.data.success) {
        setSuccess(`Department '${deptName}' created successfully.`);
        setDeptName('');
        setDeptDesc('');
        setShowAddDept(false);
        loadDepartments();
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to create department.');
    } finally {
      setLoading(false);
    }
  };

  // Handle Add Officer / Supervisor
  const handleAddOfficerSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (officerPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (officerRole === 'officer' && !officerDeptId) {
      setError('Please select a department for the officer.');
      return;
    }

    setLoading(true);
    try {
      const res = await adminAPI.createOfficer({
        name: officerName.trim(),
        email: officerEmail.trim().toLowerCase(),
        password: officerPassword,
        role: officerRole,
        department_id: officerRole === 'officer' ? officerDeptId : null,
      });

      if (res.data.success) {
        setSuccess(`${officerRole.capitalize()} account created successfully.`);
        setOfficerName('');
        setOfficerEmail('');
        setOfficerPassword('');
        setShowAddOfficer(false);
        loadUsers();
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to create staff account.');
    } finally {
      setLoading(false);
    }
  };

  // Handle Toggle Active/Deactive User
  const handleToggleUser = async (user) => {
    if (user.role === 'admin') {
      setError('Administrator accounts cannot be deactivated.');
      return;
    }
    setError('');
    try {
      const res = await adminAPI.toggleUser(user.id);
      if (res.data.success) {
        setSuccess(`Account status updated for ${user.name}.`);
        loadUsers();
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Could not update user status.');
    }
  };

  return (
    <div className="container">
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
            <Link to="/admin/dashboard" className="btn btn-outline btn-sm" style={{ padding: '0.2rem 0.5rem' }}>
              <ArrowLeft size={14} />
            </Link>
            <h2>Administration Management</h2>
          </div>
          <p style={{ marginTop: '0.25rem' }}>
            Configure departments, manage staff credentials, and inspect system audit history.
          </p>
        </div>

        {/* Tab Selector */}
        <div style={{ display: 'flex', gap: '0.5rem', backgroundColor: 'var(--gray-200)', padding: '0.25rem', borderRadius: 'var(--radius-sm)' }}>
          <button
            type="button"
            className={`btn btn-sm ${activeTab === 'users' ? 'btn-primary' : 'btn-outline'}`}
            style={{ border: 'none' }}
            onClick={() => switchTab('users')}
          >
            <Users size={14} /> Staff & Users
          </button>
          <button
            type="button"
            className={`btn btn-sm ${activeTab === 'departments' ? 'btn-primary' : 'btn-outline'}`}
            style={{ border: 'none' }}
            onClick={() => switchTab('departments')}
          >
            <Building2 size={14} /> Departments
          </button>
          <button
            type="button"
            className={`btn btn-sm ${activeTab === 'audit' ? 'btn-primary' : 'btn-outline'}`}
            style={{ border: 'none' }}
            onClick={() => switchTab('audit')}
          >
            <Clock size={14} /> Audit Trail
          </button>
        </div>
      </div>

      {success && <div className="alert alert-success">{success}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      {/* TAB 1: USERS & OFFICERS */}
      {activeTab === 'users' && (
        <div>
          <div className="card" style={{ marginBottom: '1.5rem', padding: '1rem 1.25rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
              
              <div style={{ display: 'flex', gap: '0.75rem', flex: 1, minWidth: '240px' }}>
                <input
                  type="text"
                  className="form-control"
                  placeholder="Search user by name or email..."
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                />
                <button type="button" className="btn btn-outline" onClick={loadUsers}>
                  <Search size={15} />
                </button>
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                <select
                  className="form-control"
                  style={{ width: 'auto' }}
                  value={roleFilter}
                  onChange={(e) => setRoleFilter(e.target.value)}
                >
                  <option value="all">All Roles</option>
                  <option value="officer">Department Officers</option>
                  <option value="supervisor">Supervisors</option>
                  <option value="citizen">Citizens</option>
                  <option value="admin">Administrators</option>
                </select>

                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setShowAddOfficer(!showAddOfficer)}
                >
                  <UserPlus size={16} /> {showAddOfficer ? 'Hide Form' : 'Create Staff User'}
                </button>
              </div>

            </div>
          </div>

          {/* Add Staff Officer Form */}
          {showAddOfficer && (
            <div className="card" style={{ marginBottom: '1.5rem', border: '1px solid var(--primary-border)' }}>
              <div className="card-header">
                <h3>Provision New Officer / Supervisor Login</h3>
              </div>

              <form onSubmit={handleAddOfficerSubmit}>
                <div className="grid grid-cols-2 gap-4">
                  <div className="form-group">
                    <label className="form-label">Full Name *</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g. Ramesh Chandra"
                      value={officerName}
                      onChange={(e) => setOfficerName(e.target.value)}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Email Address *</label>
                    <input
                      type="email"
                      className="form-control"
                      placeholder="ramesh.officer@civictrack.org"
                      value={officerEmail}
                      onChange={(e) => setOfficerEmail(e.target.value)}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">Password *</label>
                    <input
                      type="password"
                      className="form-control"
                      placeholder="Minimum 6 characters"
                      value={officerPassword}
                      onChange={(e) => setOfficerPassword(e.target.value)}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label className="form-label">System Role *</label>
                    <select
                      className="form-control"
                      value={officerRole}
                      onChange={(e) => setOfficerRole(e.target.value)}
                    >
                      <option value="officer">Department Officer</option>
                      <option value="supervisor">Civic Supervisor</option>
                    </select>
                  </div>
                </div>

                {officerRole === 'officer' && (
                  <div className="form-group">
                    <label className="form-label">Assigned Municipal Department *</label>
                    <select
                      className="form-control"
                      value={officerDeptId}
                      onChange={(e) => setOfficerDeptId(e.target.value)}
                      required
                    >
                      <option value="">Select a Department...</option>
                      {departments.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '1rem' }}>
                  <button type="button" className="btn btn-outline" onClick={() => setShowAddOfficer(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={loading}>
                    {loading ? 'Creating...' : 'Create Account'}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* User Table */}
          <div className="card">
            <div className="table-responsive">
              <table className="table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Department</th>
                    <th>Status</th>
                    <th>Created</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td style={{ fontWeight: 600 }}>{u.name}</td>
                      <td>{u.email}</td>
                      <td>
                        <span className={`badge ${u.role === 'admin' ? 'badge-reported' : u.role === 'supervisor' ? 'badge-in-progress' : u.role === 'officer' ? 'badge-assigned' : 'badge-verified'}`}>
                          {u.role}
                        </span>
                      </td>
                      <td>{u.department_name || '—'}</td>
                      <td>
                        {u.is_active ? (
                          <span style={{ color: 'var(--success)', fontWeight: 600, fontSize: '0.85rem' }}>Active</span>
                        ) : (
                          <span style={{ color: 'var(--danger)', fontWeight: 600, fontSize: '0.85rem' }}>Deactivated</span>
                        )}
                      </td>
                      <td style={{ fontSize: '0.8rem', color: 'var(--gray-500)' }}>
                        {new Date(u.created_at).toLocaleDateString()}
                      </td>
                      <td>
                        {u.role !== 'admin' && (
                          <button
                            type="button"
                            className={`btn btn-sm ${u.is_active ? 'btn-outline' : 'btn-success'}`}
                            onClick={() => handleToggleUser(u)}
                            style={{ fontSize: '0.75rem', padding: '0.2rem 0.5rem' }}
                          >
                            {u.is_active ? 'Deactivate' : 'Activate'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: DEPARTMENTS */}
      {activeTab === 'departments' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1rem' }}>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setShowAddDept(!showAddDept)}
            >
              <PlusCircle size={15} /> {showAddDept ? 'Cancel' : 'Add New Department'}
            </button>
          </div>

          {showAddDept && (
            <div className="card" style={{ marginBottom: '1.5rem', border: '1px solid var(--primary-border)' }}>
              <div className="card-header">
                <h3>Add New Municipal Department</h3>
              </div>
              <form onSubmit={handleAddDeptSubmit}>
                <div className="form-group">
                  <label className="form-label">Department Name *</label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g. Parks and Urban Forestry"
                    value={deptName}
                    onChange={(e) => setDeptName(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Department Description</label>
                  <textarea
                    className="form-control"
                    rows={2}
                    placeholder="Responsibilities, scope of maintenance, and jurisdiction..."
                    value={deptDesc}
                    onChange={(e) => setDeptDesc(e.target.value)}
                  />
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem' }}>
                  <button type="button" className="btn btn-outline" onClick={() => setShowAddDept(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={loading}>
                    {loading ? 'Creating...' : 'Save Department'}
                  </button>
                </div>
              </form>
            </div>
          )}

          <div className="card">
            <div className="table-responsive">
              <table className="table">
                <thead>
                  <tr>
                    <th>Department Name</th>
                    <th>Description</th>
                    <th>Active Issues</th>
                    <th>Total Complaints</th>
                  </tr>
                </thead>
                <tbody>
                  {departments.map((d) => (
                    <tr key={d.id}>
                      <td style={{ fontWeight: 700, color: 'var(--primary)' }}>{d.name}</td>
                      <td style={{ color: 'var(--gray-700)', fontSize: '0.85rem' }}>{d.description || '—'}</td>
                      <td>
                        <span className="badge badge-in-progress">
                          {d.active_complaints || 0}
                        </span>
                      </td>
                      <td style={{ fontWeight: 600 }}>{d.total_complaints || 0}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: AUDIT TRAIL */}
      {activeTab === 'audit' && (
        <div className="card">
          <div className="card-header">
            <div>
              <h3>System-Wide Audit Trail & Event Log</h3>
              <p style={{ fontSize: '0.85rem', marginTop: '0.2rem' }}>
                Chronological record of status transitions, officer work notes, and supervisor assignments.
              </p>
            </div>
            <button onClick={loadAuditLogs} className="btn btn-outline btn-sm">
              Refresh Logs
            </button>
          </div>

          {auditLogs.length === 0 ? (
            <p style={{ color: 'var(--gray-500)', padding: '2rem', textAlign: 'center' }}>
              No audit records logged yet.
            </p>
          ) : (
            <div className="table-responsive">
              <table className="table">
                <thead>
                  <tr>
                    <th>Timestamp</th>
                    <th>Complaint</th>
                    <th>New Status</th>
                    <th>Action Performed By</th>
                    <th>Audit Note</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td style={{ fontSize: '0.8rem', color: 'var(--gray-500)', whiteSpace: 'nowrap' }}>
                        {new Date(log.created_at).toLocaleString()}
                      </td>
                      <td>
                        <Link to={`/complaints/${log.tracking_id}`} style={{ fontWeight: 600, color: 'var(--primary)' }}>
                          {log.tracking_id}
                        </Link>
                        <div style={{ fontSize: '0.75rem', color: 'var(--gray-500)' }}>
                          {log.complaint_title}
                        </div>
                      </td>
                      <td>
                        <span className="badge badge-reported">
                          {log.new_status}
                        </span>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, fontSize: '0.85rem' }}>{log.actor_name}</div>
                        <div style={{ fontSize: '0.75rem', color: 'var(--gray-500)', textTransform: 'capitalize' }}>
                          {log.actor_role}
                        </div>
                      </td>
                      <td style={{ fontSize: '0.85rem', color: 'var(--gray-800)' }}>
                        {log.note || 'Status updated'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

    </div>
  );
};

export default AdminManagementPage;
