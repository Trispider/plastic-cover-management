// src/components/Owner/SalePartyAccount.jsx
import React, { useState, useEffect } from 'react';
import { subscribeToSalesQueries } from '../../firebase/services';
import { db } from '../../firebase/config';
import { collection, addDoc, onSnapshot, query, orderBy, serverTimestamp } from 'firebase/firestore';

const fmt = v => `₹${Math.round(parseFloat(v) || 0).toLocaleString('en-IN')}`;
const Amt = ({ value, color, size = '1rem' }) => (
  <span style={{ color, fontWeight: '700', whiteSpace: 'nowrap', fontSize: size }}>{fmt(value)}</span>
);

const PaymentModal = ({ form, setForm, approvedInvoices, saving, onSubmit, onClose }) => (
  <div className="modal-overlay" onClick={onClose}>
    <div className="modal" onClick={e => e.stopPropagation()} style={{ maxWidth: '460px', width: '92vw' }}>
      <div className="modal-header">
        <h2 className="modal-title">Add Payment Received</h2>
        <button className="modal-close" onClick={onClose}>×</button>
      </div>
      <form onSubmit={onSubmit}>
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div>
            <label style={lbl}>Invoice Number *</label>
            <select required value={form.invoiceNumber}
              onChange={e => {
                const inv = approvedInvoices.find(i => i.invoiceNumber === e.target.value);
                setForm(f => ({ ...f, invoiceNumber: e.target.value, partyName: inv?.partyName || '' }));
              }} style={sel}>
              <option value="">— Select Invoice —</option>
              {approvedInvoices.map(inv => (
                <option key={inv.id} value={inv.invoiceNumber}>{inv.invoiceNumber} — {inv.partyName}</option>
              ))}
            </select>
          </div>
          {form.partyName && (
            <div style={{ padding: '0.5rem 0.75rem', backgroundColor: 'var(--primary-50)', borderRadius: 'var(--radius-md)', fontSize: '0.875rem', color: 'var(--primary-700)', fontWeight: '600' }}>
              Party: {form.partyName}
            </div>
          )}
          <div>
            <label style={lbl}>Amount (₹) *</label>
            <input type="number" required min="1" step="0.01" value={form.amount} placeholder="0"
              onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} style={inp} />
          </div>
          <div>
            <label style={lbl}>Date *</label>
            <input type="date" required value={form.date} onChange={e => setForm(f => ({ ...f, date: e.target.value }))} style={inp} />
          </div>
          <div>
            <label style={lbl}>Note (optional)</label>
            <input type="text" value={form.note} placeholder="e.g. Cash, Cheque no..."
              onChange={e => setForm(f => ({ ...f, note: e.target.value }))} style={inp} />
          </div>
        </div>
        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save Payment'}</button>
        </div>
      </form>
    </div>
  </div>
);

const lbl = { fontSize: '0.875rem', fontWeight: '600', color: 'var(--gray-700)', display: 'block', marginBottom: '0.375rem' };
const inp = { width: '100%', padding: '0.5rem 0.75rem', border: '1px solid var(--gray-300)', borderRadius: 'var(--radius-md)', fontSize: '0.875rem', boxSizing: 'border-box' };
const sel = { ...inp };

const SalePartyAccount = () => {
  const [invoices, setInvoices]   = useState([]);
  const [payments, setPayments]   = useState([]);
  const [selected, setSelected]   = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm]           = useState({ invoiceNumber: '', partyName: '', amount: '', date: new Date().toISOString().split('T')[0], note: '' });
  const [saving, setSaving]       = useState(false);
  const [loading, setLoading]     = useState(true);
  const [search, setSearch]       = useState('');

  useEffect(() => {
    const unsub = subscribeToSalesQueries(data => {
      setInvoices(data.filter(q => q.status === 'approved' || (q.status === 'pending' && q.lastEditedAt)));
      setLoading(false);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const q = query(collection(db, 'partyPayments'), orderBy('createdAt', 'asc'));
    return onSnapshot(q, snap => {
      setPayments(snap.docs.map(d => ({
        id: d.id, ...d.data(),
        date: d.data().date || d.data().createdAt?.toDate?.()?.toISOString?.()?.split('T')[0] || ''
      })));
    });
  }, []);

  const approvedInvoices = invoices.filter(q => q.status === 'approved');
  const isPendingResubmit = inv => inv.status === 'pending' && inv.lastEditedAt;

  /**
   * BUG FIX: Build a Set of all active invoice numbers so payments can be
   * filtered to only those belonging to existing (non-deleted) invoices.
   * Previously, when a salesQuery was deleted, its partyPayments were left
   * behind and included in every total, inflating grandPaid and balance figures.
   *
   * NOTE: With the new cascade-delete in services.js, orphaned payments will
   * no longer exist for newly deleted queries. This guard handles any legacy
   * orphaned payments that existed before the fix was deployed.
   */
  const activeInvoiceNumbers = new Set(invoices.map(inv => inv.invoiceNumber).filter(Boolean));

  // Only count payments that belong to a currently existing invoice
  const activePayments = payments.filter(p => activeInvoiceNumbers.has(p.invoiceNumber));

  const getLedger = inv => {
    const rows = [];
    const approvalHistory = inv.approvalHistory || [];
    const isPend = isPendingResubmit(inv);

    if (approvalHistory.length > 0) {
      approvalHistory.forEach((approval, i) => {
        const prevAmount = i === 0 ? 0 : (approvalHistory[i - 1]?.approvedAmount || 0);
        const thisAmount = approval.approvedAmount || 0;
        const delta      = thisAmount - prevAmount;
        const isFirst    = i === 0;

        rows.push({
          type:         'sale',
          date:         approval.approvedAt || inv.createdAt,
          particulars:  isFirst
            ? `Invoice ${inv.invoiceNumber}`
            : `Invoice ${inv.invoiceNumber} — Revision ${i}`,
          qnty:         approval.items?.reduce((s, it) => s + (parseFloat(it.bags) || 0), 0) || inv.totalBags,
          saleAmount:   isFirst ? thisAmount : delta,
          balanceDelta: isFirst ? thisAmount : delta,
          isPending:    false,
          isRevision:   !isFirst,
          fullAmount:   thisAmount,
          delta:        isFirst ? null : delta,
        });
      });
    } else if (!isPend) {
      const amt = inv.approvedAmount || 0;
      rows.push({
        type: 'sale', date: inv.createdAt,
        particulars: `Invoice ${inv.invoiceNumber}`,
        qnty: inv.totalBags,
        saleAmount: amt, balanceDelta: amt,
        isPending: false, isRevision: false, fullAmount: amt, delta: null,
      });
    } else {
      rows.push({
        type: 'sale', date: inv.createdAt,
        particulars: `Invoice ${inv.invoiceNumber} (Awaiting Re-approval)`,
        qnty: inv.totalBags,
        saleAmount: 0, balanceDelta: 0,
        isPending: true, isRevision: false, fullAmount: 0, delta: null,
        previousApprovedAmount: inv.previousApprovedAmount,
      });
    }

    // BUG FIX: Use activePayments (scoped to existing invoices) instead of all payments
    const pmts = activePayments
      .filter(p => p.invoiceNumber === inv.invoiceNumber)
      .map(p => ({
        type: 'payment', date: p.date,
        particulars: p.note || 'Payment Received',
        qnty: '', saleAmount: 0,
        balanceDelta: -(p.amount || 0),
        paymentReceived: p.amount || 0,
        isPending: false, isRevision: false, fullAmount: 0, delta: null,
      }));

    const combined = [...rows, ...pmts].sort((a, b) => {
      if (a.type === 'sale' && b.type === 'sale') return 0;
      if (a.type === 'payment' && b.type === 'payment') {
        if (a.date < b.date) return -1;
        if (a.date > b.date) return 1;
        return 0;
      }
      if (a.date < b.date) return -1;
      if (a.date > b.date) return 1;
      return a.type === 'sale' ? -1 : 1;
    });

    let balance = 0;
    return combined.map(e => {
      balance += e.balanceDelta;
      return { ...e, balance };
    });
  };

  const getSummary = inv => {
    const isPend = isPendingResubmit(inv);
    const invoiceAmount = !isPend ? (inv.approvedAmount || 0) : (inv.previousApprovedAmount || 0);
    // BUG FIX: Use activePayments so deleted invoices' orphaned payments don't bleed in
    const totalPaid = activePayments
      .filter(p => p.invoiceNumber === inv.invoiceNumber)
      .reduce((s, p) => s + (p.amount || 0), 0);
    return { invoiceAmount, totalPaid, balance: invoiceAmount - totalPaid, isPending: isPend };
  };

  const openAddPayment = (inv = null) => {
    setForm({ invoiceNumber: inv?.invoiceNumber || '', partyName: inv?.partyName || '', amount: '', date: new Date().toISOString().split('T')[0], note: '' });
    setShowModal(true);
  };

  const handleAddPayment = async e => {
    e.preventDefault();
    setSaving(true);
    try {
      await addDoc(collection(db, 'partyPayments'), {
        invoiceNumber: form.invoiceNumber, partyName: form.partyName,
        amount: parseFloat(form.amount), date: form.date, note: form.note || '',
        createdAt: serverTimestamp(),
      });
      setShowModal(false);
      setForm(f => ({ ...f, invoiceNumber: '', partyName: '', amount: '', note: '', date: new Date().toISOString().split('T')[0] }));
    } catch (err) { alert('Error: ' + err.message); }
    finally { setSaving(false); }
  };

  const cs  = { padding: '0.625rem 0.75rem', borderBottom: '1px solid var(--gray-100)', fontSize: '0.875rem', verticalAlign: 'middle' };
  const ths = { ...cs, backgroundColor: 'var(--gray-50)', fontWeight: '700', color: 'var(--gray-600)', fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.05em', borderBottom: '2px solid var(--gray-200)' };

  if (loading) return <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--gray-500)' }}>Loading...</div>;

  /* ══ LEDGER VIEW ══ */
  if (selected) {
    const ledger  = getLedger(selected);
    const summary = getSummary(selected);
    const lastBal = ledger.length ? ledger[ledger.length - 1].balance : 0;
    const isPend  = isPendingResubmit(selected);

    return (
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
            <button className="btn btn-secondary btn-sm" onClick={() => setSelected(null)} style={{ fontWeight: '600' }}>← All Invoices</button>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <h1 style={{ fontSize: 'clamp(1rem,4vw,1.4rem)', fontWeight: '700', color: 'var(--gray-900)', margin: 0 }}>{selected.invoiceNumber}</h1>
                {isPend && <span style={{ fontSize: '0.72rem', fontWeight: '600', padding: '0.2rem 0.5rem', borderRadius: '999px', backgroundColor: '#fef9c3', color: '#a16207', border: '1px solid #fde047' }}>⏳ Pending Re-approval</span>}
                {selected.approvalHistory?.length > 1 && !isPend && <span style={{ fontSize: '0.72rem', fontWeight: '600', padding: '0.2rem 0.5rem', borderRadius: '999px', backgroundColor: '#f0fdf4', color: '#166534' }}>{selected.approvalHistory.length} approvals</span>}
              </div>
              <div style={{ fontSize: '0.8125rem', color: 'var(--gray-500)', marginTop: '0.125rem' }}>{selected.partyName}</div>
            </div>
          </div>
          {!isPend && <button className="btn btn-primary btn-sm" onClick={() => openAddPayment(selected)}>+ Add Payment</button>}
        </div>

        {isPend && (
          <div style={{ marginBottom: '1rem', padding: '0.75rem 1rem', backgroundColor: '#fefce8', border: '1px solid #fde047', borderRadius: 'var(--radius-md)', fontSize: '0.8125rem', color: '#78350f', lineHeight: '1.5' }}>
            <strong>⏳ Awaiting re-approval.</strong>
            {selected.previousApprovedAmount ? ` Previous approved amount: ${fmt(selected.previousApprovedAmount)}.` : ''}
            {' '}Payments can be added once approved.
          </div>
        )}

        {/* Summary cards */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(140px,1fr))', gap: '0.75rem', marginBottom: '1.25rem' }}>
          {[
            { label: isPend ? 'Previous Amount' : 'Invoice Amount', value: summary.invoiceAmount, color: isPend ? 'var(--gray-400)' : 'var(--primary-600)', bg: isPend ? 'var(--gray-50)' : 'var(--primary-50)' },
            { label: 'Total Paid',  value: summary.totalPaid,            color: 'var(--success-600)', bg: '#f0fdf4' },
            { label: 'Balance Due', value: Math.max(0, summary.balance), color: isPend ? 'var(--gray-400)' : summary.balance > 0 ? '#dc2626' : 'var(--success-600)', bg: isPend ? 'var(--gray-50)' : summary.balance > 0 ? '#fef2f2' : '#f0fdf4' },
          ].map(({ label, value, color, bg }) => (
            <div key={label} className="card" style={{ padding: '1rem', backgroundColor: bg, border: `1px solid ${color}33` }}>
              <div style={{ fontSize: '0.69rem', color: 'var(--gray-500)', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.375rem' }}>{label}</div>
              {isPend && label !== 'Total Paid'
                ? <span style={{ fontSize: '1rem', fontWeight: '700', color: '#b45309' }}>Pending</span>
                : <Amt value={value} color={color} size="1.25rem" />}
            </div>
          ))}
        </div>

        {/* Ledger table */}
        <div className="card" style={{ overflow: 'hidden' }}>
          <div style={{ padding: '0.875rem 1rem', borderBottom: '2px solid var(--gray-200)', fontWeight: '700', fontSize: '0.9rem', color: 'var(--gray-800)', textAlign: 'center', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            Invoice A/C — {selected.invoiceNumber} ({selected.partyName})
          </div>
          <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '540px' }}>
              <thead>
                <tr>
                  {[['Date','left'],['Particulars','left'],['Qty (Bags)','center'],['Payment Received','right'],['Sale Amount','right'],['Balance','right']].map(([h,a]) => (
                    <th key={h} style={{ ...ths, textAlign: a }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ledger.length === 0
                  ? <tr><td colSpan="6" style={{ ...cs, textAlign: 'center', color: 'var(--gray-400)', padding: '2.5rem' }}>No records</td></tr>
                  : ledger.map((entry, idx) => (
                    <tr key={idx} style={{
                      backgroundColor:
                        entry.isPending   ? '#fefce8' :
                        entry.isRevision  ? '#f0fdf4' :
                        entry.type === 'payment' ? '#f0f9ff' : 'white'
                    }}>
                      <td style={{ ...cs, color: 'var(--gray-500)', whiteSpace: 'nowrap', fontSize: '0.8rem' }}>{entry.date}</td>
                      <td style={cs}>
                        <div style={{ fontWeight: entry.type === 'payment' ? '600' : '500', color: entry.isPending ? '#92400e' : entry.isRevision ? '#166534' : entry.type === 'payment' ? '#0369a1' : 'var(--gray-800)' }}>
                          {entry.type === 'payment' ? '✓ ' : entry.isRevision ? '↑ ' : ''}{entry.particulars}
                        </div>
                        {entry.isRevision && entry.delta != null && (
                          <div style={{ fontSize: '0.7rem', color: entry.delta >= 0 ? '#166534' : '#dc2626', fontWeight: '600' }}>
                            {entry.delta >= 0 ? `+${fmt(entry.delta)}` : `-${fmt(Math.abs(entry.delta))}`} adjustment · New total: {fmt(entry.fullAmount)}
                          </div>
                        )}
                        {entry.isPending && entry.previousApprovedAmount && (
                          <div style={{ fontSize: '0.7rem', color: '#b45309', fontStyle: 'italic' }}>
                            Previous: {fmt(entry.previousApprovedAmount)} — awaiting re-approval
                          </div>
                        )}
                      </td>
                      <td style={{ ...cs, textAlign: 'center', color: 'var(--gray-500)' }}>{entry.qnty || '—'}</td>

                      <td style={{ ...cs, textAlign: 'right' }}>
                        {entry.type === 'payment'
                          ? <Amt value={entry.paymentReceived} color="#0369a1" />
                          : <span style={{ color: 'var(--gray-300)' }}>—</span>}
                      </td>

                      <td style={{ ...cs, textAlign: 'right' }}>
                        {entry.isPending ? (
                          <span style={{ fontSize: '0.75rem', color: '#b45309' }}>Pending</span>
                        ) : entry.type === 'payment' ? (
                          <span style={{ color: 'var(--gray-300)' }}>—</span>
                        ) : entry.saleAmount !== 0 ? (
                          <span style={{
                            fontWeight: '700', whiteSpace: 'nowrap',
                            color: entry.isRevision
                              ? (entry.saleAmount >= 0 ? '#166534' : '#dc2626')
                              : 'var(--primary-600)'
                          }}>
                            {entry.isRevision && entry.saleAmount > 0 ? '+' : ''}{fmt(entry.saleAmount)}
                          </span>
                        ) : (
                          <span style={{ color: 'var(--gray-300)' }}>—</span>
                        )}
                      </td>

                      <td style={{ ...cs, textAlign: 'right' }}>
                        {entry.isPending ? (
                          <span style={{ fontSize: '0.75rem', color: '#b45309' }}>—</span>
                        ) : (
                          <>
                            <Amt value={Math.abs(entry.balance)} color={entry.balance > 0 ? '#dc2626' : entry.balance < 0 ? 'var(--success-600)' : 'var(--gray-400)'} />
                            {entry.balance === 0 && <span style={{ marginLeft: '0.2rem', color: 'var(--success-600)', fontSize: '0.75rem' }}>✓</span>}
                          </>
                        )}
                      </td>
                    </tr>
                  ))
                }
              </tbody>
              {ledger.length > 0 && !isPend && (
                <tfoot>
                  <tr style={{ backgroundColor: lastBal > 0 ? '#fef2f2' : '#f0fdf4', borderTop: '2px solid var(--gray-200)' }}>
                    <td colSpan="5" style={{ ...cs, textAlign: 'right', fontWeight: '700', color: 'var(--gray-700)', borderBottom: 'none' }}>
                      {lastBal > 0 ? 'BALANCE DUE' : lastBal < 0 ? 'ADVANCE PAID' : 'FULLY CLEARED ✓'}
                    </td>
                    <td style={{ ...cs, textAlign: 'right', borderBottom: 'none' }}>
                      <Amt value={Math.abs(lastBal)} color={lastBal > 0 ? '#dc2626' : 'var(--success-600)'} size="1.1rem" />
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>

        {showModal && <PaymentModal form={form} setForm={setForm} approvedInvoices={approvedInvoices} saving={saving} onSubmit={handleAddPayment} onClose={() => setShowModal(false)} />}
      </div>
    );
  }

  /* ══ ALL INVOICES ══ */
  const filtered = invoices.filter(inv =>
    inv.invoiceNumber?.toLowerCase().includes(search.toLowerCase()) ||
    inv.partyName?.toLowerCase().includes(search.toLowerCase())
  );
  const grandSale = approvedInvoices.reduce((s, q) => s + (q.approvedAmount || 0), 0);

  // BUG FIX: grandPaid must only sum payments for invoices that actually exist.
  // Previously it summed ALL payments (including those for deleted queries),
  // causing grandPaid to be inflated and grandBal to be incorrectly negative.
  const grandPaid = activePayments.reduce((s, p) => s + (p.amount || 0), 0);
  const grandBal  = grandSale - grandPaid;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '0.75rem' }}>
        <h1 style={{ fontSize: 'clamp(1.25rem,5vw,1.875rem)', fontWeight: '700', color: 'var(--gray-900)', margin: 0 }}>Sale Party A/C</h1>
        <button className="btn btn-primary btn-sm" onClick={() => openAddPayment(null)}>+ Add Payment</button>
      </div>

      {invoices.length > 0 && (
        <input type="text" value={search} onChange={e => setSearch(e.target.value)}
          placeholder="🔍  Search invoice or party name..."
          style={{ width: '100%', maxWidth: '400px', padding: '0.5rem 0.875rem', border: '1px solid var(--gray-300)', borderRadius: 'var(--radius-md)', fontSize: '0.875rem', boxSizing: 'border-box', marginBottom: '1.25rem' }} />
      )}

      {approvedInvoices.length > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(130px,1fr))', gap: '0.75rem', marginBottom: '1.25rem' }}>
          {[
            { label: 'Total Sales',       value: grandSale, color: 'var(--primary-600)', bg: 'var(--primary-50)' },
            { label: 'Total Received',    value: grandPaid, color: 'var(--success-600)', bg: '#f0fdf4' },
            { label: 'Total Balance Due', value: grandBal,  color: grandBal > 0 ? '#dc2626' : 'var(--success-600)', bg: grandBal > 0 ? '#fef2f2' : '#f0fdf4' },
          ].map(({ label, value, color, bg }) => (
            <div key={label} className="card" style={{ padding: '1rem', backgroundColor: bg, border: `1px solid ${color}33` }}>
              <div style={{ fontSize: '0.69rem', color: 'var(--gray-500)', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.375rem' }}>{label}</div>
              <Amt value={value} color={color} size="1.2rem" />
            </div>
          ))}
        </div>
      )}

      {invoices.length === 0 ? (
        <div className="card" style={{ padding: '3rem', textAlign: 'center', color: 'var(--gray-400)' }}>
          <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>📒</div>
          <div style={{ fontWeight: '500' }}>No approved invoices yet.</div>
        </div>
      ) : (
        <>
          {/* Mobile */}
          <div className="spa-mobile-list">
            {filtered.length === 0
              ? <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--gray-400)' }}>No results for "{search}"</div>
              : filtered.map(inv => {
                  const s = getSummary(inv);
                  return (
                    <div key={inv.id} className="card" style={{ marginBottom: '0.75rem', padding: '1rem', cursor: 'pointer' }} onClick={() => setSelected(inv)}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.5rem' }}>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.375rem', flexWrap: 'wrap' }}>
                            <span style={{ fontWeight: '700', color: 'var(--primary-700)', fontSize: '1rem' }}>{inv.invoiceNumber}</span>
                            {s.isPending && <span style={{ fontSize: '0.65rem', fontWeight: '600', padding: '0.1rem 0.4rem', borderRadius: '999px', backgroundColor: '#fef9c3', color: '#a16207' }}>re-approval</span>}
                            {inv.approvalHistory?.length > 1 && !s.isPending && <span style={{ fontSize: '0.65rem', fontWeight: '600', padding: '0.1rem 0.4rem', borderRadius: '999px', backgroundColor: '#f0fdf4', color: '#166534' }}>{inv.approvalHistory.length} approvals</span>}
                          </div>
                          <div style={{ fontSize: '0.8rem', color: 'var(--gray-500)', marginTop: '0.125rem' }}>{inv.partyName}</div>
                        </div>
                        <span style={{ fontSize: '0.72rem', fontWeight: '600', padding: '0.2rem 0.6rem', borderRadius: '999px', whiteSpace: 'nowrap', backgroundColor: s.isPending ? '#fef9c3' : s.balance > 0 ? '#fef2f2' : '#f0fdf4', color: s.isPending ? '#a16207' : s.balance > 0 ? '#dc2626' : 'var(--success-600)' }}>
                          {s.isPending ? '⏳ Pending' : s.balance > 0 ? 'Due' : '✓ Cleared'}
                        </span>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.25rem', textAlign: 'center' }}>
                        {[
                          { label: 'Invoice', value: s.isPending ? null : s.invoiceAmount, color: 'var(--primary-600)' },
                          { label: 'Paid',    value: s.totalPaid,                           color: 'var(--success-600)' },
                          { label: 'Balance', value: s.isPending ? null : s.balance,        color: s.balance > 0 ? '#dc2626' : 'var(--success-600)' },
                        ].map(({ label, value, color }) => (
                          <div key={label}>
                            <div style={{ fontSize: '0.65rem', color: 'var(--gray-400)', textTransform: 'uppercase', marginBottom: '0.2rem' }}>{label}</div>
                            {value === null ? <span style={{ fontSize: '0.75rem', color: '#b45309', fontWeight: '600' }}>Pending</span> : <Amt value={value} color={color} size="0.875rem" />}
                          </div>
                        ))}
                      </div>
                      <div style={{ marginTop: '0.625rem', textAlign: 'right', fontSize: '0.8rem', color: 'var(--primary-500)', fontWeight: '600' }}>View Ledger →</div>
                    </div>
                  );
                })
            }
          </div>

          {/* Desktop */}
          <div className="card spa-desktop-table">
            <div style={{ padding: '1rem 1.25rem', borderBottom: '2px solid var(--gray-200)', fontWeight: '700', fontSize: '1rem', color: 'var(--gray-800)', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              All Invoices
              <span style={{ fontSize: '0.8125rem', fontWeight: '500', color: 'var(--gray-400)' }}>
                {filtered.length} invoice{filtered.length !== 1 ? 's' : ''}{search && ` of ${invoices.length}`}
              </span>
            </div>
            <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '580px' }}>
                <thead>
                  <tr>
                    {[['Invoice No.','left'],['Party Name','left'],['Date','left'],['Invoice Amount','right'],['Payment Received','right'],['Balance Due','right'],['Status','center']].map(([h,a]) => (
                      <th key={h} style={{ ...ths, textAlign: a }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.length === 0
                    ? <tr><td colSpan="7" style={{ ...cs, textAlign: 'center', color: 'var(--gray-400)', padding: '2rem' }}>No results for "{search}"</td></tr>
                    : filtered.map(inv => {
                        const s = getSummary(inv);
                        return (
                          <tr key={inv.id} style={{ cursor: 'pointer', transition: 'background 0.15s' }}
                            onClick={() => setSelected(inv)}
                            onMouseEnter={e => e.currentTarget.style.backgroundColor = 'var(--primary-50)'}
                            onMouseLeave={e => e.currentTarget.style.backgroundColor = ''}>
                            <td style={{ ...cs, fontWeight: '700', color: 'var(--primary-700)' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.375rem', flexWrap: 'wrap' }}>
                                {inv.invoiceNumber}
                                {s.isPending && <span style={{ fontSize: '0.65rem', fontWeight: '600', padding: '0.1rem 0.375rem', borderRadius: '999px', backgroundColor: '#fef9c3', color: '#a16207' }}>re-approval</span>}
                                {inv.approvalHistory?.length > 1 && !s.isPending && <span style={{ fontSize: '0.65rem', fontWeight: '600', padding: '0.1rem 0.375rem', borderRadius: '999px', backgroundColor: '#f0fdf4', color: '#166534' }}>{inv.approvalHistory.length}×</span>}
                                <span style={{ fontSize: '0.75rem', color: 'var(--gray-400)', fontWeight: '400' }}>→</span>
                              </div>
                            </td>
                            <td style={{ ...cs, fontWeight: '500', color: 'var(--gray-800)' }}>{inv.partyName}</td>
                            <td style={{ ...cs, color: 'var(--gray-500)', fontSize: '0.8125rem' }}>{inv.createdAt}</td>
                            <td style={{ ...cs, textAlign: 'right' }}>
                              {s.isPending ? <span style={{ fontSize: '0.8rem', color: '#b45309', fontWeight: '600' }}>Pending</span> : <Amt value={s.invoiceAmount} color="var(--gray-700)" />}
                            </td>
                            <td style={{ ...cs, textAlign: 'right' }}><Amt value={s.totalPaid} color="var(--success-600)" /></td>
                            <td style={{ ...cs, textAlign: 'right' }}>
                              {s.isPending ? <span style={{ fontSize: '0.8rem', color: '#b45309', fontWeight: '600' }}>—</span> : <Amt value={s.balance} color={s.balance > 0 ? '#dc2626' : 'var(--success-600)'} />}
                            </td>
                            <td style={{ ...cs, textAlign: 'center' }}>
                              <span style={{ fontSize: '0.75rem', fontWeight: '600', padding: '0.25rem 0.625rem', borderRadius: '999px', backgroundColor: s.isPending ? '#fef9c3' : s.balance > 0 ? '#fef2f2' : '#f0fdf4', color: s.isPending ? '#a16207' : s.balance > 0 ? '#dc2626' : 'var(--success-600)' }}>
                                {s.isPending ? '⏳ Re-approval' : s.balance > 0 ? 'Pending' : '✓ Cleared'}
                              </span>
                            </td>
                          </tr>
                        );
                      })
                  }
                </tbody>
                <tfoot>
                  <tr style={{ backgroundColor: 'var(--gray-100)', borderTop: '2px solid var(--gray-300)' }}>
                    <td colSpan="3" style={{ ...cs, fontWeight: '700', color: 'var(--gray-700)', borderBottom: 'none' }}>TOTAL ({approvedInvoices.length} approved)</td>
                    <td style={{ ...cs, textAlign: 'right', borderBottom: 'none' }}><Amt value={grandSale} color="var(--gray-800)" size="1rem" /></td>
                    <td style={{ ...cs, textAlign: 'right', borderBottom: 'none' }}><Amt value={grandPaid} color="var(--success-600)" size="1rem" /></td>
                    <td style={{ ...cs, textAlign: 'right', borderBottom: 'none' }}><Amt value={grandBal} color={grandBal > 0 ? '#dc2626' : 'var(--success-600)'} size="1rem" /></td>
                    <td style={{ ...cs, borderBottom: 'none' }} />
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </>
      )}

      {showModal && <PaymentModal form={form} setForm={setForm} approvedInvoices={approvedInvoices} saving={saving} onSubmit={handleAddPayment} onClose={() => setShowModal(false)} />}

      <style>{`
        .spa-mobile-list  { display: none; }
        .spa-desktop-table{ display: block; }
        @media (max-width: 640px) {
          .spa-mobile-list   { display: block !important; }
          .spa-desktop-table { display: none  !important; }
        }
      `}</style>
    </div>
  );
};

export default SalePartyAccount;