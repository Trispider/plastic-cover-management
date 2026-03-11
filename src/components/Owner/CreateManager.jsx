// src/components/Owner/CreateManager.jsx
import React, { useState, useEffect } from 'react';
import { createManagerAccount } from '../../firebase/services';

const CreateManager = ({ onClose, onCreated }) => {
  const [form, setForm] = useState({ name: '', email: '', phone: '', password: '', confirmPassword: '' });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth < 768);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (form.password.length < 6) errs.password = 'Min 6 characters';
    if (form.password !== form.confirmPassword) errs.confirmPassword = 'Passwords do not match';
    if (Object.keys(errs).length) { setErrors(errs); return; }

    setLoading(true);
    try {
      await createManagerAccount({ name: form.name, email: form.email, phone: form.phone, password: form.password });
      onCreated();
    } catch (err) {
      if (err.code === 'auth/email-already-in-use') setErrors({ email: 'Email already registered' });
      else alert('Error: ' + err.message);
    } finally { setLoading(false); }
  };

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    if (errors[e.target.name]) setErrors({ ...errors, [e.target.name]: '' });
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()} style={{
        maxWidth: isMobile ? '100%' : '600px',
        borderRadius: isMobile ? '16px 16px 0 0' : undefined,
        margin: isMobile ? 'auto 0 0 0' : undefined,
        width: '100%'
      }}>
        <div className="modal-header">
          <h2 className="modal-title">Create New Manager</h2>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="form-group">
              <label className="form-label">Full Name *</label>
              <input type="text" name="name" className="form-input" value={form.name} onChange={handleChange} required />
            </div>
            <div className="form-group">
              <label className="form-label">Email *</label>
              <input type="email" name="email" className="form-input" value={form.email} onChange={handleChange} required />
              {errors.email && <p style={{ fontSize: '0.75rem', color: 'var(--danger-600)', marginTop: '0.25rem' }}>{errors.email}</p>}
            </div>
            <div className="form-group">
              <label className="form-label">Phone *</label>
              <input type="tel" name="phone" className="form-input" value={form.phone} onChange={handleChange} required />
            </div>
            <div className="form-group">
              <label className="form-label">Password *</label>
              <input type="password" name="password" className="form-input" value={form.password} onChange={handleChange} placeholder="Min 6 characters" required />
              {errors.password && <p style={{ fontSize: '0.75rem', color: 'var(--danger-600)', marginTop: '0.25rem' }}>{errors.password}</p>}
            </div>
            <div className="form-group">
              <label className="form-label">Confirm Password *</label>
              <input type="password" name="confirmPassword" className="form-input" value={form.confirmPassword} onChange={handleChange} required />
              {errors.confirmPassword && <p style={{ fontSize: '0.75rem', color: 'var(--danger-600)', marginTop: '0.25rem' }}>{errors.confirmPassword}</p>}
            </div>
            <div style={{ backgroundColor: 'var(--primary-50)', padding: '0.875rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--primary-200)' }}>
              <p style={{ fontSize: '0.75rem', color: 'var(--primary-700)', margin: 0 }}>
                💡 Manager will login with their email and password. You will stay logged in as owner.
              </p>
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>{loading ? 'Creating...' : 'Create Manager'}</button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CreateManager;