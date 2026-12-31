import React from 'react';
import { Building2, Heart } from 'lucide-react';

const Footer = () => {
  return (
    <footer style={{ backgroundColor: '#ffffff', borderTop: '1px solid var(--gray-200)', padding: '2rem 0', marginTop: 'auto' }}>
      <div className="container" style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Building2 size={20} color="var(--primary)" />
          <span style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--gray-900)' }}>
            CivicTrack
          </span>
          <span style={{ fontSize: '0.8rem', color: 'var(--gray-500)' }}>
            — Smart Civic Issue Reporting & Resolution System
          </span>
        </div>

        <div style={{ fontSize: '0.8rem', color: 'var(--gray-500)', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
          <span>Transparent Civic Issue Tracking & Resolution</span>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
