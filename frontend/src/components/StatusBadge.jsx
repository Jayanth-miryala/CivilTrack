import React from 'react';
import { 
  Clock, 
  UserCheck, 
  Wrench, 
  CheckCircle, 
  ShieldCheck, 
  RotateCcw, 
  XCircle,
  AlertTriangle 
} from 'lucide-react';

const statusConfig = {
  'Reported': { class: 'badge-reported', icon: Clock, label: 'Reported' },
  'Assigned': { class: 'badge-assigned', icon: UserCheck, label: 'Assigned' },
  'In Progress': { class: 'badge-in-progress', icon: Wrench, label: 'In Progress' },
  'Resolved': { class: 'badge-resolved', icon: CheckCircle, label: 'Resolved' },
  'Verified': { class: 'badge-verified', icon: ShieldCheck, label: 'Verified' },
  'Reopened': { class: 'badge-reopened', icon: RotateCcw, label: 'Reopened' },
  'Rejected': { class: 'badge-rejected', icon: XCircle, label: 'Rejected' },
};

const StatusBadge = ({ status, isOverdue }) => {
  const config = statusConfig[status] || { class: 'badge-reported', icon: Clock, label: status || 'Unknown' };
  const Icon = config.icon;

  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
      <span className={`badge ${config.class}`}>
        <Icon size={12} />
        {config.label}
      </span>
      {isOverdue && (
        <span className="badge badge-overdue" title="Resolution target deadline has passed">
          <AlertTriangle size={11} />
          Overdue
        </span>
      )}
    </div>
  );
};

export default StatusBadge;
