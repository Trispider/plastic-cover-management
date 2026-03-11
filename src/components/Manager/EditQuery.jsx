// src/components/Manager/EditQuery.jsx
import React, { useState, useEffect } from 'react';
import { subscribeToProducts, resubmitSalesQuery } from '../../firebase/services';
import { useAuth } from '../../contexts/AuthContext';

const EditQuery = ({ query, onClose, onResubmitted }) => {
  const { currentUser } = useAuth();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

  const [formData, setFormData] = useState({
    partyName: query.partyName || '',
    customerPhone: query.customerPhone || '',
    location: query.location || '',
    items: [],
  });

  useEffect(() => {
    const handle = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handle);
    return () => window.removeEventListener('resize', handle);
  }, []);

  useEffect(() => {
    const unsub = subscribeToProducts(data => {
      setProducts(data);

      // Map existing items by brand__size key
      const existingMap = {};
      (query.items || []).forEach(item => {
        if ((parseFloat(item.bags) || 0) > 0)
          existingMap[`${item.brand}__${item.size}`] = item;
      });

      const allItems = [];
      data.forEach(brand => {
        brand.sizes.forEach(size => {
          const key = `${brand.shortName}__${size}`;
          const existing = existingMap[key];
          const wasInOriginal = !!existing;
          allItems.push({
            size,
            brand: brand.shortName,
            brandName: brand.brandName,
            bagWeight: existing ? String(existing.bagWeight ?? brand.defaultBagWeight) : String(brand.defaultBagWeight),
            bags: wasInOriginal ? String(existing.bags) : '',
            weight: wasInOriginal ? String(existing.weight) : '',
            // Carry old rate so SetAmount can use it — not shown to manager
            existingRate: wasInOriginal && existing.rate ? existing.rate : null,
            wasInOriginal,
          });
        });
      });

      setFormData(prev => ({ ...prev, items: allItems }));
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const handleItemChange = (index, field, value) => {
    setFormData(prev => {
      const newItems = [...prev.items];
      newItems[index] = { ...newItems[index], [field]: value };
      if (field === 'bags' || field === 'bagWeight') {
        const bags = parseFloat(newItems[index].bags) || 0;
        const bw   = parseFloat(newItems[index].bagWeight) || 0;
        newItems[index].weight = bags > 0 && bw > 0 ? (bags * bw).toString() : '';
      }
      return { ...prev, items: newItems };
    });
  };

  const handleSubmit = async e => {
    e.preventDefault();
    const filled = formData.items.filter(i => (parseFloat(i.bags) || 0) > 0);
    if (filled.length === 0) {
      alert('Please fill in at least one item with bags quantity.');
      return;
    }
    const totalBags   = filled.reduce((s, i) => s + (parseFloat(i.bags)   || 0), 0);
    const totalWeight = filled.reduce((s, i) => s + (parseFloat(i.weight) || 0), 0);

    setSubmitting(true);
    try {
      await resubmitSalesQuery(
        query.id,
        {
          partyName: formData.partyName,
          customerPhone: formData.customerPhone,
          location: formData.location,
          items: filled.map(i => ({
            size:      i.size,
            brand:     i.brand,
            brandName: i.brandName,
            bagWeight: parseFloat(i.bagWeight) || 0,
            bags:      parseFloat(i.bags)      || 0,
            weight:    parseFloat(i.weight)    || 0,
            // Pass carried rate for SetAmount — null means owner must set it
            rate:   i.wasInOriginal && i.existingRate ? i.existingRate : null,
            amount: null, // always cleared; recalculated in SetAmount
            isNew:  !i.wasInOriginal,
          })),
          totalBags,
          totalWeight,
        },
        currentUser.uid,
        currentUser.name || currentUser.displayName || 'Manager'
      );
      onResubmitted();
    } catch (err) {
      alert('Error resubmitting: ' + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // Group by brand for display
  const groupedItems = {};
  formData.items.forEach((item, idx) => {
    if (!groupedItems[item.brand])
      groupedItems[item.brand] = { brandName: item.brandName, brand: item.brand, items: [] };
    groupedItems[item.brand].items.push({ ...item, originalIndex: idx });
  });

  const totalBags   = formData.items.reduce((s, i) => s + (parseFloat(i.bags)   || 0), 0);
  const totalWeight = formData.items.reduce((s, i) => s + (parseFloat(i.weight) || 0), 0);

  if (loading) return (
    <div className="modal-overlay">
      <div className="modal" style={{ maxWidth: '1000px' }}>
        <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--gray-500)' }}>Loading products...</div>
      </div>
    </div>
  );

  const renderMobileCard = item => (
    <div key={item.originalIndex} style={{
      border: (parseFloat(item.bags) || 0) > 0 ? '1px solid var(--success-500)' : '1px solid var(--gray-200)',
      borderRadius: 'var(--radius-md)', padding: '0.75rem', marginBottom: '0.5rem',
      backgroundColor: (parseFloat(item.bags) || 0) > 0 ? 'var(--success-50)' : 'white',
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', alignItems: 'center' }}>
        <span style={{ fontWeight: '600', fontSize: '0.875rem' }}>{item.size}</span>
        <span style={{ fontSize: '0.8125rem', color: 'var(--gray-500)' }}>{item.brand}</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.5rem' }}>
        <div>
          <div style={{ fontSize: '0.6875rem', color: 'var(--gray-500)', marginBottom: '0.25rem' }}>Bag Wt</div>
          <input type="number" value={item.bagWeight}
            onChange={e => handleItemChange(item.originalIndex, 'bagWeight', e.target.value)}
            style={{ width: '100%', padding: '0.375rem', border: '1px solid var(--gray-300)', borderRadius: '4px', fontSize: '0.875rem', textAlign: 'center' }} />
        </div>
        <div>
          <div style={{ fontSize: '0.6875rem', color: 'var(--gray-500)', marginBottom: '0.25rem' }}>Bags *</div>
          <input type="number" value={item.bags} placeholder="0" min="0"
            onChange={e => handleItemChange(item.originalIndex, 'bags', e.target.value)}
            style={{ width: '100%', padding: '0.375rem', border: '2px solid var(--primary-300)', borderRadius: '4px', fontSize: '0.875rem', textAlign: 'center', fontWeight: '600', backgroundColor: 'var(--primary-50)' }} />
        </div>
        <div>
          <div style={{ fontSize: '0.6875rem', color: 'var(--gray-500)', marginBottom: '0.25rem' }}>Weight</div>
          <div style={{ padding: '0.375rem', fontSize: '0.875rem', textAlign: 'center', fontWeight: '600', color: (parseFloat(item.weight) || 0) > 0 ? 'var(--gray-900)' : 'var(--gray-400)' }}>
            {(parseFloat(item.weight) || 0) > 0 ? item.weight : '0'}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()} style={{
        maxWidth: isMobile ? '100%' : '1000px',
        maxHeight: isMobile ? '100vh' : '95vh',
        borderRadius: isMobile ? '16px 16px 0 0' : undefined,
        margin: isMobile ? 'auto 0 0 0' : undefined,
        width: '100%',
      }}>
        <div className="modal-header">
          <div style={{ width: '100%' }}>
            <div style={{ backgroundColor: 'var(--warning-50)', border: '1px solid var(--warning-300)', borderRadius: 'var(--radius-sm)', padding: '0.375rem 0.75rem', fontSize: '0.75rem', color: 'var(--warning-700)', marginBottom: '0.375rem', display: 'flex', alignItems: 'center', gap: '0.375rem' }}>
              ⚠️ <span>Editing resets this invoice to <strong>Pending</strong> for owner re-approval. Previous pricing will be cleared.</span>
            </div>
            <h2 className="modal-title" style={{ fontSize: isMobile ? '1rem' : '1.25rem', margin: 0 }}>
              {isMobile ? `Edit — ${query.invoiceNumber}` : `Edit & Resubmit — ${query.invoiceNumber}`}
            </h2>
          </div>
          <button className="modal-close" onClick={onClose} style={{ alignSelf: 'flex-start' }}>×</button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body" style={{ maxHeight: isMobile ? 'calc(100vh - 180px)' : 'calc(95vh - 220px)', overflowY: 'auto' }}>

            {/* Party Info */}
            <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">Party Name *</label>
                <input type="text" className="form-input" value={formData.partyName} required
                  onChange={e => setFormData(f => ({ ...f, partyName: e.target.value }))} placeholder="e.g., MANSOOR" />
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">Customer Phone *</label>
                <input type="tel" className="form-input" value={formData.customerPhone} required
                  onChange={e => setFormData(f => ({ ...f, customerPhone: e.target.value }))} placeholder="+91 98765 43210" />
              </div>
            </div>
            <div className="form-group" style={{ marginBottom: '1.5rem' }}>
              <label className="form-label">Location / Delivery Address *</label>
              <input type="text" className="form-input" value={formData.location} required
                onChange={e => setFormData(f => ({ ...f, location: e.target.value }))} placeholder="e.g., Kozhikode, Kerala" />
            </div>

            {/* Products grouped by brand */}
            {Object.entries(groupedItems).map(([brandKey, brandGroup]) => (
              <div key={brandKey} style={{ marginBottom: '1rem' }}>
                <div style={{ backgroundColor: 'var(--gray-100)', padding: '0.5rem 1rem', borderRadius: 'var(--radius-md) var(--radius-md) 0 0', border: '1px solid var(--gray-300)', borderBottom: isMobile ? '1px solid var(--gray-300)' : 'none', fontWeight: '700', fontSize: '0.875rem', color: 'var(--gray-800)', display: 'flex', justifyContent: 'space-between' }}>
                  <span>{brandGroup.brandName}</span>
                  <span style={{ color: 'var(--gray-500)', fontWeight: '500' }}>{brandGroup.brand}</span>
                </div>

                {isMobile ? (
                  <div style={{ padding: '0.5rem', border: '1px solid var(--gray-300)', borderTop: 'none', borderRadius: '0 0 var(--radius-md) var(--radius-md)' }}>
                    {brandGroup.items.map(item => renderMobileCard(item))}
                  </div>
                ) : (
                  <div style={{ overflowX: 'auto', border: '1px solid var(--gray-300)', borderRadius: '0 0 var(--radius-md) var(--radius-md)' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                      <thead style={{ backgroundColor: 'var(--gray-50)' }}>
                        <tr>
                          <th style={TH('left','28%')}>Size</th>
                          <th style={TH('left','17%')}>Brand</th>
                          <th style={TH('center','15%')}>Bag Wt</th>
                          <th style={TH('center','15%')}>Bags</th>
                          <th style={TH('center','15%')}>Weight (kg)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {brandGroup.items.map(item => (
                          <tr key={item.originalIndex} style={{ borderBottom: '1px solid var(--gray-200)', backgroundColor: (parseFloat(item.bags) || 0) > 0 ? 'var(--success-50)' : 'white' }}>
                            <td style={{ padding: '0.375rem 0.5rem', fontSize: '0.8125rem', fontWeight: '600' }}>{item.size}</td>
                            <td style={{ padding: '0.375rem 0.5rem', fontSize: '0.8125rem', color: 'var(--gray-600)' }}>{item.brand}</td>
                            <td style={{ padding: '0.375rem 0.5rem', textAlign: 'center' }}>
                              <input type="number" value={item.bagWeight}
                                onChange={e => handleItemChange(item.originalIndex, 'bagWeight', e.target.value)}
                                style={{ width: '60px', padding: '0.25rem', border: '1px solid var(--gray-300)', borderRadius: '4px', fontSize: '0.8125rem', textAlign: 'center' }} />
                            </td>
                            <td style={{ padding: '0.375rem 0.5rem', textAlign: 'center' }}>
                              <input type="number" value={item.bags} placeholder="0" min="0"
                                onChange={e => handleItemChange(item.originalIndex, 'bags', e.target.value)}
                                style={{ width: '60px', padding: '0.25rem', border: '2px solid var(--primary-300)', borderRadius: '4px', fontSize: '0.8125rem', textAlign: 'center', fontWeight: '600', backgroundColor: 'var(--primary-50)' }} />
                            </td>
                            <td style={{ padding: '0.375rem 0.5rem', textAlign: 'center', fontSize: '0.8125rem', fontWeight: '600', color: (parseFloat(item.weight) || 0) > 0 ? 'var(--gray-900)' : 'var(--gray-400)' }}>
                              {(parseFloat(item.weight) || 0) > 0 ? item.weight : '0'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ))}

            {/* Totals */}
            <div style={{ backgroundColor: 'var(--primary-50)', padding: '1rem', borderRadius: 'var(--radius-md)', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginTop: '1rem' }}>
              <div style={{ textAlign: 'center' }}>
                <span style={{ fontSize: '0.875rem', color: 'var(--gray-700)' }}>Total Bags: </span>
                <span style={{ fontSize: '1.25rem', fontWeight: '700', color: 'var(--gray-900)' }}>{totalBags}</span>
              </div>
              <div style={{ textAlign: 'center' }}>
                <span style={{ fontSize: '0.875rem', color: 'var(--gray-700)' }}>Total Weight: </span>
                <span style={{ fontSize: '1.25rem', fontWeight: '700', color: 'var(--gray-900)' }}>{totalWeight} kg</span>
              </div>
            </div>
          </div>

          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-warning" disabled={submitting}
              style={{ backgroundColor: 'var(--warning-500)', color: 'white', borderColor: 'var(--warning-500)' }}>
              {submitting ? 'Resubmitting...' : isMobile ? 'Resubmit' : 'Resubmit for Approval'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

const TH = (align, width) => ({ padding: '0.375rem 0.5rem', fontSize: '0.75rem', fontWeight: '600', textAlign: align, borderBottom: '1px solid var(--gray-300)', width });

export default EditQuery;