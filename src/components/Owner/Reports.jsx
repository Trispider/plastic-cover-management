// src/components/Owner/Reports.jsx
import React, { useState, useEffect, useMemo } from 'react';
import { subscribeToSalesQueries, subscribeToPurchases } from '../../firebase/services';
import { collection, onSnapshot, query, orderBy } from 'firebase/firestore';
import { db } from '../../firebase/config';

/* ─────────────────────────────────────────────────────────────
   HELPERS
───────────────────────────────────────────────────────────── */
const fmt = (v) => `₹${(parseFloat(v) || 0).toLocaleString('en-IN')}`;
const fmtNum = (v) => (parseFloat(v) || 0).toLocaleString('en-IN');

const MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

const parseDate = (d) => {
  if (!d) return null;
  if (d instanceof Date) return d;
  if (typeof d === 'string') return new Date(d);
  return null;
};

const toYMD = (d) => {
  const dt = parseDate(d);
  if (!dt || isNaN(dt)) return '';
  return dt.toISOString().split('T')[0];
};

const toYM = (d) => {
  const dt = parseDate(d);
  if (!dt || isNaN(dt)) return '';
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
};

const toYear = (d) => {
  const dt = parseDate(d);
  if (!dt || isNaN(dt)) return '';
  return String(dt.getFullYear());
};

const labelMonth = (ym) => {
  if (!ym) return '';
  const [y, m] = ym.split('-');
  return `${MONTHS[parseInt(m) - 1]} ${y}`;
};

/* ─────────────────────────────────────────────────────────────
   PDF GENERATOR  (pure HTML → html2canvas → jsPDF)
───────────────────────────────────────────────────────────── */
const generateReportPDF = async (title, subtitleLines, tableHeaders, tableRows, summaryRows) => {
  const container = document.createElement('div');
  container.style.cssText = `
    position:absolute;left:-9999px;top:0;
    width:900px;padding:48px;background:white;
    font-family:Arial,sans-serif;color:#111;
  `;

  const thStyle = `padding:9px 12px;background:#1e3a5f;color:white;
    text-align:left;font-size:11px;border:1px solid #1e3a5f;`;
  const tdStyle = `padding:8px 12px;font-size:11px;border:1px solid #e5e7eb;`;
  const tdRStyle = `${tdStyle}text-align:right;`;

  const theadCells = tableHeaders
    .map((h, i) => `<th style="${i >= tableHeaders.length - 3 ? thStyle + 'text-align:right;' : thStyle}">${h}</th>`)
    .join('');

  const tbodyRows = tableRows.map((row, ri) => {
    const bg = ri % 2 === 0 ? '#ffffff' : '#f9fafb';
    const cells = row.map((cell, ci) =>
      `<td style="${ci >= row.length - 3 ? tdRStyle : tdStyle}background:${bg};">${cell}</td>`
    ).join('');
    return `<tr>${cells}</tr>`;
  }).join('');

  const summaryHtml = summaryRows.map(([label, value]) => `
    <tr>
      <td style="padding:6px 12px;font-size:12px;font-weight:600;color:#374151;">${label}</td>
      <td style="padding:6px 12px;font-size:13px;font-weight:700;color:#1e3a5f;text-align:right;">${value}</td>
    </tr>
  `).join('');

  container.innerHTML = `
    <div style="border-bottom:3px solid #1e3a5f;padding-bottom:16px;margin-bottom:20px;">
      <div style="font-size:22px;font-weight:800;color:#1e3a5f;">${title}</div>
      ${subtitleLines.map(l => `<div style="font-size:12px;color:#6b7280;margin-top:4px;">${l}</div>`).join('')}
    </div>
    ${summaryRows.length ? `
      <table style="width:320px;border-collapse:collapse;margin-bottom:20px;border:1px solid #e5e7eb;border-radius:6px;overflow:hidden;">
        ${summaryHtml}
      </table>
    ` : ''}
    <table style="width:100%;border-collapse:collapse;">
      <thead><tr>${theadCells}</tr></thead>
      <tbody>${tbodyRows || `<tr><td colspan="${tableHeaders.length}" style="${tdStyle}text-align:center;color:#9ca3af;padding:24px;">No data</td></tr>`}</tbody>
    </table>
    <div style="margin-top:32px;font-size:10px;color:#9ca3af;border-top:1px solid #e5e7eb;padding-top:12px;">
      Generated on ${new Date().toLocaleString('en-IN')} · Plastic Cover Management System
    </div>
  `;

  document.body.appendChild(container);
  try {
    const html2canvas = (await import('html2canvas')).default;
    const { jsPDF } = await import('jspdf');
    const canvas = await html2canvas(container, { scale: 2, useCORS: true, logging: false, backgroundColor: '#fff' });
    const pdf = new jsPDF('p', 'mm', 'a4');
    const pw = 210, ph = 297;
    const imgW = pw;
    const imgH = (canvas.height * imgW) / canvas.width;
    let yPos = 0;
    while (yPos < imgH) {
      const srcY = (yPos / imgH) * canvas.height;
      const sliceH = Math.min(ph, imgH - yPos);
      const sliceCanvas = document.createElement('canvas');
      sliceCanvas.width = canvas.width;
      sliceCanvas.height = (sliceH / imgH) * canvas.height;
      const ctx = sliceCanvas.getContext('2d');
      ctx.drawImage(canvas, 0, -srcY);
      pdf.addImage(sliceCanvas.toDataURL('image/png'), 'PNG', 0, 0, imgW, sliceH);
      yPos += sliceH;
      if (yPos < imgH) pdf.addPage();
    }
    document.body.removeChild(container);
    const blob = pdf.output('blob');
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `${title.replace(/\s+/g, '_')}.pdf`;
    document.body.appendChild(a); a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  } catch (e) {
    if (document.body.contains(container)) document.body.removeChild(container);
    throw e;
  }
};

/* ─────────────────────────────────────────────────────────────
   SUB-COMPONENTS
───────────────────────────────────────────────────────────── */
const Card = ({ label, value, sub, color = 'var(--primary-600)', bg = 'var(--primary-50)' }) => (
  <div style={{ background: 'white', borderRadius: 'var(--radius-lg)', padding: '1.25rem', border: '1px solid var(--gray-200)', boxShadow: 'var(--shadow-sm)' }}>
    <div style={{ fontSize: '0.8rem', color: 'var(--gray-500)', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.5rem' }}>{label}</div>
    <div style={{ fontSize: '1.5rem', fontWeight: '800', color }}>{value}</div>
    {sub && <div style={{ fontSize: '0.78rem', color: 'var(--gray-400)', marginTop: '0.2rem' }}>{sub}</div>}
  </div>
);

const SectionHeader = ({ title, onDownload, downloading }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.875rem' }}>
    <h3 style={{ fontSize: '1.05rem', fontWeight: '700', color: 'var(--gray-800)', margin: 0 }}>{title}</h3>
    <button
      onClick={onDownload}
      disabled={downloading}
      style={{ display: 'flex', alignItems: 'center', gap: '0.375rem', padding: '0.4rem 0.875rem', background: downloading ? 'var(--gray-200)' : '#1e3a5f', color: downloading ? 'var(--gray-500)' : 'white', border: 'none', borderRadius: 'var(--radius-md)', fontSize: '0.8rem', fontWeight: '600', cursor: downloading ? 'not-allowed' : 'pointer' }}
    >
      {downloading ? '⏳ Generating...' : '⬇ Download PDF'}
    </button>
  </div>
);

const Table = ({ headers, rows, emptyMsg = 'No data', colAlign = [] }) => (
  <div style={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8125rem', minWidth: '520px' }}>
      <thead>
        <tr>
          {headers.map((h, i) => (
            <th key={i} style={{ padding: '0.625rem 0.75rem', background: '#1e3a5f', color: 'white', fontWeight: '700', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.04em', textAlign: colAlign[i] || 'left', whiteSpace: 'nowrap', borderBottom: '2px solid #163057' }}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.length === 0
          ? <tr><td colSpan={headers.length} style={{ textAlign: 'center', padding: '2rem', color: 'var(--gray-400)' }}>{emptyMsg}</td></tr>
          : rows.map((row, ri) => (
            <tr key={ri} style={{ backgroundColor: ri % 2 === 0 ? 'white' : '#f9fafb' }}>
              {row.map((cell, ci) => (
                <td key={ci} style={{ padding: '0.625rem 0.75rem', borderBottom: '1px solid var(--gray-100)', color: 'var(--gray-800)', textAlign: colAlign[ci] || 'left', whiteSpace: ci === 0 ? 'nowrap' : undefined }}>
                  {cell}
                </td>
              ))}
            </tr>
          ))
        }
      </tbody>
    </table>
  </div>
);

const TabBar = ({ tabs, active, onChange }) => (
  <div style={{ display: 'flex', gap: '0.375rem', flexWrap: 'wrap', marginBottom: '1.25rem' }}>
    {tabs.map(t => (
      <button key={t.id} onClick={() => onChange(t.id)}
        style={{ padding: '0.45rem 1rem', borderRadius: 'var(--radius-md)', border: '1px solid', fontSize: '0.8125rem', fontWeight: '600', cursor: 'pointer', transition: 'all 0.15s', background: active === t.id ? '#1e3a5f' : 'white', color: active === t.id ? 'white' : 'var(--gray-600)', borderColor: active === t.id ? '#1e3a5f' : 'var(--gray-300)' }}>
        {t.label}
      </button>
    ))}
  </div>
);

/* ─────────────────────────────────────────────────────────────
   MAIN COMPONENT
───────────────────────────────────────────────────────────── */
const Reports = () => {
  const [salesData, setSalesData]       = useState([]);
  const [purchaseData, setPurchaseData] = useState([]);
  const [payments, setPayments]         = useState([]);
  const [loading, setLoading]           = useState(true);
  const [activeReport, setActiveReport] = useState('overview');
  const [period, setPeriod]             = useState('monthly');
  const [filterYear, setFilterYear]     = useState(String(new Date().getFullYear()));
  const [filterMonth, setFilterMonth]   = useState(String(new Date().getMonth() + 1).padStart(2, '0'));
  const [filterParty, setFilterParty]   = useState('');
  const [downloading, setDownloading]   = useState('');
  const [isMobile, setIsMobile]         = useState(window.innerWidth < 768);

  useEffect(() => {
    const r = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', r);
    return () => window.removeEventListener('resize', r);
  }, []);

  useEffect(() => {
    let loaded = 0;
    const done = () => { loaded++; if (loaded >= 3) setLoading(false); };

    const u1 = subscribeToSalesQueries((d) => { setSalesData(d); done(); });
    const u2 = subscribeToPurchases((d) => { setPurchaseData(d); done(); });
    const q  = query(collection(db, 'partyPayments'), orderBy('createdAt', 'desc'));
    const u3 = onSnapshot(q, (snap) => {
      setPayments(snap.docs.map(d => ({
        id: d.id, ...d.data(),
        date: d.data().date || d.data().createdAt?.toDate?.()?.toISOString?.()?.split('T')[0] || ''
      })));
      done();
    });
    return () => { u1(); u2(); u3(); };
  }, []);

  /* ── derived ── */
  const approvedSales = useMemo(() => salesData.filter(q => q.status === 'approved'), [salesData]);

  const years = useMemo(() => {
    const s = new Set([
      ...approvedSales.map(q => toYear(q.createdAt)),
      ...purchaseData.map(p => toYear(p.date)),
    ].filter(Boolean));
    return [...s].sort().reverse();
  }, [approvedSales, purchaseData]);

  const parties = useMemo(() => [...new Set(approvedSales.map(q => q.partyName).filter(Boolean))].sort(), [approvedSales]);

  /**
   * BUG FIX: Build a Set of active invoice numbers so that ALL payment
   * aggregations in Reports are scoped only to existing (non-deleted) invoices.
   *
   * Previously, deleted salesQuery docs left behind orphaned partyPayments.
   * Those orphaned payments were included in:
   *   - overview.totalReceived  → inflated "Payment Received" figure
   *   - overview.balance        → showed wrong (lower) outstanding balance
   *   - partyRows pmtMap        → showed wrong "Total Paid" and negative balances
   *   - invoiceRows paid        → wrong paid/balance per invoice
   *
   * With cascade-delete now in services.js this is handled at write time,
   * but this guard also handles any legacy orphaned payments.
   */
  const activeInvoiceNumbers = useMemo(
    () => new Set(salesData.map(q => q.invoiceNumber).filter(Boolean)),
    [salesData]
  );

  // Only payments whose invoice still exists in salesQueries
  const activePayments = useMemo(
    () => payments.filter(p => activeInvoiceNumbers.has(p.invoiceNumber)),
    [payments, activeInvoiceNumbers]
  );

  /* ── filter helpers ── */
  const [filterDay, setFilterDay] = useState(String(new Date().getDate()).padStart(2, '0'));

  const inPeriod = (dateStr) => {
    if (!dateStr) return false;
    if (period === 'annual') return toYear(dateStr) === filterYear;
    if (period === 'monthly') return toYear(dateStr) === filterYear && toYM(dateStr).slice(5) === filterMonth;
    if (period === 'daily') return toYMD(dateStr) === `${filterYear}-${filterMonth}-${filterDay}`;
    return true;
  };

  /* ═══════════════════════════════════════════
     REPORT DATA BUILDERS
  ═══════════════════════════════════════════ */

  /* ── OVERVIEW ── */
  const overview = useMemo(() => {
    const totalSales    = approvedSales.reduce((s, q) => s + (q.approvedAmount || 0), 0);
    const totalKg       = approvedSales.reduce((s, q) => s + (parseFloat(q.totalWeight) || 0), 0);
    const totalPurchase = purchaseData.reduce((s, p) => s + (p.amount || 0), 0);
    // BUG FIX: Use activePayments — orphaned payments (from deleted invoices) must
    // not inflate "Payment Received" or deflate "Outstanding Balance".
    const totalReceived = activePayments.reduce((s, p) => s + (p.amount || 0), 0);
    const balance       = totalSales - totalReceived;
    const profit        = totalSales - totalPurchase;
    return { totalSales, totalKg, totalPurchase, totalReceived, balance, profit };
  }, [approvedSales, purchaseData, activePayments]);

  /* ── SALES by period ── */
  const salesRows = useMemo(() => {
    const filtered = approvedSales.filter(q => {
      const d = q.createdAt;
      if (period === 'annual')  return toYear(d) === filterYear;
      if (period === 'monthly') return toYear(d) === filterYear && toYM(d).slice(5) === filterMonth;
      if (period === 'daily')   return toYMD(d) === `${filterYear}-${filterMonth}-${filterDay}`;
      return true;
    }).filter(q => !filterParty || q.partyName === filterParty);

    if (period === 'annual') {
      const map = {};
      filtered.forEach(q => {
        const key = toYM(q.createdAt);
        if (!map[key]) map[key] = { label: labelMonth(key), amount: 0, kg: 0, count: 0, bags: 0 };
        map[key].amount += q.approvedAmount || 0;
        map[key].kg     += parseFloat(q.totalWeight) || 0;
        map[key].count  += 1;
        map[key].bags   += q.totalBags || 0;
      });
      return Object.entries(map).sort(([a],[b]) => a < b ? -1 : 1)
        .map(([, v]) => [v.label, v.count, fmtNum(v.bags), `${fmtNum(v.kg)} kg`, fmt(v.amount)]);
    }
    return filtered
      .sort((a, b) => (a.createdAt > b.createdAt ? -1 : 1))
      .map(q => [q.createdAt, q.invoiceNumber, q.partyName, q.managerName, q.totalBags, `${parseFloat(q.totalWeight)||0} kg`, fmt(q.approvedAmount)]);
  }, [approvedSales, period, filterYear, filterMonth, filterDay, filterParty]);

  /* ── PURCHASE by period ── */
  const purchaseRows = useMemo(() => {
    const filtered = purchaseData.filter(p => {
      if (period === 'annual')  return toYear(p.date) === filterYear;
      if (period === 'monthly') return toYear(p.date) === filterYear && toYM(p.date).slice(5) === filterMonth;
      if (period === 'daily')   return toYMD(p.date) === `${filterYear}-${filterMonth}-${filterDay}`;
      return true;
    });
    return filtered
      .sort((a, b) => (a.date > b.date ? -1 : 1))
      .map(p => [p.date, p.name, p.items, fmtNum(p.qty), fmt(p.rate), fmt(p.amount)]);
  }, [purchaseData, period, filterYear, filterMonth, filterDay]);

  /* ── PARTY ACCOUNT ── */
  const partyRows = useMemo(() => {
    const map = {};
    approvedSales.forEach(q => {
      if (!map[q.partyName]) map[q.partyName] = { invoices: 0, bags: 0, kg: 0, sales: 0 };
      map[q.partyName].invoices += 1;
      map[q.partyName].bags    += q.totalBags || 0;
      map[q.partyName].kg      += parseFloat(q.totalWeight) || 0;
      map[q.partyName].sales   += q.approvedAmount || 0;
    });

    // BUG FIX: Build pmtMap only from activePayments.
    // Previously ALL payments were used, so payments for deleted invoices
    // inflated "Total Paid" for parties, causing incorrect (sometimes negative) balances.
    const pmtMap = {};
    activePayments.forEach(p => {
      if (!pmtMap[p.partyName]) pmtMap[p.partyName] = 0;
      pmtMap[p.partyName] += p.amount || 0;
    });

    return Object.entries(map)
      .map(([name, v]) => {
        const paid = pmtMap[name] || 0;
        return [name, v.invoices, fmtNum(v.bags), `${fmtNum(v.kg)} kg`, fmt(v.sales), fmt(paid), fmt(v.sales - paid)];
      })
      .sort((a, b) => {
        const aVal = parseFloat(a[4].replace(/[₹,]/g, '')) || 0;
        const bVal = parseFloat(b[4].replace(/[₹,]/g, '')) || 0;
        return bVal - aVal;
      });
  }, [approvedSales, activePayments]);

  /* ── INVOICE DETAIL ── */
  const invoiceRows = useMemo(() => {
    const filtered = approvedSales
      .filter(q => !filterParty || q.partyName === filterParty)
      .sort((a, b) => (a.createdAt > b.createdAt ? -1 : 1));
    return filtered.map(q => {
      // BUG FIX: Use activePayments — the old code used `payments` directly,
      // which could include payments for other (now deleted) invoices if
      // invoiceNumber collisions somehow occurred, or pick up residual state.
      const paid    = activePayments.filter(p => p.invoiceNumber === q.invoiceNumber).reduce((s, p) => s + (p.amount || 0), 0);
      const balance = (q.approvedAmount || 0) - paid;
      return [q.createdAt, q.invoiceNumber, q.partyName, q.managerName, q.totalBags, fmt(q.approvedAmount), fmt(paid), fmt(balance), balance > 0 ? '⚠ Pending' : '✓ Cleared'];
    });
  }, [approvedSales, activePayments, filterParty]);

  /* ── MONTHLY COMPARISON ── */
  const monthlyCompRows = useMemo(() => {
    const rows = [];
    for (let m = 1; m <= 12; m++) {
      const mm   = String(m).padStart(2,'0');
      const ym   = `${filterYear}-${mm}`;
      const sale = approvedSales.filter(q => toYM(q.createdAt) === ym).reduce((s, q) => s + (q.approvedAmount || 0), 0);
      const purch= purchaseData.filter(p => toYM(p.date) === ym).reduce((s, p) => s + (p.amount || 0), 0);
      rows.push([MONTHS[m-1], fmt(sale), fmt(purch), fmt(sale - purch)]);
    }
    return rows;
  }, [approvedSales, purchaseData, filterYear]);

  /* ═══════════════════════════════════════════
     PDF HANDLERS
  ═══════════════════════════════════════════ */
  const dlSales = async () => {
    setDownloading('sales');
    try {
      const isAnnual = period === 'annual';
      const hdrs  = isAnnual ? ['Month','Invoices','Bags','Weight','Amount'] : ['Date','Invoice','Party','Manager','Bags','Weight','Amount'];
      const total = salesRows.reduce((s, r) => s + (parseFloat(r[r.length-1].replace(/[₹,]/g,'')) || 0), 0);
      const subLines = [
        period === 'annual'  ? `Year: ${filterYear}` :
        period === 'monthly' ? `Month: ${MONTHS[parseInt(filterMonth)-1]} ${filterYear}` :
        `Date: ${filterYear}-${filterMonth}-${filterDay}`,
        filterParty ? `Party: ${filterParty}` : 'All Parties'
      ];
      await generateReportPDF(`Sales Report`, subLines, hdrs, salesRows, [['Total Amount', fmt(total)]]);
    } catch (e) { alert('PDF error: ' + e.message); }
    setDownloading('');
  };

  const dlPurchase = async () => {
    setDownloading('purchase');
    try {
      const hdrs  = ['Date','Supplier','Items','Qty','Rate','Amount'];
      const total = purchaseRows.reduce((s, r) => s + (parseFloat(r[r.length-1].replace(/[₹,]/g,'')) || 0), 0);
      const subLines = [
        period === 'annual'  ? `Year: ${filterYear}` :
        period === 'monthly' ? `Month: ${MONTHS[parseInt(filterMonth)-1]} ${filterYear}` :
        `Date: ${filterYear}-${filterMonth}-${filterDay}`
      ];
      await generateReportPDF(`Purchase Report`, subLines, hdrs, purchaseRows, [['Total Amount', fmt(total)]]);
    } catch (e) { alert('PDF error: ' + e.message); }
    setDownloading('');
  };

  const dlParty = async () => {
    setDownloading('party');
    try {
      const hdrs = ['Party Name','Invoices','Bags','Weight','Total Sales','Total Paid','Balance'];
      const ts   = partyRows.reduce((s, r) => s + (parseFloat(r[4].replace(/[₹,]/g,'')) || 0), 0);
      const tp   = partyRows.reduce((s, r) => s + (parseFloat(r[5].replace(/[₹,]/g,'')) || 0), 0);
      await generateReportPDF(`Party Account Summary`, ['All Time'], hdrs, partyRows, [['Total Sales', fmt(ts)], ['Total Paid', fmt(tp)], ['Total Balance', fmt(ts - tp)]]);
    } catch (e) { alert('PDF error: ' + e.message); }
    setDownloading('');
  };

  const dlInvoice = async () => {
    setDownloading('invoice');
    try {
      const hdrs = ['Date','Invoice','Party','Manager','Bags','Amount','Paid','Balance','Status'];
      const ts   = invoiceRows.reduce((s, r) => s + (parseFloat(r[5].replace(/[₹,]/g,'')) || 0), 0);
      await generateReportPDF(`Invoice Summary`, [filterParty || 'All Parties'], hdrs, invoiceRows, [['Grand Total', fmt(ts)]]);
    } catch (e) { alert('PDF error: ' + e.message); }
    setDownloading('');
  };

  const dlMonthly = async () => {
    setDownloading('monthly');
    try {
      const hdrs = ['Month', 'Sales', 'Purchase', 'Profit'];
      await generateReportPDF(`Monthly Comparison ${filterYear}`, [`Year: ${filterYear}`], hdrs, monthlyCompRows, []);
    } catch (e) { alert('PDF error: ' + e.message); }
    setDownloading('');
  };

  const dlOverview = async () => {
    setDownloading('overview');
    try {
      await generateReportPDF(`Business Overview Report`, [`As of ${new Date().toLocaleDateString('en-IN')}`], ['Metric','Value'], [
        ['Total Sales (Approved)',   fmt(overview.totalSales)],
        ['Total Sales Weight',       `${fmtNum(overview.totalKg)} kg`],
        ['Total Purchase',           fmt(overview.totalPurchase)],
        ['Payment Received',         fmt(overview.totalReceived)],
        ['Outstanding Balance',      fmt(overview.balance)],
        ['Gross Profit',             fmt(overview.profit)],
        ['Total Invoices',           String(approvedSales.length)],
        ['Total Purchase Entries',   String(purchaseData.length)],
      ], []);
    } catch (e) { alert('PDF error: ' + e.message); }
    setDownloading('');
  };

  /* ═══════════════════════════════════════════
     FILTER BAR
  ═══════════════════════════════════════════ */
  const FilterBar = () => (
    <div style={{ display: 'flex', gap: '0.625rem', flexWrap: 'wrap', alignItems: 'flex-end', padding: '1rem', background: 'white', borderRadius: 'var(--radius-lg)', border: '1px solid var(--gray-200)', marginBottom: '1.25rem' }}>
      <div>
        <div style={{ fontSize: '0.7rem', fontWeight: '600', color: 'var(--gray-500)', marginBottom: '0.25rem', textTransform: 'uppercase' }}>Period</div>
        <div style={{ display: 'flex', gap: '0.25rem' }}>
          {['daily', 'monthly', 'annual'].map(p => (
            <button key={p} onClick={() => setPeriod(p)}
              style={{ padding: '0.35rem 0.75rem', borderRadius: 'var(--radius-md)', border: '1px solid', fontSize: '0.8rem', fontWeight: '600', cursor: 'pointer', background: period === p ? '#1e3a5f' : 'white', color: period === p ? 'white' : 'var(--gray-600)', borderColor: period === p ? '#1e3a5f' : 'var(--gray-300)' }}>
              {p.charAt(0).toUpperCase() + p.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <div>
        <div style={{ fontSize: '0.7rem', fontWeight: '600', color: 'var(--gray-500)', marginBottom: '0.25rem', textTransform: 'uppercase' }}>Year</div>
        <select value={filterYear} onChange={e => setFilterYear(e.target.value)}
          style={{ padding: '0.4rem 0.6rem', border: '1px solid var(--gray-300)', borderRadius: 'var(--radius-md)', fontSize: '0.8rem', background: 'white' }}>
          {(years.length ? years : [String(new Date().getFullYear())]).map(y => <option key={y}>{y}</option>)}
        </select>
      </div>

      {(period === 'monthly' || period === 'daily') && (
        <div>
          <div style={{ fontSize: '0.7rem', fontWeight: '600', color: 'var(--gray-500)', marginBottom: '0.25rem', textTransform: 'uppercase' }}>Month</div>
          <select value={filterMonth} onChange={e => setFilterMonth(e.target.value)}
            style={{ padding: '0.4rem 0.6rem', border: '1px solid var(--gray-300)', borderRadius: 'var(--radius-md)', fontSize: '0.8rem', background: 'white' }}>
            {MONTHS.map((m, i) => <option key={i} value={String(i+1).padStart(2,'0')}>{m}</option>)}
          </select>
        </div>
      )}

      {period === 'daily' && (
        <div>
          <div style={{ fontSize: '0.7rem', fontWeight: '600', color: 'var(--gray-500)', marginBottom: '0.25rem', textTransform: 'uppercase' }}>Day</div>
          <input type="number" min="1" max="31" value={parseInt(filterDay)} onChange={e => setFilterDay(String(e.target.value).padStart(2,'0'))}
            style={{ padding: '0.4rem 0.6rem', border: '1px solid var(--gray-300)', borderRadius: 'var(--radius-md)', fontSize: '0.8rem', width: '60px' }} />
        </div>
      )}

      {(activeReport === 'sales' || activeReport === 'invoice') && (
        <div>
          <div style={{ fontSize: '0.7rem', fontWeight: '600', color: 'var(--gray-500)', marginBottom: '0.25rem', textTransform: 'uppercase' }}>Party</div>
          <select value={filterParty} onChange={e => setFilterParty(e.target.value)}
            style={{ padding: '0.4rem 0.6rem', border: '1px solid var(--gray-300)', borderRadius: 'var(--radius-md)', fontSize: '0.8rem', background: 'white', maxWidth: '160px' }}>
            <option value="">All Parties</option>
            {parties.map(p => <option key={p}>{p}</option>)}
          </select>
        </div>
      )}
    </div>
  );

  /* ═══════════════════════════════════════════
     RENDER
  ═══════════════════════════════════════════ */
  if (loading) return <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--gray-500)' }}>Loading reports...</div>;

  const salesTotal   = salesRows.reduce((s, r) => s + (parseFloat(r[r.length-1].replace(/[₹,]/g,'')) || 0), 0);
  const purchTotal   = purchaseRows.reduce((s, r) => s + (parseFloat(r[r.length-1].replace(/[₹,]/g,'')) || 0), 0);

  return (
    <div>
      <h1 style={{ fontSize: isMobile ? '1.375rem' : '1.875rem', fontWeight: '800', color: '#1e3a5f', marginBottom: isMobile ? '1rem' : '1.75rem' }}>
        📈 Reports
      </h1>

      <TabBar
        tabs={[
          { id: 'overview', label: '🏠 Overview'   },
          { id: 'sales',    label: '💰 Sales'       },
          { id: 'purchase', label: '🧾 Purchase'    },
          { id: 'invoice',  label: '📄 Invoices'    },
          { id: 'party',    label: '👥 Party A/C'   },
          { id: 'monthly',  label: '📅 Monthly Compare' },
        ]}
        active={activeReport}
        onChange={setActiveReport}
      />

      {/* ─── OVERVIEW ─── */}
      {activeReport === 'overview' && (
        <div>
          <SectionHeader title="Business Overview" onDownload={dlOverview} downloading={downloading === 'overview'} />
          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr 1fr' : 'repeat(3, 1fr)', gap: '0.875rem', marginBottom: '1.5rem' }}>
            <Card label="Total Sales"        value={fmt(overview.totalSales)}     sub={`${fmtNum(overview.totalKg)} kg`} color="var(--success-600)" />
            <Card label="Total Purchase"     value={fmt(overview.totalPurchase)}  color="var(--primary-600)"   />
            <Card label="Gross Profit"       value={fmt(overview.profit)}         color={overview.profit >= 0 ? 'var(--success-600)' : '#dc2626'} />
            <Card label="Payment Received"   value={fmt(overview.totalReceived)}  color="var(--success-600)"   />
            <Card label="Outstanding Balance" value={fmt(overview.balance)}       color={overview.balance > 0 ? '#dc2626' : 'var(--success-600)'} />
            <Card label="Total Invoices"     value={approvedSales.length}         color="var(--primary-600)"   />
          </div>

          <div style={{ background: 'white', borderRadius: 'var(--radius-lg)', border: '1px solid var(--gray-200)', padding: '1.25rem' }}>
            <h3 style={{ fontSize: '0.95rem', fontWeight: '700', color: 'var(--gray-800)', marginBottom: '0.875rem' }}>Annual Sales vs Purchase ({new Date().getFullYear()})</h3>
            <Table
              headers={['Month', 'Sales', 'Purchase', 'Profit']}
              rows={monthlyCompRows}
              colAlign={['left','right','right','right']}
            />
          </div>
        </div>
      )}

      {/* ─── SALES ─── */}
      {activeReport === 'sales' && (
        <div>
          <FilterBar />
          <SectionHeader title={`Sales Report — ${period === 'annual' ? filterYear : period === 'monthly' ? `${MONTHS[parseInt(filterMonth)-1]} ${filterYear}` : `${filterYear}-${filterMonth}-${filterDay}`}`}
            onDownload={dlSales} downloading={downloading === 'sales'} />

          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr 1fr' : 'repeat(3,1fr)', gap: '0.875rem', marginBottom: '1.25rem' }}>
            <Card label="Total Sales"   value={fmt(salesTotal)}      color="var(--success-600)" />
            <Card label="Invoices"      value={salesRows.length}     color="var(--primary-600)" />
            <Card label="Avg / Invoice" value={salesRows.length ? fmt(salesTotal / salesRows.length) : '—'} color="#7c3aed" />
          </div>

          <div style={{ background: 'white', borderRadius: 'var(--radius-lg)', border: '1px solid var(--gray-200)', padding: '1.25rem' }}>
            <Table
              headers={period === 'annual' ? ['Month','Invoices','Bags','Weight','Amount'] : ['Date','Invoice','Party','Manager','Bags','Weight','Amount']}
              rows={salesRows}
              colAlign={period === 'annual' ? ['left','right','right','right','right'] : ['left','left','left','left','right','right','right']}
              emptyMsg="No sales data for selected period"
            />
          </div>
        </div>
      )}

      {/* ─── PURCHASE ─── */}
      {activeReport === 'purchase' && (
        <div>
          <FilterBar />
          <SectionHeader title={`Purchase Report — ${period === 'annual' ? filterYear : period === 'monthly' ? `${MONTHS[parseInt(filterMonth)-1]} ${filterYear}` : `${filterYear}-${filterMonth}-${filterDay}`}`}
            onDownload={dlPurchase} downloading={downloading === 'purchase'} />

          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr 1fr' : 'repeat(3,1fr)', gap: '0.875rem', marginBottom: '1.25rem' }}>
            <Card label="Total Purchase" value={fmt(purchTotal)}       color="var(--primary-600)" />
            <Card label="Entries"        value={purchaseRows.length}   color="#7c3aed" />
          </div>

          <div style={{ background: 'white', borderRadius: 'var(--radius-lg)', border: '1px solid var(--gray-200)', padding: '1.25rem' }}>
            <Table
              headers={['Date','Supplier','Items','Qty','Rate','Amount']}
              rows={purchaseRows}
              colAlign={['left','left','left','right','right','right']}
              emptyMsg="No purchase data for selected period"
            />
          </div>
        </div>
      )}

      {/* ─── INVOICE DETAIL ─── */}
      {activeReport === 'invoice' && (
        <div>
          <FilterBar />
          <SectionHeader title="Invoice Details" onDownload={dlInvoice} downloading={downloading === 'invoice'} />

          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr 1fr' : 'repeat(4,1fr)', gap: '0.875rem', marginBottom: '1.25rem' }}>
            <Card label="Total Invoiced"  value={fmt(invoiceRows.reduce((s,r) => s + (parseFloat(r[5].replace(/[₹,]/g,''))||0), 0))} color="var(--primary-600)" />
            <Card label="Total Paid"      value={fmt(invoiceRows.reduce((s,r) => s + (parseFloat(r[6].replace(/[₹,]/g,''))||0), 0))} color="var(--success-600)" />
            <Card label="Total Balance"   value={fmt(invoiceRows.reduce((s,r) => s + (parseFloat(r[7].replace(/[₹,]/g,''))||0), 0))} color="#dc2626" />
            <Card label="Invoices"        value={invoiceRows.length} color="#7c3aed" />
          </div>

          <div style={{ background: 'white', borderRadius: 'var(--radius-lg)', border: '1px solid var(--gray-200)', padding: '1.25rem' }}>
            <Table
              headers={['Date','Invoice','Party','Manager','Bags','Amount','Paid','Balance','Status']}
              rows={invoiceRows}
              colAlign={['left','left','left','left','right','right','right','right','center']}
              emptyMsg="No invoices found"
            />
          </div>
        </div>
      )}

      {/* ─── PARTY ACCOUNT ─── */}
      {activeReport === 'party' && (
        <div>
          <SectionHeader title="Party Account Summary (All Time)" onDownload={dlParty} downloading={downloading === 'party'} />

          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr 1fr' : 'repeat(3,1fr)', gap: '0.875rem', marginBottom: '1.25rem' }}>
            <Card label="Total Parties"  value={partyRows.length} color="var(--primary-600)" />
            <Card label="Total Sales"    value={fmt(partyRows.reduce((s,r) => s + (parseFloat(r[4].replace(/[₹,]/g,''))||0), 0))} color="var(--success-600)" />
            <Card label="Total Balance"  value={fmt(partyRows.reduce((s,r) => s + (parseFloat(r[6].replace(/[₹,]/g,''))||0), 0))} color="#dc2626" />
          </div>

          <div style={{ background: 'white', borderRadius: 'var(--radius-lg)', border: '1px solid var(--gray-200)', padding: '1.25rem' }}>
            <Table
              headers={['Party Name','Invoices','Bags','Weight','Total Sales','Total Paid','Balance']}
              rows={partyRows}
              colAlign={['left','right','right','right','right','right','right']}
              emptyMsg="No party data"
            />
          </div>
        </div>
      )}

      {/* ─── MONTHLY COMPARISON ─── */}
      {activeReport === 'monthly' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.875rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <h3 style={{ fontSize: '1.05rem', fontWeight: '700', color: 'var(--gray-800)', margin: 0 }}>Monthly Comparison</h3>
              <select value={filterYear} onChange={e => setFilterYear(e.target.value)}
                style={{ padding: '0.35rem 0.6rem', border: '1px solid var(--gray-300)', borderRadius: 'var(--radius-md)', fontSize: '0.8rem', background: 'white' }}>
                {(years.length ? years : [String(new Date().getFullYear())]).map(y => <option key={y}>{y}</option>)}
              </select>
            </div>
            <button onClick={dlMonthly} disabled={downloading === 'monthly'}
              style={{ display: 'flex', alignItems: 'center', gap: '0.375rem', padding: '0.4rem 0.875rem', background: downloading === 'monthly' ? 'var(--gray-200)' : '#1e3a5f', color: downloading === 'monthly' ? 'var(--gray-500)' : 'white', border: 'none', borderRadius: 'var(--radius-md)', fontSize: '0.8rem', fontWeight: '600', cursor: downloading === 'monthly' ? 'not-allowed' : 'pointer' }}>
              {downloading === 'monthly' ? '⏳ Generating...' : '⬇ Download PDF'}
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr 1fr' : 'repeat(3,1fr)', gap: '0.875rem', marginBottom: '1.25rem' }}>
            <Card label={`${filterYear} Total Sales`}    value={fmt(approvedSales.filter(q => toYear(q.createdAt) === filterYear).reduce((s,q) => s + (q.approvedAmount||0), 0))} color="var(--success-600)" />
            <Card label={`${filterYear} Total Purchase`} value={fmt(purchaseData.filter(p => toYear(p.date) === filterYear).reduce((s,p) => s + (p.amount||0), 0))}         color="var(--primary-600)" />
            <Card label={`${filterYear} Gross Profit`}   value={fmt(
              approvedSales.filter(q => toYear(q.createdAt) === filterYear).reduce((s,q) => s+(q.approvedAmount||0), 0)
              - purchaseData.filter(p => toYear(p.date) === filterYear).reduce((s,p) => s+(p.amount||0), 0)
            )} color="#7c3aed" />
          </div>

          <div style={{ background: 'white', borderRadius: 'var(--radius-lg)', border: '1px solid var(--gray-200)', padding: '1.25rem', marginBottom: '1.25rem' }}>
            <h4 style={{ fontSize: '0.9rem', fontWeight: '700', color: 'var(--gray-700)', marginBottom: '1rem' }}>Sales vs Purchase Bar Chart</h4>
            {(() => {
              const vals = monthlyCompRows.map(r => ({
                month: r[0],
                sale:  parseFloat(r[1].replace(/[₹,]/g, '')) || 0,
                purch: parseFloat(r[2].replace(/[₹,]/g, '')) || 0,
              }));
              const maxVal = Math.max(...vals.map(v => Math.max(v.sale, v.purch)), 1);
              return (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                  {vals.map((v, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <div style={{ minWidth: isMobile ? '32px' : '40px', fontSize: '0.75rem', color: 'var(--gray-600)', fontWeight: '600' }}>{v.month}</div>
                      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '2px' }}>
                        <div style={{ height: '10px', borderRadius: '3px', background: 'linear-gradient(90deg, #059669, #34d399)', width: `${(v.sale / maxVal) * 100}%`, minWidth: v.sale > 0 ? '4px' : 0 }} title={`Sales: ${fmt(v.sale)}`} />
                        <div style={{ height: '10px', borderRadius: '3px', background: 'linear-gradient(90deg, #1e3a5f, #3b82f6)', width: `${(v.purch / maxVal) * 100}%`, minWidth: v.purch > 0 ? '4px' : 0 }} title={`Purchase: ${fmt(v.purch)}`} />
                      </div>
                      <div style={{ minWidth: isMobile ? '90px' : '130px', textAlign: 'right', fontSize: '0.72rem', color: 'var(--gray-500)' }}>
                        {v.sale > 0 ? <span style={{ color: 'var(--success-600)', fontWeight: '700' }}>{fmt(v.sale)}</span> : <span style={{ color: 'var(--gray-300)' }}>—</span>}
                      </div>
                    </div>
                  ))}
                  <div style={{ display: 'flex', gap: '1rem', marginTop: '0.5rem', fontSize: '0.75rem' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}><span style={{ width: '12px', height: '8px', borderRadius: '2px', background: '#059669', display: 'inline-block' }} /> Sales</span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}><span style={{ width: '12px', height: '8px', borderRadius: '2px', background: '#1e3a5f', display: 'inline-block' }} /> Purchase</span>
                  </div>
                </div>
              );
            })()}
          </div>

          <div style={{ background: 'white', borderRadius: 'var(--radius-lg)', border: '1px solid var(--gray-200)', padding: '1.25rem' }}>
            <Table
              headers={['Month','Sales','Purchase','Profit']}
              rows={monthlyCompRows}
              colAlign={['left','right','right','right']}
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default Reports;