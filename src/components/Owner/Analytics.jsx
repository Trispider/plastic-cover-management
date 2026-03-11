import React, { useState, useEffect } from 'react';
import { getAnalyticsData } from '../../firebase/services';
import { collection, query, orderBy, onSnapshot } from 'firebase/firestore';
import { db } from '../../firebase/config';

const Analytics = () => {
  const [stats, setStats] = useState({ totalSales: 0, totalSalesKg: 0, pendingQueries: 0, totalPurchase: 0, totalPurchaseKg: 0, activeManagers: 0, monthlySales: [] });
  const [recentActivities, setRecentActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    const fetchData = async () => {
      try { setStats(await getAnalyticsData()); } catch (e) { console.error(e); }
      finally { setLoading(false); }
    };
    fetchData();

    const q = query(collection(db, 'salesQueries'), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(q, (snap) => {
      setRecentActivities(snap.docs.slice(0, 6).map(d => {
        const data = d.data();
        const date = data.createdAt?.toDate?.();
        return {
          id: d.id,
          icon: data.status === 'approved' ? '✅' : data.status === 'rejected' ? '❌' : '📄',
          iconBg: data.status === 'approved' ? 'var(--success-50)' : data.status === 'rejected' ? 'var(--danger-50)' : 'var(--warning-50)',
          title: data.status === 'approved' ? 'Query Approved' : data.status === 'rejected' ? 'Query Rejected' : 'New Query',
          partyName: data.partyName,
          invoiceNumber: data.invoiceNumber,
          totalBags: data.totalBags,
          approvedAmount: data.approvedAmount || 0,
          time: date ? timeAgo(date) : ''
        };
      }));
    });
    return () => unsub();
  }, []);

  const timeAgo = (d) => {
    const diff = Date.now() - d;
    const m = Math.floor(diff / 60000), h = Math.floor(diff / 3600000), dy = Math.floor(diff / 86400000);
    if (m < 60) return `${m}m ago`;
    if (h < 24) return `${h}h ago`;
    return `${dy}d ago`;
  };

  const fmt = (amount) => `₹${(parseFloat(amount) || 0).toLocaleString('en-IN')}`;

  // Calculate max value for percentage calculation
  const getMaxSalesValue = () => {
    if (!stats.monthlySales || stats.monthlySales.length === 0) return 1;
    const maxValue = Math.max(...stats.monthlySales.map(item => parseFloat(item.value) || 0));
    return maxValue > 0 ? maxValue : 1;
  };

  const AmountStatCard = ({ label, amount, kg, icon, bg }) => (
    <div style={{ background: 'white', borderRadius: 'var(--radius-lg)', padding: isMobile ? '1rem' : '1.5rem', border: '1px solid var(--gray-200)', boxShadow: 'var(--shadow-sm)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
        <div>
          <div style={{ fontSize: '0.875rem', color: 'var(--gray-600)', fontWeight: '500', marginBottom: '0.75rem' }}>{label}</div>
          <div style={{ fontSize: isMobile ? '1.25rem' : '1.75rem', fontWeight: '700', color: 'var(--gray-900)' }}>{fmt(amount)}</div>
          {kg != null && (
            <div style={{ fontSize: '0.8125rem', color: 'var(--gray-500)', marginTop: '0.25rem' }}>
              {(parseFloat(kg) || 0).toLocaleString('en-IN')} kg
            </div>
          )}
        </div>
        <div style={{ width: isMobile ? '36px' : '48px', height: isMobile ? '36px' : '48px', borderRadius: 'var(--radius-md)', backgroundColor: bg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: isMobile ? '1.25rem' : '1.5rem', flexShrink: 0 }}>{icon}</div>
      </div>
    </div>
  );

  const NumberStatCard = ({ label, value, icon, bg }) => (
    <div style={{ background: 'white', borderRadius: 'var(--radius-lg)', padding: isMobile ? '1rem' : '1.5rem', border: '1px solid var(--gray-200)', boxShadow: 'var(--shadow-sm)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
        <div>
          <div style={{ fontSize: '0.875rem', color: 'var(--gray-600)', fontWeight: '500', marginBottom: '0.5rem' }}>{label}</div>
          <div style={{ fontSize: isMobile ? '1.5rem' : '2rem', fontWeight: '700', color: 'var(--gray-900)' }}>{value}</div>
        </div>
        <div style={{ width: isMobile ? '36px' : '48px', height: isMobile ? '36px' : '48px', borderRadius: 'var(--radius-md)', backgroundColor: bg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: isMobile ? '1.25rem' : '1.5rem', flexShrink: 0 }}>{icon}</div>
      </div>
    </div>
  );

  if (loading) return <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--gray-500)' }}>Loading analytics...</div>;

  const maxSalesValue = getMaxSalesValue();

  return (
    <div>
      <h1 style={{ fontSize: isMobile ? '1.375rem' : '1.875rem', fontWeight: '700', color: 'var(--gray-900)', marginBottom: isMobile ? '1rem' : '2rem' }}>Analytics Dashboard</h1>

      {/* Stat Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr 1fr' : 'repeat(auto-fit, minmax(260px, 1fr))', gap: isMobile ? '0.75rem' : '1.5rem', marginBottom: isMobile ? '1rem' : '2rem' }}>
        <AmountStatCard label="Total Sales" amount={stats.totalSales} kg={stats.totalSalesKg} icon="💰" bg="var(--success-50)" />
        <AmountStatCard label="Total Purchase" amount={stats.totalPurchase} kg={stats.totalPurchaseKg} icon="🧾" bg="var(--primary-50)" />
        <NumberStatCard label="Pending Queries" value={stats.pendingQueries} icon="📋" bg="var(--warning-50)" />
        <NumberStatCard label="Active Managers" value={stats.activeManagers} icon="👥" bg="var(--gray-100)" />
      </div>

      {/* Bottom section: stacks on mobile */}
      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? '1fr' : 'repeat(auto-fit, minmax(400px, 1fr))', gap: isMobile ? '1rem' : '1.5rem', marginBottom: '2rem' }}>

        {/* Monthly Sales */}
        <div style={{ background: 'white', borderRadius: 'var(--radius-lg)', padding: isMobile ? '1rem' : '1.5rem', border: '1px solid var(--gray-200)', boxShadow: 'var(--shadow-sm)' }}>
          <h3 style={{ fontSize: '1.125rem', fontWeight: '600', color: 'var(--gray-900)', marginBottom: '1rem' }}>Monthly Sales Overview</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {(stats.monthlySales || []).map((item, idx) => {
              const itemValue = parseFloat(item.value) || 0;
              const percentage = maxSalesValue > 0 ? (itemValue / maxSalesValue) * 100 : 0;
              const displayPercentage = Math.max(percentage, itemValue > 0 ? 2 : 0);
              
              return (
                <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <div style={{ minWidth: isMobile ? '50px' : '70px', fontSize: '0.8125rem', color: 'var(--gray-700)', fontWeight: '500' }}>{item.label}</div>
                  <div style={{ flex: 1, height: '24px', backgroundColor: 'var(--gray-100)', borderRadius: 'var(--radius-md)', overflow: 'hidden' }}>
                    <div style={{
                      height: '100%', borderRadius: 'var(--radius-md)',
                      width: `${displayPercentage}%`,
                      background: 'linear-gradient(90deg, var(--primary-500), var(--primary-600))',
                      transition: 'width 0.8s ease'
                    }} />
                  </div>
                  <div style={{ minWidth: isMobile ? '80px' : '110px', textAlign: 'right', fontSize: '0.75rem', fontWeight: '700', color: itemValue > 0 ? 'var(--gray-900)' : 'var(--gray-400)' }}>
                    {itemValue > 0 ? fmt(itemValue) : '—'}
                  </div>
                </div>
              );
            })}
            {(!stats.monthlySales || stats.monthlySales.length === 0) && (
              <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--gray-500)', fontSize: '0.875rem' }}>No sales data yet</div>
            )}
          </div>
        </div>

        {/* Recent Activity */}
        <div style={{ background: 'white', borderRadius: 'var(--radius-lg)', padding: isMobile ? '1rem' : '1.5rem', border: '1px solid var(--gray-200)', boxShadow: 'var(--shadow-sm)' }}>
          <h3 style={{ fontSize: '1.125rem', fontWeight: '600', color: 'var(--gray-900)', marginBottom: '1rem' }}>Recent Activity</h3>
          {recentActivities.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--gray-500)', fontSize: '0.875rem' }}>No recent activity</div>
          ) : (
            recentActivities.map((a, i) => (
              <div key={a.id} style={{
                padding: '0.75rem',
                borderBottom: i === recentActivities.length - 1 ? 'none' : '1px solid var(--gray-200)',
                display: 'flex', alignItems: 'start', gap: '0.75rem'
              }}>
                <div style={{ width: '32px', height: '32px', borderRadius: '50%', backgroundColor: a.iconBg, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1rem', flexShrink: 0 }}>{a.icon}</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: '0.875rem', fontWeight: '600', color: 'var(--gray-900)', marginBottom: '0.125rem' }}>{a.title}</div>
                  <div style={{ fontSize: '0.75rem', color: 'var(--gray-600)', marginBottom: '0.25rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {a.invoiceNumber} — {a.partyName} ({a.totalBags} bags)
                  </div>
                  {a.approvedAmount > 0 && (
                    <span style={{ fontWeight: '600', color: 'var(--success-600)', fontSize: '0.875rem' }}>{fmt(a.approvedAmount)}</span>
                  )}
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--gray-500)', whiteSpace: 'nowrap', flexShrink: 0 }}>{a.time}</div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default Analytics;