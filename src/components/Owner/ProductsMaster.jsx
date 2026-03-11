// src/components/Owner/ProductsMaster.jsx
import React, { useState, useEffect } from 'react';
import { subscribeToProducts, addProduct, updateProduct, deleteProduct } from '../../firebase/services';

const DEFAULT_BRANDS = [
  { name: 'LD BAGS', shortName: 'LD', sizes: ['G-1/4','G-1/2','G-1','G-2','G-3','G-5','G-10','G-15','G-20','G-25'], defaultBagWeight: 25 },
  { name: 'ULTRA', shortName: 'ULTRA', sizes: ['G-1/4','G-1/2','G-1','G-2','G-3','G-5','G-10','8*8','12*12','15*15','18*18','7*9','8*12','10*16'], defaultBagWeight: 25 },
  { name: 'BLUE CHIP', shortName: 'BC', sizes: ['G-1/4','G-1/2','G-1','G-2','G-3','G-5','G-10','G-15'], defaultBagWeight: 25 },
  { name: 'MAX', shortName: 'MAX', sizes: ['10/14/1 KG','13/16/1 KG','16/20/1 KG','17/23/1 KG'], defaultBagWeight: 30 },
  { name: 'MAX ULT', shortName: 'MAX ULT', sizes: ['8/11/1 KG','9/12/1KG','10/14/1 KG','13/16/1 KG','16/20/1 KG','17/23/1 KG','20/26/1 KG','24/30/1 KG'], defaultBagWeight: 30 },
  { name: 'CAR', shortName: 'CAR', sizes: ['8/11/1 KG','9/12/1KG','10/14/1 KG','13/16/1 KG','16/20/1 KG'], defaultBagWeight: 30 },
  { name: 'SOUTH', shortName: 'SOUTH', sizes: ['10/14/1KG','13/16/1 KG','16/20/1 KG'], defaultBagWeight: 30 },
  { name: 'SEECO', shortName: 'SEECO', sizes: ['9/12/1KG','10/14/1 KG','13/16/1 KG','16/20/1 KG','17/23/1 KG','20/26/1 KG','24/30/1 KG'], defaultBagWeight: 30 },
  { name: 'CAR BLACK', shortName: 'CAR B', sizes: ['10/14/1 KG','13/16/1 KG','16/20/1 KG'], defaultBagWeight: 30 },
  { name: 'BAJAJ', shortName: 'BAJAJ', sizes: ['9/12/1KG','10/14/1 KG','13/16/1 KG','16/20/1 KG','17/23/1 KG','20/26/1 KG','24/30/1 KG'], defaultBagWeight: 25.5 },
  { name: 'NEXT', shortName: 'NEXT', sizes: ['G-1/4','G-1/2','G-1','G-2','G-3','G-5','G-10','G-15','G-20'], defaultBagWeight: 25 },
  { name: 'MARK', shortName: 'MARK', sizes: ['8/11/1 KG','9/12/1KG','10/14/1 KG','13/16/1 KG','16/20/1 KG','17/23/1 KG','20/26/1 KG','24/30/1 KG'], defaultBagWeight: 25 },
  { name: 'BAMBOO', shortName: 'BAMBOO', sizes: ['16/20/1 KG','17/23/KG','20/26/1 KG'], defaultBagWeight: 30 },
  { name: 'ZOOM', shortName: 'ZOOM', sizes: ['10/14/750','13/16/750','16/20/750'], defaultBagWeight: 25.5 },
  { name: 'VPACK (800)', shortName: '800', sizes: ['10/14/800','13/16/800','16/20/800'], defaultBagWeight: 24 },
  { name: 'STAR', shortName: 'STAR', sizes: ['8*11/40','10/14/110','13/16/190','16/20/300'], defaultBagWeight: 22 },
  { name: 'BOOST', shortName: 'BOOST', sizes: ['10/14/100','13/16/150','16/20/270'], defaultBagWeight: 25 },
  { name: 'BOSS', shortName: 'BOSS', sizes: ['10/14/100','13/16/150','16/20/270'], defaultBagWeight: 25 },
];

/**
 * Parses a sizes string that may contain inline rates.
 * Input:  "G-1/4:200, G-1/2:300, G-1:150, G-2, G-3"
 * Output: { sizes: ['G-1/4','G-1/2','G-1','G-2','G-3'], defaultRates: {'G-1/4':200,'G-1/2':300,'G-1':150} }
 */
export const parseSizesWithRates = (str) => {
  const sizes = [];
  const defaultRates = {};
  if (!str || !str.trim()) return { sizes, defaultRates };
  str.split(',').forEach(part => {
    const trimmed = part.trim();
    if (!trimmed) return;
    const colonIdx = trimmed.lastIndexOf(':');
    if (colonIdx !== -1) {
      const size = trimmed.substring(0, colonIdx).trim();
      const rate = parseFloat(trimmed.substring(colonIdx + 1).trim());
      if (size) {
        sizes.push(size);
        if (!isNaN(rate) && rate > 0) defaultRates[size] = rate;
      }
    } else {
      sizes.push(trimmed);
    }
  });
  return { sizes, defaultRates };
};

/**
 * Converts sizes array + defaultRates back to the editable string.
 * e.g. "G-1/4:200, G-1/2:300, G-1, G-2"
 */
const sizesToEditString = (sizes = [], defaultRates = {}) =>
  sizes.map(s => (defaultRates[s] != null ? `${s}:${defaultRates[s]}` : s)).join(', ');

const ProductsMaster = ({ isOwner = false }) => {
  const [products, setProducts] = useState([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [initializing, setInitializing] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

  const [formData, setFormData] = useState({
    brandName: '', shortName: '', sizes: '', defaultBagWeight: '25', brandOrder: 0
  });

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    const unsub = subscribeToProducts((data) => { setProducts(data); setLoading(false); });
    return () => unsub();
  }, []);

  const handleInitialize = async () => {
    if (!window.confirm('Load all 18 default product brands?')) return;
    setInitializing(true);
    try {
      for (let i = 0; i < DEFAULT_BRANDS.length; i++) {
        await addProduct({ ...DEFAULT_BRANDS[i], brandOrder: i + 1, defaultRates: {} });
      }
    } catch (e) { alert('Error: ' + e.message); }
    finally { setInitializing(false); }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const { sizes, defaultRates } = parseSizesWithRates(formData.sizes);
      const data = {
        brandName: formData.brandName,
        shortName: formData.shortName,
        sizes,
        defaultRates,
        defaultBagWeight: parseFloat(formData.defaultBagWeight) || 25,
        brandOrder: parseInt(formData.brandOrder) || products.length + 1,
      };
      if (editingProduct) await updateProduct(editingProduct.id, data);
      else await addProduct(data);
      resetForm();
    } catch (e) { alert('Error: ' + e.message); }
  };

  const handleEdit = (p) => {
    setEditingProduct(p);
    setFormData({
      brandName: p.brandName,
      shortName: p.shortName,
      sizes: sizesToEditString(p.sizes, p.defaultRates || {}),
      defaultBagWeight: String(p.defaultBagWeight),
      brandOrder: p.brandOrder || 0,
    });
    setShowAddModal(true);
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Delete this product brand?')) return;
    try { await deleteProduct(id); } catch (e) { alert('Error: ' + e.message); }
  };

  const resetForm = () => {
    setFormData({ brandName: '', shortName: '', sizes: '', defaultBagWeight: '25', brandOrder: 0 });
    setEditingProduct(null);
    setShowAddModal(false);
  };

  // Live parse for preview
  const { sizes: previewSizes, defaultRates: previewRates } = parseSizesWithRates(formData.sizes);

  if (loading) return <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--gray-500)' }}>Loading products...</div>;

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: isMobile ? '1rem' : '2rem', flexWrap: 'wrap', gap: '1rem' }}>
        <h1 style={{ fontSize: isMobile ? '1.375rem' : '1.875rem', fontWeight: '700', color: 'var(--gray-900)', margin: 0 }}>Products Master</h1>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          {isOwner && products.length === 0 && (
            <button className="btn btn-secondary" onClick={handleInitialize} disabled={initializing}>
              {initializing ? 'Loading...' : '⚡ Load Defaults'}
            </button>
          )}
          {isOwner && <button className="btn btn-primary" onClick={() => setShowAddModal(true)}>+ Add Brand</button>}
        </div>
      </div>

      {/* Mobile: card list */}
      {isMobile ? (
        <div>
          <div style={{ fontSize: '0.875rem', color: 'var(--gray-600)', marginBottom: '0.75rem', fontWeight: '500' }}>
            Product Brands & Sizes ({products.length})
          </div>
          {products.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--gray-500)', background: 'white', borderRadius: 'var(--radius-md)', border: '1px solid var(--gray-200)' }}>
              No products found. {isOwner ? 'Click "Load Defaults" to initialize.' : 'Contact admin to add products.'}
            </div>
          ) : products.map((p, idx) => (
            <div key={p.id} style={{ background: 'white', borderRadius: 'var(--radius-md)', border: '1px solid var(--gray-200)', padding: '0.875rem', marginBottom: '0.75rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.375rem' }}>
                <div>
                  <span style={{ fontWeight: '700', fontSize: '0.9375rem' }}>{p.brandName}</span>
                  <span className="badge badge-completed" style={{ marginLeft: '0.5rem' }}>{p.shortName}</span>
                </div>
                <span style={{ fontSize: '0.75rem', color: 'var(--gray-500)' }}>#{p.brandOrder || idx + 1} · {p.defaultBagWeight}kg</span>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.25rem', marginBottom: isOwner ? '0.625rem' : 0 }}>
                {p.sizes.slice(0, 5).map((s, i) => {
                  const rate = p.defaultRates?.[s];
                  return (
                    <span key={i} style={{
                      padding: '0.125rem 0.5rem',
                      backgroundColor: rate ? 'var(--primary-50)' : 'var(--gray-100)',
                      border: rate ? '1px solid var(--primary-200)' : '1px solid transparent',
                      borderRadius: '4px', fontSize: '0.75rem',
                      color: rate ? 'var(--primary-700)' : 'var(--gray-700)'
                    }}>
                      {s}{rate ? ` ₹${rate}` : ''}
                    </span>
                  );
                })}
                {p.sizes.length > 5 && <span style={{ padding: '0.125rem 0.5rem', backgroundColor: 'var(--primary-50)', borderRadius: '4px', fontSize: '0.75rem', color: 'var(--primary-700)' }}>+{p.sizes.length - 5} more</span>}
              </div>
              {isOwner && (
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button className="btn btn-secondary btn-sm" onClick={() => handleEdit(p)}>Edit</button>
                  <button className="btn btn-danger btn-sm" onClick={() => handleDelete(p.id)}>Delete</button>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="card">
          <div className="card-header"><h3 className="card-title">Product Brands & Sizes ({products.length})</h3></div>
          <div className="table-container">
            <table className="table">
              <thead>
                <tr><th>#</th><th>Brand Name</th><th>Short Name</th><th>Bag Wt (kg)</th><th>Sizes</th>{isOwner && <th>Actions</th>}</tr>
              </thead>
              <tbody>
                {products.length === 0 ? (
                  <tr><td colSpan={isOwner ? 6 : 5} style={{ textAlign: 'center', padding: '3rem', color: 'var(--gray-500)' }}>
                    No products found. {isOwner ? 'Click "Load Defaults" to initialize.' : 'Contact admin to add products.'}
                  </td></tr>
                ) : products.map((p, idx) => (
                  <tr key={p.id}>
                    <td>{p.brandOrder || idx + 1}</td>
                    <td className="font-semibold">{p.brandName}</td>
                    <td><span className="badge badge-completed">{p.shortName}</span></td>
                    <td>{p.defaultBagWeight}</td>
                    <td>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.25rem' }}>
                        {p.sizes.slice(0, 4).map((s, i) => {
                          const rate = p.defaultRates?.[s];
                          return (
                            <span key={i} style={{
                              padding: '0.125rem 0.5rem',
                              backgroundColor: rate ? 'var(--primary-50)' : 'var(--gray-100)',
                              border: rate ? '1px solid var(--primary-200)' : '1px solid transparent',
                              borderRadius: '4px', fontSize: '0.75rem',
                              color: rate ? 'var(--primary-700)' : 'var(--gray-700)'
                            }}>
                              {s}{rate ? ` ₹${rate}` : ''}
                            </span>
                          );
                        })}
                        {p.sizes.length > 4 && <span style={{ padding: '0.125rem 0.5rem', backgroundColor: 'var(--primary-50)', borderRadius: '4px', fontSize: '0.75rem', color: 'var(--primary-700)' }}>+{p.sizes.length - 4} more</span>}
                      </div>
                    </td>
                    {isOwner && (
                      <td>
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          <button className="btn btn-secondary btn-sm" onClick={() => handleEdit(p)}>Edit</button>
                          <button className="btn btn-danger btn-sm" onClick={() => handleDelete(p.id)}>Delete</button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add/Edit Modal */}
      {showAddModal && (
        <div className="modal-overlay" onClick={resetForm}>
          <div className="modal" onClick={(e) => e.stopPropagation()} style={{
            borderRadius: isMobile ? '16px 16px 0 0' : undefined,
            margin: isMobile ? 'auto 0 0 0' : undefined,
            width: '100%', maxWidth: isMobile ? '100%' : '600px'
          }}>
            <div className="modal-header">
              <h2 className="modal-title">{editingProduct ? 'Edit Brand' : 'Add New Brand'}</h2>
              <button className="modal-close" onClick={resetForm}>×</button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                <div className="form-group">
                  <label className="form-label">Brand Name *</label>
                  <input type="text" className="form-input" value={formData.brandName} onChange={(e) => setFormData({ ...formData, brandName: e.target.value })} placeholder="e.g., LD BAGS" required />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div className="form-group">
                    <label className="form-label">Short Name *</label>
                    <input type="text" className="form-input" value={formData.shortName} onChange={(e) => setFormData({ ...formData, shortName: e.target.value })} placeholder="e.g., LD" required />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Bag Weight (kg)</label>
                    <input type="number" className="form-input" value={formData.defaultBagWeight} onChange={(e) => setFormData({ ...formData, defaultBagWeight: e.target.value })} step="0.5" />
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label">Sizes *</label>
                  {/* Format hint */}
                  <div style={{ fontSize: '0.75rem', color: 'var(--gray-500)', marginBottom: '0.375rem', fontFamily: 'monospace', background: 'var(--gray-50)', padding: '0.375rem 0.625rem', borderRadius: '4px', border: '1px solid var(--gray-200)', lineHeight: '1.5' }}>
                    Add rate after <strong>:</strong> &nbsp;→&nbsp; <strong>G-1/4:200, G-1/2:300, G-1:150, G-2, G-3</strong><br />
                    <span style={{ color: 'var(--gray-400)' }}>Sizes without rate (G-2, G-3) will need manual entry in Set Amount.</span>
                  </div>
                  <textarea
                    className="form-textarea"
                    value={formData.sizes}
                    onChange={(e) => setFormData({ ...formData, sizes: e.target.value })}
                    placeholder="G-1/4:200, G-1/2:300, G-1:150, G-2, G-3, G-5"
                    required
                    style={{ minHeight: '80px', fontFamily: 'monospace', fontSize: '0.875rem' }}
                  />
                  {/* Live preview badges */}
                  {previewSizes.length > 0 && (
                    <div style={{ marginTop: '0.5rem', display: 'flex', flexWrap: 'wrap', gap: '0.25rem' }}>
                      {previewSizes.map((s, i) => {
                        const rate = previewRates[s];
                        return (
                          <span key={i} style={{
                            padding: '0.1875rem 0.5rem',
                            backgroundColor: rate ? 'var(--primary-50)' : 'var(--gray-100)',
                            border: rate ? '1px solid var(--primary-200)' : '1px solid var(--gray-200)',
                            borderRadius: '4px', fontSize: '0.75rem',
                            color: rate ? 'var(--primary-700)' : 'var(--gray-500)'
                          }}>
                            {s}{rate ? <> <strong>₹{rate}</strong></> : ''}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="form-group">
                  <label className="form-label">Display Order</label>
                  <input type="number" className="form-input" value={formData.brandOrder} onChange={(e) => setFormData({ ...formData, brandOrder: e.target.value })} />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={resetForm}>Cancel</button>
                <button type="submit" className="btn btn-primary">{editingProduct ? 'Update' : 'Add Brand'}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProductsMaster;