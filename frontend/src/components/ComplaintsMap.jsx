import React from 'react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import { Link } from 'react-router-dom';
import L from 'leaflet';
import StatusBadge from './StatusBadge';

const ComplaintsMap = ({ complaints = [], height = '400px' }) => {
  const complaintsWithCoords = complaints.filter(
    (c) => c.latitude && c.longitude && !isNaN(c.latitude) && !isNaN(c.longitude)
  );

  // Center on first complaint or default to Hyderabad, Telangana
  const defaultCenter = complaintsWithCoords.length > 0 
    ? [complaintsWithCoords[0].latitude, complaintsWithCoords[0].longitude] 
    : [17.3850, 78.4867];

  return (
    <div style={{ height, borderRadius: 'var(--radius-md)', overflow: 'hidden', border: '1px solid var(--gray-300)' }}>
      <MapContainer 
        center={defaultCenter} 
        zoom={12} 
        scrollWheelZoom={false}
        style={{ height: '100%', width: '100%' }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {complaintsWithCoords.map((c) => (
          <Marker key={c.id} position={[c.latitude, c.longitude]}>
            <Popup>
              <div style={{ minWidth: '200px', padding: '0.25rem' }}>
                <div style={{ fontSize: '0.75rem', fontWeight: 'bold', color: 'var(--primary)', marginBottom: '0.25rem' }}>
                  {c.tracking_id}
                </div>
                <div style={{ fontWeight: 600, fontSize: '0.9rem', marginBottom: '0.35rem', color: 'var(--gray-900)' }}>
                  {c.title}
                </div>
                <div style={{ fontSize: '0.8rem', color: 'var(--gray-600)', marginBottom: '0.5rem' }}>
                  {c.category} • {c.location_text}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <StatusBadge status={c.status} isOverdue={c.sla?.is_overdue} />
                  <Link to={`/complaints/${c.tracking_id}`} className="btn btn-outline btn-sm" style={{ padding: '0.2rem 0.5rem', fontSize: '0.75rem' }}>
                    View Details
                  </Link>
                </div>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
};

export default ComplaintsMap;
