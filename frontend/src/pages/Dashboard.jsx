import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { API_URL } from '../config';
import { 
  Users, 
  TrendingUp, 
  ShoppingCart, 
  Boxes, 
  Clock, 
  CheckCircle, 
  AlertTriangle,
  UserPlus,
  PlusSquare,
  FileMinus,
  Briefcase,
  CalendarDays,
  CreditCard,
  UserSquare2
} from 'lucide-react';

const Dashboard = () => {
  const { user, token } = useAuth();
  const [loading, setLoading] = useState(true);
  
  // Admin/Manager States
  const [summary, setSummary] = useState(null);
  
  // Employee/General States
  const [clockStatus, setClockStatus] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [personalSummary, setPersonalSummary] = useState(null);

  const fetchManagerDashboard = async () => {
    try {
      const res = await fetch(`${API_URL}/analytics/dashboard-summary`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setSummary(data);
      }
    } catch (err) {
      console.error('Fetch dashboard summary error:', err);
    }
  };

  const fetchEmployeeDashboard = async () => {
    try {
      // 1. Fetch clock status
      const clockRes = await fetch(`${API_URL}/attendance/today`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (clockRes.ok) {
        const clockData = await clockRes.json();
        setClockStatus(clockData);
      }

      // 2. Fetch personal stats (leaves & payroll count)
      const leavesRes = await fetch(`${API_URL}/leaves`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const payrollRes = await fetch(`${API_URL}/payroll`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (leavesRes.ok && payrollRes.ok) {
        const leavesData = await leavesRes.json();
        const payrollData = await payrollRes.json();
        setPersonalSummary({
          pendingLeaves: leavesData.filter(l => l.status === 'Pending').length,
          approvedLeaves: leavesData.filter(l => l.status === 'Approved').length,
          lastSalary: payrollData.length > 0 ? payrollData[0] : null
        });
      }
    } catch (err) {
      console.error('Fetch employee dashboard error:', err);
    }
  };

  const initDashboard = async () => {
    setLoading(true);
    if (user.role === 'Admin' || user.role === 'Manager') {
      await fetchManagerDashboard();
    }
    await fetchEmployeeDashboard(); // clock status is needed for everyone
    setLoading(false);
  };

  useEffect(() => {
    if (user) {
      initDashboard();
    }
  }, [user, token]);

  // Handle Clock In
  const handleClockIn = async () => {
    setActionLoading(true);
    try {
      const res = await fetch(`${API_URL}/attendance/check-in`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await res.json();
      if (res.ok) {
        setClockStatus(data);
        if (user.role === 'Admin' || user.role === 'Manager') {
          fetchManagerDashboard(); // refresh notifications
        }
      } else {
        alert(data.error || 'Clock-in failed.');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setActionLoading(false);
    }
  };

  // Handle Clock Out
  const handleClockOut = async () => {
    setActionLoading(true);
    try {
      const res = await fetch(`${API_URL}/attendance/check-out`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        }
      });
      const data = await res.json();
      if (res.ok) {
        setClockStatus(data);
      } else {
        alert(data.error || 'Clock-out failed.');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="loader-container">
        <div className="loader"></div>
        <p>Loading your dashboard...</p>
      </div>
    );
  }

  const isManagerial = user.role === 'Admin' || user.role === 'Manager';

  return (
    <div>
      <div className="page-header">
        <div className="page-title">
          <h1>Welcome, {user.first_name}!</h1>
          <p>You are logged in as <strong>{user.role}</strong> in the {user.department || 'General'} department.</p>
        </div>
        <div style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>
          Today: {new Date().toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
        </div>
      </div>

      {/* 1. Main Stat Cards (Admin/Manager Only) */}
      {isManagerial && summary && (
        <div className="stat-grid">
          <div className="card stat-card">
            <div className="stat-icon primary">
              <Users size={24} />
            </div>
            <div className="stat-info">
              <div className="stat-label">Employees Active</div>
              <div className="stat-val">{summary.employees.active} / {summary.employees.total}</div>
            </div>
          </div>

          <div className="card stat-card">
            <div className="stat-icon success">
              <TrendingUp size={24} />
            </div>
            <div className="stat-info">
              <div className="stat-label">Paid Revenue</div>
              <div className="stat-val">${summary.finance.revenue.toLocaleString()}</div>
            </div>
          </div>

          <div className="card stat-card">
            <div className="stat-icon danger">
              <ShoppingCart size={24} />
            </div>
            <div className="stat-info">
              <div className="stat-label">Received Costs</div>
              <div className="stat-val">${summary.finance.expenses.toLocaleString()}</div>
            </div>
          </div>

          <div className="card stat-card">
            <div className="stat-icon warning">
              <Boxes size={24} />
            </div>
            <div className="stat-info">
              <div className="stat-label">Low Stock items</div>
              <div className="stat-val" style={{ color: summary.inventory.lowStockItems > 0 ? 'var(--warning)' : 'inherit' }}>
                {summary.inventory.lowStockItems}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 2. Interactive Time Clock (Visible to All) */}
      <div style={{ display: 'grid', gridTemplateColumns: isManagerial ? '1fr 1fr' : '1fr', gap: '20px', marginBottom: '24px' }}>
        
        {/* Personal Time Clock Widget */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
          <div>
            <h3 style={{ fontSize: '1.2rem', marginBottom: '8px', color: 'white', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Clock size={20} className="text-primary" />
              <span>Attendance Clock</span>
            </h3>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginBottom: '20px' }}>
              Record your check-in and check-out times for daily timesheet auditing.
            </p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-around', backgroundColor: 'rgba(255,255,255,0.02)', padding: '16px', borderRadius: '12px', border: '1px solid var(--border-color)' }}>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Check In</div>
                <div style={{ fontSize: '1.1rem', fontWeight: 700, marginTop: '4px', color: clockStatus?.check_in ? 'white' : 'var(--text-dark)' }}>
                  {clockStatus?.check_in || '--:--'}
                </div>
              </div>
              <div style={{ width: '1px', backgroundColor: 'var(--border-color)' }}></div>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Check Out</div>
                <div style={{ fontSize: '1.1rem', fontWeight: 700, marginTop: '4px', color: clockStatus?.check_out ? 'white' : 'var(--text-dark)' }}>
                  {clockStatus?.check_out || '--:--'}
                </div>
              </div>
              <div style={{ width: '1px', backgroundColor: 'var(--border-color)' }}></div>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Status</div>
                <div style={{ marginTop: '4px' }}>
                  {clockStatus ? (
                    <span className={`badge badge-${clockStatus.status.toLowerCase()}`}>{clockStatus.status}</span>
                  ) : (
                    <span className="badge badge-unpaid">Not Logged</span>
                  )}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '12px' }}>
              <button 
                className="btn btn-success" 
                style={{ flex: 1, justifyContent: 'center' }} 
                onClick={handleClockIn} 
                disabled={!!clockStatus?.check_in || actionLoading}
              >
                <CheckCircle size={18} />
                <span>Clock In</span>
              </button>
              
              <button 
                className="btn btn-danger" 
                style={{ flex: 1, justifyContent: 'center' }} 
                onClick={handleClockOut} 
                disabled={!clockStatus?.check_in || !!clockStatus?.check_out || actionLoading}
              >
                <AlertTriangle size={18} />
                <span>Clock Out</span>
              </button>
            </div>
          </div>
        </div>

        {/* Manager Quick Actions (Admin/Manager) */}
        {isManagerial && (
          <div className="card">
            <h3 style={{ fontSize: '1.2rem', marginBottom: '16px', color: 'white' }}>Quick Operations</h3>
            <div className="quick-actions-panel">
              <Link to="/employees" className="quick-action-btn" style={{ textDecoration: 'none' }}>
                <UserSquare2 size={24} />
                <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>Manage Staff</span>
              </Link>

              <Link to="/inventory" className="quick-action-btn" style={{ textDecoration: 'none' }}>
                <Boxes size={24} />
                <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>Adjust Stock</span>
              </Link>

              <Link to="/sales" className="quick-action-btn" style={{ textDecoration: 'none' }}>
                <TrendingUp size={24} />
                <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>Create Invoice</span>
              </Link>

              <Link to="/purchases" className="quick-action-btn" style={{ textDecoration: 'none' }}>
                <ShoppingCart size={24} />
                <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>New Purchase</span>
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* 3. Employee Personal Summary (Visible to Employee Only) */}
      {!isManagerial && personalSummary && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '20px', marginBottom: '24px' }}>
          
          <div className="card stat-card">
            <div className="stat-icon primary">
              <CalendarDays size={24} />
            </div>
            <div className="stat-info" style={{ flex: 1 }}>
              <div className="stat-label">Pending Time-off Requests</div>
              <div className="stat-val">{personalSummary.pendingLeaves} requests</div>
              <div style={{ marginTop: '8px', fontSize: '0.8rem' }}>
                <Link to="/leaves" style={{ color: 'var(--primary)', textDecoration: 'none' }}>Submit request &rarr;</Link>
              </div>
            </div>
          </div>

          <div className="card stat-card">
            <div className="stat-icon success">
              <CreditCard size={24} />
            </div>
            <div className="stat-info" style={{ flex: 1 }}>
              <div className="stat-label">Latest Payslip Status</div>
              {personalSummary.lastSalary ? (
                <>
                  <div className="stat-val">${personalSummary.lastSalary.net_salary.toLocaleString()}</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                    Month: {personalSummary.lastSalary.month}/{personalSummary.lastSalary.year} | <span className="badge badge-paid" style={{ padding: '2px 6px', fontSize: '0.65rem' }}>{personalSummary.lastSalary.status}</span>
                  </div>
                </>
              ) : (
                <>
                  <div className="stat-val">None generated</div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '4px' }}>No payroll runs found yet.</div>
                </>
              )}
              <div style={{ marginTop: '8px', fontSize: '0.8rem' }}>
                <Link to="/payroll" style={{ color: 'var(--success)', textDecoration: 'none' }}>View payslips &rarr;</Link>
              </div>
            </div>
          </div>

        </div>
      )}

      {/* 4. Logs and Timelines (Admin/Manager Only) */}
      {isManagerial && summary && (
        <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '20px' }}>
          
          {/* Notifications Log */}
          <div className="card">
            <h3 style={{ fontSize: '1.2rem', marginBottom: '16px', color: 'white' }}>Recent Operational Activities</h3>
            <div className="table-container" style={{ margin: 0, border: 'none' }}>
              <table style={{ background: 'none' }}>
                <thead>
                  <tr>
                    <th>Event Title</th>
                    <th>Message Log</th>
                    <th>Time</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.notifications.map(notif => (
                    <tr key={notif.id}>
                      <td style={{ fontWeight: 600, fontSize: '0.85rem' }}>
                        <span className={`badge badge-${notif.type.replace('_', '')}`} style={{ marginRight: '8px' }}>
                          {notif.type.replace('_', ' ')}
                        </span>
                        {notif.title}
                      </td>
                      <td style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>{notif.message}</td>
                      <td style={{ fontSize: '0.8rem', color: 'var(--text-dark)' }}>
                        {new Date(notif.created_at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}
                      </td>
                    </tr>
                  ))}
                  {summary.notifications.length === 0 && (
                    <tr>
                      <td colSpan="3" style={{ textAlign: 'center', color: 'var(--text-muted)' }}>No activities logged today.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* KPI Mini Widget */}
          <div className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <div>
              <h3 style={{ fontSize: '1.2rem', marginBottom: '16px', color: 'white' }}>Staff Lateness Rate</h3>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', height: '140px' }}>
                <div style={{ fontSize: '3rem', fontWeight: 800, color: summary.attendanceToday.rate > 80 ? 'var(--success)' : 'var(--warning)', fontFamily: 'Outfit' }}>
                  {summary.attendanceToday.rate}%
                </div>
                <div style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '6px', textAlign: 'center' }}>
                  Today's logged presence rate of {summary.attendanceToday.present} present out of {summary.employees.active} active staff.
                </div>
              </div>
            </div>
            
            <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '16px', textAlign: 'center' }}>
              <Link to="/analytics" className="btn btn-primary" style={{ display: 'inline-flex', width: '100%', justifyContent: 'center' }}>
                View AI Analytics Insights
              </Link>
            </div>
          </div>

        </div>
      )}

      {/* General Directory Link for Employees */}
      {!isManagerial && (
        <div className="card" style={{ marginTop: '20px' }}>
          <h3 style={{ fontSize: '1.1rem', color: 'white', marginBottom: '8px' }}>Staff Resources</h3>
          <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginBottom: '16px' }}>
            Access the colleague directory to view contact emails and active positions across other departments.
          </p>
          <Link to="/employees" className="btn btn-secondary">
            Colleague Directory
          </Link>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
