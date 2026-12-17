export const StatSkeletonGrid = ({ count = 4 }) => (
  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
    {Array.from({ length: count }).map((_, idx) => (
      <div
        key={idx}
        className="bg-white rounded-xl border border-gray-200 p-4 animate-pulse"
      >
        <div className="h-3 w-24 bg-gray-200 rounded mb-3" />
        <div className="h-7 w-20 bg-gray-200 rounded mb-2" />
        <div className="h-3 w-32 bg-gray-100 rounded" />
      </div>
    ))}
  </div>
);

export const TableSkeleton = ({ rows = 5 }) => (
  <div className="bg-white rounded-xl border border-gray-200 p-4 space-y-3 animate-pulse">
    <div className="h-8 bg-gray-100 rounded w-full" />
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="h-10 bg-gray-50 rounded w-full" />
    ))}
  </div>
);

export const PageSkeleton = () => (
  <div className="space-y-6">
    <StatSkeletonGrid count={4} />
    <TableSkeleton rows={6} />
  </div>
);
