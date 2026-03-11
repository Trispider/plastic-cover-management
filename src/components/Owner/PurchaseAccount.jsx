// src/components/Owner/PurchaseAccount.jsx
// Matches Image 1: PURCHASE A/C - DATE, NAME, ITEMS, RATE, QNTY, AMOUNT, TL QNTY, TL AMOUNT
import React, { useState, useEffect } from 'react';
import { subscribeToPurchases, addPurchase, deletePurchase } from '../../firebase/services';

const PurchaseAccount = () => {
  const [purchases, setPurchases] = useState([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [loading, setLoading] = useState(true);

  const [formData, setFormData] = useState({
    date: new Date().toISOString().split('T')[0],
    name: '',
    items: '',
    rate: '',
    qty: '',
    amount: ''
  });

  useEffect(() => {
    const unsubscribe = subscribeToPurchases((data) => {
      setPurchases(data);
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    const newFormData = { ...formData, [name]: value };

    // Auto-calculate amount
    if (name === 'rate' || name === 'qty') {
      const rate = parseFloat(newFormData.rate) || 0;
      const qty = parseInt(newFormData.qty) || 0;
      if (rate > 0 && qty > 0) {
        newFormData.amount = (rate * qty).toString();
      }
    }

    setFormData(newFormData);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await addPurchase({
        date: formData.date,
        name: formData.name,
        items: formData.items,
        rate: parseFloat(formData.rate) || 0,
        qty: parseInt(formData.qty) || 0,
        amount: parseFloat(formData.amount) || 0
      });
      setFormData({ date: new Date().toISOString().split('T')[0], name: '', items: '', rate: '', qty: '', amount: '' });
      setShowAddModal(false);
    } catch (error) {
      alert('Error: ' + error.message);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this purchase entry?')) return;
    try {
      await deletePurchase(id);
    } catch (error) {
      alert('Error: ' + error.message);
    }
  };

  const totalQty = purchases.reduce((sum, p) => sum + (p.qty || 0), 0);
  const totalAmount = purchases.reduce((sum, p) => sum + (p.amount || 0), 0);

  const styles = {
    header: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '2rem' },
    pageTitle: { fontSize: '1.875rem', fontWeight: '700', color: 'var(--gray-900)', margin: 0 },
    summaryCards: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.5rem', marginBottom: '2rem' },
    summaryCard: { background: 'white', borderRadius: 'var(--radius-lg)', padding: '1.5rem', border: '1px solid var(--gray-200)', boxShadow: 'var(--shadow-sm)' },
    summaryLabel: { fontSize: '0.875rem', color: 'var(--gray-600)', fontWeight: '500', marginBottom: '0.5rem' },
    summaryValue: { fontSize: '2rem', fontWeight: '700', color: 'var(--gray-900)' }
  };

  if (loading) return <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--gray-500)' }}>Loading...</div>;

  return (
    <div>
      <div style={styles.header}>
        <h1 style={styles.pageTitle}>Purchase A/C</h1>
        <button className="btn btn-primary" onClick={() => setShowAddModal(true)}>+ Add Purchase</button>
      </div>

      <div style={styles.summaryCards}>
        <div style={styles.summaryCard}>
          <div style={styles.summaryLabel}>Total Entries</div>
          <div style={styles.summaryValue}>{purchases.length}</div>
        </div>
        <div style={styles.summaryCard}>
          <div style={styles.summaryLabel}>Total Quantity</div>
          <div style={styles.summaryValue}>{totalQty.toLocaleString()}</div>
        </div>
        <div style={styles.summaryCard}>
          <div style={styles.summaryLabel}>Total Amount</div>
          <div style={{ ...styles.summaryValue, color: 'var(--primary-600)' }}>₹{totalAmount.toLocaleString()}</div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Purchase History</h3>
        </div>
        <div className="table-container">
          <table className="table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Name</th>
                <th>Items</th>
                <th>Rate (₹)</th>
                <th>Qty</th>
                <th>Amount (₹)</th>
                <th>TL Qty</th>
                <th>TL Amount</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {purchases.length === 0 ? (
                <tr>
                  <td colSpan="9" style={{ textAlign: 'center', padding: '3rem', color: 'var(--gray-500)' }}>
                    No purchase entries found
                  </td>
                </tr>
              ) : (
                purchases.map((purchase, idx) => {
                  const runningQty = purchases.slice(0, idx + 1).reduce((sum, p) => sum + (p.qty || 0), 0);
                  const runningAmount = purchases.slice(0, idx + 1).reduce((sum, p) => sum + (p.amount || 0), 0);
                  return (
                    <tr key={purchase.id}>
                      <td>{purchase.date}</td>
                      <td className="font-medium">{purchase.name}</td>
                      <td>{purchase.items}</td>
                      <td>₹{purchase.rate?.toLocaleString()}</td>
                      <td>{purchase.qty}</td>
                      <td className="font-semibold">₹{purchase.amount?.toLocaleString()}</td>
                      <td className="font-semibold">{runningQty}</td>
                      <td className="font-semibold">₹{runningAmount.toLocaleString()}</td>
                      <td>
                        <button className="btn btn-danger btn-sm" onClick={() => handleDelete(purchase.id)}>Delete</button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showAddModal && (
        <div className="modal-overlay" onClick={() => setShowAddModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">Add Purchase Entry</h2>
              <button className="modal-close" onClick={() => setShowAddModal(false)}>×</button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Date *</label>
                  <input type="date" name="date" className="form-input" value={formData.date} onChange={handleChange} required />
                </div>
                <div className="form-group">
                  <label className="form-label">Supplier/Party Name *</label>
                  <input type="text" name="name" className="form-input" value={formData.name} onChange={handleChange} placeholder="e.g., ABC Plastics Ltd" required />
                </div>
                <div className="form-group">
                  <label className="form-label">Items Description *</label>
                  <input type="text" name="items" className="form-input" value={formData.items} onChange={handleChange} placeholder="e.g., Raw Material - LD Bags" required />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div className="form-group">
                    <label className="form-label">Rate (₹) *</label>
                    <input type="number" name="rate" className="form-input" value={formData.rate} onChange={handleChange} placeholder="45" step="0.01" min="0" required />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Quantity *</label>
                    <input type="number" name="qty" className="form-input" value={formData.qty} onChange={handleChange} placeholder="100" min="1" required />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Amount (₹)</label>
                  <input type="number" name="amount" className="form-input" value={formData.amount} readOnly style={{ backgroundColor: 'var(--gray-50)', fontWeight: '600' }} />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setShowAddModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Add Purchase</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default PurchaseAccount;