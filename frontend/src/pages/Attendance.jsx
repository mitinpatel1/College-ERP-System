import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { API_URL } from '../config';
import { Clock, Calendar, ShieldCheck, Timer } from 'lucide-react';

const Attendance = () => {
  const { user, token } = useAuth();
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  
  // Filters
  const [dateFilter, setDateFilter] = useState('');
  
  // Summary Stats
  const [stats, setStats] = useState({
    present: 0,
    late: 0,
    avgHours: 0
  });

  const fetchAttendance = async () => {
    setLoading(true);
    try {
      let url = `${API_URL}/attendance`;
      const queryParams = [];
      if (dateFilter) queryParams.push(`date=${dateFilter}`);
      
      if (queryParams.length > 0) {
        url += `?${queryParams.join('&')}`;
      }

      const res = await fetch(url, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (res.ok) {
        const data = await res.json();
        setLogs(data);
        
        // Calculate brief local statistics
        const presentCount = data.filter(l => l.status === 'Present').length;
        const lateCount = data.filter(l => l.status === 'Late').length;
        
        const logsWithHours = data.filter(l => l.work_hours > 0);
        const totalHours = logsWithHours.reduce((acc, l) => acc + l.work_hours, 0);
        const avg = logsWithHours.length > 0 ? Math.round((totalHours / logsWithHours.length) * 10) / 10 : 0;

        setStats({
          present: presentCount,
          late: lateCount,
          avgHours: avg
        });
      }
    } catch (err) {
      console.error('Fetch attendance error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchAttendance();
    }
  }, [user, token, dateFilter]);

  if (loading && logs.length === 0) {
    return (
      <div className="loader-container">
        <div className="loader"></div>
        <p>Loading attendance logs...</p>
      </div>
    );
  }

  const isManagerial = user.role === 'Admin' || user.role === 'Manager';

  return (
    <div>
      <div className="page-header">
        <div className="page-title">
          <h1>Attendance Logs</h1>
          <p>{isManagerial ? 'Monitor corporate check-in registers, lateness ratios, and logged hours.' : 'Your personal daily clock-in timesheet records.'}</p>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="stat-grid">
        <div className="card stat-card">
          <div className="stat-icon success">
            <ShieldCheck size={24} />
          </div>
          <div className="stat-info">
            <div className="stat-label">On-Time Days</div>
            <div className="stat-val">{stats.present} days</div>
          </div>
        </div>

        <div className="card stat-card">
          <div className="stat-icon warning">
            <Clock size={24} />
          </div>
          <div className="stat-info">
            <div className="stat-label">Late Logs</div>
            <div className="stat-val">{stats.late} days</div>
          </div>
        </div>

        <div className="card stat-card">
          <div className="stat-icon primary">
            <Timer size={24} />
          </div>
          <div className="stat-info">
            <div className="stat-label">Average Shift Duration</div>
            <div className="stat-val">{stats.avgHours} hrs/day</div>
          </div>
        </div>
      </div>

      {/* Date Filter Panel */}
      <div className="card" style={{ marginBottom: '24px', padding: '16px' }}>
        <div style={{ display: 'flex', gap: '16px', alignItems: 'center', flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>Filter logs by date:</span>
          <div style={{ width: '200px', position: 'relative' }}>
            <Calendar size={16} style={{ position: 'absolute', right: '12px', top: '14px', color: 'var(--text-dark)' }} />
            <input 
              type="date" 
              className="input-control" 
              style={{ width: '100%', paddingRight: '36px' }}
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
            />
          </div>
          {dateFilter && (
            <button className="btn btn-secondary" onClick={() => setDateFilter('')}>
              Clear Filter
            </button>
          )}
        </div>
      </div>

      {/* Attendance Logs Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="table-container" style={{ margin: 0, border: 'none' }}>
          <table>
            <thead>
              <tr>
                <th>Date</th>
                {isManagerial && <th>Employee</th>}
                {isManagerial && <th>Department</th>}
                <th>Check In</th>
                <th>Check Out</th>
                <th>Work Hours</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {logs.map(log => (
                <tr key={log.id}>
                  <td style={{ fontWeight: 600 }}>{log.date}</td>
                  {isManagerial && (
                    <td style={{ fontWeight: 600 }}>
                      {log.first_name} {log.last_name}
                    </td>
                  )}
                  {isManagerial && <td>{log.department}</td>}
                  <td>{log.check_in}</td>
                  <td>{log.check_out || '--:--'}</td>
                  <td>{log.work_hours ? `${log.work_hours} hrs` : 'N/A'}</td>
                  <td>
                    <span className={`badge badge-${log.status.toLowerCase()}`}>
                      {log.status}
                    </span>
                  </td>
                </tr>
              ))}
              {logs.length === 0 && (
                <tr>
                  <td colSpan={isManagerial ? 7 : 5} style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
                    No attendance records logged.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default Attendance;
