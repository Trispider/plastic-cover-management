// src/components/Sidebar.jsx
import React, { useState, useEffect } from 'react';

const Sidebar = ({ menuItems, activeTab, onTabChange, userRole, userName }) => {
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    const handleResize = () => {
      const mobile = window.innerWidth < 768;
      setIsMobile(mobile);
      if (!mobile) setIsOpen(false);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Close sidebar when tab changes on mobile
  const handleTabChange = (id) => {
    onTabChange(id);
    if (isMobile) setIsOpen(false);
  };

  const getInitials = (name) => {
    if (!name) return 'U';
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  };

  const styles = {
    // Hamburger button for mobile
    hamburger: {
      display: isMobile ? 'flex' : 'none',
      position: 'fixed',
      top: '14px',
      left: '1rem',
      zIndex: 200,
      alignItems: 'center',
      justifyContent: 'center',
      width: '36px',
      height: '36px',
      background: 'var(--primary-600)',
      border: 'none',
      borderRadius: 'var(--radius-md)',
      cursor: 'pointer',
      color: 'white',
      fontSize: '1.25rem',
      boxShadow: 'var(--shadow-md)'
    },
    // Overlay backdrop on mobile
    overlay: {
      display: isMobile && isOpen ? 'block' : 'none',
      position: 'fixed',
      inset: 0,
      background: 'rgba(0,0,0,0.5)',
      zIndex: 150
    },
    sidebar: {
      width: '260px',
      backgroundColor: 'white',
      borderRight: '1px solid var(--gray-200)',
      height: '100vh',
      position: 'fixed',
      left: isMobile ? (isOpen ? 0 : '-260px') : 0,
      top: 0,
      display: 'flex',
      flexDirection: 'column',
      zIndex: 160,
      transition: 'left 0.3s ease',
      boxShadow: isMobile && isOpen ? 'var(--shadow-xl)' : 'none'
    },
    logo: {
      padding: '1.5rem',
      borderBottom: '1px solid var(--gray-200)'
    },
    logoTitle: {
      fontSize: '1.125rem',
      fontWeight: '700',
      color: 'var(--gray-900)',
      margin: 0,
      marginBottom: '0.25rem'
    },
    logoSubtitle: {
      fontSize: '0.75rem',
      color: 'var(--gray-500)',
      margin: 0
    },
    nav: {
      flex: 1,
      padding: '1rem',
      overflowY: 'auto'
    },
    menuItem: {
      display: 'flex',
      alignItems: 'center',
      gap: '0.75rem',
      padding: '0.75rem 1rem',
      borderRadius: 'var(--radius-md)',
      cursor: 'pointer',
      transition: 'all 0.2s ease',
      marginBottom: '0.5rem',
      fontSize: '0.875rem',
      fontWeight: '500',
      color: 'var(--gray-700)',
      border: 'none',
      width: '100%',
      textAlign: 'left',
      backgroundColor: 'transparent'
    },
    menuItemActive: {
      backgroundColor: 'var(--primary-50)',
      color: 'var(--primary-700)'
    },
    menuIcon: { fontSize: '1.25rem' },
    userSection: {
      padding: '1rem',
      borderTop: '1px solid var(--gray-200)'
    },
    userInfo: {
      display: 'flex',
      alignItems: 'center',
      gap: '0.75rem',
      padding: '0.75rem',
      backgroundColor: 'var(--gray-50)',
      borderRadius: 'var(--radius-md)'
    },
    avatar: {
      width: '40px',
      height: '40px',
      borderRadius: '50%',
      backgroundColor: 'var(--primary-600)',
      color: 'white',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontWeight: '600',
      fontSize: '0.875rem',
      flexShrink: 0
    },
    userName: {
      fontSize: '0.875rem',
      fontWeight: '600',
      color: 'var(--gray-900)',
      margin: 0
    },
    userRole: {
      fontSize: '0.75rem',
      color: 'var(--gray-500)',
      margin: 0,
      textTransform: 'capitalize'
    }
  };

  return (
    <>
      {/* Hamburger button */}
      <button style={styles.hamburger} onClick={() => setIsOpen(!isOpen)} aria-label="Toggle menu">
        {isOpen ? '✕' : '☰'}
      </button>

      {/* Backdrop */}
      <div style={styles.overlay} onClick={() => setIsOpen(false)} />

      {/* Sidebar */}
      <div style={styles.sidebar}>
        <div style={styles.logo}>
          <h2 style={styles.logoTitle}>📦 Plastic Cover</h2>
          <p style={styles.logoSubtitle}>Management System</p>
        </div>

        <div style={styles.nav}>
          {menuItems.map(item => (
            <button
              key={item.id}
              style={{
                ...styles.menuItem,
                ...(activeTab === item.id ? styles.menuItemActive : {})
              }}
              onClick={() => handleTabChange(item.id)}
              onMouseEnter={(e) => { if (activeTab !== item.id) e.currentTarget.style.backgroundColor = 'var(--gray-50)'; }}
              onMouseLeave={(e) => { if (activeTab !== item.id) e.currentTarget.style.backgroundColor = 'transparent'; }}
            >
              <span style={styles.menuIcon}>{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </div>

        <div style={styles.userSection}>
          <div style={styles.userInfo}>
            <div style={styles.avatar}>{getInitials(userName)}</div>
            <div>
              <p style={styles.userName}>{userName || 'User'}</p>
              <p style={styles.userRole}>{userRole}</p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default Sidebar;