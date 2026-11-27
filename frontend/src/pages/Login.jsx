import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Building, ShieldAlert, LogIn } from 'lucide-react';

const Login = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username || !password) {
      setError('Please enter both username and password.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      await login(username, password);
      navigate('/');
    } catch (err) {
      setError(err.message || 'Login failed. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  // Quick Login helper
  const handleQuickLogin = async (user, pass) => {
    setError('');
    setSubmitting(true);
    try {
      await login(user, pass);
      navigate('/');
    } catch (err) {
      setError('Preset login failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-header">
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '12px' }}>
            <Building size={48} style={{ color: 'var(--primary)' }} />
          </div>
          <h1>ABESIT ERP</h1>
          <p>Enterprise Resource Planning Portal</p>
        </div>

        {error && (
          <div className="badge badge-terminated" style={{ width: '100%', padding: '12px', borderRadius: '10px', display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '20px' }}>
            <ShieldAlert size={16} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="username">Username or Email</label>
            <input 
              id="username"
              type="text" 
              className="input-control" 
              placeholder="Enter your username" 
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              disabled={submitting}
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Password</label>
            <input 
              id="password"
              type="password" 
              className="input-control" 
              placeholder="••••••••" 
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={submitting}
            />
          </div>

          <button 
            type="submit" 
            className="btn btn-primary" 
            style={{ width: '100%', justifyContent: 'center', marginTop: '10px', height: '48px' }}
            disabled={submitting}
          >
            <LogIn size={18} />
            <span>{submitting ? 'Authenticating...' : 'Sign In'}</span>
          </button>
        </form>

        <div className="auth-footer">
          <p>Don't have an account? <Link to="/register">Create profile</Link></p>
        </div>

        <div style={{ marginTop: '24px', paddingTop: '20px', borderTop: '1px solid var(--border-color)' }}>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textAlign: 'center', marginBottom: '12px', fontWeight: 600 }}>
            ⚡ QUICK DEMO LOGINS
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <button 
              className="btn btn-secondary" 
              style={{ width: '100%', fontSize: '0.82rem', padding: '8px 12px', justifyContent: 'space-between' }}
              onClick={() => handleQuickLogin('admin', 'admin123')}
              disabled={submitting}
            >
              <span>Admin (Full Access)</span>
              <span style={{ color: 'var(--primary)', fontWeight: 700 }}>admin / admin123</span>
            </button>
            
            <button 
              className="btn btn-secondary" 
              style={{ width: '100%', fontSize: '0.82rem', padding: '8px 12px', justifyContent: 'space-between' }}
              onClick={() => handleQuickLogin('manager', 'manager123')}
              disabled={submitting}
            >
              <span>Manager (Operational)</span>
              <span style={{ color: 'var(--secondary)', fontWeight: 700 }}>manager / manager123</span>
            </button>

            <button 
              className="btn btn-secondary" 
              style={{ width: '100%', fontSize: '0.82rem', padding: '8px 12px', justifyContent: 'space-between' }}
              onClick={() => handleQuickLogin('employee', 'employee123')}
              disabled={submitting}
            >
              <span>Employee (Personal)</span>
              <span style={{ color: 'var(--success)', fontWeight: 700 }}>employee / employee123</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
