import { FiInbox } from 'react-icons/fi';

const EmptyState = ({ title = 'No records found', description = 'Try adjusting your search or filter criteria.', action }) => (
  <div className="bg-white rounded-xl border border-dashed border-gray-300 p-10 text-center">
    <div className="mx-auto h-12 w-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3">
      <FiInbox className="h-6 w-6" />
    </div>
    <h3 className="text-base font-semibold text-gray-900">{title}</h3>
    <p className="mt-1 text-sm text-gray-500 max-w-md mx-auto">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export default EmptyState;
