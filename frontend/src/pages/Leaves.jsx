import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { API_URL } from '../config';
import { Calendar, Plus, Clock, FileText, CheckCircle, XCircle, ShieldAlert } from 'lucide-react';

const Leaves = () => {
  const { user, token } = useAuth();
  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Submit Form State
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    type: 'Sick',
    start_date: '',
    end_date: '',
    reason: ''
  });

  const fetchLeaves = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/leaves`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setLeaves(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchLeaves();
    }
  }, [user, token]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!formData.start_date || !formData.end_date) {
      setError('Start date and end date are required.');
      return;
    }

    try {
      const res = await fetch(`${API_URL}/leaves`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(formData)
      });
      
      if (res.ok) {
        setShowForm(false);
        setFormData({ type: 'Sick', start_date: '', end_date: '', reason: '' });
        fetchLeaves();
      } else {
        const data = await res.json();
        setError(data.error || 'Submit request failed.');
      }
    } catch (err) {
      console.error(err);
      setError('Connection to server failed.');
    }
  };

  const handleUpdateStatus = async (id, status) => {
    try {
      const res = await fetch(`${API_URL}/leaves/${id}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ status })
      });
      
      if (res.ok) {
        fetchLeaves();
      } else {
        const data = await res.json();
        alert(data.error || 'Status update failed.');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Cancel this leave request?')) return;
    
    try {
      const res = await fetch(`${API_URL}/leaves/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (res.ok) {
        fetchLeaves();
      } else {
        const data = await res.json();
        alert(data.error || 'Cancel failed.');
      }
    } catch (err) {
      console.error(err);
    }
  };

  if (loading && leaves.length === 0) {
    return (
      <div className="loader-container">
        <div className="loader"></div>
        <p>Loading leave requests...</p>
      </div>
    );
  }

  const isManagerial = user.role === 'Admin' || user.role === 'Manager';

  return (
    <div>
      <div className="page-header">
        <div className="page-title">
          <h1>Time Off & Leaves</h1>
          <p>{isManagerial ? 'Review employee leave requests and approve/reject allocations.' : 'Submit a leave request and check your request timeline.'}</p>
        </div>
        {!isManagerial && (
          <button className="btn btn-primary" onClick={() => setShowForm(true)}>
            <Plus size={18} />
            <span>Request Leave</span>
          </button>
        )}
      </div>

      {/* Leave Balance summary card for employees */}
      {!isManagerial && (
        <div className="stat-grid" style={{ marginBottom: '24px' }}>
          <div className="card stat-card">
            <div className="stat-icon primary">
              <Calendar size={20} />
            </div>
            <div className="stat-info">
              <div className="stat-label">Sick Leave Pool</div>
              <div className="stat-val">12 Days / yr</div>
            </div>
          </div>
          <div className="card stat-card">
            <div className="stat-icon success">
              <CheckCircle size={20} />
            </div>
            <div className="stat-info">
              <div className="stat-label">Casual Leave Pool</div>
              <div className="stat-val">15 Days / yr</div>
            </div>
          </div>
          <div className="card stat-card">
            <div className="stat-icon warning">
              <Clock size={20} />
            </div>
            <div className="stat-info">
              <div className="stat-label">Approved Time Off</div>
              <div className="stat-val">
                {leaves.filter(l => l.status === 'Approved').length} requests
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Requests Logs */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="table-container" style={{ margin: 0, border: 'none' }}>
          <table>
            <thead>
              <tr>
                {isManagerial && <th>Employee</th>}
                {isManagerial && <th>Department</th>}
                <th>Leave Type</th>
                <th>Start Date</th>
                <th>End Date</th>
                <th>Reason</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {leaves.map(leave => (
                <tr key={leave.id}>
                  {isManagerial && (
                    <td style={{ fontWeight: 600 }}>
                      {leave.first_name} {leave.last_name}
                    </td>
                  )}
                  {isManagerial && <td>{leave.department}</td>}
                  <td style={{ fontWeight: 600 }}>{leave.type} Leave</td>
                  <td>{leave.start_date}</td>
                  <td>{leave.end_date}</td>
                  <td>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
                      <FileText size={14} />
                      {leave.reason || 'No description provided.'}
                    </span>
                  </td>
                  <td>
                    <span className={`badge badge-${leave.status.toLowerCase()}`}>
                      {leave.status}
                    </span>
                  </td>
                  <td>
                    {isManagerial && leave.status === 'Pending' ? (
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button 
                          className="btn btn-success" 
                          style={{ padding: '6px 12px', fontSize: '0.78rem' }}
                          onClick={() => handleUpdateStatus(leave.id, 'Approved')}
                        >
                          <CheckCircle size={14} />
                          <span>Approve</span>
                        </button>
                        <button 
                          className="btn btn-danger" 
                          style={{ padding: '6px 12px', fontSize: '0.78rem', backgroundColor: 'var(--danger)' }}
                          onClick={() => handleUpdateStatus(leave.id, 'Rejected')}
                        >
                          <XCircle size={14} />
                          <span>Reject</span>
                        </button>
                      </div>
                    ) : !isManagerial && leave.status === 'Pending' ? (
                      <button 
                        className="btn btn-danger" 
                        style={{ padding: '6px 12px', fontSize: '0.78rem', backgroundColor: 'var(--danger)' }}
                        onClick={() => handleDelete(leave.id)}
                      >
                        Cancel
                      </button>
                    ) : (
                      <span style={{ color: 'var(--text-dark)', fontSize: '0.8rem' }}>None</span>
                    )}
                  </td>
                </tr>
              ))}
              {leaves.length === 0 && (
                <tr>
                  <td colSpan={isManagerial ? 8 : 6} style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
                    No leave requests logged.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* New Request Modal/Popup for Employees */}
      {showForm && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h2 style={{ fontSize: '1.25rem', color: 'white' }}>Submit Leave Request</h2>
              <button className="modal-close" onClick={() => setShowForm(false)}>Close</button>
            </div>

            {error && (
              <div className="badge badge-terminated" style={{ width: '100%', padding: '10px', borderRadius: '8px', display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '16px' }}>
                <ShieldAlert size={16} />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label htmlFor="leave_type">Leave Type</label>
                <select 
                  id="leave_type"
                  name="type" 
                  className="input-control" 
                  value={formData.type} 
                  onChange={handleChange}
                >
                  <option value="Sick">Sick Leave</option>
                  <option value="Casual">Casual Leave</option>
                  <option value="Paid">Paid Time Off (PTO)</option>
                  <option value="Unpaid">Unpaid Leave</option>
                </select>
              </div>

              <div className="input-row">
                <div className="form-group">
                  <label htmlFor="leave_start">Start Date</label>
                  <input 
                    id="leave_start"
                    name="start_date"
                    type="date" 
                    className="input-control" 
                    value={formData.start_date}
                    onChange={handleChange}
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="leave_end">End Date</label>
                  <input 
                    id="leave_end"
                    name="end_date"
                    type="date" 
                    className="input-control" 
                    value={formData.end_date}
                    onChange={handleChange}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="leave_reason">Reason for Time Off</label>
                <textarea 
                  id="leave_reason"
                  name="reason" 
                  rows="3" 
                  className="input-control" 
                  placeholder="Describe details for approval..."
                  value={formData.reason}
                  onChange={handleChange}
                  style={{ resize: 'vertical' }}
                />
              </div>

              <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', marginTop: '20px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowForm(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Submit Request</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Leaves;
