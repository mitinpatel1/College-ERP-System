import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { API_URL } from '../config';
import { Plus, Eye, Printer, Trash2, ShoppingBag, ShieldAlert, Award } from 'lucide-react';

const Purchases = () => {
  const { user, token } = useAuth();
  const [purchases, setPurchases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [activeOrder, setActiveOrder] = useState(null);

  // New Purchase State
  const [newOrder, setNewOrder] = useState({
    supplier_name: '',
    status: 'Pending',
    items: [] // array of { name, sku, qty, price, category }
  });

  const [activeItemRow, setActiveItemRow] = useState({
    name: '',
    sku: '',
    qty: '1',
    price: '10',
    category: 'Electronics'
  });

  const fetchPurchases = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/purchases`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setPurchases(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchPurchases();
    }
  }, [user, token]);

  const handleOrderChange = (e) => {
    const { name, value } = e.target;
    setNewOrder(prev => ({ ...prev, [name]: value }));
  };

  const handleItemRowChange = (e) => {
    const { name, value } = e.target;
    setActiveItemRow(prev => ({ ...prev, [name]: value }));
  };

  const addItemToOrder = () => {
    setError('');
    const { name, sku, qty, price, category } = activeItemRow;
    if (!name || !sku) {
      setError('Product name and SKU code are required.');
      return;
    }

    const quantity = parseInt(qty);
    const itemPrice = parseFloat(price);
    
    if (isNaN(quantity) || quantity <= 0 || isNaN(itemPrice) || itemPrice <= 0) {
      setError('Please input valid positive numbers for quantity and price.');
      return;
    }

    setNewOrder(prev => ({
      ...prev,
      items: [
        ...prev.items,
        {
          name,
          sku: sku.toUpperCase().trim(),
          qty: quantity,
          price: itemPrice,
          category
        }
      ]
    }));

    setActiveItemRow({
      name: '',
      sku: '',
      qty: '1',
      price: '10',
      category: 'Electronics'
    });
    setError('');
  };

  const removeItemFromOrder = (index) => {
    const updated = newOrder.items.filter((_, idx) => idx !== index);
    setNewOrder(prev => ({ ...prev, items: updated }));
  };

  const handleSubmitOrder = async (e) => {
    e.preventDefault();
    setError('');

    if (!newOrder.supplier_name) {
      setError('Supplier name is required.');
      return;
    }

    if (newOrder.items.length === 0) {
      setError('Please add at least one product row to this purchase order.');
      return;
    }

    try {
      const res = await fetch(`${API_URL}/purchases`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(newOrder)
      });
      const data = await res.json();

      if (res.ok) {
        setShowCreateModal(false);
        setNewOrder({
          supplier_name: '',
          status: 'Pending',
          items: []
        });
        fetchPurchases();
      } else {
        setError(data.error || 'Drafting purchase order failed.');
      }
    } catch (err) {
      console.error(err);
      setError('Server connection error.');
    }
  };

  const handleUpdateStatus = async (id, status) => {
    try {
      const res = await fetch(`${API_URL}/purchases/${id}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ status })
      });
      if (res.ok) {
        fetchPurchases();
        if (activeOrder && activeOrder.id === id) {
          setActiveOrder(prev => ({ ...prev, status }));
        }
      } else {
        const data = await res.json();
        alert(data.error || 'Failed to update order status.');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this purchase record permanently?')) return;
    try {
      const res = await fetch(`${API_URL}/purchases/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        setShowDetailModal(false);
        fetchPurchases();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const calculateTotal = (itemsList) => {
    return itemsList.reduce((acc, item) => acc + item.price * item.qty, 0);
  };

  if (loading && purchases.length === 0) {
    return (
      <div className="loader-container">
        <div className="loader"></div>
        <p>Loading purchase records...</p>
      </div>
    );
  }

  const isAdmin = user.role === 'Admin';

  return (
    <div>
      <div className="page-header">
        <div className="page-title">
          <h1>Purchases & Procurement</h1>
          <p>Draft purchase orders, register stock imports, and evaluate supplier expenditures.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowCreateModal(true)}>
          <Plus size={18} />
          <span>New Purchase Order</span>
        </button>
      </div>

      {/* Purchases Table */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="table-container" style={{ margin: 0, border: 'none' }}>
          <table>
            <thead>
              <tr>
                <th>Order Number</th>
                <th>Supplier Vendor</th>
                <th>Date Placed</th>
                <th>Total Value</th>
                <th>Status</th>
                <th>Item Rows</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {purchases.map(order => {
                const itemsList = JSON.parse(order.items);
                return (
                  <tr key={order.id}>
                    <td style={{ fontWeight: 700, fontFamily: 'monospace', fontSize: '0.88rem' }}>{order.order_number}</td>
                    <td style={{ fontWeight: 600 }}>{order.supplier_name}</td>
                    <td>{order.date}</td>
                    <td style={{ fontWeight: 700, color: 'white' }}>${order.total_amount.toFixed(2)}</td>
                    <td>
                      <span className={`badge badge-${order.status.toLowerCase()}`}>
                        {order.status}
                      </span>
                    </td>
                    <td>{itemsList.length} items</td>
                    <td>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button 
                          className="btn btn-secondary" 
                          style={{ padding: '6px' }}
                          onClick={() => {
                            setActiveOrder(order);
                            setShowDetailModal(true);
                          }}
                        >
                          <Eye size={14} />
                          <span>View Detail</span>
                        </button>
                        
                        {order.status === 'Pending' && (
                          <button 
                            className="btn btn-success" 
                            style={{ padding: '6px 12px', fontSize: '0.78rem' }}
                            onClick={() => handleUpdateStatus(order.id, 'Received')}
                          >
                            Mark Received
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {purchases.length === 0 && (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
                    No purchase orders compiled.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Order Modal */}
      {showCreateModal && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '750px' }}>
            <div className="modal-header">
              <h2 style={{ fontSize: '1.25rem', color: 'white' }}>Draft Purchase Order</h2>
              <button className="modal-close" onClick={() => setShowCreateModal(false)}>Close</button>
            </div>

            {error && (
              <div className="badge badge-terminated" style={{ width: '100%', padding: '10px', borderRadius: '8px', display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '16px' }}>
                <ShieldAlert size={16} />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmitOrder}>
              <div className="input-row">
                <div className="form-group">
                  <label htmlFor="po_supplier">Supplier Vendor Name</label>
                  <input 
                    id="po_supplier"
                    name="supplier_name"
                    type="text" 
                    className="input-control" 
                    placeholder="Global Distributors Ltd"
                    value={newOrder.supplier_name} 
                    onChange={handleOrderChange}
                    required
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="po_status">Status</label>
                  <select 
                    id="po_status"
                    name="status" 
                    className="input-control" 
                    value={newOrder.status} 
                    onChange={handleOrderChange}
                  >
                    <option value="Pending">Pending (Awaiting Delivery)</option>
                    <option value="Received">Received (Instantly adds items to stock)</option>
                  </select>
                </div>
              </div>

              {/* Add item row section */}
              <div className="card" style={{ padding: '16px', marginBottom: '16px', backgroundColor: 'rgba(255,255,255,0.01)' }}>
                <h4 style={{ color: 'white', marginBottom: '12px', fontSize: '0.92rem' }}>Procure New Product</h4>
                
                <div className="input-row" style={{ gap: '12px', marginBottom: '12px' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label htmlFor="po_item_name">Item Name</label>
                    <input 
                      id="po_item_name"
                      name="name" 
                      type="text" 
                      className="input-control" 
                      placeholder="e.g. Dell Monitor"
                      value={activeItemRow.name} 
                      onChange={handleItemRowChange}
                    />
                  </div>

                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label htmlFor="po_item_sku">SKU Code</label>
                    <input 
                      id="po_item_sku"
                      name="sku" 
                      type="text" 
                      className="input-control" 
                      placeholder="e.g. MON-DEL-27"
                      value={activeItemRow.sku} 
                      onChange={handleItemRowChange}
                    />
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
                  <div className="form-group" style={{ flex: 1, marginBottom: 0 }}>
                    <label htmlFor="po_item_cat">Category</label>
                    <select 
                      id="po_item_cat"
                      name="category" 
                      className="input-control" 
                      value={activeItemRow.category} 
                      onChange={handleItemRowChange}
                    >
                      <option value="Electronics">Electronics</option>
                      <option value="Furniture">Furniture</option>
                      <option value="Office Supplies">Office Supplies</option>
                    </select>
                  </div>

                  <div className="form-group" style={{ flex: 1, marginBottom: 0 }}>
                    <label htmlFor="po_item_qty">Qty</label>
                    <input 
                      id="po_item_qty"
                      name="qty"
                      type="number" 
                      className="input-control" 
                      value={activeItemRow.qty} 
                      onChange={handleItemRowChange}
                    />
                  </div>

                  <div className="form-group" style={{ flex: 1, marginBottom: 0 }}>
                    <label htmlFor="po_item_price">Unit Price ($)</label>
                    <input 
                      id="po_item_price"
                      name="price"
                      type="number" 
                      className="input-control" 
                      value={activeItemRow.price} 
                      onChange={handleItemRowChange}
                    />
                  </div>

                  <button type="button" className="btn btn-secondary" style={{ height: '44px' }} onClick={addItemToOrder}>
                    Add Item Row
                  </button>
                </div>
              </div>

              {/* Order Lines Table */}
              <div className="table-container" style={{ margin: '0 0 16px 0', border: '1px solid var(--border-color)' }}>
                <table style={{ fontSize: '0.85rem' }}>
                  <thead>
                    <tr>
                      <th>Product Name</th>
                      <th>SKU</th>
                      <th>Quantity</th>
                      <th>Cost Price</th>
                      <th>Subtotal</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {newOrder.items.map((item, idx) => (
                      <tr key={idx}>
                        <td style={{ fontWeight: 600 }}>{item.name}</td>
                        <td style={{ fontFamily: 'monospace' }}>{item.sku}</td>
                        <td>{item.qty}</td>
                        <td>${item.price.toFixed(2)}</td>
                        <td>${(item.price * item.qty).toFixed(2)}</td>
                        <td>
                          <button type="button" className="btn btn-danger" style={{ padding: '4px 8px' }} onClick={() => removeItemFromOrder(idx)}>
                            <Trash2 size={12} />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {newOrder.items.length === 0 && (
                      <tr>
                        <td colSpan="6" style={{ textAlign: 'center', color: 'var(--text-dark)' }}>No products compiled in purchase cart.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Order Total display */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', padding: '16px 0', borderTop: '1px solid var(--border-color)', fontSize: '1rem' }}>
                <span style={{ color: 'white' }}>
                  Grand Total Cost: <strong style={{ color: 'var(--primary)' }}>
                    ${calculateTotal(newOrder.items).toFixed(2)}
                  </strong>
                </span>
              </div>

              <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', marginTop: '10px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowCreateModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Create Order</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PO Detail View Modal */}
      {showDetailModal && activeOrder && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '650px', backgroundColor: 'white', color: '#1e293b', padding: '40px' }}>
            <div className="modal-header" style={{ borderColor: '#cbd5e1', paddingBottom: '20px', marginBottom: '20px' }}>
              <div style={{ color: '#1e293b' }}>
                <h2 style={{ fontSize: '1.4rem', fontWeight: 800 }}>ABESIT ERP</h2>
                <p style={{ fontSize: '0.78rem', color: '#64748b' }}>Ghaziabad Corporate Procurement Desk</p>
              </div>
              <button 
                className="modal-close" 
                style={{ color: '#64748b' }} 
                onClick={() => setShowDetailModal(false)}
              >
                Close
              </button>
            </div>

            {/* Print Sheet */}
            <div id="po-print-area">
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '2px solid #e2e8f0', paddingBottom: '16px', marginBottom: '20px' }}>
                <div>
                  <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#0f172a' }}>PURCHASE ORDER</h3>
                  <p style={{ fontSize: '0.85rem', color: '#475569', marginTop: '4px' }}>
                    Date Created: <strong>{activeOrder.date}</strong>
                  </p>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '0.78rem', color: '#64748b' }}>PO Reference</div>
                  <div style={{ fontSize: '0.92rem', fontWeight: 700, color: '#334155' }}>{activeOrder.order_number}</div>
                </div>
              </div>

              {/* Vendor Details */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '24px', fontSize: '0.85rem' }}>
                <div>
                  <div style={{ color: '#64748b', marginBottom: '2px' }}>Supplier Vendor:</div>
                  <strong style={{ color: '#1e293b' }}>{activeOrder.supplier_name}</strong>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ color: '#64748b', marginBottom: '2px' }}>Delivery Status:</div>
                  <span style={{ 
                    fontWeight: 700, 
                    color: activeOrder.status === 'Received' ? '#10b981' : activeOrder.status === 'Cancelled' ? '#ef4444' : '#f59e0b',
                    textTransform: 'uppercase'
                  }}>{activeOrder.status}</span>
                </div>
              </div>

              {/* Items List */}
              <table style={{ width: '100%', marginBottom: '24px' }}>
                <thead>
                  <tr>
                    <th style={{ backgroundColor: '#f8fafc', color: '#475569', borderBottom: '2px solid #cbd5e1', padding: '10px' }}>Item Name</th>
                    <th style={{ backgroundColor: '#f8fafc', color: '#475569', borderBottom: '2px solid #cbd5e1', padding: '10px' }}>SKU</th>
                    <th style={{ backgroundColor: '#f8fafc', color: '#475569', borderBottom: '2px solid #cbd5e1', padding: '10px', textAlign: 'center' }}>Qty</th>
                    <th style={{ backgroundColor: '#f8fafc', color: '#475569', borderBottom: '2px solid #cbd5e1', padding: '10px', textAlign: 'right' }}>Cost Price</th>
                    <th style={{ backgroundColor: '#f8fafc', color: '#475569', borderBottom: '2px solid #cbd5e1', padding: '10px', textAlign: 'right' }}>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {JSON.parse(activeOrder.items).map((item, idx) => (
                    <tr key={idx}>
                      <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', color: '#334155', fontWeight: 500 }}>{item.name}</td>
                      <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', color: '#475569', fontFamily: 'monospace', fontSize: '0.8rem' }}>{item.sku}</td>
                      <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', textAlign: 'center', color: '#334155' }}>{item.qty}</td>
                      <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', textAlign: 'right', color: '#64748b' }}>${item.price.toFixed(2)}</td>
                      <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', textAlign: 'right', color: '#334155', fontWeight: 600 }}>${(item.price * item.qty).toFixed(2)}</td>
                    </tr>
                  ))}
                  
                  <tr style={{ fontWeight: 700, fontSize: '1.05rem' }}>
                    <td colSpan="4" style={{ padding: '12px 10px', color: '#0f172a', borderTop: '2px solid #cbd5e1' }}>Total Purchase Cost</td>
                    <td style={{ padding: '12px 10px', textAlign: 'right', color: '#8b5cf6', borderTop: '2px solid #cbd5e1' }}>
                      ${activeOrder.total_amount.toFixed(2)}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div style={{ borderTop: '1px solid #cbd5e1', paddingTop: '16px', fontSize: '0.78rem', color: '#64748b', textAlign: 'center' }}>
                <p>Authorized Purchase Order - ABESIT Institutional procurement division.</p>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', marginTop: '30px' }}>
              {activeOrder.status === 'Pending' && (
                <button 
                  className="btn btn-success" 
                  onClick={() => handleUpdateStatus(activeOrder.id, 'Received')}
                >
                  Mark Received (Import Items)
                </button>
              )}
              {isAdmin && activeOrder.status === 'Pending' && (
                <button 
                  className="btn btn-danger" 
                  style={{ backgroundColor: 'var(--danger)' }}
                  onClick={() => handleDelete(activeOrder.id)}
                >
                  Delete PO
                </button>
              )}
              <button 
                className="btn btn-primary" 
                onClick={() => window.print()}
              >
                <Printer size={16} />
                <span>Print PO Sheet</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Purchases;
