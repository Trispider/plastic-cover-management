// src/components/Manager/ManagerDashboard.jsx
import React, { useState, useEffect } from 'react';
import Sidebar from '../Sidebar';
import Header from '../Header';
import { useAuth } from '../../contexts/AuthContext';
import { subscribeToSalesQueries } from '../../firebase/services';
import QueryList from './QueryList';
import CreateQuery from './CreateQuery';
import ProductsMaster from '../Owner/ProductsMaster';

const ManagerDashboard = () => {
  const { currentUser } = useAuth();
  const [activeTab, setActiveTab] = useState('queries');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [queries, setQueries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (!currentUser?.uid) return;
    const unsub = subscribeToSalesQueries((d) => { setQueries(d); setLoading(false); }, currentUser.uid);
    return () => unsub();
  }, [currentUser?.uid]);

  const menuItems = [
    { id: 'queries', label: 'My Queries', icon: '📋' },
    { id: 'products', label: 'Products', icon: '📦' }
  ];

  const pending = queries.filter(q => q.status === 'pending').length;
  const approved = queries.filter(q => q.status === 'approved').length;
  const rejected = queries.filter(q => q.status === 'rejected').length;

  const renderContent = () => {
    if (activeTab === 'products') {
      return <ProductsMaster isOwner={false} />;
    }

    return (
      <>
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '1.5rem',
          flexWrap: 'wrap',
          gap: '1rem'
        }}>
          <h1 style={{
            fontSize: isMobile ? '1.375rem' : '1.875rem',
            fontWeight: '700',
            color: 'var(--gray-900)',
            margin: 0
          }}>My Queries</h1>
          <button className="btn btn-primary" onClick={() => setShowCreateModal(true)}>
            + {isMobile ? 'New Query' : 'Create New Query'}
          </button>
        </div>

        {/* Stats cards */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: isMobile ? 'repeat(2, 1fr)' : 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: isMobile ? '0.75rem' : '1.5rem',
          marginBottom: '1.5rem'
        }}>
          {[
            ['Total', queries.length, ''],
            ['Pending', pending, 'var(--warning-600)'],
            ['Approved', approved, 'var(--success-600)'],
            ['Rejected', rejected, 'var(--danger-600)']
          ].map(([l, v, c], i) => (
            <div key={i} style={{
              background: 'white',
              borderRadius: 'var(--radius-lg)',
              padding: isMobile ? '1rem' : '1.5rem',
              border: '1px solid var(--gray-200)'
            }}>
              <div style={{ fontSize: '0.8125rem', color: 'var(--gray-600)', marginBottom: '0.25rem' }}>{l}</div>
              <div style={{ fontSize: isMobile ? '1.5rem' : '2rem', fontWeight: '700', color: c || 'var(--gray-900)' }}>{v}</div>
            </div>
          ))}
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--gray-500)' }}>Loading...</div>
        ) : (
          <QueryList queries={queries} />
        )}

        {showCreateModal && (
          <CreateQuery onClose={() => setShowCreateModal(false)} onCreated={() => setShowCreateModal(false)} />
        )}
      </>
    );
  };

  return (
    <div style={{ display: 'flex', minHeight: '100vh', backgroundColor: 'var(--gray-50)' }}>
      <Sidebar
        menuItems={menuItems}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        userRole="manager"
        userName={currentUser?.name || 'Manager'}
      />
      <div style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        // On mobile, no left margin since sidebar overlays
        marginLeft: isMobile ? 0 : '260px',
        minWidth: 0
      }}>
        <Header />
        <div style={{ flex: 1, padding: isMobile ? '1rem' : '2rem', minWidth: 0 }}>
          {renderContent()}
        </div>
      </div>
    </div>
  );
};

export default ManagerDashboard;