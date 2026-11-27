import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { API_URL } from '../config';
import { Plus, Eye, Printer, Trash2, ShieldCheck, FileText, ChevronRight, AlertTriangle } from 'lucide-react';

const Sales = () => {
  const { user, token } = useAuth();
  const [sales, setSales] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [activeInvoice, setActiveInvoice] = useState(null);

  // New Invoice State
  const [newInvoice, setNewInvoice] = useState({
    customer_id: '',
    tax: '0',
    discount: '0',
    status: 'Unpaid',
    items: [] // array of { id, name, qty, price }
  });

  const [activeItemRow, setActiveItemRow] = useState({
    itemId: '',
    qty: '1'
  });

  const fetchSalesData = async () => {
    setLoading(true);
    try {
      const salesRes = await fetch(`${API_URL}/sales`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const custRes = await fetch(`${API_URL}/customers`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const invRes = await fetch(`${API_URL}/inventory`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (salesRes.ok && custRes.ok && invRes.ok) {
        const salesData = await salesRes.json();
        const custData = await custRes.json();
        const invData = await invRes.json();
        
        setSales(salesData);
        setCustomers(custData);
        setInventory(invData);

        if (custData.length > 0) {
          setNewInvoice(prev => ({ ...prev, customer_id: String(custData[0].id) }));
        }
        if (invData.length > 0) {
          setActiveItemRow({ itemId: String(invData[0].id), qty: '1' });
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchSalesData();
    }
  }, [user, token]);

  const handleInvoiceChange = (e) => {
    const { name, value } = e.target;
    setNewInvoice(prev => ({ ...prev, [name]: value }));
  };

  const handleItemRowChange = (e) => {
    const { name, value } = e.target;
    setActiveItemRow(prev => ({ ...prev, [name]: value }));
  };

  const addItemToInvoice = () => {
    setError('');
    const matchedProduct = inventory.find(i => i.id === parseInt(activeItemRow.itemId));
    if (!matchedProduct) return;

    const quantity = parseInt(activeItemRow.qty);
    if (isNaN(quantity) || quantity <= 0) {
      setError('Please input a valid quantity.');
      return;
    }

    if (matchedProduct.quantity < quantity) {
      setError(`Insufficient stock for '${matchedProduct.name}'. Available: ${matchedProduct.quantity}`);
      return;
    }

    // Check if item already added, if so increment quantity
    const existingIndex = newInvoice.items.findIndex(item => item.id === matchedProduct.id);
    let updatedItems = [...newInvoice.items];

    if (existingIndex > -1) {
      const combinedQty = updatedItems[existingIndex].qty + quantity;
      if (matchedProduct.quantity < combinedQty) {
        setError(`Insufficient stock. Total requested would be ${combinedQty}, but only ${matchedProduct.quantity} available.`);
        return;
      }
      updatedItems[existingIndex].qty = combinedQty;
    } else {
      updatedItems.push({
        id: matchedProduct.id,
        name: matchedProduct.name,
        qty: quantity,
        price: matchedProduct.unit_price
      });
    }

    setNewInvoice(prev => ({ ...prev, items: updatedItems }));
    setError('');
  };

  const removeItemFromInvoice = (index) => {
    const updated = newInvoice.items.filter((_, idx) => idx !== index);
    setNewInvoice(prev => ({ ...prev, items: updated }));
  };

  const handleSubmitInvoice = async (e) => {
    e.preventDefault();
    setError('');

    if (newInvoice.items.length === 0) {
      setError('You must add at least one item to the invoice.');
      return;
    }

    try {
      const res = await fetch(`${API_URL}/sales`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(newInvoice)
      });
      const data = await res.json();

      if (res.ok) {
        setShowCreateModal(false);
        setNewInvoice({
          customer_id: customers.length > 0 ? String(customers[0].id) : '',
          tax: '0',
          discount: '0',
          status: 'Unpaid',
          items: []
        });
        fetchSalesData();
      } else {
        setError(data.error || 'Submitting sales invoice failed.');
      }
    } catch (err) {
      console.error(err);
      setError('Server connection error.');
    }
  };

  const handleUpdateStatus = async (id, status) => {
    try {
      const res = await fetch(`${API_URL}/sales/${id}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ status })
      });
      if (res.ok) {
        fetchSalesData();
        // If details modal is open, update activeInvoice status
        if (activeInvoice && activeInvoice.id === id) {
          setActiveInvoice(prev => ({ ...prev, status }));
        }
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this invoice permanently?')) return;
    try {
      const res = await fetch(`${API_URL}/sales/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        setShowDetailModal(false);
        fetchSalesData();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const calculateSubtotal = (itemsList) => {
    return itemsList.reduce((acc, item) => acc + item.price * item.qty, 0);
  };

  if (loading && sales.length === 0) {
    return (
      <div className="loader-container">
        <div className="loader"></div>
        <p>Loading invoice records...</p>
      </div>
    );
  }

  const isAdmin = user.role === 'Admin';

  return (
    <div>
      <div className="page-header">
        <div className="page-title">
          <h1>Sales & Client Invoices</h1>
          <p>Generate transaction receipts, track payments due, and record client accounts.</p>
        </div>
        <button className="btn btn-primary" onClick={() => setShowCreateModal(true)}>
          <Plus size={18} />
          <span>New Sales Invoice</span>
        </button>
      </div>

      {/* Invoice Grid */}
      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="table-container" style={{ margin: 0, border: 'none' }}>
          <table>
            <thead>
              <tr>
                <th>Invoice No</th>
                <th>Client Customer</th>
                <th>Date Issued</th>
                <th>Total Value</th>
                <th>Payment Status</th>
                <th>Item Count</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {sales.map(inv => {
                const itemsList = JSON.parse(inv.items);
                return (
                  <tr key={inv.id}>
                    <td style={{ fontWeight: 700, fontFamily: 'monospace', fontSize: '0.88rem' }}>{inv.invoice_number}</td>
                    <td style={{ fontWeight: 600 }}>{inv.customer_name || 'Walk-in Client'}</td>
                    <td>{inv.date}</td>
                    <td style={{ fontWeight: 700, color: 'white' }}>${inv.total_amount.toFixed(2)}</td>
                    <td>
                      <span className={`badge badge-${inv.status.toLowerCase()}`}>
                        {inv.status}
                      </span>
                    </td>
                    <td>{itemsList.length} items</td>
                    <td>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button 
                          className="btn btn-secondary" 
                          style={{ padding: '6px' }}
                          onClick={() => {
                            setActiveInvoice(inv);
                            setShowDetailModal(true);
                          }}
                        >
                          <Eye size={14} />
                          <span>View Detail</span>
                        </button>
                        {inv.status !== 'Paid' && (
                          <button 
                            className="btn btn-success" 
                            style={{ padding: '6px 12px', fontSize: '0.78rem' }}
                            onClick={() => handleUpdateStatus(inv.id, 'Paid')}
                          >
                            Mark Paid
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {sales.length === 0 && (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)' }}>
                    No sales logs found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Invoice Modal */}
      {showCreateModal && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '750px' }}>
            <div className="modal-header">
              <h2 style={{ fontSize: '1.25rem', color: 'white' }}>Draft Sales Invoice</h2>
              <button className="modal-close" onClick={() => setShowCreateModal(false)}>Close</button>
            </div>

            {error && (
              <div className="badge badge-terminated" style={{ width: '100%', padding: '10px', borderRadius: '8px', display: 'flex', gap: '8px', alignItems: 'center', marginBottom: '16px' }}>
                <AlertTriangle size={16} />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmitInvoice}>
              <div className="input-row">
                <div className="form-group">
                  <label htmlFor="inv_customer">Select Client Customer</label>
                  <select 
                    id="inv_customer"
                    name="customer_id" 
                    className="input-control" 
                    value={newInvoice.customer_id} 
                    onChange={handleInvoiceChange}
                  >
                    {customers.map(c => (
                      <option key={c.id} value={c.id}>{c.name} ({c.company || 'Individual'})</option>
                    ))}
                    <option value="">No Client (Walk-in)</option>
                  </select>
                </div>

                <div className="form-group">
                  <label htmlFor="inv_status">Status</label>
                  <select 
                    id="inv_status"
                    name="status" 
                    className="input-control" 
                    value={newInvoice.status} 
                    onChange={handleInvoiceChange}
                  >
                    <option value="Unpaid">Unpaid</option>
                    <option value="Paid">Paid (Immediately deducts stock)</option>
                  </select>
                </div>
              </div>

              {/* Add item section */}
              <div className="card" style={{ padding: '16px', marginBottom: '16px', backgroundColor: 'rgba(255,255,255,0.01)' }}>
                <h4 style={{ color: 'white', marginBottom: '12px', fontSize: '0.92rem' }}>Add Product Line Item</h4>
                <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
                  <div className="form-group" style={{ flex: 2, marginBottom: 0 }}>
                    <label htmlFor="active_item_id">Product</label>
                    <select 
                      id="active_item_id"
                      name="itemId" 
                      className="input-control" 
                      value={activeItemRow.itemId} 
                      onChange={handleItemRowChange}
                    >
                      {inventory.map(i => (
                        <option key={i.id} value={i.id}>{i.name} (SKU: {i.sku} | In stock: {i.quantity} {i.unit})</option>
                      ))}
                    </select>
                  </div>

                  <div className="form-group" style={{ flex: 1, marginBottom: 0 }}>
                    <label htmlFor="active_item_qty">Qty</label>
                    <input 
                      id="active_item_qty"
                      name="qty"
                      type="number" 
                      className="input-control" 
                      value={activeItemRow.qty} 
                      onChange={handleItemRowChange}
                    />
                  </div>

                  <button type="button" className="btn btn-secondary" style={{ height: '44px' }} onClick={addItemToInvoice}>
                    Add Line
                  </button>
                </div>
              </div>

              {/* Invoice Lines Table */}
              <div className="table-container" style={{ margin: '0 0 16px 0', border: '1px solid var(--border-color)' }}>
                <table style={{ fontSize: '0.85rem' }}>
                  <thead>
                    <tr>
                      <th>Product Name</th>
                      <th>Quantity</th>
                      <th>Unit Price</th>
                      <th>Subtotal</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {newInvoice.items.map((item, idx) => (
                      <tr key={idx}>
                        <td style={{ fontWeight: 600 }}>{item.name}</td>
                        <td>{item.qty}</td>
                        <td>${item.price.toFixed(2)}</td>
                        <td>${(item.price * item.qty).toFixed(2)}</td>
                        <td>
                          <button type="button" className="btn btn-danger" style={{ padding: '4px 8px' }} onClick={() => removeItemFromInvoice(idx)}>
                            <Trash2 size={12} />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {newInvoice.items.length === 0 && (
                      <tr>
                        <td colSpan="5" style={{ textAlign: 'center', color: 'var(--text-dark)' }}>No products added.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Financial Adjustments Row */}
              <div className="input-row">
                <div className="form-group">
                  <label htmlFor="inv_tax">Tax ($)</label>
                  <input 
                    id="inv_tax"
                    name="tax" 
                    type="number" 
                    className="input-control" 
                    value={newInvoice.tax} 
                    onChange={handleInvoiceChange}
                  />
                </div>

                <div className="form-group">
                  <label htmlFor="inv_discount">Discount ($)</label>
                  <input 
                    id="inv_discount"
                    name="discount" 
                    type="number" 
                    className="input-control" 
                    value={newInvoice.discount} 
                    onChange={handleInvoiceChange}
                  />
                </div>
              </div>

              {/* Invoice Total Calculation display */}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '20px', padding: '16px 0', borderTop: '1px solid var(--border-color)', fontSize: '0.95rem' }}>
                <span style={{ color: 'var(--text-muted)' }}>
                  Subtotal: <strong>${calculateSubtotal(newInvoice.items).toFixed(2)}</strong>
                </span>
                <span style={{ color: 'white', fontSize: '1.05rem' }}>
                  Net Total: <strong style={{ color: 'var(--primary)' }}>
                    ${Math.max(0, calculateSubtotal(newInvoice.items) + parseFloat(newInvoice.tax || 0) - parseFloat(newInvoice.discount || 0)).toFixed(2)}
                  </strong>
                </span>
              </div>

              <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', marginTop: '10px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowCreateModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Create Invoice</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail View & Printable Invoice Modal */}
      {showDetailModal && activeInvoice && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '650px', backgroundColor: 'white', color: '#1e293b', padding: '40px' }}>
            <div className="modal-header" style={{ borderColor: '#cbd5e1', paddingBottom: '20px', marginBottom: '20px' }}>
              <div style={{ color: '#1e293b' }}>
                <h2 style={{ fontSize: '1.4rem', fontWeight: 800 }}>ABESIT ERP PORTAL</h2>
                <p style={{ fontSize: '0.78rem', color: '#64748b' }}>Ghaziabad Corporate Sales Desk</p>
              </div>
              <button 
                className="modal-close" 
                style={{ color: '#64748b' }} 
                onClick={() => setShowDetailModal(false)}
              >
                Close
              </button>
            </div>

            {/* Printable Area */}
            <div id="invoice-print-area">
              <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '2px solid #e2e8f0', paddingBottom: '16px', marginBottom: '20px' }}>
                <div>
                  <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#0f172a' }}>INVOICE RECEIPT</h3>
                  <p style={{ fontSize: '0.85rem', color: '#475569', marginTop: '4px' }}>
                    Date Issued: <strong>{activeInvoice.date}</strong>
                  </p>
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '0.78rem', color: '#64748b' }}>Invoice Reference</div>
                  <div style={{ fontSize: '0.92rem', fontWeight: 700, color: '#334155' }}>{activeInvoice.invoice_number}</div>
                </div>
              </div>

              {/* Client specifications */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px', marginBottom: '24px', fontSize: '0.85rem' }}>
                <div>
                  <div style={{ color: '#64748b', marginBottom: '2px' }}>Billed To Client:</div>
                  <strong style={{ color: '#1e293b' }}>{activeInvoice.customer_name || 'Walk-in Client'}</strong>
                  {activeInvoice.customer_company && (
                    <div style={{ color: '#475569', marginTop: '2px' }}>{activeInvoice.customer_company}</div>
                  )}
                </div>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ color: '#64748b', marginBottom: '2px' }}>Payment Status:</div>
                  <span style={{ 
                    fontWeight: 700, 
                    color: activeInvoice.status === 'Paid' ? '#10b981' : '#dc2626',
                    textTransform: 'uppercase'
                  }}>{activeInvoice.status}</span>
                </div>
              </div>

              {/* Lines Table */}
              <table style={{ width: '100%', marginBottom: '24px' }}>
                <thead>
                  <tr>
                    <th style={{ backgroundColor: '#f8fafc', color: '#475569', borderBottom: '2px solid #cbd5e1', padding: '10px' }}>Product Details</th>
                    <th style={{ backgroundColor: '#f8fafc', color: '#475569', borderBottom: '2px solid #cbd5e1', padding: '10px', textAlign: 'center' }}>Qty</th>
                    <th style={{ backgroundColor: '#f8fafc', color: '#475569', borderBottom: '2px solid #cbd5e1', padding: '10px', textAlign: 'right' }}>Unit Price</th>
                    <th style={{ backgroundColor: '#f8fafc', color: '#475569', borderBottom: '2px solid #cbd5e1', padding: '10px', textAlign: 'right' }}>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {JSON.parse(activeInvoice.items).map((item, idx) => (
                    <tr key={idx}>
                      <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', color: '#334155', fontWeight: 500 }}>{item.name}</td>
                      <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', textAlign: 'center', color: '#334155' }}>{item.qty}</td>
                      <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', textAlign: 'right', color: '#64748b' }}>${item.price.toFixed(2)}</td>
                      <td style={{ padding: '10px', borderBottom: '1px solid #e2e8f0', textAlign: 'right', color: '#334155', fontWeight: 600 }}>${(item.price * item.qty).toFixed(2)}</td>
                    </tr>
                  ))}
                  
                  {/* Financial breakdowns */}
                  <tr>
                    <td colSpan="3" style={{ padding: '8px 10px', textAlign: 'right', color: '#64748b', fontSize: '0.82rem' }}>Subtotal</td>
                    <td style={{ padding: '8px 10px', textAlign: 'right', color: '#334155', fontSize: '0.85rem' }}>
                      ${calculateSubtotal(JSON.parse(activeInvoice.items)).toFixed(2)}
                    </td>
                  </tr>
                  <tr>
                    <td colSpan="3" style={{ padding: '6px 10px', textAlign: 'right', color: '#64748b', fontSize: '0.82rem' }}>Sales Tax (+)</td>
                    <td style={{ padding: '6px 10px', textAlign: 'right', color: '#334155', fontSize: '0.85rem' }}>+${activeInvoice.tax.toFixed(2)}</td>
                  </tr>
                  <tr>
                    <td colSpan="3" style={{ padding: '6px 10px', textAlign: 'right', color: '#64748b', fontSize: '0.82rem' }}>Discount Deducted (-)</td>
                    <td style={{ padding: '6px 10px', textAlign: 'right', color: '#dc2626', fontSize: '0.85rem' }}>-${activeInvoice.discount.toFixed(2)}</td>
                  </tr>
                  <tr style={{ fontWeight: 700, fontSize: '1.05rem' }}>
                    <td colSpan="3" style={{ padding: '12px 10px', color: '#0f172a', borderTop: '2px solid #cbd5e1' }}>Grand Total Due</td>
                    <td style={{ padding: '12px 10px', textAlign: 'right', color: '#6366f1', borderTop: '2px solid #cbd5e1' }}>
                      ${activeInvoice.total_amount.toFixed(2)}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div style={{ display: 'flex', justifyContent: 'center', borderTop: '1px solid #cbd5e1', paddingTop: '16px', fontSize: '0.8rem', color: '#64748b' }}>
                <p>Thank you for doing business with ABESIT.</p>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '12px', justifyContent: 'flex-end', marginTop: '30px' }}>
              {activeInvoice.status !== 'Paid' && (
                <button 
                  className="btn btn-success" 
                  onClick={() => handleUpdateStatus(activeInvoice.id, 'Paid')}
                >
                  Mark Paid
                </button>
              )}
              {isAdmin && (
                <button 
                  className="btn btn-danger" 
                  style={{ backgroundColor: 'var(--danger)' }}
                  onClick={() => handleDelete(activeInvoice.id)}
                >
                  Delete Invoice
                </button>
              )}
              <button 
                className="btn btn-primary" 
                onClick={() => window.print()}
              >
                <Printer size={16} />
                <span>Print Invoice</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Sales;
