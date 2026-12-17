import { FiAlertTriangle, FiRefreshCw } from 'react-icons/fi';

const ErrorState = ({ message = 'Unable to load data.', onRetry }) => (
  <div className="bg-red-50/70 border border-red-200 rounded-xl p-6 text-center">
    <div className="mx-auto h-11 w-11 rounded-full bg-red-100 text-red-600 flex items-center justify-center mb-3">
      <FiAlertTriangle className="h-5 w-5" />
    </div>
    <h3 className="text-sm font-semibold text-red-900">Something went wrong</h3>
    <p className="mt-1 text-sm text-red-700">{message}</p>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-medium hover:bg-red-700 transition-colors"
      >
        <FiRefreshCw className="h-4 w-4" />
        Retry
      </button>
    )}
  </div>
);

export default ErrorState;
