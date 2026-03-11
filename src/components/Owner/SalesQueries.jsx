import React, { useState, useEffect } from 'react';
import { subscribeToSalesQueries, rejectSalesQuery, uploadInvoicePDF, savePdfUrlToQuery, subscribeToProducts, deleteSalesQuery } from '../../firebase/services';
import { generateInvoicePDF } from '../../utils/generateInvoicePDF';
import SetAmount from './SetAmount';

// ── Edit history badge (copied from QueryList) ──────────────────────────────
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

const SalesQueries = () => {
  const [queries, setQueries] = useState([]);
  const [selectedQuery, setSelectedQuery] = useState(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [showSetAmountModal, setShowSetAmountModal] = useState(false);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [generatingPDFId, setGeneratingPDFId] = useState(null);
  const [isMobile, setIsMobile] = useState(false);
  const [isTablet, setIsTablet] = useState(false);
  const [products, setProducts] = useState([]);

  useEffect(() => {
    const unsub = subscribeToProducts((data) => setProducts(data));
    return () => unsub();
  }, []);

  useEffect(() => {
    const handleResize = () => {
      const width = window.innerWidth;
      setIsMobile(width < 640);
      setIsTablet(width >= 640 && width < 1024);
    };
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    const unsub = subscribeToSalesQueries((data) => { setQueries(data); setLoading(false); });
    return () => unsub();
  }, []);

  const fmt = (amount) => `₹${(parseFloat(amount) || 0).toLocaleString('en-IN')}`;

  const handleReject = async (id) => {
    const reason = window.prompt('Rejection reason (optional):');
    if (reason === null) return;
    try { await rejectSalesQuery(id, reason); } catch (e) { alert('Error: ' + e.message); }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to permanently delete this query? This cannot be undone.')) return;
    try { await deleteSalesQuery(id); } catch (e) { alert('Error: ' + e.message); }
  };

  const generateAndUploadPDF = async (q) => {
    try {
      setGeneratingPDFId(q.id);
      const blob = await generateInvoicePDF(q);
      const pdfUrl = await uploadInvoicePDF(blob, q.invoiceNumber);
      await savePdfUrlToQuery(q.id, pdfUrl);
      alert('PDF generated and saved successfully!');
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Invoice_${q.invoiceNumber}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Error generating/uploading PDF:', error);
      alert('Failed to generate PDF. Please try again.');
    } finally {
      setGeneratingPDFId(null);
    }
  };

  const downloadExistingPDF = (q) => {
    if (q.pdfUrl) window.open(q.pdfUrl, '_blank');
    else generateAndUploadPDF(q);
  };

  const sendWhatsApp = (q) => {
    const phone = q.customerPhone.replace(/[^\d]/g, '');
    let msg = `Hello! Your invoice ${q.invoiceNumber} for ${q.partyName} is ready. Total amount: ₹${(q.approvedAmount || 0).toLocaleString('en-IN')}.`;
    if (q.pdfUrl) msg += `\n\nDownload PDF: ${q.pdfUrl}`;
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, '_blank');
  };

  const badge = (s) => <span className={`badge badge-${s}`}>{s.charAt(0).toUpperCase() + s.slice(1)}</span>;
  const filtered = queries.filter(q => filter === 'all' || q.status === filter);
  const cs = { padding: '0.5rem', border: '1px solid var(--gray-300)' };

  const renderMobileCard = (q) => (
    <div key={q.id} style={{ border: '1px solid var(--gray-200)', borderRadius: '8px', padding: '1rem', marginBottom: '0.75rem', background: 'white', boxShadow: '0 1px 3px rgba(0,0,0,0.1)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem', gap: '0.5rem' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: '700', fontSize: '0.9375rem', wordBreak: 'break-word' }}>{q.invoiceNumber}</div>
          <div style={{ fontSize: '0.75rem', color: 'var(--gray-500)', marginTop: '0.25rem' }}>{q.createdAt}</div>
        </div>
        {badge(q.status)}
      </div>
      <div style={{ fontSize: '0.875rem', marginBottom: '0.25rem' }}>
        <span style={{ color: 'var(--gray-500)' }}>Party: </span><strong>{q.partyName}</strong>
      </div>
      <div style={{ fontSize: '0.8125rem', color: 'var(--gray-600)', marginBottom: '0.5rem', display: 'flex', flexWrap: 'wrap', gap: '0.25rem' }}>
        <span>{q.managerName}</span>
        <span>·</span>
        <span>{q.totalBags} bags</span>
        <span>·</span>
        <span style={{ wordBreak: 'break-word' }}>{q.customerPhone}</span>
      </div>
      {q.editHistory?.length > 0 && (
        <div style={{ marginBottom: '0.5rem' }}>
          <span style={{ fontSize: '0.72rem', fontWeight: '600', padding: '0.15rem 0.5rem', borderRadius: '999px', backgroundColor: '#fef9c3', color: '#a16207' }}>
            ✏️ Edited {q.editHistory.length}×
          </span>
        </div>
      )}
      {q.approvedAmount > 0 && (
        <div style={{ fontSize: '0.9375rem', fontWeight: '700', color: 'var(--success-600)', marginBottom: '0.75rem' }}>
          {fmt(q.approvedAmount)}
        </div>
      )}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
        <button className="btn btn-secondary btn-sm" style={{ fontSize: '0.75rem' }} onClick={() => { setSelectedQuery(q); setShowDetailsModal(true); }}>View</button>
        {q.status === 'pending' && (
          <>
            <button className="btn btn-primary btn-sm" style={{ fontSize: '0.75rem' }} onClick={() => { setSelectedQuery(q); setShowSetAmountModal(true); }}>Price</button>
            <button className="btn btn-danger btn-sm" style={{ fontSize: '0.75rem' }} onClick={() => handleReject(q.id)}>Reject</button>
            <button className="btn btn-danger btn-sm" style={{ fontSize: '0.75rem' }} onClick={() => handleDelete(q.id)}>Delete</button>
          </>
        )}
        {q.status === 'approved' && (
          <>
            <button className="btn btn-primary btn-sm" style={{ fontSize: '0.75rem' }} onClick={() => downloadExistingPDF(q)} disabled={generatingPDFId === q.id}>
              {generatingPDFId === q.id ? 'PDF...' : (q.pdfUrl ? '⬇ PDF' : 'Gen')}
            </button>
            <button className="btn btn-success btn-sm" style={{ fontSize: '0.75rem' }} onClick={() => sendWhatsApp(q)}>WA</button>
            <button className="btn btn-danger btn-sm" style={{ fontSize: '0.75rem' }} onClick={() => handleDelete(q.id)}>Delete</button>
          </>
        )}
        {q.status !== 'pending' && q.status !== 'approved' && (
          <button className="btn btn-danger btn-sm" style={{ fontSize: '0.75rem' }} onClick={() => handleDelete(q.id)}>Delete</button>
        )}
      </div>
    </div>
  );

  if (loading) return <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--gray-500)', fontSize: '0.9375rem' }}>Loading...</div>;

  return (
    <div style={{ padding: isMobile ? '1rem' : '2rem' }}>
      <h1 style={{ fontSize: isMobile ? '1.25rem' : isTablet ? '1.5rem' : '1.875rem', fontWeight: '700', color: 'var(--gray-900)', marginBottom: isMobile ? '1rem' : '1.5rem', wordBreak: 'break-word' }}>Sales Queries</h1>

      <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
        {['all', 'pending', 'approved', 'rejected'].map(f => (
          <button key={f} className={`btn ${filter === f ? 'btn-primary' : 'btn-secondary'} btn-sm`} style={{ fontSize: isMobile ? '0.75rem' : '0.8125rem' }} onClick={() => setFilter(f)}>
            {f === 'all' ? 'All' : f.charAt(0).toUpperCase() + f.slice(1)} ({f === 'all' ? queries.length : queries.filter(q => q.status === f).length})
          </button>
        ))}
      </div>

      {isMobile ? (
        <div>
          {filtered.length === 0
            ? <div style={{ textAlign: 'center', padding: '2rem 1rem', color: 'var(--gray-500)', fontSize: '0.875rem' }}>No queries found</div>
            : filtered.map(q => renderMobileCard(q))}
        </div>
      ) : (
        <div className="card">
          <div className="table-container" style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
            <table className="table" style={{ minWidth: '100%', width: '100%' }}>
              <thead>
                <tr style={{ fontSize: isTablet ? '0.8125rem' : '0.875rem' }}>
                  <th style={{ minWidth: '100px' }}>Invoice</th>
                  <th style={{ minWidth: '90px' }}>Date</th>
                  <th style={{ minWidth: '90px' }}>Manager</th>
                  <th style={{ minWidth: '100px' }}>Party</th>
                  <th style={{ minWidth: '110px' }}>Phone</th>
                  <th style={{ minWidth: '60px' }}>Bags</th>
                  <th style={{ minWidth: '80px' }}>Status</th>
                  <th style={{ minWidth: '90px' }}>Amount</th>
                  <th style={{ minWidth: '280px' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr><td colSpan="9" style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--gray-500)', fontSize: '0.875rem' }}>No queries found</td></tr>
                ) : filtered.map(q => (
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
                    <td>{q.managerName}</td>
                    <td className="font-medium">{q.partyName}</td>
                    <td className="text-sm">{q.customerPhone}</td>
                    <td>{q.totalBags}</td>
                    <td>{badge(q.status)}</td>
                    <td style={{ fontWeight: '600', color: q.approvedAmount ? 'var(--success-600)' : 'var(--gray-400)' }}>
                      {q.approvedAmount ? fmt(q.approvedAmount) : '—'}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', alignItems: 'center' }}>
                        <button className="btn btn-secondary btn-sm" onClick={() => { setSelectedQuery(q); setShowDetailsModal(true); }}>View</button>
                        {q.status === 'pending' && (
                          <>
                            <button className="btn btn-primary btn-sm" onClick={() => { setSelectedQuery(q); setShowSetAmountModal(true); }}>Set Price</button>
                            <button className="btn btn-danger btn-sm" onClick={() => handleReject(q.id)}>Reject</button>
                          </>
                        )}
                        <button className="btn btn-danger btn-sm" onClick={() => handleDelete(q.id)}>Delete</button>
                        {q.status === 'approved' && (
                          <>
                            <button className="btn btn-primary btn-sm" onClick={() => downloadExistingPDF(q)} disabled={generatingPDFId === q.id}>
                              {generatingPDFId === q.id ? 'PDF...' : (q.pdfUrl ? 'Download' : 'Generate')}
                            </button>
                            <button className="btn btn-success btn-sm" onClick={() => sendWhatsApp(q)}>WhatsApp</button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* View Details Modal */}
      {showDetailsModal && selectedQuery && (
        <div className="modal-overlay" onClick={() => setShowDetailsModal(false)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{
            maxWidth: isMobile ? '100%' : '95vw',
            maxHeight: isMobile ? '100vh' : '90vh',
            borderRadius: isMobile ? '16px 16px 0 0' : '8px',
            margin: isMobile ? 'auto 0 0 0' : 'auto',
            width: isMobile ? '100%' : 'auto',
            padding: isMobile ? '0' : '1.5rem'
          }}>
            <div className="modal-header">
              <h2 className="modal-title" style={{ fontSize: isMobile ? '1rem' : '1.25rem', wordBreak: 'break-word' }}>Invoice {selectedQuery.invoiceNumber}</h2>
              <button className="modal-close" onClick={() => setShowDetailsModal(false)}>×</button>
            </div>
            <div className="modal-body">
              <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr 1fr' : '1fr 1fr 1fr', gap: isMobile ? '0.5rem' : '0.75rem', marginBottom: '1rem' }}>
                {[['Party', selectedQuery.partyName], ['Date', selectedQuery.createdAt], ['Manager', selectedQuery.managerName], ['Phone', selectedQuery.customerPhone], ['Location', selectedQuery.location || '—']].map(([l, v]) => (
                  <div key={l}>
                    <div style={{ fontSize: isMobile ? '0.7rem' : '0.75rem', color: 'var(--gray-600)', fontWeight: '500' }}>{l}</div>
                    <div style={{ fontWeight: '600', fontSize: isMobile ? '0.8125rem' : '0.875rem', wordBreak: 'break-word', marginTop: '0.25rem' }}>{v}</div>
                  </div>
                ))}
              </div>

              {/* ── Edit history ── */}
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

              {isMobile ? (
                <div>
                  {selectedQuery.items.filter(i => i.bags > 0).map((item, idx) => (
                    <div key={idx} style={{ border: '1px solid var(--gray-200)', borderRadius: '8px', padding: '0.75rem', marginBottom: '0.5rem', backgroundColor: item.isNew ? '#fefce8' : 'white' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.375rem', gap: '0.5rem' }}>
                        <span style={{ fontWeight: '600', fontSize: '0.875rem' }}>{item.size}</span>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.375rem' }}>
                          <span style={{ fontSize: '0.75rem', color: 'var(--gray-500)' }}>{item.brand}</span>
                          {item.isNew && (
                            <span style={{ fontSize: '0.65rem', background: '#fef9c3', color: '#a16207', padding: '0.125rem 0.375rem', borderRadius: '999px', fontWeight: '600' }}>newly added</span>
                          )}
                        </div>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.5rem', fontSize: '0.75rem' }}>
                        <div><span style={{ color: 'var(--gray-500)' }}>Bag Wt: </span><strong>{item.bagWeight}</strong></div>
                        <div><span style={{ color: 'var(--gray-500)' }}>Bags: </span><strong>{item.bags}</strong></div>
                        <div><span style={{ color: 'var(--gray-500)' }}>Weight: </span><strong>{item.weight} kg</strong></div>
                      </div>
                      {selectedQuery.status === 'approved' && (
                        <div style={{ marginTop: '0.375rem', display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', paddingTop: '0.375rem', borderTop: '1px solid var(--gray-100)' }}>
                          <span style={{ color: 'var(--gray-500)' }}>Rate: ₹{item.rate}/kg</span>
                          <span style={{ fontWeight: '700', color: 'var(--primary-700)' }}>{fmt(item.amount)}</span>
                        </div>
                      )}
                    </div>
                  ))}
                  {selectedQuery.status === 'approved' && (
                    <div style={{ background: 'var(--primary-50)', borderRadius: '8px', padding: '0.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: '700', marginTop: '0.75rem', gap: '0.5rem' }}>
                      <span style={{ fontSize: '0.9375rem' }}>TOTAL</span>
                      <span style={{ color: 'var(--primary-700)', fontSize: '1.125rem' }}>{fmt(selectedQuery.approvedAmount)}</span>
                    </div>
                  )}
                </div>
              ) : (
                <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
                  <table style={{ width: '100%', fontSize: '0.875rem', borderCollapse: 'collapse', border: '1px solid var(--gray-300)' }}>
                    <thead style={{ backgroundColor: 'var(--gray-100)' }}>
                      <tr>
                        <th style={{ ...cs, textAlign: 'left', minWidth: '80px' }}>Size</th>
                        <th style={{ ...cs, textAlign: 'left', minWidth: '80px' }}>Brand</th>
                        <th style={{ ...cs, textAlign: 'right', minWidth: '70px' }}>Bag Wt</th>
                        <th style={{ ...cs, textAlign: 'right', minWidth: '60px' }}>Bags</th>
                        <th style={{ ...cs, textAlign: 'right', minWidth: '80px' }}>Weight</th>
                        <th style={{ ...cs, textAlign: 'center', minWidth: '90px' }}>Note</th>
                        {selectedQuery.status === 'approved' && (
                          <>
                            <th style={{ ...cs, textAlign: 'right', minWidth: '80px' }}>Rate</th>
                            <th style={{ ...cs, textAlign: 'right', minWidth: '100px' }}>Amount</th>
                          </>
                        )}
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
                            {item.isNew
                              ? <span style={{ fontSize: '0.7rem', background: '#fef9c3', color: '#a16207', padding: '0.125rem 0.5rem', borderRadius: '999px', fontWeight: '600' }}>newly added</span>
                              : <span style={{ color: 'var(--gray-300)' }}>—</span>}
                          </td>
                          {selectedQuery.status === 'approved' && (
                            <>
                              <td style={{ ...cs, textAlign: 'right' }}>₹{item.rate}</td>
                              <td style={{ ...cs, textAlign: 'right', fontWeight: '600' }}>{fmt(item.amount)}</td>
                            </>
                          )}
                        </tr>
                      ))}
                      {selectedQuery.status === 'approved' && (
                        <tr style={{ backgroundColor: 'var(--primary-50)', fontWeight: '700' }}>
                          <td colSpan={selectedQuery.status === 'approved' ? 7 : 6} style={{ ...cs, textAlign: 'right' }}>TOTAL</td>
                          <td style={{ ...cs, textAlign: 'right', color: 'var(--primary-700)', fontSize: '1.125rem' }}>{fmt(selectedQuery.approvedAmount)}</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              <div style={{ marginTop: '1rem', display: 'flex', gap: '1rem', fontSize: isMobile ? '0.8125rem' : '0.875rem', flexWrap: 'wrap' }}>
                <span><strong>Total Bags:</strong> {selectedQuery.totalBags}</span>
                <span><strong>Total Weight:</strong> {selectedQuery.totalWeight || selectedQuery.items.filter(i => i.bags > 0).reduce((s, i) => s + (parseFloat(i.weight) || 0), 0)} kg</span>
              </div>
            </div>
            <div className="modal-footer" style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
              <button className="btn btn-secondary" onClick={() => setShowDetailsModal(false)}>Close</button>
              {selectedQuery.status === 'approved' && (
                <>
                  <button className="btn btn-primary" onClick={() => downloadExistingPDF(selectedQuery)} disabled={generatingPDFId === selectedQuery.id}>
                    {generatingPDFId === selectedQuery.id ? 'Generating...' : (selectedQuery.pdfUrl ? 'Download PDF' : 'Generate PDF')}
                  </button>
                  <button className="btn btn-success" onClick={() => { sendWhatsApp(selectedQuery); setShowDetailsModal(false); }}>Send WhatsApp</button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {showSetAmountModal && selectedQuery && (
        <SetAmount
          query={selectedQuery}
          onClose={() => { setShowSetAmountModal(false); setSelectedQuery(null); }}
          products={products}
        />
      )}
    </div>
  );
};

export default SalesQueries;