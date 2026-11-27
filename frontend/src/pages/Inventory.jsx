import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { API_URL } from '../config';
import { Plus, Edit3, Trash2, Search, AlertTriangle, ShieldCheck, Layers, Landmark } from 'lucide-react';

const Inventory = () => {
  const { user, token } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');

  // Modals
  const [showItemModal, setShowItemModal] = useState(false);
  const [modalType, setModalType] = useState('add'); // 'add' or 'edit'
  const [editingItem, setEditingItem] = useState(null);

  const [showStockModal, setShowStockModal] = useState(false);
  const [adjustingItem, setAdjustingItem] = useState(null);
  const [stockAdjustment, setStockAdjustment] = useState('10');

  const [formData, setFormData] = useState({
    name: '',
    sku: '',
    category: 'Electronics',
    quantity: '0',
    unit: 'pcs',
    reorder_level: '10',
    unit_price: '100',
    description: ''
  });

  const fetchInventory = async () => {
    setLoading(true);
    try {
      let url = `${API_URL}/inventory`;
      const queryParams = [];
      if (search) queryParams.push(`search=${search}`);
      if (catFilter) queryParams.push(`category=${catFilter}`);
      
      if (queryParams.length > 0) {
        url += `?${queryParams.join('&')}`;
      }

      const res = await fetch(url, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setItems(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchInventory();
    }
  }, [user, token, search, catFilter]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleOpenAdd = () => {
    setModalType('add');
    setFormData({
      name: '',
      sku: '',
      category: 'Electronics',
      quantity: '10',
      unit: 'pcs',
      reorder_level: '5',
      unit_price: '99',
      description: ''
    });
    setError('');
    setShowItemModal(true);
  };

  const handleOpenEdit = (item) => {
    setModalType('edit');
    setEditingItem(item);
    setFormData({
      name: item.name,
      sku: item.sku,
      category: item.category || 'Electronics',
      quantity: String(item.quantity),
      unit: item.unit || 'pcs',
      reorder_level: String(item.reorder_level),
      unit_price: String(item.unit_price),
      description: item.description || ''
    });
    setError('');
    setShowItemModal(true);
  };

  const handleOpenStockAdjust = (item) => {
    setAdjustingItem(item);
    setStockAdjustment('10');
    setError('');
    setShowStockModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    const url = modalType === 'add' ? `${API_URL}/inventory` : `${API_URL}/inventory/${editingItem.id}`;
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
        setShowItemModal(false);
        fetchInventory();
      } else {
        setError(data.error || 'Submitting inventory failed.');
      }
    } catch (err) {
      console.error(err);
      setError('Server connection failed.');
    }
  };

  const handleStockAdjustSubmit = async (e) => {
    e.preventDefault();
    setError('');
    
    const qtyChange = parseInt(stockAdjustment);
    if (isNaN(qtyChange)) {
      setError('Please input a valid quantity adjustment.');
      return;
    }

    const newQty = adjustingItem.quantity + qtyChange;
    if (newQty < 0) {
      setError('Stock levels cannot drop below 0.');
      return;
    }

    try {
      const res = await fetch(`${API_URL}/inventory/${adjustingItem.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ quantity: newQty })
      });

      if (res.ok) {
        setShowStockModal(false);
        fetchInventory();
      } else {
        const data = await res.json();
        setError(data.error || 'Adjusting stock failed.');
      }
    } catch (err) {
      console.error(err);
      setError('Server connection failed.');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this product from inventory catalog?')) return;
    
    try {
      const res = await fetch(`${API_URL}/inventory/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (res.ok) {
        fetchInventory();
      } else {
        const data = await res.json();
        alert(data.error || 'Delete failed.');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const lowStockCount = items.filter(i => i.quantity < i.reorder_level).length;

  if (loading && items.length === 0) {
    return (
      <div className="loader-container">
        <div className="loader"></div>
        <p>Loading warehouse stocks...</p>
      </div>
    );
  }

  const isAdmin = user.role === 'Admin';

  return (
    <div>
      <div className="page-header">
        <div className="page-title">
          <h1>Inventory & Stocks</h1>
          <p>Audit warehouse materials, adjust stock balances, and view procurement thresholds.</p>
        </div>
        <button className="btn btn-primary" onClick={handleOpenAdd}>
          <Plus size={18} />
          <span>New Catalog Item</span>
        </button>
      </div>

      {/* Warnings & Info Banners */}
      {lowStockCount > 0 && (
        <div className="badge badge-late" style={{ width: '100%', padding: '16px', borderRadius: '12px', display: 'flex', gap: '10px', alignItems: 'center', marginBottom: '24px' }}>
          <AlertTriangle size={20} />
          <span style={{ fontSize: '0.92rem', fontWeight: 600 }}>
            Attention: {lowStockCount} items have dropped below reorder safety limits. Consider initiating purchase orders.
          </span>
        </div>
      )}

      {/* Filter and Search Panel */}
      <div className="card" style={{ marginBottom: '24px', padding: '16px' }}>
        <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: '260px', position: 'relative' }}>
            <Search size={18} style={{ position: 'absolute', left: '12px', top: '12px', color: 'var(--text-dark)' }} />
            <input 
              type="text" 
              className="input-control" 
              style={{ paddingLeft: '40px', width: '100%' }}
              placeholder="Search items by SKU code, name or description..." 
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div style={{ width: '200px' }}>
            <select 
              className="input-control" 
              style={{ width: '100%' }} 
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
            >
              <option value="">All Categories</option>
              <option value="Electronics">Electronics</option>
              <option value="Furniture">Furniture</option>
              <option value="Office Supplies">Office Supplies</option>
              <option value="Software License">Software License</option>
            </select>
          </div>
        </div>
      </div>

      {/* Stock Levels List */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="table-container" style={{ margin: 0, border: 'none' }}>
          <table>
            <thead>
              <tr>
                <th>Product SKU</th>
                <th>Name</th>
                <th>Category</th>
                <th>In Stock Qty</th>
                <th>Safety Threshold</th>
                <th>Retail Unit Price</th>
                <th>Description</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map(item => {
                const isLow = item.quantity < item.reorder_level;
                return (
                  <tr key={item.id}>
                    <td style={{ fontWeight: 700, fontFamily: 'monospace', fontSize: '0.85rem' }}>{item.sku}</td>
                    <td style={{ fontWeight: 600 }}>{item.name}</td>
                    <td>{item.category}</td>
                    <td style={{ fontWeight: 700 }}>
                      <span style={{ 
                        display: 'inline-flex', 
                        alignItems: 'center', 
                        gap: '6px',
                        color: isLow ? 'var(--danger)' : 'white' 
                      }}>
                        {isLow ? <AlertTriangle size={14} /> : <ShieldCheck size={14} style={{ color: 'var(--success)' }} />}
                        {item.quantity} {item.unit}
                      </span>
                    </td>
                    <td style={{ color: 'var(--text-muted)' }}>{item.reorder_level} {item.unit}</td>
                    <td style={{ fontWeight: 600 }}>${item.unit_price.toFixed(2)}</td>
                    <td style={{ color: 'var(--text-muted)', fontSize: '0.82rem', maxWidth: '240px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {item.description || '-'}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button 
                          className="btn btn-secondary" 
                          style={{ padding: '6px 12px', fontSize: '0.78rem' }}
                          onClick={() => handleOpenStockAdjust(item)}
                        >
                          Stock ±
                        </button>
                        <button className="btn btn-secondary" style={{ padding: '6px' }} onClick={() => handleOpenEdit(item)}>
                          <Edit3 size={14} />
                        </button>
                        {isAdmin && (
                          <button className="btn btn-danger" style={{ padding: '6px', backgroundColor: 'var(--danger)' }} onClick={() => handleDelete(item.id)}>
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {items.length === 0 && (
                <tr>
                  <td colSpan="8" style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
                    No products found in warehousing logs.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Item Modal (Create/Edit) */}
      {showItemModal && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h2 style={{ fontSize: '1.25rem', color: 'white' }}>
                {modalType === 'add' ? 'Create Warehouse SKU' : 'Edit Catalog Details'}
              </h2>
              <button className="modal-close" onClick={() => setShowItemModal(false)}>Close</button>
            </div>

            {error && (
              <div className="badge badge-terminated" style={{ width: '100%', padding: '10px', borderRadius: '8px', display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '16px' }}>
                <AlertTriangle size={16} />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div className="input-row">
                <div className="form-group">
                  <label htmlFor="inv_name">Item Name</label>
                  <input 
                    id="inv_name"
                    name="name"
                    type="text" 
                    className="input-control" 
                    value={formData.name} 
                    onChange={handleChange}
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="inv_sku">SKU Code</label>
                  <input 
                    id="inv_sku"
                    name="sku"
                    type="text" 
                    className="input-control" 
                    value={formData.sku} 
                    onChange={handleChange}
                    required
                  />
                </div>
              </div>

              <div className="input-row">
                <div className="form-group">
                  <label htmlFor="inv_category">Category</label>
                  <select 
                    id="inv_category"
                    name="category" 
                    className="input-control" 
                    value={formData.category} 
                    onChange={handleChange}
                  >
                    <option value="Electronics">Electronics</option>
                    <option value="Furniture">Furniture</option>
                    <option value="Office Supplies">Office Supplies</option>
                    <option value="Software License">Software License</option>
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="inv_unit">Packaging Unit</label>
                  <input 
                    id="inv_unit"
                    name="unit"
                    type="text" 
                    className="input-control" 
                    placeholder="pcs, boxes, kg"
                    value={formData.unit} 
                    onChange={handleChange}
                  />
                </div>
              </div>

              <div className="input-row">
                {modalType === 'add' && (
                  <div className="form-group">
                    <label htmlFor="inv_qty">Starting Quantity</label>
                    <input 
                      id="inv_qty"
                      name="quantity"
                      type="number" 
                      className="input-control" 
                      value={formData.quantity} 
                      onChange={handleChange}
                    />
                  </div>
                )}

                <div className="form-group">
                  <label htmlFor="inv_reorder">Safety Reorder Limit</label>
                  <input 
                    id="inv_reorder"
                    name="reorder_level"
                    type="number" 
                    className="input-control" 
                    value={formData.reorder_level} 
                    onChange={handleChange}
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="inv_price">Retail Price ($)</label>
                  <input 
                    id="inv_price"
                    name="unit_price"
                    type="number" 
                    step="0.01"
                    className="input-control" 
                    value={formData.unit_price} 
                    onChange={handleChange}
                    required
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="inv_description">Product Description</label>
                <textarea 
                  id="inv_description"
                  name="description" 
                  rows="3" 
                  className="input-control" 
                  value={formData.description}
                  onChange={handleChange}
                />
              </div>

              <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', marginTop: '20px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowItemModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Save SKU</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Stock Adjust Modal */}
      {showStockModal && adjustingItem && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '420px' }}>
            <div className="modal-header">
              <h2 style={{ fontSize: '1.25rem', color: 'white' }}>Quick Stock Adjustment</h2>
              <button className="modal-close" onClick={() => setShowStockModal(false)}>Close</button>
            </div>

            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginBottom: '16px' }}>
              Modifying quantity logs for: <strong>{adjustingItem.name}</strong> (Current: {adjustingItem.quantity} {adjustingItem.unit})
            </p>

            {error && (
              <div className="badge badge-terminated" style={{ width: '100%', padding: '10px', borderRadius: '8px', display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '16px' }}>
                <AlertTriangle size={16} />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleStockAdjustSubmit}>
              <div className="form-group">
                <label htmlFor="stock_adjustment">Adjustment Value (Use negative numbers to deduct)</label>
                <input 
                  id="stock_adjustment"
                  type="number" 
                  className="input-control" 
                  placeholder="e.g. 10 or -5" 
                  value={stockAdjustment}
                  onChange={(e) => setStockAdjustment(e.target.value)}
                  required
                />
              </div>

              <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', marginTop: '20px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowStockModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Record Adjustment</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Inventory;
