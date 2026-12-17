import { STATUS_COLORS } from '../utils/constants';

const StatusBadge = ({ status, className = '' }) => {
  const color = STATUS_COLORS[status] || 'bg-gray-100 text-gray-700 border-gray-200';
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${color} ${className}`}
    >
      {status || 'Unknown'}
    </span>
  );
};

export default StatusBadge;
