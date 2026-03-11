// src/components/Owner/ManageManagers.jsx
import React, { useState, useEffect } from 'react';
import { subscribeToManagers, toggleManagerStatus, deleteManager } from '../../firebase/services';
import CreateManager from './CreateManager';

const ManageManagers = () => {
  const [managers, setManagers] = useState([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    const unsub = subscribeToManagers((d) => { setManagers(d); setLoading(false); });
    return () => unsub();
  }, []);

  const active = managers.filter(m => m.status === 'active').length;
  const inactive = managers.filter(m => m.status === 'inactive').length;

  if (loading) return <div style={{ textAlign: 'center', padding: '3rem', color: 'var(--gray-500)' }}>Loading...</div>;

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: isMobile ? '1rem' : '2rem', gap: '1rem', flexWrap: 'wrap' }}>
        <h1 style={{ fontSize: isMobile ? '1.375rem' : '1.875rem', fontWeight: '700', color: 'var(--gray-900)', margin: 0 }}>Manage Managers</h1>
        <button className="btn btn-primary" onClick={() => setShowCreateModal(true)}>+ Create Manager</button>
      </div>

      {/* Stats */}
      <div style={{ display: 'grid', gridTemplateColumns: isMobile ? 'repeat(3, 1fr)' : 'repeat(auto-fit, minmax(200px, 1fr))', gap: isMobile ? '0.75rem' : '1.5rem', marginBottom: isMobile ? '1rem' : '2rem' }}>
        {[['Total', managers.length, ''], ['Active', active, 'var(--success-600)'], ['Inactive', inactive, 'var(--gray-500)']].map(([l, v, c], i) => (
          <div key={i} style={{ background: 'white', borderRadius: 'var(--radius-lg)', padding: isMobile ? '0.875rem' : '1.5rem', border: '1px solid var(--gray-200)' }}>
            <div style={{ fontSize: '0.8125rem', color: 'var(--gray-600)', marginBottom: '0.25rem' }}>{l}</div>
            <div style={{ fontSize: isMobile ? '1.5rem' : '2rem', fontWeight: '700', color: c || 'var(--gray-900)' }}>{v}</div>
          </div>
        ))}
      </div>

      {/* Mobile: card list */}
      {isMobile ? (
        <div>
          <div style={{ fontWeight: '600', fontSize: '1rem', color: 'var(--gray-900)', marginBottom: '0.75rem' }}>All Managers</div>
          {managers.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--gray-500)', background: 'white', borderRadius: 'var(--radius-md)', border: '1px solid var(--gray-200)' }}>No managers yet</div>
          ) : managers.map(m => (
            <div key={m.id} style={{ background: 'white', borderRadius: 'var(--radius-md)', border: '1px solid var(--gray-200)', padding: '0.875rem', marginBottom: '0.75rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.375rem' }}>
                <div style={{ fontWeight: '700', fontSize: '0.9375rem' }}>{m.name}</div>
                {m.status === 'active'
                  ? <span className="badge badge-approved">Active</span>
                  : <span className="badge" style={{ backgroundColor: 'var(--gray-200)', color: 'var(--gray-700)' }}>Inactive</span>}
              </div>
              <div style={{ fontSize: '0.8125rem', color: 'var(--gray-600)', marginBottom: '0.25rem' }}>{m.email}</div>
              <div style={{ fontSize: '0.8125rem', color: 'var(--gray-600)', marginBottom: '0.5rem' }}>
                📞 {m.phone} · {m.queriesCount || 0} queries · Since {m.createdAt}
              </div>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button
                  className={`btn ${m.status === 'active' ? 'btn-secondary' : 'btn-success'} btn-sm`}
                  onClick={() => toggleManagerStatus(m.id, m.status)}
                >
                  {m.status === 'active' ? 'Deactivate' : 'Activate'}
                </button>
                <button className="btn btn-danger btn-sm" onClick={() => { if (window.confirm('Delete this manager?')) deleteManager(m.id); }}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="card">
          <div className="card-header"><h3 className="card-title">All Managers</h3></div>
          <div className="table-container">
            <table className="table">
              <thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Status</th><th>Queries</th><th>Created</th><th>Actions</th></tr></thead>
              <tbody>
                {managers.length === 0 ? (
                  <tr><td colSpan="7" style={{ textAlign: 'center', padding: '3rem', color: 'var(--gray-500)' }}>No managers yet</td></tr>
                ) : managers.map(m => (
                  <tr key={m.id}>
                    <td className="font-medium">{m.name}</td>
                    <td>{m.email}</td>
                    <td>{m.phone}</td>
                    <td>{m.status === 'active' ? <span className="badge badge-approved">Active</span> : <span className="badge" style={{ backgroundColor: 'var(--gray-200)', color: 'var(--gray-700)' }}>Inactive</span>}</td>
                    <td className="font-semibold">{m.queriesCount || 0}</td>
                    <td>{m.createdAt}</td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button className={`btn ${m.status === 'active' ? 'btn-secondary' : 'btn-success'} btn-sm`} onClick={() => toggleManagerStatus(m.id, m.status)}>
                          {m.status === 'active' ? 'Deactivate' : 'Activate'}
                        </button>
                        <button className="btn btn-danger btn-sm" onClick={() => { if (window.confirm('Delete this manager?')) deleteManager(m.id); }}>Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {showCreateModal && <CreateManager onClose={() => setShowCreateModal(false)} onCreated={() => setShowCreateModal(false)} />}
    </div>
  );
};

export default ManageManagers;