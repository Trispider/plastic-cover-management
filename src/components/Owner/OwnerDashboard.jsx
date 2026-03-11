// src/components/Owner/OwnerDashboard.jsx
import React, { useState, useEffect } from 'react';
import Sidebar from '../Sidebar';
import Header from '../Header';
import { useAuth } from '../../contexts/AuthContext';
import Analytics from './Analytics';
import SalesQueries from './SalesQueries';
import PurchaseInvoice from './PurchaseInvoice';
import ProductsMaster from './ProductsMaster';
import ManageManagers from './ManageManagers';
import SalePartyAccount from './SalePartyAccount';
import Reports from './Reports';

const OwnerDashboard = () => {
  const { currentUser } = useAuth();
  const [activeTab, setActiveTab] = useState('analytics');
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const menuItems = [
    { id: 'analytics', label: 'Analytics', icon: '📊' },
    { id: 'sales-queries', label: 'Sales Queries', icon: '📋' },
    { id: 'party-account', label: 'Sales Party Account', icon: '📒' },
    { id: 'purchase-invoice', label: 'Purchase Invoice', icon: '🧾' },
    { id: 'products', label: 'Products Master', icon: '📦' },
    { id: 'managers', label: 'Manage Managers', icon: '👥' },
    { id: 'reports', label: 'Reports', icon: '📈' }
  ];

  const renderContent = () => {
    switch (activeTab) {
      case 'analytics': return <Analytics />;
      case 'sales-queries': return <SalesQueries />;
      case 'party-account': return <SalePartyAccount />;
      case 'purchase-invoice': return <PurchaseInvoice />;
      case 'products': return <ProductsMaster isOwner={true} />;
      case 'managers': return <ManageManagers />;
      case 'reports': return <Reports />;
      default: return <Analytics />;
    }
  };

  return (
    <div style={{ display: 'flex', minHeight: '100vh', backgroundColor: 'var(--gray-50)' }}>
      <Sidebar menuItems={menuItems} activeTab={activeTab} onTabChange={setActiveTab} userRole="owner" userName={currentUser?.name || 'Owner'} />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', marginLeft: isMobile ? 0 : '260px', minWidth: 0 }}>
        <Header />
        <div style={{ flex: 1, padding: isMobile ? '1rem' : '2rem', minWidth: 0 }}>{renderContent()}</div>
      </div>
    </div>
  );
};

export default OwnerDashboard;