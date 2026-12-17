const StatCard = ({ title, value, subtitle, icon: Icon, accent = 'emerald' }) => {
  const accents = {
    emerald: 'bg-emerald-50 text-emerald-700 border-emerald-100',
    forest: 'bg-green-50 text-[#14532D] border-green-100',
    amber: 'bg-amber-50 text-amber-700 border-amber-100',
    red: 'bg-red-50 text-red-700 border-red-100',
    blue: 'bg-sky-50 text-sky-700 border-sky-100',
  };

  return (
    <div className="bg-white rounded-xl border border-gray-200/80 p-4 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">{title}</p>
          <p className="mt-1.5 text-2xl font-bold text-gray-900 font-display">{value}</p>
          {subtitle && <p className="mt-1 text-xs text-gray-500">{subtitle}</p>}
        </div>
        {Icon && (
          <div
            className={`h-10 w-10 rounded-lg border flex items-center justify-center shrink-0 ${
              accents[accent] || accents.emerald
            }`}
          >
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
    </div>
  );
};

export default StatCard;
