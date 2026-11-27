import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { API_URL } from '../config';
import { Plus, Edit3, Trash2, Search, User, Mail, Phone, Landmark, MapPin } from 'lucide-react';

const Customers = () => {
  const { user, token } = useAuth();
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Search
  const [search, setSearch] = useState('');

  // Modals
  const [showModal, setShowModal] = useState(false);
  const [modalType, setModalType] = useState('add'); // 'add' or 'edit'
  const [editingCust, setEditingCust] = useState(null);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    company: '',
    address: ''
  });

  const fetchCustomers = async () => {
    setLoading(true);
    try {
      let url = `${API_URL}/customers`;
      if (search) {
        url += `?search=${search}`;
      }
      const res = await fetch(url, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setCustomers(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchCustomers();
    }
  }, [user, token, search]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleOpenAdd = () => {
    setModalType('add');
    setFormData({
      name: '',
      email: '',
      phone: '',
      company: '',
      address: ''
    });
    setError('');
    setShowModal(true);
  };

  const handleOpenEdit = (cust) => {
    setModalType('edit');
    setEditingCust(cust);
    setFormData({
      name: cust.name,
      email: cust.email || '',
      phone: cust.phone || '',
      company: cust.company || '',
      address: cust.address || ''
    });
    setError('');
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!formData.name) {
      setError('Customer name is required.');
      return;
    }

    const url = modalType === 'add' ? `${API_URL}/customers` : `${API_URL}/customers/${editingCust.id}`;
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
        fetchCustomers();
      } else {
        setError(data.error || 'Submitting customer profile failed.');
      }
    } catch (err) {
      console.error(err);
      setError('Server connection error.');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this customer record? Historical sales logs will remain but won\'t link.')) return;
    
    try {
      const res = await fetch(`${API_URL}/customers/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (res.ok) {
        fetchCustomers();
      } else {
        const data = await res.json();
        alert(data.error || 'Delete failed.');
      }
    } catch (err) {
      console.error(err);
    }
  };

  if (loading && customers.length === 0) {
    return (
      <div className="loader-container">
        <div className="loader"></div>
        <p>Loading customer profiles...</p>
      </div>
    );
  }

  const isManagerial = user.role === 'Admin' || user.role === 'Manager';

  return (
    <div>
      <div className="page-header">
        <div className="page-title">
          <h1>Customers CRM</h1>
          <p>Organize corporate accounts, track client contacts, and view billing details.</p>
        </div>
        {isManagerial && (
          <button className="btn btn-primary" onClick={handleOpenAdd}>
            <Plus size={18} />
            <span>Add Customer</span>
          </button>
        )}
      </div>

      {/* Search Panel */}
      <div className="card" style={{ marginBottom: '24px', padding: '16px' }}>
        <div style={{ display: 'flex', gap: '16px' }}>
          <div style={{ flex: 1, position: 'relative' }}>
            <Search size={18} style={{ position: 'absolute', left: '12px', top: '12px', color: 'var(--text-dark)' }} />
            <input 
              type="text" 
              className="input-control" 
              style={{ paddingLeft: '40px', width: '100%' }}
              placeholder="Search by contact name, company name, email..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* Customers Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="table-container" style={{ margin: 0, border: 'none' }}>
          <table>
            <thead>
              <tr>
                <th>Customer Name</th>
                <th>Company</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Address</th>
                {isManagerial && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {customers.map(cust => (
                <tr key={cust.id}>
                  <td style={{ fontWeight: 600 }}>{cust.name}</td>
                  <td>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Landmark size={14} className="text-muted" />
                      {cust.company || 'Private Client'}
                    </span>
                  </td>
                  <td>
                    {cust.email ? (
                      <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Mail size={14} className="text-muted" />
                        {cust.email}
                      </span>
                    ) : 'N/A'}
                  </td>
                  <td>
                    {cust.phone ? (
                      <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Phone size={14} className="text-muted" />
                        {cust.phone}
                      </span>
                    ) : 'N/A'}
                  </td>
                  <td>
                    {cust.address ? (
                      <span style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.85rem' }}>
                        <MapPin size={14} className="text-muted" />
                        {cust.address}
                      </span>
                    ) : '-'}
                  </td>
                  {isManagerial && (
                    <td>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button className="btn btn-secondary" style={{ padding: '6px' }} onClick={() => handleOpenEdit(cust)}>
                          <Edit3 size={14} />
                        </button>
                        {user.role === 'Admin' && (
                          <button className="btn btn-danger" style={{ padding: '6px', backgroundColor: 'var(--danger)' }} onClick={() => handleDelete(cust.id)}>
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              ))}
              {customers.length === 0 && (
                <tr>
                  <td colSpan={isManagerial ? 6 : 5} style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
                    No customer directory items matched.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Customer Modal (Create/Edit) */}
      {showModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h2 style={{ fontSize: '1.25rem', color: 'white' }}>
                {modalType === 'add' ? 'Create CRM Profile' : 'Edit CRM Details'}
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
              <div className="form-group">
                <label htmlFor="cust_name">Contact Full Name</label>
                <input 
                  id="cust_name"
                  name="name"
                  type="text" 
                  className="input-control" 
                  value={formData.name} 
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="cust_company">Company Name</label>
                <input 
                  id="cust_company"
                  name="company"
                  type="text" 
                  className="input-control" 
                  placeholder="Leave empty for private clients"
                  value={formData.company} 
                  onChange={handleChange}
                />
              </div>

              <div className="input-row">
                <div className="form-group">
                  <label htmlFor="cust_email">Email Address</label>
                  <input 
                    id="cust_email"
                    name="email"
                    type="email" 
                    className="input-control" 
                    value={formData.email} 
                    onChange={handleChange}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="cust_phone">Phone Number</label>
                  <input 
                    id="cust_phone"
                    name="phone"
                    type="text" 
                    className="input-control" 
                    value={formData.phone} 
                    onChange={handleChange}
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="cust_address">Postal Address</label>
                <input 
                  id="cust_address"
                  name="address"
                  type="text" 
                  className="input-control" 
                  value={formData.address} 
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

export default Customers;
