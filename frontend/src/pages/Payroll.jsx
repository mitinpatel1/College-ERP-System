import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { API_URL } from '../config';
import { CreditCard, Plus, HelpCircle, Eye, Printer, ShieldAlert, Award, FileText } from 'lucide-react';

const Payroll = () => {
  const { user, token } = useAuth();
  const [slips, setSlips] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  
  // Generation Form State
  const [showGenModal, setShowGenModal] = useState(false);
  const [genData, setGenData] = useState({
    employee_id: '',
    month: '5',
    year: '2026',
    allowances: '500',
    deductions: '200'
  });

  // Edit/Adjust Form State
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingSlip, setEditingSlip] = useState(null);
  const [editFormData, setEditFormData] = useState({
    basic_salary: '0',
    allowances: '0',
    deductions: '0',
    status: 'Draft'
  });

  // Slip Print Modal
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [activeSlip, setActiveSlip] = useState(null);

  const fetchPayroll = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/payroll`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setSlips(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const fetchEmployeesList = async () => {
    if (user.role !== 'Admin' && user.role !== 'Manager') return;
    try {
      const res = await fetch(`${API_URL}/employees`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setEmployees(data);
        if (data.length > 0) {
          setGenData(prev => ({ ...prev, employee_id: String(data[0].id) }));
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    if (user) {
      fetchPayroll();
      fetchEmployeesList();
    }
  }, [user, token]);

  const handleGenChange = (e) => {
    const { name, value } = e.target;
    setGenData(prev => ({ ...prev, [name]: value }));
  };

  const handleEditChange = (e) => {
    const { name, value } = e.target;
    setEditFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleGenerate = async (e) => {
    e.preventDefault();
    setError('');

    if (!genData.employee_id) {
      setError('Please select an employee.');
      return;
    }

    try {
      const res = await fetch(`${API_URL}/payroll/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(genData)
      });
      
      const data = await res.json();

      if (res.ok) {
        setShowGenModal(false);
        fetchPayroll();
      } else {
        setError(data.error || 'Failed to generate payroll.');
      }
    } catch (err) {
      console.error(err);
      setError('Server connection error.');
    }
  };

  const handleOpenEdit = (slip) => {
    setEditingSlip(slip);
    setEditFormData({
      basic_salary: String(slip.basic_salary),
      allowances: String(slip.allowances),
      deductions: String(slip.deductions),
      status: slip.status
    });
    setError('');
    setShowEditModal(true);
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    setError('');

    try {
      const res = await fetch(`${API_URL}/payroll/${editingSlip.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(editFormData)
      });
      
      const data = await res.json();

      if (res.ok) {
        setShowEditModal(false);
        fetchPayroll();
      } else {
        setError(data.error || 'Failed to update payroll.');
      }
    } catch (err) {
      console.error(err);
      setError('Server connection error.');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this payroll draft record?')) return;
    
    try {
      const res = await fetch(`${API_URL}/payroll/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (res.ok) {
        fetchPayroll();
      } else {
        const data = await res.json();
        alert(data.error || 'Delete failed.');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const getMonthName = (m) => {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return months[m - 1] || 'N/A';
  };

  const isManagerial = user.role === 'Admin' || user.role === 'Manager';

  if (loading && slips.length === 0) {
    return (
      <div className="loader-container">
        <div className="loader"></div>
        <p>Loading payroll database...</p>
      </div>
    );
  }

  return (
    <div>
      <div className="page-header">
        <div className="page-title">
          <h1>Payroll & Payslips</h1>
          <p>{isManagerial ? 'Adjust corporate allowance rates, process payouts, and lock payslip details.' : 'View your historical monthly payouts and download official pay statements.'}</p>
        </div>
        {isManagerial && (
          <button className="btn btn-primary" onClick={() => setShowGenModal(true)}>
            <Plus size={18} />
            <span>Generate Payroll</span>
          </button>
        )}
      </div>

      {/* Payslips Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="table-container" style={{ margin: 0, border: 'none' }}>
          <table>
            <thead>
              <tr>
                <th>Period</th>
                {isManagerial && <th>Employee</th>}
                {isManagerial && <th>Department</th>}
                <th>Basic Salary</th>
                <th>Allowances (+)</th>
                <th>Deductions (-)</th>
                <th>Net Salary</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {slips.map(slip => (
                <tr key={slip.id}>
                  <td style={{ fontWeight: 600 }}>
                    {getMonthName(slip.month)} {slip.year}
                  </td>
                  {isManagerial && (
                    <td style={{ fontWeight: 600 }}>
                      {slip.first_name} {slip.last_name}
                    </td>
                  )}
                  {isManagerial && <td>{slip.department}</td>}
                  <td>${slip.basic_salary.toLocaleString()}</td>
                  <td>+${slip.allowances.toLocaleString()}</td>
                  <td>-${slip.deductions.toLocaleString()}</td>
                  <td style={{ fontWeight: 700, color: 'white' }}>
                    ${slip.net_salary.toLocaleString()}
                  </td>
                  <td>
                    <span className={`badge badge-${slip.status.toLowerCase()}`}>
                      {slip.status}
                    </span>
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button 
                        className="btn btn-secondary" 
                        style={{ padding: '6px' }}
                        title="Print/Preview Pay Slip"
                        onClick={() => {
                          setActiveSlip(slip);
                          setShowPrintModal(true);
                        }}
                      >
                        <Eye size={14} />
                      </button>
                      
                      {isManagerial && (
                        <>
                          <button 
                            className="btn btn-secondary" 
                            style={{ padding: '6px' }}
                            onClick={() => handleOpenEdit(slip)}
                            disabled={slip.status === 'Paid'}
                          >
                            Adjust
                          </button>
                          
                          {user.role === 'Admin' && slip.status !== 'Paid' && (
                            <button 
                              className="btn btn-danger" 
                              style={{ padding: '6px', backgroundColor: 'var(--danger)' }}
                              onClick={() => handleDelete(slip.id)}
                            >
                              Delete
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {slips.length === 0 && (
                <tr>
                  <td colSpan={isManagerial ? 9 : 7} style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
                    No payroll sheets created yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Generate Payroll Modal */}
      {showGenModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h2 style={{ fontSize: '1.25rem', color: 'white' }}>Generate Payslip</h2>
              <button className="modal-close" onClick={() => setShowGenModal(false)}>Close</button>
            </div>

            {error && (
              <div className="badge badge-terminated" style={{ width: '100%', padding: '10px', borderRadius: '8px', display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '16px' }}>
                <ShieldAlert size={16} />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleGenerate}>
              <div className="form-group">
                <label htmlFor="gen_employee_id">Select Employee</label>
                <select 
                  id="gen_employee_id"
                  name="employee_id" 
                  className="input-control" 
                  value={genData.employee_id} 
                  onChange={handleGenChange}
                >
                  {employees.map(emp => (
                    <option key={emp.id} value={emp.id}>
                      {emp.first_name} {emp.last_name} ({emp.position} - {emp.department})
                    </option>
                  ))}
                </select>
              </div>

              <div className="input-row">
                <div className="form-group">
                  <label htmlFor="gen_month">Month</label>
                  <select 
                    id="gen_month"
                    name="month" 
                    className="input-control" 
                    value={genData.month} 
                    onChange={handleGenChange}
                  >
                    <option value="1">Jan</option>
                    <option value="2">Feb</option>
                    <option value="3">Mar</option>
                    <option value="4">Apr</option>
                    <option value="5">May</option>
                    <option value="6">Jun</option>
                    <option value="7">Jul</option>
                    <option value="8">Aug</option>
                    <option value="9">Sep</option>
                    <option value="10">Oct</option>
                    <option value="11">Nov</option>
                    <option value="12">Dec</option>
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="gen_year">Year</label>
                  <input 
                    id="gen_year"
                    name="year"
                    type="number" 
                    className="input-control" 
                    value={genData.year}
                    onChange={handleGenChange}
                    required
                  />
                </div>
              </div>

              <div className="input-row">
                <div className="form-group">
                  <label htmlFor="gen_allowances">Allowances ($)</label>
                  <input 
                    id="gen_allowances"
                    name="allowances"
                    type="number" 
                    className="input-control" 
                    value={genData.allowances}
                    onChange={handleGenChange}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="gen_deductions">Deductions ($)</label>
                  <input 
                    id="gen_deductions"
                    name="deductions"
                    type="number" 
                    className="input-control" 
                    value={genData.deductions}
                    onChange={handleGenChange}
                  />
                </div>
              </div>

              <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', marginTop: '20px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowGenModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Generate Draft</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Adjust Payroll Modal */}
      {showEditModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h2 style={{ fontSize: '1.25rem', color: 'white' }}>
                Adjust Salary Figures - {editingSlip?.first_name} {editingSlip?.last_name}
              </h2>
              <button className="modal-close" onClick={() => setShowEditModal(false)}>Close</button>
            </div>

            {error && (
              <div className="badge badge-terminated" style={{ width: '100%', padding: '10px', borderRadius: '8px', display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '16px' }}>
                <ShieldAlert size={16} />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleUpdate}>
              <div className="form-group">
                <label htmlFor="edit_basic_salary">Basic Salary ($)</label>
                <input 
                  id="edit_basic_salary"
                  name="basic_salary"
                  type="number" 
                  className="input-control" 
                  value={editFormData.basic_salary}
                  onChange={handleEditChange}
                  disabled={user.role !== 'Admin'} // Only Admins modify base
                />
              </div>

              <div className="input-row">
                <div className="form-group">
                  <label htmlFor="edit_allowances">Allowances ($)</label>
                  <input 
                    id="edit_allowances"
                    name="allowances"
                    type="number" 
                    className="input-control" 
                    value={editFormData.allowances}
                    onChange={handleEditChange}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="edit_deductions">Deductions ($)</label>
                  <input 
                    id="edit_deductions"
                    name="deductions"
                    type="number" 
                    className="input-control" 
                    value={editFormData.deductions}
                    onChange={handleEditChange}
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="edit_status">Payout Status</label>
                <select 
                  id="edit_status"
                  name="status" 
                  className="input-control" 
                  value={editFormData.status} 
                  onChange={handleEditChange}
                >
                  <option value="Draft">Draft</option>
                  <option value="Approved">Approved</option>
                  <option value="Paid">Paid (Locks record & triggers payment notification)</option>
                </select>
              </div>

              <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', marginTop: '20px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowEditModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save Adjustments</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Slip Print Preview Modal (Printable) */}
      {showPrintModal && activeSlip && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '650px', backgroundColor: 'white', color: '#1e293b', padding: '40px' }}>
            <div className="modal-header" style={{ borderColor: '#cbd5e1', paddingBottom: '20px', marginBottom: '20px' }}>
              <div style={{ color: '#1e293b' }}>
                <h2 style={{ fontSize: '1.4rem', fontWeight: 800 }}>ABESIT</h2>
                <p style={{ fontSize: '0.78rem', color: '#64748b', marginTop: '2px' }}>Campus Road, Institutional Area, Ghaziabad</p>
              </div>
              <button 
                className="modal-close" 
                style={{ color: '#64748b' }} 
                onClick={() => setShowPrintModal(false)}
              >
                Close
              </button>
            </div>

            {/* Pay slip printable sheet */}
            <div id="payslip-print-area">
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '2px solid #e2e8f0', paddingBottom: '16px', marginBottom: '20px' }}>
                <div>
                  <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#0f172a' }}>OFFICIAL SALARY PAYSLIP</h3>
                  <p style={{ fontSize: '0.85rem', color: '#475569', marginTop: '4px' }}>
                    Statement Period: <strong>{getMonthName(activeSlip.month)} {activeSlip.year}</strong>
                  </p>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '0.78rem', color: '#64748b' }}>Payslip ID</div>
                  <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#334155' }}>SLIP-2026-0{activeSlip.id}</div>
                </div>
              </div>

              {/* Employee info sheet */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '24px', fontSize: '0.85rem' }}>
                <div>
                  <div style={{ color: '#64748b', marginBottom: '2px' }}>Employee Name:</div>
                  <strong style={{ color: '#1e293b' }}>{activeSlip.first_name} {activeSlip.last_name}</strong>
                  <div style={{ color: '#64748b', marginTop: '8px', marginBottom: '2px' }}>Designation Position:</div>
                  <div style={{ color: '#334155' }}>{activeSlip.position}</div>
                </div>
                <div>
                  <div style={{ color: '#64748b', marginBottom: '2px' }}>Department:</div>
                  <strong style={{ color: '#1e293b' }}>{activeSlip.department}</strong>
                  <div style={{ color: '#64748b', marginTop: '8px', marginBottom: '2px' }}>Disbursal Date:</div>
                  <div style={{ color: '#334155' }}>{activeSlip.payment_date || 'Pending'}</div>
                </div>
              </div>

              {/* Table of figures */}
              <table style={{ width: '100%', marginBottom: '24px' }}>
                <thead>
                  <tr>
                    <th style={{ backgroundColor: '#f8fafc', color: '#475569', borderBottom: '2px solid #cbd5e1', padding: '10px' }}>Item Category</th>
                    <th style={{ backgroundColor: '#f8fafc', color: '#475569', borderBottom: '2px solid #cbd5e1', padding: '10px', textAlign: 'right' }}>Earnings</th>
                    <th style={{ backgroundColor: '#f8fafc', color: '#475569', borderBottom: '2px solid #cbd5e1', padding: '10px', textAlign: 'right' }}>Deductions</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', color: '#334155' }}>Basic Monthly Salary</td>
                    <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', textAlign: 'right', color: '#334155' }}>${activeSlip.basic_salary.toFixed(2)}</td>
                    <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', textAlign: 'right', color: '#64748b' }}>-</td>
                  </tr>
                  <tr>
                    <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', color: '#334155' }}>Monthly Allowances</td>
                    <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', textAlign: 'right', color: '#334155' }}>+${activeSlip.allowances.toFixed(2)}</td>
                    <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', textAlign: 'right', color: '#64748b' }}>-</td>
                  </tr>
                  <tr>
                    <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', color: '#334155' }}>Statutory Deductions (Tax / PF)</td>
                    <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', textAlign: 'right', color: '#64748b' }}>-</td>
                    <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', textAlign: 'right', color: '#dc2626' }}>-${activeSlip.deductions.toFixed(2)}</td>
                  </tr>
                  <tr style={{ fontWeight: 700 }}>
                    <td style={{ padding: '12px 10px', color: '#0f172a' }}>Net Disbursed Take-home Salary</td>
                    <td colSpan="2" style={{ padding: '12px 10px', textAlign: 'right', fontSize: '1.1rem', color: '#10b981' }}>
                      ${activeSlip.net_salary.toFixed(2)}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '2px solid #cbd5e1', paddingTop: '16px', fontSize: '0.8rem', color: '#64748b' }}>
                <div>
                  Payment Status: <span style={{ 
                    fontWeight: 700, 
                    color: activeSlip.status === 'Paid' ? '#10b981' : '#f59e0b',
                    textTransform: 'uppercase'
                  }}>{activeSlip.status}</span>
                </div>
                <div style={{ textAlign: 'center', borderTop: '1px solid #cbd5e1', width: '150px', paddingTop: '4px', marginTop: '10px' }}>
                  Authorized Signatory
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', marginTop: '30px' }}>
              <button className="btn btn-secondary" onClick={() => setShowPrintModal(false)}>Close</button>
              <button 
                className="btn btn-primary" 
                onClick={() => {
                  const printContents = document.getElementById('payslip-print-area').innerHTML;
                  const originalContents = document.body.innerHTML;
                  
                  // Simple mock print or browser trigger
                  window.print();
                }}
              >
                <Printer size={16} />
                <span>Print Document</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Payroll;
