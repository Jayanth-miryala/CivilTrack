import React, { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet';
import L from 'leaflet';

// Fix for default Leaflet marker icon in Vite/Webpack
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// Click listener inside map
function MapClickHandler({ onLocationSelect }) {
  useMapEvents({
    click(e) {
      onLocationSelect(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

const LocationPicker = ({ latitude, longitude, onLocationChange }) => {
  // Default center: Hyderabad, Telangana (17.3850, 78.4867) or provided lat/lon
  const defaultPosition = [17.3850, 78.4867];
  const position = (latitude && longitude) ? [latitude, longitude] : defaultPosition;

  const handleSelect = (lat, lng) => {
    onLocationChange({
      latitude: parseFloat(lat.toFixed(6)),
      longitude: parseFloat(lng.toFixed(6)),
    });
  };

  return (
    <div style={{ marginTop: '0.5rem', marginBottom: '1rem' }}>
      <p style={{ fontSize: '0.85rem', color: 'var(--gray-600)', marginBottom: '0.5rem' }}>
        📍 Click on the map to accurately pinpoint the issue location:
      </p>
      <div style={{ height: '300px', borderRadius: 'var(--radius-md)', overflow: 'hidden' }}>
        <MapContainer 
          center={position} 
          zoom={12} 
          scrollWheelZoom={false}
          style={{ height: '100%', width: '100%' }}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {latitude && longitude && (
            <Marker position={[latitude, longitude]} />
          )}
          <MapClickHandler onLocationSelect={handleSelect} />
        </MapContainer>
      </div>
      {latitude && longitude ? (
        <div style={{ display: 'flex', gap: '1rem', marginTop: '0.5rem', fontSize: '0.8rem', color: 'var(--primary)' }}>
          <span>Selected Latitude: <strong>{latitude}</strong></span>
          <span>Selected Longitude: <strong>{longitude}</strong></span>
        </div>
      ) : (
        <p style={{ fontSize: '0.8rem', color: 'var(--gray-500)', marginTop: '0.35rem' }}>
          Optional: If not selected, only text location will be used.
        </p>
      )}
    </div>
  );
};

export default LocationPicker;
