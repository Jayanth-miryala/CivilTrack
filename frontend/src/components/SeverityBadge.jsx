import React from 'react';
import { AlertCircle, AlertTriangle, Info } from 'lucide-react';

const severityConfig = {
  'High': { class: 'badge-sev-high', icon: AlertCircle, label: 'High (24h)' },
  'Medium': { class: 'badge-sev-medium', icon: AlertTriangle, label: 'Medium (72h)' },
  'Low': { class: 'badge-sev-low', icon: Info, label: 'Low (7d)' },
};

const SeverityBadge = ({ severity }) => {
  const config = severityConfig[severity] || severityConfig['Medium'];
  const Icon = config.icon;

  return (
    <span className={`badge ${config.class}`}>
      <Icon size={12} />
      {config.label}
    </span>
  );
};

export default SeverityBadge;
