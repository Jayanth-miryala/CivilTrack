import React from 'react';
import { Link } from 'react-router-dom';
import { HelpCircle, Home } from 'lucide-react';

const NotFoundPage = () => {
  return (
    <div className="container" style={{ textAlign: 'center', padding: '5rem 1rem' }}>
      <div style={{ maxWidth: '450px', margin: '0 auto' }}>
        <HelpCircle size={64} color="var(--primary)" style={{ margin: '0 auto 1.5rem', opacity: 0.8 }} />
        <h1 style={{ fontSize: '3rem', fontWeight: 800, color: 'var(--gray-900)' }}>404</h1>
        <h2 style={{ fontSize: '1.5rem', marginBottom: '1rem' }}>Page Not Found</h2>
        <p style={{ color: 'var(--gray-600)', marginBottom: '2rem' }}>
          The requested page or municipal resource could not be found. It may have moved or the link might be broken.
        </p>
        <Link to="/" className="btn btn-primary">
          <Home size={16} /> Return to Homepage
        </Link>
      </div>
    </div>
  );
};

export default NotFoundPage;
