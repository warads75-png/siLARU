export function SkeletonLoader() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="space-y-3">
        <div className="skeleton-line h-7 w-64 rounded-lg" />
        <div className="skeleton-line h-4 w-96 max-w-full rounded-md" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="card-surface p-5 space-y-3">
            <div className="skeleton-line h-3.5 w-24 rounded" />
            <div className="skeleton-line h-8 w-20 rounded" />
            <div className="skeleton-line h-2 w-full rounded" />
          </div>
        ))}
      </div>
      <div className="card-surface p-6 space-y-4">
        <div className="skeleton-line h-5 w-48 rounded" />
        <div className="skeleton-line h-40 w-full rounded-xl" />
      </div>
    </div>
  );
}
