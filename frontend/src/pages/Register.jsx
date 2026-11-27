import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Building, ShieldAlert, CheckCircle2, UserPlus } from 'lucide-react';
import { API_URL } from '../config';

const Register = () => {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    email: '',
    role: 'Employee', // default
    first_name: '',
    last_name: '',
    department: 'Engineering',
    position: 'Developer',
    salary: '4500'
  });
  
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const { username, password, email, first_name, last_name } = formData;
    if (!username || !password || !email || !first_name || !last_name) {
      setError('Please fill in all primary fields.');
      return;
    }

    setError('');
    setSuccess('');
    setSubmitting(true);

    try {
      await register(formData);
      setSuccess('Account and Employee profile created successfully! Redirecting...');
      setTimeout(() => {
        navigate('/login');
      }, 2500);
    } catch (err) {
      setError(err.message || 'Registration failed. Try a different username/email.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page" style={{ padding: '40px 20px' }}>
      <div className="auth-card" style={{ maxWidth: '600px' }}>
        <div className="auth-header" style={{ marginBottom: '24px' }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: '8px' }}>
            <Building size={40} style={{ color: 'var(--primary)' }} />
          </div>
          <h1>Join ABESIT ERP</h1>
          <p>Create user login linked to a new Employee Profile</p>
        </div>

        {error && (
          <div className="badge badge-terminated" style={{ width: '100%', padding: '12px', borderRadius: '10px', display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '20px' }}>
            <ShieldAlert size={16} />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="badge badge-present" style={{ width: '100%', padding: '12px', borderRadius: '10px', display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '20px' }}>
            <CheckCircle2 size={16} />
            <span>{success}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <h3 style={{ fontSize: '1rem', color: 'white', marginBottom: '14px', borderBottom: '1px solid var(--border-color)', paddingBottom: '4px' }}>
            Account Credentials
          </h3>
          <div className="input-row">
            <div className="form-group">
              <label htmlFor="username">Username</label>
              <input 
                id="username"
                name="username"
                type="text" 
                className="input-control" 
                placeholder="johndoe" 
                value={formData.username}
                onChange={handleChange}
                disabled={submitting}
              />
            </div>
            <div className="form-group">
              <label htmlFor="password">Password</label>
              <input 
                id="password"
                name="password"
                type="password" 
                className="input-control" 
                placeholder="••••••••" 
                value={formData.password}
                onChange={handleChange}
                disabled={submitting}
              />
            </div>
          </div>

          <h3 style={{ fontSize: '1rem', color: 'white', marginTop: '16px', marginBottom: '14px', borderBottom: '1px solid var(--border-color)', paddingBottom: '4px' }}>
            Personal Details
          </h3>
          <div className="input-row">
            <div className="form-group">
              <label htmlFor="first_name">First Name</label>
              <input 
                id="first_name"
                name="first_name"
                type="text" 
                className="input-control" 
                placeholder="John" 
                value={formData.first_name}
                onChange={handleChange}
                disabled={submitting}
              />
            </div>
            <div className="form-group">
              <label htmlFor="last_name">Last Name</label>
              <input 
                id="last_name"
                name="last_name"
                type="text" 
                className="input-control" 
                placeholder="Doe" 
                value={formData.last_name}
                onChange={handleChange}
                disabled={submitting}
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="email">Work Email</label>
            <input 
              id="email"
              name="email"
              type="email" 
              className="input-control" 
              placeholder="john.doe@company.com" 
              value={formData.email}
              onChange={handleChange}
              disabled={submitting}
            />
          </div>

          <h3 style={{ fontSize: '1rem', color: 'white', marginTop: '16px', marginBottom: '14px', borderBottom: '1px solid var(--border-color)', paddingBottom: '4px' }}>
            Job Info (Demo Defaults)
          </h3>
          <div className="input-row">
            <div className="form-group">
              <label htmlFor="department">Department</label>
              <select 
                id="department"
                name="department" 
                className="input-control" 
                value={formData.department} 
                onChange={handleChange}
                disabled={submitting}
              >
                <option value="Executive">Executive</option>
                <option value="Engineering">Engineering</option>
                <option value="Operations">Operations</option>
                <option value="Sales">Sales</option>
                <option value="Human Resources">Human Resources</option>
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="role">Security Role</label>
              <select 
                id="role"
                name="role" 
                className="input-control" 
                value={formData.role} 
                onChange={handleChange}
                disabled={submitting}
              >
                <option value="Employee">Employee (Standard Access)</option>
                <option value="Manager">Manager (Operational Access)</option>
                <option value="Admin">Admin (Full Control)</option>
              </select>
            </div>
          </div>

          <div className="input-row">
            <div className="form-group">
              <label htmlFor="position">Job Position</label>
              <input 
                id="position"
                name="position"
                type="text" 
                className="input-control" 
                placeholder="Junior Engineer" 
                value={formData.position}
                onChange={handleChange}
                disabled={submitting}
              />
            </div>
            <div className="form-group">
              <label htmlFor="salary">Basic Monthly Salary ($)</label>
              <input 
                id="salary"
                name="salary"
                type="number" 
                className="input-control" 
                placeholder="4500" 
                value={formData.salary}
                onChange={handleChange}
                disabled={submitting}
              />
            </div>
          </div>

          <button 
            type="submit" 
            className="btn btn-primary" 
            style={{ width: '100%', justifyContent: 'center', marginTop: '20px', height: '48px' }}
            disabled={submitting}
          >
            <UserPlus size={18} />
            <span>{submitting ? 'Creating Profile...' : 'Complete Register'}</span>
          </button>
        </form>

        <div className="auth-footer">
          <p>Already registered? <Link to="/login">Sign in here</Link></p>
        </div>
      </div>
    </div>
  );
};

export default Register;
