// src/components/Owner/SetAmount.jsx
// FIXED:
// - Items that came from the original invoice and already have a rate (isNew: false, rate set)
//   are shown as READ-ONLY with their carried rate — owner doesn't need to re-enter
// - Only items tagged isNew: true (newly added by manager during edit) need rate input
// - If ALL items are existing (no new items), owner just confirms/adjusts as before
// - autoFilledCount and default rate logic still works for new items

import React, { useState, useEffect } from 'react';
import { updateSalesQueryPricing } from '../../firebase/services';

const getDefaultRate = (products, brand, size) => {
  if (!products?.length) return '';
  const product = products.find(p => p.brandName === brand || p.shortName === brand);
  if (!product?.defaultRates) return '';
  const rate = product.defaultRates[size];
  return rate != null ? String(rate) : '';
};

const SetAmount = ({ query, onClose, products = [] }) => {
  const [items, setItems] = useState(() =>
    query.items.filter(i => i.bags > 0).map(i => {
      // If item has a carried rate (existed in original invoice, rate not null)
      const hasCarriedRate = !i.isNew && i.rate != null && i.rate > 0;

      if (hasCarriedRate) {
        const weight = parseFloat(i.weight) || 0;
        const amount = (i.rate * weight).toFixed(2);
        return {
          ...i,
          rate: String(i.rate),
          amount,
          _carried: true,      // lock this row — owner doesn't re-enter
          _wasAutoFilled: false,
        };
      }

      // New item — try default rate
      const defaultRate = getDefaultRate(products, i.brand, i.size);
      const rate = defaultRate;
      const weight = parseFloat(i.weight) || 0;
      const rateNum = parseFloat(rate) || 0;
      const amount = rateNum > 0 && weight > 0 ? (rateNum * weight).toFixed(2) : '';
      return {
        ...i,
        rate,
        amount,
        _carried: false,
        _wasAutoFilled: !!defaultRate,
      };
    })
  );

  const [saving, setSaving] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [isTablet, setIsTablet] = useState(false);

  useEffect(() => {
    const handle = () => {
      const w = window.innerWidth;
      setIsMobile(w < 640);
      setIsTablet(w >= 640 && w < 1024);
    };
    handle();
    window.addEventListener('resize', handle);
    return () => window.removeEventListener('resize', handle);
  }, []);

  const fmt = amount => {
    const num = parseFloat(amount) || 0;
    return num > 0 ? `₹${num.toLocaleString('en-IN')}` : '';
  };

  const handleChange = (idx, val) => {
    // Don't allow editing carried items
    if (items[idx]._carried) return;
    const next = [...items];
    next[idx] = { ...next[idx], rate: val, _wasAutoFilled: false };
    const rate = parseFloat(val) || 0;
    const weight = parseFloat(next[idx].weight) || 0;
    next[idx].amount = rate > 0 && weight > 0 ? (rate * weight).toFixed(2) : '';
    setItems(next);
  };

  const handleResetRate = idx => {
    if (items[idx]._carried) return;
    const item = items[idx];
    const defaultRate = getDefaultRate(products, item.brand, item.size);
    if (defaultRate) handleChange(idx, defaultRate);
  };

  const handleSubmit = async e => {
    e.preventDefault();
    // Validate all non-carried items have a rate
    const missingRate = items.find(i => !i._carried && !(parseFloat(i.rate) > 0));
    if (missingRate) {
      alert(`Please set a rate for: ${missingRate.size} (${missingRate.brand})`);
      return;
    }

    setSaving(true);
    try {
      const total = items.reduce((s, i) => s + (parseFloat(i.amount) || 0), 0);
      const allItems = query.items.map(orig => {
        const priced = items.find(i => i.size === orig.size && i.brand === orig.brand);
        if (priced) {
          const { _carried, _wasAutoFilled, ...clean } = priced;
          return clean;
        }
        return orig;
      });
      await updateSalesQueryPricing(query.id, {
        items: allItems,
        totalAmount: parseFloat(total.toFixed(2)),
      });
      onClose();
    } catch (e) { alert('Error: ' + e.message); }
    finally { setSaving(false); }
  };

  const newItems      = items.filter(i => !i._carried);
  const carriedItems  = items.filter(i => i._carried);
  const autoFilledCount = newItems.filter(i => i._wasAutoFilled).length;
  const total         = items.reduce((s, i) => s + (parseFloat(i.amount) || 0), 0);
  const cs = { padding: '0.5rem', border: '1px solid var(--gray-300)' };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()} style={{
        maxWidth: isMobile ? '100%' : '95vw',
        maxHeight: isMobile ? '100vh' : '90vh',
        borderRadius: isMobile ? '16px 16px 0 0' : '8px',
        margin: isMobile ? 'auto 0 0 0' : 'auto',
        width: isMobile ? '100%' : 'auto',
        padding: isMobile ? '0' : '1.5rem',
        overflowY: 'auto',
        WebkitOverflowScrolling: 'touch',
      }}>
        <div className="modal-header">
          <h2 className="modal-title" style={{ fontSize: isMobile ? '1rem' : isTablet ? '1.125rem' : '1.25rem', wordBreak: 'break-word' }}>
            Set Pricing — {query.invoiceNumber}
          </h2>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {/* Query summary */}
            <div style={{ backgroundColor: 'var(--gray-50)', padding: isMobile ? '0.75rem' : '0.875rem', borderRadius: '8px', marginBottom: '1rem', display: 'grid', gridTemplateColumns: isMobile ? '1fr' : '1fr 1fr', gap: isMobile ? '0.375rem' : '0.5rem', fontSize: isMobile ? '0.8125rem' : '0.875rem' }}>
              <div><span style={{ color: 'var(--gray-600)' }}>Party:</span> <strong>{query.partyName}</strong></div>
              <div><span style={{ color: 'var(--gray-600)' }}>Manager:</span> <strong>{query.managerName}</strong></div>
              <div><span style={{ color: 'var(--gray-600)' }}>Bags:</span> <strong>{query.totalBags}</strong></div>
              <div><span style={{ color: 'var(--gray-600)' }}>Phone:</span> <strong>{query.customerPhone}</strong></div>
              {query.location && (
                <div style={{ gridColumn: isMobile ? 'auto' : 'span 2' }}>
                  <span style={{ color: 'var(--gray-600)' }}>Location:</span> <strong>{query.location}</strong>
                </div>
              )}
            </div>

            {/* Info banners */}
            {carriedItems.length > 0 && newItems.length > 0 && (
              <div style={{ background: '#f0fdf4', border: '1px solid #86efac', borderRadius: '8px', padding: isMobile ? '0.5rem' : '0.75rem', marginBottom: '1rem', fontSize: isMobile ? '0.75rem' : '0.8125rem', color: '#166534', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                ✅ <span><strong>{carriedItems.length} existing item{carriedItems.length > 1 ? 's' : ''}</strong> carry their previous rate. Only set price for the <strong>{newItems.length} new item{newItems.length > 1 ? 's' : ''}</strong> below.</span>
              </div>
            )}
            {carriedItems.length > 0 && newItems.length === 0 && (
              <div style={{ background: '#f0fdf4', border: '1px solid #86efac', borderRadius: '8px', padding: isMobile ? '0.5rem' : '0.75rem', marginBottom: '1rem', fontSize: isMobile ? '0.75rem' : '0.8125rem', color: '#166534', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                ✅ All items carry their previous rates. You can approve directly or adjust any rate below.
              </div>
            )}
            {autoFilledCount > 0 && (
              <div style={{ background: 'var(--primary-50)', border: '1px solid var(--primary-200)', borderRadius: '8px', padding: isMobile ? '0.5rem' : '0.75rem', marginBottom: '1rem', fontSize: isMobile ? '0.75rem' : '0.8125rem', color: 'var(--primary-700)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                ⚡ <strong>{autoFilledCount} new rate{autoFilledCount > 1 ? 's' : ''}</strong> auto-filled from product defaults. Review before approving.
              </div>
            )}

            {isMobile ? (
              /* ── Mobile cards ── */
              <div>
                {items.map((item, idx) => {
                  const defaultRate = getDefaultRate(products, item.brand, item.size);
                  const isModified = !item._carried && defaultRate && item.rate && item.rate !== defaultRate && !item._wasAutoFilled;
                  return (
                    <div key={idx} style={{
                      border: `1px solid ${item._carried ? '#86efac' : item._wasAutoFilled ? 'var(--primary-200)' : 'var(--gray-200)'}`,
                      borderRadius: '8px', padding: '0.75rem', marginBottom: '0.75rem',
                      background: item._carried ? '#f0fdf4' : item._wasAutoFilled ? 'var(--primary-50)' : 'white',
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem', gap: '0.5rem', alignItems: 'flex-start' }}>
                        <span style={{ fontWeight: '600', fontSize: '0.875rem' }}>{item.size}</span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.375rem', justifyContent: 'flex-end' }}>
                          <span style={{ fontSize: '0.75rem', color: 'var(--gray-500)' }}>{item.brand}</span>
                          {item._carried && (
                            <span style={{ fontSize: '0.65rem', background: '#bbf7d0', color: '#166534', padding: '0.125rem 0.375rem', borderRadius: '999px', whiteSpace: 'nowrap' }}>carried</span>
                          )}
                          {!item._carried && item._wasAutoFilled && (
                            <span style={{ fontSize: '0.65rem', background: 'var(--primary-200)', color: 'var(--primary-800)', padding: '0.125rem 0.375rem', borderRadius: '999px', whiteSpace: 'nowrap' }}>auto</span>
                          )}
                          {!item._carried && !item._wasAutoFilled && item.isNew && (
                            <span style={{ fontSize: '0.65rem', background: '#fef9c3', color: '#a16207', padding: '0.125rem 0.375rem', borderRadius: '999px', whiteSpace: 'nowrap' }}>new</span>
                          )}
                        </div>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.5rem', fontSize: '0.75rem', marginBottom: '0.5rem' }}>
                        <div><span style={{ color: 'var(--gray-500)' }}>Bags: </span><strong>{item.bags}</strong></div>
                        <div><span style={{ color: 'var(--gray-500)' }}>Weight: </span><strong>{item.weight} kg</strong></div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: isModified ? '0.375rem' : '0' }}>
                        <label style={{ fontSize: '0.75rem', color: 'var(--gray-600)', whiteSpace: 'nowrap' }}>Rate (₹/kg):</label>
                        {item._carried ? (
                          <div style={{ flex: 1, padding: '0.5rem', background: '#f0fdf4', border: '1px solid #86efac', borderRadius: '4px', fontSize: '0.9375rem', fontWeight: '700', color: '#166534', textAlign: 'right' }}>
                            ₹{item.rate}
                          </div>
                        ) : (
                          <input type="number" value={item.rate}
                            onChange={e => handleChange(idx, e.target.value)}
                            placeholder="0.00" step="0.01" min="0" required
                            style={{ flex: 1, padding: '0.5rem', border: `2px solid ${item._wasAutoFilled ? 'var(--primary-400)' : 'var(--primary-300)'}`, borderRadius: '4px', fontSize: '0.9375rem', fontWeight: '600', backgroundColor: 'white', textAlign: 'right' }} />
                        )}
                        {item.amount && (
                          <div style={{ fontWeight: '700', color: 'var(--primary-700)', fontSize: '0.875rem', whiteSpace: 'nowrap' }}>
                            {fmt(item.amount)}
                          </div>
                        )}
                      </div>
                      {isModified && defaultRate && (
                        <div style={{ marginTop: '0.375rem', fontSize: '0.7rem', color: 'var(--gray-400)' }}>
                          Default ₹{defaultRate} ·
                          <button type="button" onClick={() => handleResetRate(idx)}
                            style={{ marginLeft: '0.25rem', background: 'none', border: 'none', color: 'var(--primary-600)', cursor: 'pointer', fontSize: '0.7rem', padding: 0, textDecoration: 'underline' }}>
                            reset
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
                <div style={{ background: 'var(--primary-50)', borderRadius: '8px', padding: '0.875rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: '700', marginTop: '1rem', gap: '0.5rem' }}>
                  <span style={{ fontSize: '1rem' }}>TOTAL</span>
                  <span style={{ color: 'var(--primary-700)', fontSize: '1.25rem' }}>
                    {total > 0 ? `₹${total.toLocaleString('en-IN')}` : '—'}
                  </span>
                </div>
              </div>
            ) : (
              /* ── Desktop table ── */
              <div style={{ overflowX: 'auto', border: '1px solid var(--gray-200)', borderRadius: '8px', WebkitOverflowScrolling: 'touch' }}>
                <table style={{ width: '100%', fontSize: isTablet ? '0.8125rem' : '0.875rem', borderCollapse: 'collapse' }}>
                  <thead style={{ backgroundColor: 'var(--gray-50)' }}>
                    <tr>
                      <th style={{ ...cs, textAlign: 'left', minWidth: '80px' }}>Size</th>
                      <th style={{ ...cs, textAlign: 'left', minWidth: '80px' }}>Brand</th>
                      <th style={{ ...cs, textAlign: 'right', minWidth: '70px' }}>Bags</th>
                      <th style={{ ...cs, textAlign: 'right', minWidth: '90px' }}>Weight (kg)</th>
                      <th style={{ ...cs, textAlign: 'right', minWidth: '130px' }}>Rate (₹/kg) *</th>
                      <th style={{ ...cs, textAlign: 'right', minWidth: '100px' }}>Amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item, idx) => {
                      const defaultRate = getDefaultRate(products, item.brand, item.size);
                      const isModified = !item._carried && defaultRate && item.rate && item.rate !== defaultRate && !item._wasAutoFilled;
                      return (
                        <tr key={idx} style={{ backgroundColor: item._carried ? '#f0fdf4' : item._wasAutoFilled ? 'var(--primary-50)' : undefined }}>
                          <td style={cs}>{item.size}</td>
                          <td style={cs}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.375rem' }}>
                              {item.brand}
                              {item._carried && (
                                <span style={{ fontSize: '0.65rem', background: '#bbf7d0', color: '#166534', padding: '0.125rem 0.375rem', borderRadius: '999px' }}>carried</span>
                              )}
                              {!item._carried && item._wasAutoFilled && (
                                <span style={{ fontSize: '0.65rem', background: 'var(--primary-200)', color: 'var(--primary-800)', padding: '0.125rem 0.375rem', borderRadius: '999px' }}>auto</span>
                              )}
                              {!item._carried && !item._wasAutoFilled && item.isNew && (
                                <span style={{ fontSize: '0.65rem', background: '#fef9c3', color: '#a16207', padding: '0.125rem 0.375rem', borderRadius: '999px' }}>new</span>
                              )}
                            </div>
                          </td>
                          <td style={{ ...cs, textAlign: 'right' }}>{item.bags}</td>
                          <td style={{ ...cs, textAlign: 'right' }}>{item.weight}</td>
                          <td style={cs}>
                            {item._carried ? (
                              /* Existing item — show rate as read-only, green */
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '0.5rem' }}>
                                <span style={{ fontWeight: '700', color: '#166534', fontSize: '0.9375rem' }}>₹{item.rate}</span>
                                <span style={{ fontSize: '0.7rem', color: '#166534' }}>/kg</span>
                              </div>
                            ) : (
                              <>
                                <input type="number" value={item.rate}
                                  onChange={e => handleChange(idx, e.target.value)}
                                  placeholder="0.00" step="0.01" min="0" required
                                  style={{ width: '100%', padding: '0.375rem', border: `1px solid ${item._wasAutoFilled ? 'var(--primary-300)' : 'var(--gray-300)'}`, borderRadius: '4px', textAlign: 'right', backgroundColor: 'white', fontSize: '0.875rem' }} />
                                {isModified && defaultRate && (
                                  <div style={{ fontSize: '0.7rem', color: 'var(--gray-400)', marginTop: '0.125rem', textAlign: 'right' }}>
                                    default ₹{defaultRate} ·
                                    <button type="button" onClick={() => handleResetRate(idx)}
                                      style={{ marginLeft: '0.2rem', background: 'none', border: 'none', color: 'var(--primary-500)', cursor: 'pointer', fontSize: '0.7rem', padding: 0, textDecoration: 'underline' }}>
                                      reset
                                    </button>
                                  </div>
                                )}
                              </>
                            )}
                          </td>
                          <td style={{ ...cs, textAlign: 'right', fontWeight: '600' }}>
                            {item.amount ? fmt(item.amount) : '—'}
                          </td>
                        </tr>
                      );
                    })}
                    <tr style={{ backgroundColor: 'var(--primary-50)', fontWeight: '700' }}>
                      <td colSpan="5" style={{ ...cs, textAlign: 'right', fontSize: isTablet ? '0.8125rem' : '1rem' }}>TOTAL</td>
                      <td style={{ ...cs, textAlign: 'right', color: 'var(--primary-700)', fontSize: isTablet ? '1rem' : '1.125rem' }}>
                        {total > 0 ? `₹${total.toLocaleString('en-IN')}` : '—'}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="modal-footer" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Approve & Set Amount'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default SetAmount;