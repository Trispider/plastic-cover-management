// src/components/Manager/CreateQuery.jsx
import React, { useState, useEffect } from 'react';
import { subscribeToProducts, createSalesQuery } from '../../firebase/services';
import { useAuth } from '../../contexts/AuthContext';

const CreateQuery = ({ onClose, onCreated }) => {
  const { currentUser } = useAuth();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

  const [formData, setFormData] = useState({
    partyName: '',
    customerPhone: '',
    location: '',
    items: []
  });

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeToProducts((data) => {
      setProducts(data);
      const allItems = [];
      data.forEach(brand => {
        brand.sizes.forEach(size => {
          allItems.push({
            size,
            brand: brand.shortName,
            brandName: brand.brandName,
            bagWeight: brand.defaultBagWeight,
            bags: '',
            weight: ''
          });
        });
      });
      setFormData(prev => ({ ...prev, items: allItems }));
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const handleItemChange = (index, field, value) => {
    const newItems = [...formData.items];
    newItems[index][field] = value;
    if (field === 'bags' || field === 'bagWeight') {
      const bags = parseFloat(newItems[index].bags) || 0;
      const bagWeight = parseFloat(newItems[index].bagWeight) || 0;
      newItems[index].weight = bags > 0 && bagWeight > 0 ? (bags * bagWeight).toString() : '';
    }
    setFormData({ ...formData, items: newItems });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const filledItems = formData.items.filter(item => parseFloat(item.bags) > 0);
    if (filledItems.length === 0) {
      alert('Please fill in at least one item with bags quantity.');
      return;
    }
    const totalBags = filledItems.reduce((sum, item) => sum + (parseFloat(item.bags) || 0), 0);
    const totalWeight = filledItems.reduce((sum, item) => sum + (parseFloat(item.weight) || 0), 0);
    setSubmitting(true);
    try {
      // invoiceNumber is NOT passed here — createSalesQuery assigns it atomically
      await createSalesQuery(
        {
          partyName: formData.partyName,
          customerPhone: formData.customerPhone,
          location: formData.location,
          items: formData.items.map(item => ({
            size: item.size,
            brand: item.brand,
            brandName: item.brandName,
            bagWeight: parseFloat(item.bagWeight) || 0,
            bags: parseFloat(item.bags) || 0,
            weight: parseFloat(item.weight) || 0
          })),
          totalBags,
          totalWeight
        },
        currentUser.uid,
        currentUser.name
      );
      onCreated();
    } catch (error) {
      alert('Error creating query: ' + error.message);
    } finally {
      setSubmitting(false);
    }
  };

  const groupedItems = {};
  formData.items.forEach((item, idx) => {
    if (!groupedItems[item.brand]) groupedItems[item.brand] = { brandName: item.brandName, brand: item.brand, items: [] };
    groupedItems[item.brand].items.push({ ...item, originalIndex: idx });
  });

  const totalBags = formData.items.reduce((sum, item) => sum + (parseFloat(item.bags) || 0), 0);
  const totalWeight = formData.items.reduce((sum, item) => sum + (parseFloat(item.weight) || 0), 0);

  if (loading) {
    return (
      <div className="modal-overlay">
        <div className="modal" style={{ maxWidth: '1000px' }}>
          <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--gray-500)' }}>Loading products...</div>
        </div>
      </div>
    );
  }

  const renderMobileItemCard = (item) => (
    <div key={item.originalIndex} style={{
      border: parseFloat(item.bags) > 0 ? '1px solid var(--success-500)' : '1px solid var(--gray-200)',
      borderRadius: 'var(--radius-md)',
      padding: '0.75rem',
      marginBottom: '0.5rem',
      backgroundColor: parseFloat(item.bags) > 0 ? 'var(--success-50)' : 'white'
    }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
        <span style={{ fontWeight: '600', fontSize: '0.875rem' }}>{item.size}</span>
        <span style={{ fontSize: '0.8125rem', color: 'var(--gray-500)' }}>{item.brand}</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.5rem' }}>
        <div>
          <div style={{ fontSize: '0.6875rem', color: 'var(--gray-500)', marginBottom: '0.25rem' }}>Bag Wt</div>
          <input
            type="number" value={item.bagWeight}
            onChange={(e) => handleItemChange(item.originalIndex, 'bagWeight', e.target.value)}
            style={{ width: '100%', padding: '0.375rem', border: '1px solid var(--gray-300)', borderRadius: '4px', fontSize: '0.875rem', textAlign: 'center' }}
          />
        </div>
        <div>
          <div style={{ fontSize: '0.6875rem', color: 'var(--gray-500)', marginBottom: '0.25rem' }}>Bags *</div>
          <input
            type="number" value={item.bags}
            onChange={(e) => handleItemChange(item.originalIndex, 'bags', e.target.value)}
            placeholder="0" min="0"
            style={{ width: '100%', padding: '0.375rem', border: '2px solid var(--primary-300)', borderRadius: '4px', fontSize: '0.875rem', textAlign: 'center', fontWeight: '600', backgroundColor: 'var(--primary-50)' }}
          />
        </div>
        <div>
          <div style={{ fontSize: '0.6875rem', color: 'var(--gray-500)', marginBottom: '0.25rem' }}>Weight</div>
          <div style={{ padding: '0.375rem', fontSize: '0.875rem', textAlign: 'center', fontWeight: '600', color: parseFloat(item.weight) > 0 ? 'var(--gray-900)' : 'var(--gray-400)' }}>
            {parseFloat(item.weight) > 0 ? item.weight : '0'}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: isMobile ? '100%' : '1000px',
          maxHeight: isMobile ? '100vh' : '95vh',
          borderRadius: isMobile ? '16px 16px 0 0' : undefined,
          margin: isMobile ? 'auto 0 0 0' : undefined,
          width: '100%'
        }}
      >
        <div className="modal-header">
          <h2 className="modal-title" style={{ fontSize: isMobile ? '1rem' : '1.25rem' }}>
            {isMobile ? 'New Sales Query' : 'Create Sales Query (Estimate)'}
          </h2>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body" style={{ maxHeight: isMobile ? 'calc(100vh - 160px)' : 'calc(95vh - 200px)', overflowY: 'auto' }}>

            {/* Party Info */}
            <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">Party Name *</label>
                <input
                  type="text" className="form-input" value={formData.partyName}
                  onChange={(e) => setFormData({ ...formData, partyName: e.target.value })}
                  placeholder="e.g., MANSOOR" required
                />
              </div>
              <div className="form-group" style={{ margin: 0 }}>
                <label className="form-label">Customer Phone *</label>
                <input
                  type="tel" className="form-input" value={formData.customerPhone}
                  onChange={(e) => setFormData({ ...formData, customerPhone: e.target.value })}
                  placeholder="+91 98765 43210" required
                />
              </div>
            </div>

            {/* Location */}
            <div className="form-group" style={{ marginBottom: '1.5rem' }}>
              <label className="form-label">Location / Delivery Address *</label>
              <input
                type="text" className="form-input" value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                placeholder="e.g., Kozhikode, Kerala" required
              />
            </div>

            {/* Products grouped by brand */}
            {Object.entries(groupedItems).map(([brandKey, brandGroup]) => (
              <div key={brandKey} style={{ marginBottom: '1rem' }}>
                <div style={{
                  backgroundColor: 'var(--gray-100)', padding: '0.5rem 1rem',
                  borderRadius: 'var(--radius-md) var(--radius-md) 0 0',
                  border: '1px solid var(--gray-300)',
                  borderBottom: isMobile ? '1px solid var(--gray-300)' : 'none',
                  fontWeight: '700', fontSize: '0.875rem', color: 'var(--gray-800)',
                  display: 'flex', justifyContent: 'space-between'
                }}>
                  <span>{brandGroup.brandName}</span>
                  <span style={{ color: 'var(--gray-500)', fontWeight: '500' }}>{brandGroup.brand}</span>
                </div>

                {isMobile ? (
                  <div style={{ padding: '0.5rem', border: '1px solid var(--gray-300)', borderTop: 'none', borderRadius: '0 0 var(--radius-md) var(--radius-md)' }}>
                    {brandGroup.items.map(item => renderMobileItemCard(item))}
                  </div>
                ) : (
                  <div style={{ overflowX: 'auto', border: '1px solid var(--gray-300)', borderRadius: '0 0 var(--radius-md) var(--radius-md)' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                      <thead style={{ backgroundColor: 'var(--gray-50)' }}>
                        <tr>
                          <th style={{ padding: '0.375rem 0.5rem', fontSize: '0.75rem', fontWeight: '600', textAlign: 'left', borderBottom: '1px solid var(--gray-300)', width: '25%' }}>Size</th>
                          <th style={{ padding: '0.375rem 0.5rem', fontSize: '0.75rem', fontWeight: '600', textAlign: 'left', borderBottom: '1px solid var(--gray-300)', width: '15%' }}>Brand</th>
                          <th style={{ padding: '0.375rem 0.5rem', fontSize: '0.75rem', fontWeight: '600', textAlign: 'center', borderBottom: '1px solid var(--gray-300)', width: '15%' }}>Bag Wt</th>
                          <th style={{ padding: '0.375rem 0.5rem', fontSize: '0.75rem', fontWeight: '600', textAlign: 'center', borderBottom: '1px solid var(--gray-300)', width: '15%' }}>Bags</th>
                          <th style={{ padding: '0.375rem 0.5rem', fontSize: '0.75rem', fontWeight: '600', textAlign: 'center', borderBottom: '1px solid var(--gray-300)', width: '15%' }}>Weight</th>
                          <th style={{ padding: '0.375rem 0.5rem', fontSize: '0.75rem', fontWeight: '600', textAlign: 'center', borderBottom: '1px solid var(--gray-300)', width: '15%', color: 'var(--gray-400)' }}>Rate</th>
                        </tr>
                      </thead>
                      <tbody>
                        {brandGroup.items.map((item) => (
                          <tr key={item.originalIndex} style={{ borderBottom: '1px solid var(--gray-200)', backgroundColor: parseFloat(item.bags) > 0 ? 'var(--success-50)' : 'white' }}>
                            <td style={{ padding: '0.375rem 0.5rem', fontSize: '0.8125rem' }}>{item.size}</td>
                            <td style={{ padding: '0.375rem 0.5rem', fontSize: '0.8125rem', color: 'var(--gray-600)' }}>{item.brand}</td>
                            <td style={{ padding: '0.375rem 0.5rem', textAlign: 'center' }}>
                              <input
                                type="number" value={item.bagWeight}
                                onChange={(e) => handleItemChange(item.originalIndex, 'bagWeight', e.target.value)}
                                style={{ width: '60px', padding: '0.25rem', border: '1px solid var(--gray-300)', borderRadius: '4px', fontSize: '0.8125rem', textAlign: 'center' }}
                              />
                            </td>
                            <td style={{ padding: '0.375rem 0.5rem', textAlign: 'center' }}>
                              <input
                                type="number" value={item.bags}
                                onChange={(e) => handleItemChange(item.originalIndex, 'bags', e.target.value)}
                                placeholder="0" min="0"
                                style={{ width: '60px', padding: '0.25rem', border: '2px solid var(--primary-300)', borderRadius: '4px', fontSize: '0.8125rem', textAlign: 'center', fontWeight: '600', backgroundColor: 'var(--primary-50)' }}
                              />
                            </td>
                            <td style={{ padding: '0.375rem 0.5rem', textAlign: 'center', fontSize: '0.8125rem', fontWeight: '600', color: parseFloat(item.weight) > 0 ? 'var(--gray-900)' : 'var(--gray-400)' }}>
                              {parseFloat(item.weight) > 0 ? item.weight : '0'}
                            </td>
                            <td style={{ padding: '0.375rem 0.5rem', textAlign: 'center', fontSize: '0.75rem', color: 'var(--gray-400)' }}>—</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ))}

            {/* Totals */}
            <div style={{
              backgroundColor: 'var(--primary-50)', padding: '1rem',
              borderRadius: 'var(--radius-md)',
              display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginTop: '1rem'
            }}>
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
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              {submitting ? 'Submitting...' : (isMobile ? 'Submit Query' : 'Submit Query to Owner')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CreateQuery;