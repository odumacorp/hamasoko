export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading" className="space-y-3">
      <div className="skeleton h-9 w-48" />
      <div className="skeleton h-12 w-full" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[1, 2, 3, 4].map((n) => <div key={n} className="skeleton h-56" />)}
      </div>
    </div>
  );
}
