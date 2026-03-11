// src/components/Manager/QueryList.jsx
import React, { useState, useEffect } from 'react';
import EditQuery from './EditQuery';
import { uploadInvoicePDF, savePdfUrlToQuery } from '../../firebase/services';
import { generateInvoicePDF } from '../../utils/generateInvoicePDF';

// Shows a compact edit summary badge+panel
const EditSummaryBadge = ({ editHistory }) => {
  const [open, setOpen] = useState(false);
  if (!editHistory?.length) return null;
  const latest = editHistory[editHistory.length - 1];
  const hasChanges = latest.added?.length || latest.removed?.length || latest.changed?.length;
  return (
    <div style={{ marginBottom: '0.75rem' }}>
      <button type="button" onClick={() => setOpen(v => !v)} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, display: 'flex', alignItems: 'center', gap: '0.375rem' }}>
        <span style={{ fontSize: '0.75rem', fontWeight: '600', padding: '0.2rem 0.6rem', borderRadius: '999px', backgroundColor: '#fef9c3', color: '#a16207', border: '1px solid #fde047' }}>
          ✏️ Edited {editHistory.length}× — {latest.editedAt}
        </span>
        <span style={{ fontSize: '0.7rem', color: 'var(--gray-400)' }}>{open ? '▲' : '▼'}</span>
      </button>
      {open && (
        <div style={{ marginTop: '0.5rem', padding: '0.75rem', background: '#fefce8', border: '1px solid #fde047', borderRadius: '8px', fontSize: '0.8125rem' }}>
          {editHistory.map((entry, i) => (
            <div key={i} style={{ marginBottom: i < editHistory.length - 1 ? '0.75rem' : 0, paddingBottom: i < editHistory.length - 1 ? '0.75rem' : 0, borderBottom: i < editHistory.length - 1 ? '1px dashed #fde047' : 'none' }}>
              <div style={{ fontWeight: '700', color: '#92400e', marginBottom: '0.375rem' }}>
                Edit #{i + 1} — {entry.editedAt} by {entry.editedBy}
              </div>
              {entry.added?.length > 0 && (
                <div style={{ marginBottom: '0.25rem' }}>
                  <span style={{ color: '#166534', fontWeight: '600' }}>➕ Added: </span>
                  {entry.added.map(a => `${a.size} (${a.brand}) — ${a.bags} bags, ${a.weight}kg`).join(' · ')}
                </div>
              )}
              {entry.removed?.length > 0 && (
                <div style={{ marginBottom: '0.25rem' }}>
                  <span style={{ color: '#dc2626', fontWeight: '600' }}>➖ Removed: </span>
                  {entry.removed.map(r => `${r.size} (${r.brand}) — was ${r.bags} bags`).join(' · ')}
                </div>
              )}
              {entry.changed?.length > 0 && (
                <div style={{ marginBottom: '0.25rem' }}>
                  <span style={{ color: '#1d4ed8', fontWeight: '600' }}>🔄 Changed: </span>
                  {entry.changed.map(c => `${c.size} (${c.brand}): ${c.prevBags}→${c.newBags} bags`).join(' · ')}
                </div>
              )}
              {!hasChanges && <span style={{ color: 'var(--gray-500)' }}>Party/location info updated</span>}
              <div style={{ marginTop: '0.25rem', fontSize: '0.75rem', color: 'var(--gray-500)' }}>
                Bags: {entry.prevTotalBags} → {entry.newTotalBags} · Weight: {entry.prevTotalWeight}kg → {entry.newTotalWeight}kg
                {entry.previousApprovedAmount ? ` · Was approved at ₹${Number(entry.previousApprovedAmount).toLocaleString('en-IN')}` : ''}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const QueryList = ({ queries }) => {
  const [selectedQuery, setSelectedQuery] = useState(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [generatingPDFId, setGeneratingPDFId] = useState(null);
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

  const badge = s => <span className={`badge badge-${s}`}>{s.charAt(0).toUpperCase() + s.slice(1)}</span>;
  const cs = { padding: '0.5rem', border: '1px solid var(--gray-300)' };

  const ensurePDF = async q => {
    if (q.pdfUrl) return q.pdfUrl;
    const blob = await generateInvoicePDF(q);
    const pdfUrl = await uploadInvoicePDF(blob, q.invoiceNumber);
    await savePdfUrlToQuery(q.id, pdfUrl);
    q.pdfUrl = pdfUrl;
    return pdfUrl;
  };

  const handleDownload = async q => {
    try {
      setGeneratingPDFId(q.id);
      const pdfUrl = await ensurePDF(q);
      window.open(pdfUrl, '_blank');
    } catch (err) { alert('Error generating PDF: ' + err.message); }
    finally { setGeneratingPDFId(null); }
  };

  const handleWhatsApp = async q => {
    try {
      setGeneratingPDFId(q.id);
      const pdfUrl = await ensurePDF(q);
      const phone = (q.customerPhone || '').replace(/[^\d]/g, '');
      let msg = `Hello! Your estimate *${q.invoiceNumber}* for *${q.partyName}* is ready.\nTotal Bags: ${q.totalBags}`;
      if (q.location) msg += `\nLocation: ${q.location}`;
      msg += `\n\nDownload PDF: ${pdfUrl}`;
      window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, '_blank');
    } catch (err) { alert('Error: ' + err.message); }
    finally { setGeneratingPDFId(null); }
  };

  const ActionButtons = ({ q, compact = false }) => {
    const isLoading = generatingPDFId === q.id;
    return (
      <>
        <button className="btn btn-secondary btn-sm" onClick={() => { setSelectedQuery(q); setShowDetailsModal(true); }}>
          {compact ? 'View' : 'View Details'}
        </button>
        <button style={{ backgroundColor: 'var(--warning-500)', color: 'white', border: '1px solid var(--warning-500)', borderRadius: '4px', padding: compact ? '0.25rem 0.5rem' : '0.375rem 0.75rem', fontSize: compact ? '0.75rem' : '0.8125rem', cursor: 'pointer', fontWeight: '500' }}
          onClick={() => { setSelectedQuery(q); setShowEditModal(true); }}>
          ✏️ {compact ? 'Edit' : 'Edit & Resubmit'}
        </button>
        <button className="btn btn-primary btn-sm" onClick={() => handleDownload(q)} disabled={isLoading}>
          {isLoading ? '...' : '⬇ PDF'}
        </button>
        <button className="btn btn-success btn-sm" onClick={() => handleWhatsApp(q)} disabled={isLoading}>
          {isLoading ? '...' : '💬 WA'}
        </button>
      </>
    );
  };

  const renderMobileCard = q => (
    <div key={q.id} style={{ background: 'white', borderRadius: '8px', border: '1px solid var(--gray-200)', padding: '1rem', marginBottom: '0.75rem', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem', gap: '0.5rem' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: '700', fontSize: '0.9375rem', color: 'var(--gray-900)', wordBreak: 'break-word' }}>{q.invoiceNumber}</div>
          <div style={{ fontSize: '0.8125rem', color: 'var(--gray-500)', marginTop: '0.125rem' }}>{q.createdAt}</div>
        </div>
        {badge(q.status)}
      </div>
      <div style={{ fontWeight: '600', fontSize: '0.875rem', marginBottom: '0.25rem' }}>{q.partyName}</div>
      <div style={{ fontSize: '0.8125rem', color: 'var(--gray-500)', marginBottom: '0.5rem' }}>
        {q.totalBags} bags{q.location ? ` · 📍 ${q.location}` : ''}
      </div>
      {/* Edit summary inline */}
      {q.editHistory?.length > 0 && (
        <div style={{ marginBottom: '0.5rem' }}>
          <span style={{ fontSize: '0.72rem', fontWeight: '600', padding: '0.15rem 0.5rem', borderRadius: '999px', backgroundColor: '#fef9c3', color: '#a16207' }}>
            ✏️ Edited {q.editHistory.length}×
          </span>
        </div>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
        <ActionButtons q={q} compact={false} />
      </div>
    </div>
  );

  return (
    <div className="card">
      <div className="card-header"><h3 className="card-title">Query History</h3></div>

      {isMobile ? (
        <div style={{ padding: '1rem' }}>
          {queries.length === 0
            ? <div style={{ textAlign: 'center', padding: '2rem 1rem', color: 'var(--gray-500)', fontSize: '0.875rem' }}>No queries yet. Create your first query!</div>
            : queries.map(q => renderMobileCard(q))}
        </div>
      ) : (
        <div className="table-container" style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
          <table className="table" style={{ minWidth: '100%' }}>
            <thead>
              <tr style={{ fontSize: isTablet ? '0.8125rem' : '0.875rem' }}>
                <th style={{ minWidth: '100px' }}>Invoice</th>
                <th style={{ minWidth: '90px' }}>Date</th>
                <th style={{ minWidth: '100px' }}>Party</th>
                <th style={{ minWidth: '120px' }}>Location</th>
                <th style={{ minWidth: '60px' }}>Bags</th>
                <th style={{ minWidth: '80px' }}>Status</th>
                <th style={{ minWidth: '300px' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {queries.length === 0 ? (
                <tr><td colSpan="7" style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--gray-500)' }}>No queries yet.</td></tr>
              ) : queries.map(q => (
                <tr key={q.id} style={{ fontSize: isTablet ? '0.8125rem' : '0.875rem' }}>
                  <td className="font-semibold">
                    <div>{q.invoiceNumber}</div>
                    {q.editHistory?.length > 0 && (
                      <span style={{ fontSize: '0.65rem', fontWeight: '600', padding: '0.1rem 0.375rem', borderRadius: '999px', backgroundColor: '#fef9c3', color: '#a16207' }}>
                        ✏️ {q.editHistory.length}×
                      </span>
                    )}
                  </td>
                  <td>{q.createdAt}</td>
                  <td className="font-medium">{q.partyName}</td>
                  <td style={{ fontSize: '0.8125rem', color: 'var(--gray-600)' }}>{q.location || '—'}</td>
                  <td>{q.totalBags}</td>
                  <td>{badge(q.status)}</td>
                  <td>
                    <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', alignItems: 'center' }}>
                      <ActionButtons q={q} compact={true} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* View Details Modal */}
      {showDetailsModal && selectedQuery && (
        <div className="modal-overlay" onClick={() => setShowDetailsModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{
            maxWidth: isMobile ? '100%' : '95vw', maxHeight: isMobile ? '100vh' : '90vh',
            borderRadius: isMobile ? '16px 16px 0 0' : '8px',
            margin: isMobile ? 'auto 0 0 0' : 'auto',
            width: isMobile ? '100%' : 'auto',
            padding: isMobile ? '0' : '1.5rem',
            overflowY: 'auto', WebkitOverflowScrolling: 'touch',
          }}>
            <div className="modal-header">
              <h2 className="modal-title" style={{ fontSize: isMobile ? '1rem' : '1.25rem', wordBreak: 'break-word' }}>
                Invoice {selectedQuery.invoiceNumber}
              </h2>
              <button className="modal-close" onClick={() => setShowDetailsModal(false)}>×</button>
            </div>
            <div className="modal-body">
              {/* Info grid */}
              <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr 1fr' : '1fr 1fr 1fr', gap: isMobile ? '0.5rem' : '0.75rem', marginBottom: '1rem' }}>
                {[['Party', selectedQuery.partyName], ['Date', selectedQuery.createdAt], ['Status', null, badge(selectedQuery.status)], ['Phone', selectedQuery.customerPhone], ['Location', selectedQuery.location || '—']].map(([label, val, custom], i) => (
                  <div key={i}>
                    <div style={{ fontSize: isMobile ? '0.7rem' : '0.75rem', color: 'var(--gray-600)', fontWeight: '500' }}>{label}</div>
                    <div style={{ fontWeight: '600', fontSize: isMobile ? '0.8125rem' : '0.875rem', wordBreak: 'break-word', marginTop: '0.25rem' }}>{custom || val}</div>
                  </div>
                ))}
              </div>

              {/* Edit history — full expanded in view */}
              <EditSummaryBadge editHistory={selectedQuery.editHistory} />

              {selectedQuery.lastEditedAt && (
                <div style={{ backgroundColor: 'var(--warning-50)', padding: isMobile ? '0.5rem 0.75rem' : '0.75rem', borderRadius: '8px', marginBottom: '1rem', fontSize: isMobile ? '0.75rem' : '0.8125rem', color: 'var(--warning-700)', border: '1px solid var(--warning-200)' }}>
                  ✏️ Last edited by <strong>{selectedQuery.lastEditedBy}</strong> on {selectedQuery.lastEditedAt}
                </div>
              )}

              {selectedQuery.status === 'rejected' && selectedQuery.rejectionReason && (
                <div style={{ backgroundColor: 'var(--danger-50)', padding: isMobile ? '0.75rem' : '1rem', borderRadius: '8px', marginBottom: '1rem', fontSize: isMobile ? '0.8125rem' : '0.875rem', color: 'var(--danger-600)', border: '1px solid #fecaca' }}>
                  <strong>Rejected:</strong> {selectedQuery.rejectionReason}
                </div>
              )}

              {/* Items table — no rate/amount for manager */}
              {isMobile ? (
                <div>
                  {selectedQuery.items.filter(i => i.bags > 0).map((item, idx) => (
                    <div key={idx} style={{ border: '1px solid var(--gray-200)', borderRadius: '8px', padding: '0.75rem', marginBottom: '0.5rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.375rem' }}>
                        <span style={{ fontWeight: '600', fontSize: '0.875rem' }}>{item.size}</span>
                        <span style={{ fontSize: '0.75rem', color: 'var(--gray-500)' }}>{item.brand}</span>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.5rem', fontSize: '0.75rem' }}>
                        <div><span style={{ color: 'var(--gray-500)' }}>Bag Wt: </span><strong>{item.bagWeight}</strong></div>
                        <div><span style={{ color: 'var(--gray-500)' }}>Bags: </span><strong>{item.bags}</strong></div>
                        <div><span style={{ color: 'var(--gray-500)' }}>Weight: </span><strong>{item.weight} kg</strong></div>
                        {item.isNew && <div><span style={{ fontSize: '0.65rem', background: '#fef9c3', color: '#a16207', padding: '0.1rem 0.375rem', borderRadius: '999px', fontWeight: '600' }}>newly added</span></div>}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', fontSize: isTablet ? '0.8125rem' : '0.875rem', borderCollapse: 'collapse', border: '1px solid var(--gray-300)' }}>
                    <thead style={{ backgroundColor: 'var(--gray-100)' }}>
                      <tr>
                        <th style={{ ...cs, textAlign: 'left' }}>Size</th>
                        <th style={{ ...cs, textAlign: 'left' }}>Brand</th>
                        <th style={{ ...cs, textAlign: 'right' }}>Bag Wt</th>
                        <th style={{ ...cs, textAlign: 'right' }}>Bags</th>
                        <th style={{ ...cs, textAlign: 'right' }}>Weight (kg)</th>
                        <th style={{ ...cs, textAlign: 'center' }}>Note</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedQuery.items.filter(i => i.bags > 0).map((item, idx) => (
                        <tr key={idx} style={{ backgroundColor: item.isNew ? '#fefce8' : 'white' }}>
                          <td style={cs}>{item.size}</td>
                          <td style={cs}>{item.brand}</td>
                          <td style={{ ...cs, textAlign: 'right' }}>{item.bagWeight}</td>
                          <td style={{ ...cs, textAlign: 'right' }}>{item.bags}</td>
                          <td style={{ ...cs, textAlign: 'right' }}>{item.weight}</td>
                          <td style={{ ...cs, textAlign: 'center' }}>
                            {item.isNew ? <span style={{ fontSize: '0.7rem', background: '#fef9c3', color: '#a16207', padding: '0.125rem 0.5rem', borderRadius: '999px', fontWeight: '600' }}>newly added</span> : <span style={{ color: 'var(--gray-300)' }}>—</span>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div style={{ marginTop: '1rem', display: 'flex', gap: '1rem', fontSize: isMobile ? '0.8125rem' : '0.875rem', flexWrap: 'wrap' }}>
                <span><strong>Total Bags:</strong> {selectedQuery.totalBags}</span>
                <span><strong>Total Weight:</strong> {selectedQuery.totalWeight || 0} kg</span>
              </div>
            </div>

            <div className="modal-footer" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
              <button className="btn btn-secondary" onClick={() => setShowDetailsModal(false)}>Close</button>
              <button className="btn btn-primary" onClick={() => handleDownload(selectedQuery)} disabled={generatingPDFId === selectedQuery.id}>
                {generatingPDFId === selectedQuery.id ? 'Generating...' : '⬇ Download PDF'}
              </button>
              <button className="btn btn-success" onClick={() => handleWhatsApp(selectedQuery)} disabled={generatingPDFId === selectedQuery.id}>
                {generatingPDFId === selectedQuery.id ? 'Sending...' : '💬 WhatsApp'}
              </button>
              <button style={{ backgroundColor: 'var(--warning-500)', color: 'white', border: '1px solid var(--warning-500)', borderRadius: '4px', padding: '0.5rem 1rem', fontSize: '0.875rem', cursor: 'pointer', fontWeight: '500' }}
                onClick={() => { setShowDetailsModal(false); setShowEditModal(true); }}>
                ✏️ Edit & Resubmit
              </button>
            </div>
          </div>
        </div>
      )}

      {showEditModal && selectedQuery && (
        <EditQuery query={selectedQuery} onClose={() => { setShowEditModal(false); setSelectedQuery(null); }} onResubmitted={() => { setShowEditModal(false); setSelectedQuery(null); }} />
      )}
    </div>
  );
};

export default QueryList;