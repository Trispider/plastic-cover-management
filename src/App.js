// src/App.js
import React from 'react';
import './styles.css';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import Login from './components/Login';
import OwnerDashboard from './components/Owner/OwnerDashboard';
import ManagerDashboard from './components/Manager/ManagerDashboard';

const AppContent = () => {
  const { currentUser, loading } = useAuth();

  if (loading) {
    return (
      <div style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
      }}>
        <div style={{ textAlign: 'center', color: 'white' }}>
          <div style={{
            width: '48px',
            height: '48px',
            border: '4px solid rgba(255,255,255,0.3)',
            borderTopColor: 'white',
            borderRadius: '50%',
            animation: 'spin 0.8s linear infinite',
            margin: '0 auto 1rem'
          }} />
          <p style={{ fontSize: '1.125rem', fontWeight: '500' }}>Loading...</p>
        </div>
      </div>
    );
  }

  if (!currentUser) {
    return <Login />;
  }

  return (
    <div className="app">
      {currentUser.role === 'owner' && <OwnerDashboard />}
      {currentUser.role === 'manager' && <ManagerDashboard />}
    </div>
  );
};

function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

export default App;