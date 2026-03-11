// src/components/Owner/PurchaseInvoice.jsx
import React, { useState, useEffect } from 'react';
import { subscribeToPurchases, addPurchase, deletePurchase } from '../../firebase/services';

const PurchaseInvoice = () => {
  const [purchases, setPurchases] = useState([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  const [form, setForm] = useState({ date: new Date().toISOString().split('T')[0], name: '', items: '', rate: '', qty: '', amount: '' });

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    const unsub = subscribeToPurchases((d) => { setPurchases(d); setLoading(false); });
    return () => unsub();
  }, []);

  const fmt = (amount) => `₹${(parseFloat(amount) || 0).toLocaleString('en-IN')}`;

  const handleChange = (e) => {
    const { name, value } = e.target;
    const f = { ...form, [name]: value };
    if (name === 'rate' || name === 'qty') {
      const r = parseFloat(f.rate) || 0, q = parseInt(f.qty) || 0;
      if (r > 0 && q > 0) f.amount = String(r * q);
    }
    setForm(f);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await addPurchase({ date: form.date, name: form.name, items: form.items, rate: parseFloat(form.rate) || 0, qty: parseInt(form.qty) || 0, amount: parseFloat(form.amount) || 0 });
      setForm({ date: new Date().toISOString().split('T')[0], name: '', items: '', rate: '', qty: '', amount: '' });
      setShowAddModal(false);
    } catch (e) { alert('Error: ' + e.message); }
  };

  const handleDelete = async (id) => { if (window.confirm('Delete?')) try { await deletePurchase(id); } catch (e) { alert(e.message); } };

  const totalQty = purchases.reduce((s, p) => s + (p.qty || 0), 0);
  const totalAmount = purchases.reduce((s, p) => s + (p.amount || 0), 0);

  if (loading) return <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--gray-500)' }}>Loading...</div>;

  const renderMobileCard = (p, idx) => {
    const rq = purchases.slice(0, idx + 1).reduce((s, x) => s + (x.qty || 0), 0);
    const ra = purchases.slice(0, idx + 1).reduce((s, x) => s + (x.amount || 0), 0);
    return (
      <div key={p.id} style={{ border: '1px solid var(--gray-200)', borderRadius: 'var(--radius-md)', padding: '0.875rem', marginBottom: '0.75rem', background: 'white' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.375rem' }}>
          <span style={{ fontWeight: '700', fontSize: '0.875rem' }}>{p.name}</span>
          <span style={{ fontSize: '0.75rem', color: 'var(--gray-500)' }}>{p.date}</span>
        </div>
        <div style={{ fontSize: '0.8125rem', color: 'var(--gray-600)', marginBottom: '0.5rem' }}>{p.items}</div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.375rem', fontSize: '0.8125rem', marginBottom: '0.5rem' }}>
          <div><span style={{ color: 'var(--gray-500)' }}>Rate: </span>₹{p.rate?.toLocaleString()}</div>
          <div><span style={{ color: 'var(--gray-500)' }}>Qty: </span>{p.qty}</div>
          <div><span style={{ color: 'var(--gray-500)' }}>Amount: </span><strong>{fmt(p.amount)}</strong></div>
          <div><span style={{ color: 'var(--gray-500)' }}>TL Qty: </span><strong>{rq}</strong></div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ fontSize: '0.8125rem' }}>
            <span style={{ color: 'var(--gray-500)' }}>TL Amt: </span>
            <strong style={{ color: 'var(--primary-700)' }}>{fmt(ra)}</strong>
          </div>
          <button className="btn btn-danger btn-sm" onClick={() => handleDelete(p.id)}>Delete</button>
        </div>
      </div>
    );
  };

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: isMobile ? '1rem' : '2rem', gap: '1rem', flexWrap: 'wrap' }}>
        <h1 style={{ fontSize: isMobile ? '1.375rem' : '1.875rem', fontWeight: '700', color: 'var(--gray-900)', margin: 0 }}>Purchase Invoice</h1>
        <button className="btn btn-primary" onClick={() => setShowAddModal(true)}>+ Add Purchase</button>
      </div>

      {/* Summary cards */}
      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr 1fr' : 'repeat(auto-fit, minmax(220px, 1fr))', gap: isMobile ? '0.75rem' : '1.5rem', marginBottom: isMobile ? '1rem' : '2rem' }}>
        <div style={{ background: 'white', borderRadius: 'var(--radius-lg)', padding: isMobile ? '1rem' : '1.5rem', border: '1px solid var(--gray-200)' }}>
          <div style={{ fontSize: '0.875rem', color: 'var(--gray-600)', marginBottom: '0.5rem' }}>Total Entries</div>
          <div style={{ fontSize: isMobile ? '1.5rem' : '2rem', fontWeight: '700' }}>{purchases.length}</div>
        </div>
        <div style={{ background: 'white', borderRadius: 'var(--radius-lg)', padding: isMobile ? '1rem' : '1.5rem', border: '1px solid var(--gray-200)' }}>
          <div style={{ fontSize: '0.875rem', color: 'var(--gray-600)', marginBottom: '0.5rem' }}>Total Quantity</div>
          <div style={{ fontSize: isMobile ? '1.5rem' : '2rem', fontWeight: '700' }}>{totalQty.toLocaleString('en-IN')} kg</div>
        </div>
        <div style={{ background: 'white', borderRadius: 'var(--radius-lg)', padding: isMobile ? '1rem' : '1.5rem', border: '1px solid var(--gray-200)', gridColumn: isMobile ? '1 / -1' : undefined }}>
          <div style={{ fontSize: '0.875rem', color: 'var(--gray-600)', marginBottom: '0.5rem' }}>Total Amount</div>
          <div style={{ fontSize: isMobile ? '1.375rem' : '1.75rem', fontWeight: '700', color: 'var(--primary-600)' }}>{fmt(totalAmount)}</div>
          <div style={{ fontSize: '0.8125rem', color: 'var(--gray-500)', marginTop: '0.25rem' }}>{totalQty.toLocaleString('en-IN')} kg</div>
        </div>
      </div>

      {/* History */}
      {isMobile ? (
        <div>
          <div style={{ fontWeight: '600', fontSize: '1rem', color: 'var(--gray-900)', marginBottom: '0.75rem' }}>Purchase History</div>
          {purchases.length === 0
            ? <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--gray-500)' }}>No purchases yet</div>
            : purchases.map((p, idx) => renderMobileCard(p, idx))}
        </div>
      ) : (
        <div className="card">
          <div className="card-header"><h3 className="card-title">Purchase History</h3></div>
          <div className="table-container">
            <table className="table">
              <thead>
                <tr>
                  <th>Date</th><th>Name</th><th>Items</th><th>Rate</th><th>Qty</th>
                  <th>Amount</th>
                  <th>TL Qty</th>
                  <th>TL Amt</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {purchases.length === 0 ? (
                  <tr><td colSpan="9" style={{ textAlign: 'center', padding: '3rem', color: 'var(--gray-500)' }}>No purchases yet</td></tr>
                ) : purchases.map((p, idx) => {
                  const rq = purchases.slice(0, idx + 1).reduce((s, x) => s + (x.qty || 0), 0);
                  const ra = purchases.slice(0, idx + 1).reduce((s, x) => s + (x.amount || 0), 0);
                  return (
                    <tr key={p.id}>
                      <td>{p.date}</td>
                      <td className="font-medium">{p.name}</td>
                      <td>{p.items}</td>
                      <td>₹{p.rate?.toLocaleString()}</td>
                      <td>{p.qty}</td>
                      <td style={{ fontWeight: '600' }}>{fmt(p.amount)}</td>
                      <td className="font-semibold">{rq}</td>
                      <td style={{ fontWeight: '600' }}>{fmt(ra)}</td>
                      <td><button className="btn btn-danger btn-sm" onClick={() => handleDelete(p.id)}>Delete</button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Modal */}
      {showAddModal && (
        <div className="modal-overlay" onClick={() => setShowAddModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{
            maxWidth: isMobile ? '100%' : '600px',
            borderRadius: isMobile ? '16px 16px 0 0' : undefined,
            margin: isMobile ? 'auto 0 0 0' : undefined,
            width: '100%'
          }}>
            <div className="modal-header">
              <h2 className="modal-title">Add Purchase</h2>
              <button className="modal-close" onClick={() => setShowAddModal(false)}>×</button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                <div className="form-group"><label className="form-label">Date *</label><input type="date" name="date" className="form-input" value={form.date} onChange={handleChange} required /></div>
                <div className="form-group"><label className="form-label">Supplier Name *</label><input type="text" name="name" className="form-input" value={form.name} onChange={handleChange} required /></div>
                <div className="form-group"><label className="form-label">Items *</label><input type="text" name="items" className="form-input" value={form.items} onChange={handleChange} required /></div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div className="form-group"><label className="form-label">Rate (₹) *</label><input type="number" name="rate" className="form-input" value={form.rate} onChange={handleChange} step="0.01" required /></div>
                  <div className="form-group"><label className="form-label">Quantity *</label><input type="number" name="qty" className="form-input" value={form.qty} onChange={handleChange} min="1" required /></div>
                </div>
                <div className="form-group">
                  <label className="form-label">Amount</label>
                  <input type="text" className="form-input" value={form.amount ? fmt(form.amount) : ''} readOnly
                    style={{ backgroundColor: 'var(--gray-50)', fontWeight: '600' }} />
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

export default PurchaseInvoice;