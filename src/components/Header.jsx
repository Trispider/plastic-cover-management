// src/components/Header.jsx
import React, { useState, useEffect } from 'react';
import { logoutUser } from '../firebase/services';
import { useAuth } from '../contexts/AuthContext';

const Header = () => {
  const { currentUser, setCurrentUser } = useAuth();
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleLogout = async () => {
    try {
      await logoutUser();
      setCurrentUser(null);
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good Morning';
    if (hour < 17) return 'Good Afternoon';
    return 'Good Evening';
  };

  const getCurrentTime = () => {
    return new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit', minute: '2-digit', hour12: true
    });
  };

  const roleBgColor = currentUser?.role === 'owner' ? 'var(--primary-50)' : 'var(--success-50)';
  const roleTextColor = currentUser?.role === 'owner' ? 'var(--primary-700)' : 'var(--success-700)';

  const styles = {
    header: {
      height: '64px',
      backgroundColor: 'white',
      borderBottom: '1px solid var(--gray-200)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      // On mobile, leave space for the hamburger button (left: ~60px)
      padding: isMobile ? '0 1rem 0 3.5rem' : '0 2rem',
      position: 'sticky',
      top: 0,
      zIndex: 90
    },
    leftSection: {
      display: 'flex',
      alignItems: 'center',
      gap: '0.5rem',
      overflow: 'hidden'
    },
    greeting: {
      fontSize: isMobile ? '0.8125rem' : '0.875rem',
      color: 'var(--gray-600)',
      margin: 0,
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      maxWidth: isMobile ? '140px' : 'none'
    },
    rightSection: {
      display: 'flex',
      alignItems: 'center',
      gap: '0.75rem',
      flexShrink: 0
    },
    time: {
      fontSize: '0.875rem',
      color: 'var(--gray-600)',
      fontWeight: '500',
      display: isMobile ? 'none' : 'block'
    },
    roleBadge: {
      padding: '0.25rem 0.625rem',
      borderRadius: '9999px',
      fontSize: '0.75rem',
      fontWeight: '500',
      textTransform: 'capitalize',
      backgroundColor: roleBgColor,
      color: roleTextColor,
      display: isMobile ? 'none' : 'inline-block'
    },
    logoutButton: {
      padding: isMobile ? '0.5rem 0.75rem' : '0.5rem 1rem',
      backgroundColor: 'white',
      border: '1px solid var(--gray-300)',
      borderRadius: 'var(--radius-md)',
      cursor: 'pointer',
      fontSize: '0.875rem',
      fontWeight: '500',
      color: 'var(--gray-700)',
      transition: 'all 0.2s ease',
      display: 'flex',
      alignItems: 'center',
      gap: '0.375rem',
      whiteSpace: 'nowrap'
    }
  };

  return (
    <header style={styles.header}>
      <div style={styles.leftSection}>
        <p style={styles.greeting}>
          {isMobile ? <strong>{currentUser?.name || 'User'}</strong> : <>{getGreeting()}, <strong>{currentUser?.name || 'User'}</strong></>}
        </p>
        <span style={styles.roleBadge}>{currentUser?.role}</span>
      </div>
      <div style={styles.rightSection}>
        <span style={styles.time}>{getCurrentTime()}</span>
        <button
          style={styles.logoutButton}
          onClick={handleLogout}
          onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'var(--gray-50)'; e.currentTarget.style.borderColor = 'var(--gray-400)'; }}
          onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'white'; e.currentTarget.style.borderColor = 'var(--gray-300)'; }}
        >
          <span>🚪</span> {isMobile ? '' : 'Logout'}
        </button>
      </div>
    </header>
  );
};

export default Header;