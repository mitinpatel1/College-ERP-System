import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { API_URL } from '../config';
import { Plus, Edit3, Trash2, Search, User, Mail, Phone, Briefcase, Calendar, ShieldAlert } from 'lucide-react';

const Employees = () => {
  const { user, token } = useAuth();
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Filter States
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('');
  
  // Modal states
  const [showModal, setShowModal] = useState(false);
  const [modalType, setModalType] = useState('add'); // 'add' or 'edit'
  const [editingEmp, setEditingEmp] = useState(null);
  
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    department: 'Engineering',
    position: 'Developer',
    salary: '4000',
    status: 'Active',
    hire_date: ''
  });

  const fetchEmployees = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/employees`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setEmployees(data);
      } else {
        const errData = await res.json();
        setError(errData.error || 'Failed to fetch employees.');
      }
    } catch (err) {
      console.error(err);
      setError('Connection to server failed.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchEmployees();
    }
  }, [user, token]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleOpenAdd = () => {
    setModalType('add');
    setFormData({
      first_name: '',
      last_name: '',
      email: '',
      phone: '',
      department: 'Engineering',
      position: 'Developer',
      salary: '4000',
      status: 'Active',
      hire_date: new Date().toISOString().split('T')[0]
    });
    setError('');
    setShowModal(true);
  };

  const handleOpenEdit = (emp) => {
    setModalType('edit');
    setEditingEmp(emp);
    setFormData({
      first_name: emp.first_name,
      last_name: emp.last_name,
      email: emp.email,
      phone: emp.phone || '',
      department: emp.department || 'Engineering',
      position: emp.position || 'Developer',
      salary: emp.salary ? String(emp.salary) : '4000',
      status: emp.status || 'Active',
      hire_date: emp.hire_date || new Date().toISOString().split('T')[0]
    });
    setError('');
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    
    const url = modalType === 'add' ? `${API_URL}/employees` : `${API_URL}/employees/${editingEmp.id}`;
    const method = modalType === 'add' ? 'POST' : 'PUT';

    try {
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(formData)
      });
      
      const data = await res.json();

      if (res.ok) {
        setShowModal(false);
        fetchEmployees();
      } else {
        setError(data.error || 'Submitting employee data failed.');
      }
    } catch (err) {
      console.error(err);
      setError('Server connection error.');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this employee? This will also remove their linked login.')) return;
    
    try {
      const res = await fetch(`${API_URL}/employees/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (res.ok) {
        fetchEmployees();
      } else {
        const data = await res.json();
        alert(data.error || 'Delete failed.');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const filteredEmployees = employees.filter(emp => {
    const fullName = `${emp.first_name} ${emp.last_name}`.toLowerCase();
    const matchesSearch = fullName.includes(search.toLowerCase()) || 
                          emp.email.toLowerCase().includes(search.toLowerCase()) ||
                          (emp.position && emp.position.toLowerCase().includes(search.toLowerCase()));
    const matchesDept = deptFilter === '' || emp.department === deptFilter;
    return matchesSearch && matchesDept;
  });

  const isManagerial = user.role === 'Admin' || user.role === 'Manager';
  const isAdmin = user.role === 'Admin';

  if (loading && employees.length === 0) {
    return (
      <div className="loader-container">
        <div className="loader"></div>
        <p>Loading employee records...</p>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <div className="page-title">
          <h1>Employee Directory</h1>
          <p>{isManagerial ? 'Manage staff details, departments, and payroll base salary settings.' : 'Colleague profile information directory.'}</p>
        </div>
        {isManagerial && (
          <button className="btn btn-primary" onClick={handleOpenAdd}>
            <Plus size={18} />
            <span>Add Employee</span>
          </button>
        )}
      </div>

      {/* Filter and Search Panel */}
      <div className="card" style={{ marginBottom: '24px', padding: '16px' }}>
        <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: '260px', position: 'relative' }}>
            <Search size={18} style={{ position: 'absolute', left: '12px', top: '12px', color: 'var(--text-dark)' }} />
            <input 
              type="text" 
              className="input-control" 
              style={{ paddingLeft: '40px', width: '100%' }}
              placeholder="Search by name, email, or role..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div style={{ width: '200px' }}>
            <select 
              className="input-control" 
              style={{ width: '100%' }} 
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
            >
              <option value="">All Departments</option>
              <option value="Executive">Executive</option>
              <option value="Engineering">Engineering</option>
              <option value="Operations">Operations</option>
              <option value="Sales">Sales</option>
              <option value="Human Resources">Human Resources</option>
            </select>
          </div>
        </div>
      </div>

      {/* Employees Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="table-container" style={{ margin: 0, border: 'none' }}>
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Department</th>
                <th>Position</th>
                <th>Work Email</th>
                <th>Phone</th>
                {isManagerial && <th>Salary</th>}
                <th>Status</th>
                {isManagerial && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {filteredEmployees.map(emp => (
                <tr key={emp.id}>
                  <td style={{ fontWeight: 600 }}>
                    {emp.first_name} {emp.last_name}
                  </td>
                  <td>{emp.department}</td>
                  <td>{emp.position}</td>
                  <td>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Mail size={14} className="text-muted" />
                      {emp.email}
                    </span>
                  </td>
                  <td>{emp.phone || 'N/A'}</td>
                  {isManagerial && (
                    <td style={{ fontWeight: 600 }}>
                      ${emp.salary?.toLocaleString() || 'N/A'}
                    </td>
                  )}
                  <td>
                    <span className={`badge badge-${emp.status.toLowerCase()}`}>
                      {emp.status}
                    </span>
                  </td>
                  {isManagerial && (
                    <td>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button className="btn btn-secondary" style={{ padding: '6px' }} onClick={() => handleOpenEdit(emp)}>
                          <Edit3 size={14} />
                        </button>
                        {isAdmin && (
                          <button className="btn btn-danger" style={{ padding: '6px', backgroundColor: 'var(--danger)' }} onClick={() => handleDelete(emp.id)}>
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
              {filteredEmployees.length === 0 && (
                <tr>
                  <td colSpan={isManagerial ? 8 : 6} style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
                    No employees matching the search filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h2 style={{ fontSize: '1.25rem', color: 'white' }}>
                {modalType === 'add' ? 'Add New Employee' : 'Edit Employee Profile'}
              </h2>
              <button className="modal-close" onClick={() => setShowModal(false)}>Close</button>
            </div>

            {error && (
              <div className="badge badge-terminated" style={{ width: '100%', padding: '10px', borderRadius: '8px', display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '16px' }}>
                <ShieldAlert size={16} />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div className="input-row">
                <div className="form-group">
                  <label htmlFor="modal_first_name">First Name</label>
                  <input 
                    id="modal_first_name"
                    name="first_name"
                    type="text" 
                    className="input-control" 
                    value={formData.first_name} 
                    onChange={handleChange}
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="modal_last_name">Last Name</label>
                  <input 
                    id="modal_last_name"
                    name="last_name"
                    type="text" 
                    className="input-control" 
                    value={formData.last_name} 
                    onChange={handleChange}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="modal_email">Email Address</label>
                <input 
                  id="modal_email"
                  name="email"
                  type="email" 
                  className="input-control" 
                  value={formData.email} 
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="modal_phone">Phone Number</label>
                <input 
                  id="modal_phone"
                  name="phone"
                  type="text" 
                  className="input-control" 
                  value={formData.phone} 
                  onChange={handleChange}
                />
              </div>

              <div className="input-row">
                <div className="form-group">
                  <label htmlFor="modal_department">Department</label>
                  <select 
                    id="modal_department"
                    name="department" 
                    className="input-control" 
                    value={formData.department} 
                    onChange={handleChange}
                  >
                    <option value="Executive">Executive</option>
                    <option value="Engineering">Engineering</option>
                    <option value="Operations">Operations</option>
                    <option value="Sales">Sales</option>
                    <option value="Human Resources">Human Resources</option>
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="modal_position">Position Title</label>
                  <input 
                    id="modal_position"
                    name="position"
                    type="text" 
                    className="input-control" 
                    value={formData.position} 
                    onChange={handleChange}
                  />
                </div>
              </div>

              <div className="input-row">
                <div className="form-group">
                  <label htmlFor="modal_salary">Monthly Salary ($)</label>
                  <input 
                    id="modal_salary"
                    name="salary"
                    type="number" 
                    className="input-control" 
                    value={formData.salary} 
                    onChange={handleChange}
                    disabled={user.role !== 'Admin'} // Only Admins can change salary
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="modal_status">Employee Status</label>
                  <select 
                    id="modal_status"
                    name="status" 
                    className="input-control" 
                    value={formData.status} 
                    onChange={handleChange}
                  >
                    <option value="Active">Active</option>
                    <option value="Leave">Leave</option>
                    <option value="Suspended">Suspended</option>
                    <option value="Terminated">Terminated</option>
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="modal_hire_date">Hire Date</label>
                <input 
                  id="modal_hire_date"
                  name="hire_date"
                  type="date" 
                  className="input-control" 
                  value={formData.hire_date} 
                  onChange={handleChange}
                />
              </div>

              <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', marginTop: '20px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save Profile</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Employees;
