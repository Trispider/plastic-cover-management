// src/components/Login.jsx
import React, { useState, useEffect } from 'react';
import { loginUser } from '../firebase/services';
import { useAuth } from '../contexts/AuthContext';

const Login = () => {
  const { setCurrentUser } = useAuth();
  const [role, setRole] = useState('owner');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const userData = await loginUser(email, password, role);
      setCurrentUser(userData);
    } catch (err) {
      console.error('Login error:', err);
      if (err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
        setError('Invalid email or password.');
      } else if (err.code === 'auth/too-many-requests') {
        setError('Too many failed attempts. Please try again later.');
      } else if (err.message) {
        setError(err.message);
      } else {
        setError('Login failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const styles = {
    container: {
      minHeight: '100vh',
      display: 'flex',
      flexDirection: isMobile ? 'column' : 'row',
      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      position: 'relative',
      overflow: 'hidden'
    },
    bgCircle1: {
      position: 'absolute', width: isMobile ? '200px' : '400px', height: isMobile ? '200px' : '400px',
      borderRadius: '50%', background: 'rgba(255,255,255,0.05)', top: '-100px', left: '-100px'
    },
    bgCircle2: {
      position: 'absolute', width: isMobile ? '150px' : '300px', height: isMobile ? '150px' : '300px',
      borderRadius: '50%', background: 'rgba(255,255,255,0.05)', bottom: '-50px', right: '-50px'
    },
    leftSection: {
      flex: isMobile ? 'none' : 1,
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center',
      alignItems: 'center',
      padding: isMobile ? '2rem 1.5rem 1rem' : '3rem',
      color: 'white',
      position: 'relative',
      zIndex: 1
    },
    rightSection: {
      flex: isMobile ? 'none' : 1,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: isMobile ? '1rem 1.25rem 2rem' : '3rem',
      position: 'relative',
      zIndex: 1
    },
    brandSection: { textAlign: 'center', maxWidth: '500px' },
    logo: {
      width: isMobile ? '56px' : '80px',
      height: isMobile ? '56px' : '80px',
      background: 'rgba(255,255,255,0.2)',
      borderRadius: '20px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      margin: '0 auto 1rem',
      backdropFilter: 'blur(10px)',
      border: '2px solid rgba(255,255,255,0.3)',
      fontSize: isMobile ? '1.75rem' : '2.5rem'
    },
    brandTitle: {
      fontSize: isMobile ? '1.5rem' : '3rem',
      fontWeight: '800',
      marginBottom: '0.75rem',
      lineHeight: 1.2,
      textShadow: '0 2px 20px rgba(0,0,0,0.2)'
    },
    brandSubtitle: {
      fontSize: isMobile ? '0.875rem' : '1.25rem',
      opacity: 0.9,
      fontWeight: '400',
      lineHeight: 1.6,
      display: isMobile ? 'none' : 'block'
    },
    card: {
      background: 'white',
      borderRadius: '24px',
      boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
      maxWidth: isMobile ? '100%' : '480px',
      width: '100%',
      overflow: 'hidden'
    },
    cardHeader: {
      padding: isMobile ? '1.5rem 1.5rem 1rem' : '2.5rem 2.5rem 1.5rem',
      textAlign: 'center',
      background: 'linear-gradient(180deg, #f8f9fa 0%, #ffffff 100%)'
    },
    cardTitle: {
      fontSize: isMobile ? '1.5rem' : '1.875rem',
      fontWeight: '700',
      color: 'var(--gray-900)',
      marginBottom: '0.5rem'
    },
    cardSubtitle: { fontSize: '0.9375rem', color: 'var(--gray-600)' },
    cardBody: { padding: isMobile ? '1.25rem 1.5rem 1.5rem' : '2rem 2.5rem 2.5rem' },
    roleSelector: {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      gap: '0.75rem',
      marginBottom: '1.5rem'
    },
    roleButton: (isActive) => ({
      padding: isMobile ? '0.875rem 0.5rem' : '1.25rem',
      border: isActive ? '2px solid var(--primary-600)' : '2px solid var(--gray-200)',
      borderRadius: 'var(--radius-lg)',
      background: isActive ? 'var(--primary-600)' : 'white',
      color: isActive ? 'white' : 'var(--gray-700)',
      cursor: 'pointer',
      transition: 'all 0.3s ease',
      textAlign: 'center',
      fontWeight: '600',
      fontSize: isMobile ? '0.875rem' : '0.9375rem',
      transform: isActive ? 'translateY(-2px)' : 'none',
      boxShadow: isActive ? '0 4px 12px rgba(59,130,246,0.4)' : 'none'
    }),
    roleIcon: { fontSize: isMobile ? '1.25rem' : '1.75rem', marginBottom: '0.25rem', display: 'block' },
    formGroup: { marginBottom: '1.25rem' },
    label: { display: 'block', fontWeight: '600', fontSize: '0.875rem', color: 'var(--gray-700)', marginBottom: '0.5rem' },
    inputWrapper: { position: 'relative' },
    input: {
      width: '100%',
      padding: '0.875rem 1rem',
      border: '2px solid var(--gray-200)',
      borderRadius: 'var(--radius-md)',
      fontSize: '1rem',
      color: 'var(--gray-900)',
      background: 'white',
      transition: 'all 0.2s ease',
      fontFamily: 'inherit',
      outline: 'none',
      WebkitAppearance: 'none'
    },
    togglePassword: {
      position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)',
      background: 'none', border: 'none', cursor: 'pointer', fontSize: '1.25rem',
      color: 'var(--gray-500)', padding: '0.25rem'
    },
    submitButton: {
      width: '100%',
      padding: '1rem',
      background: 'linear-gradient(135deg, var(--primary-600) 0%, var(--primary-700) 100%)',
      color: 'white',
      border: 'none',
      borderRadius: 'var(--radius-md)',
      fontSize: '1rem',
      fontWeight: '600',
      cursor: loading ? 'not-allowed' : 'pointer',
      transition: 'all 0.3s ease',
      boxShadow: '0 4px 12px rgba(59,130,246,0.3)',
      marginTop: '0.5rem',
      opacity: loading ? 0.7 : 1
    },
    errorMessage: {
      backgroundColor: 'var(--danger-50)',
      color: 'var(--danger-600)',
      padding: '0.75rem 1rem',
      borderRadius: 'var(--radius-md)',
      fontSize: '0.875rem',
      marginBottom: '1rem',
      border: '1px solid #fecaca',
      display: 'flex',
      alignItems: 'center',
      gap: '0.5rem'
    },
    footer: { marginTop: '1.5rem', textAlign: 'center', fontSize: '0.8125rem', color: 'var(--gray-500)' }
  };

  return (
    <div style={styles.container}>
      <div style={styles.bgCircle1} />
      <div style={styles.bgCircle2} />

      <div style={styles.leftSection}>
        <div style={styles.brandSection}>
          <div style={styles.logo}>📦</div>
          <h1 style={styles.brandTitle}>Plastic Cover<br />Management System</h1>
          <p style={styles.brandSubtitle}>
            Streamline your plastic cover business with powerful sales, purchase, and inventory management
          </p>
        </div>
      </div>

      <div style={styles.rightSection}>
        <div style={styles.card}>
          <div style={styles.cardHeader}>
            <h2 style={styles.cardTitle}>Welcome Back</h2>
            <p style={styles.cardSubtitle}>Select your role and login to continue</p>
          </div>
          <div style={styles.cardBody}>
            <form onSubmit={handleLogin}>
              <div style={styles.roleSelector}>
                <button type="button" style={styles.roleButton(role === 'owner')} onClick={() => { setRole('owner'); setError(''); }}>
                  <span style={styles.roleIcon}>👔</span>Owner
                </button>
                <button type="button" style={styles.roleButton(role === 'manager')} onClick={() => { setRole('manager'); setError(''); }}>
                  <span style={styles.roleIcon}>👨‍💼</span>Manager
                </button>
              </div>

              {error && (
                <div style={styles.errorMessage}>
                  <span>⚠️</span> {error}
                </div>
              )}

              <div style={styles.formGroup}>
                <label style={styles.label}>Email</label>
                <input
                  type="email" style={styles.input} value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={role === 'owner' ? 'owner@company.com' : 'manager@company.com'}
                  required autoComplete="email"
                  onFocus={(e) => { e.target.style.borderColor = 'var(--primary-500)'; e.target.style.boxShadow = '0 0 0 3px var(--primary-100)'; }}
                  onBlur={(e) => { e.target.style.borderColor = 'var(--gray-200)'; e.target.style.boxShadow = 'none'; }}
                />
              </div>

              <div style={styles.formGroup}>
                <label style={styles.label}>Password</label>
                <div style={styles.inputWrapper}>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    style={{ ...styles.input, paddingRight: '3rem' }}
                    value={password} onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password" required autoComplete="current-password"
                    onFocus={(e) => { e.target.style.borderColor = 'var(--primary-500)'; e.target.style.boxShadow = '0 0 0 3px var(--primary-100)'; }}
                    onBlur={(e) => { e.target.style.borderColor = 'var(--gray-200)'; e.target.style.boxShadow = 'none'; }}
                  />
                  <button type="button" style={styles.togglePassword} onClick={() => setShowPassword(!showPassword)} tabIndex={-1}>
                    {showPassword ? '🙈' : '👁️'}
                  </button>
                </div>
              </div>

              <button type="submit" style={styles.submitButton} disabled={loading}
                onMouseEnter={(e) => { if (!loading) { e.target.style.transform = 'translateY(-2px)'; e.target.style.boxShadow = '0 6px 20px rgba(59,130,246,0.4)'; } }}
                onMouseLeave={(e) => { e.target.style.transform = 'translateY(0)'; e.target.style.boxShadow = '0 4px 12px rgba(59,130,246,0.3)'; }}
              >
                {loading ? '⏳ Logging in...' : `Login as ${role === 'owner' ? 'Owner' : 'Manager'}`}
              </button>

              <div style={styles.footer}>© 2026 Plastic Cover Management System</div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;