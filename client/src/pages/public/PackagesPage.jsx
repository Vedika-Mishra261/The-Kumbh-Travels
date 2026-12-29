import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { catalogApi, CATEGORY_LABELS } from '../../services/catalog.service.js';
import PackageCard from '../../components/ui/PackageCard.jsx';

export default function PackagesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [packages, setPackages] = useState([]);
  const [destinations, setDestinations] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, pages: 1 });
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    search: searchParams.get('search') || '',
    category: searchParams.get('category') || '',
    destination: searchParams.get('destination') || '',
    date: searchParams.get('date') || '',
    sort: searchParams.get('sort') || 'featured',
  });

  useEffect(() => {
    catalogApi.destinations().then((d) => setDestinations(d.destinations)).catch(() => {});
  }, []);

  useEffect(() => {
    const merged = { ...filters };
    Object.entries(searchParams).forEach(([k, v]) => { if (v) merged[k] = v; });
    setLoading(true);
    catalogApi.packages({ ...merged, limit: 12 })
      .then((d) => { setPackages(d.packages); setPagination(d.pagination); })
      .catch(() => setPackages([]))
      .finally(() => setLoading(false));
  }, [searchParams.toString()]);

  const applyFilters = (e) => {
    e.preventDefault();
    const next = {};
    Object.entries(filters).forEach(([k, v]) => { if (v) next[k] = v; });
    setSearchParams(next);
  };

  const reset = () => {
    setFilters({ search: '', category: '', destination: '', date: '', sort: 'featured' });
    setSearchParams({});
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
      <p className="text-sm font-semibold tracking-[0.18em] text-saffron uppercase">Explore</p>
      <h1 className="mt-2 font-display text-4xl font-bold text-navy">Travel Packages</h1>
      <p className="mt-2 max-w-2xl text-sm text-navy/70">Browse pilgrimage packages with transparent pricing, clear itineraries, and verified availability.</p>

      <form onSubmit={applyFilters} className="mt-8 grid gap-3 rounded-2xl border border-navy/10 bg-white p-5 shadow-soft md:grid-cols-5">
        <input placeholder="Search packages..." value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} className="rounded-xl border border-navy/15 px-4 py-3 text-sm outline-none focus:border-saffron" />
        <select value={filters.category} onChange={(e) => setFilters({ ...filters, category: e.target.value })} className="rounded-xl border border-navy/15 px-4 py-3 text-sm outline-none focus:border-saffron">
          <option value="">All categories</option>
          {Object.entries(CATEGORY_LABELS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
        </select>
        <select value={filters.destination} onChange={(e) => setFilters({ ...filters, destination: e.target.value })} className="rounded-xl border border-navy/15 px-4 py-3 text-sm outline-none focus:border-saffron">
          <option value="">All destinations</option>
          {destinations.map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
        </select>
        <input type="date" value={filters.date} onChange={(e) => setFilters({ ...filters, date: e.target.value })} className="rounded-xl border border-navy/15 px-4 py-3 text-sm outline-none focus:border-saffron" />
        <div className="flex gap-2">
          <select value={filters.sort} onChange={(e) => setFilters({ ...filters, sort: e.target.value })} className="w-full rounded-xl border border-navy/15 px-3 py-3 text-sm outline-none focus:border-saffron">
            <option value="featured">Featured</option>
            <option value="top_rated">Top Rated</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="newest">Newest</option>
          </select>
          <button className="rounded-xl bg-navy px-4 py-3 text-sm font-semibold text-white hover:bg-saffron">Filter</button>
        </div>
      </form>

      <div className="mt-6 flex items-center justify-between text-sm text-navy/70">
        <span>{pagination.total} packages found</span>
        <button onClick={reset} className="text-saffron hover:text-navy">Reset filters</button>
      </div>

      {loading ? (
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{[1,2,3].map((i) => <div key={i} className="h-80 animate-pulse rounded-2xl bg-white" />)}</div>
      ) : packages.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-navy/10 bg-white p-10 text-center text-sm text-navy/70">No packages match your search. Try resetting filters.</div>
      ) : (
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">{packages.map((p) => <PackageCard key={p._id} pkg={p} />)}</div>
      )}
    </div>
  );
}
