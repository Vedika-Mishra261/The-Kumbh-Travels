import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../../services/api.js';
import { catalogApi, CATEGORY_LABELS } from '../../services/catalog.service.js';
import PackageCard from '../../components/ui/PackageCard.jsx';

const highlights = [
  { title: 'Curated Packages', text: 'Pilgrimage-focused itineraries with clear inclusions and transparent pricing.' },
  { title: 'Stay & Transport', text: 'Accommodation and travel options planned around comfort and convenience.' },
  { title: 'Secure Booking', text: 'Backend-verified payments and confirmed bookings you can trust.' },
];

export default function HomePage() {
  const navigate = useNavigate();
  const [health, setHealth] = useState({ state: 'loading', message: 'Checking API connection...' });
  const [popular, setPopular] = useState([]);
  const [destinations, setDestinations] = useState([]);
  const [search, setSearch] = useState({ destination: '', date: '', travellers: '2', category: '' });

  useEffect(() => {
    let mounted = true;
    api.get('/health')
      .then((res) => { if (mounted) setHealth({ state: 'ok', message: res.data?.message || 'API connected' }); })
      .catch(() => { if (mounted) setHealth({ state: 'error', message: 'API not reachable yet. Start the backend server.' }); });
    catalogApi.packages({ featured: 'true', limit: 3 }).then((d) => { if (mounted) setPopular(d.packages); }).catch(() => {});
    catalogApi.destinations().then((d) => { if (mounted) setDestinations(d.destinations); }).catch(() => {});
    return () => { mounted = false; };
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (search.destination) params.set('destination', search.destination);
    if (search.date) params.set('date', search.date);
    if (search.category) params.set('category', search.category);
    if (search.travellers) params.set('travellers', search.travellers);
    navigate('/packages?' + params.toString());
  };

  return (
    <div>
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 bg-[linear-gradient(120deg,rgba(15,39,66,0.82),rgba(15,39,66,0.45)),url('https://images.unsplash.com/photo-1477587458883-47145ed94245?q=80&w=1600&auto=format&fit=crop')] bg-cover bg-center" />
        <div className="relative mx-auto grid max-w-7xl gap-10 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:py-28">
          <div className="text-white">
            <p className="inline-flex rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-semibold tracking-[0.2em] uppercase text-gold">Prayagraj • Kumbh • Sacred India</p>
            <h1 className="mt-5 font-display text-4xl font-bold leading-tight sm:text-5xl lg:text-6xl">Your Spiritual Journey Begins Here.</h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-white/85 sm:text-lg">THE Kumbh Travels helps you plan meaningful pilgrimage journeys with trusted packages, comfortable stays, and reliable transport—managed with care from booking to confirmation.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/packages" className="rounded-full bg-saffron px-6 py-3 text-sm font-semibold text-white shadow-soft transition hover:bg-marigold">Explore Packages</Link>
              <Link to="/contact" className="rounded-full border border-white/40 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10">Book Your Journey</Link>
            </div>
            <div className={`mt-6 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs ${health.state === 'ok' ? 'bg-emerald-500/20 text-emerald-100' : health.state === 'error' ? 'bg-amber-500/20 text-amber-100' : 'bg-white/10 text-white/80'}`}>
              <span className={`h-2 w-2 rounded-full ${health.state === 'ok' ? 'bg-emerald-300' : health.state === 'error' ? 'bg-amber-300' : 'bg-white/70'}`} />
              {health.message}
            </div>
          </div>
          <div className="rounded-3xl border border-white/15 bg-white/10 p-6 backdrop-blur md:p-8">
            <form onSubmit={handleSearch} className="rounded-2xl bg-white p-6 text-navy shadow-soft">
              <h2 className="font-display text-2xl font-bold">Search packages</h2>
              <p className="mt-1 text-xs text-navy/60">Search live packages from our catalog</p>
              <div className="mt-5 grid gap-3">
                <select value={search.destination} onChange={(e)=>setSearch({...search,destination:e.target.value})} className="w-full rounded-xl border border-navy/15 px-4 py-3 text-sm outline-none focus:border-saffron">
                  <option value="">All destinations</option>
                  {destinations.map((d)=><option key={d._id} value={d._id}>{d.name}</option>)}
                </select>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input type="date" value={search.date} onChange={(e)=>setSearch({...search,date:e.target.value})} className="w-full rounded-xl border border-navy/15 px-4 py-3 text-sm outline-none focus:border-saffron" />
                  <select value={search.travellers} onChange={(e)=>setSearch({...search,travellers:e.target.value})} className="w-full rounded-xl border border-navy/15 px-4 py-3 text-sm outline-none focus:border-saffron">
                    <option value="1">1 Traveller</option><option value="2">2 Travellers</option><option value="4">4 Travellers</option><option value="6">6+ Travellers</option>
                  </select>
                </div>
                <select value={search.category} onChange={(e)=>setSearch({...search,category:e.target.value})} className="w-full rounded-xl border border-navy/15 px-4 py-3 text-sm outline-none focus:border-saffron">
                  <option value="">All categories</option>
                  {Object.entries(CATEGORY_LABELS).map(([k,l])=><option key={k} value={k}>{l}</option>)}
                </select>
                <button type="submit" className="mt-1 rounded-xl bg-navy px-4 py-3 text-center text-sm font-semibold text-white hover:bg-saffron">Search Packages</button>
              </div>
            </form>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold tracking-[0.18em] text-saffron uppercase">Popular Packages</p>
            <h2 className="mt-2 font-display text-3xl font-bold text-navy sm:text-4xl">Journeys crafted for devotion</h2>
          </div>
          <Link to="/packages" className="text-sm font-semibold text-saffron hover:text-navy">View all packages →</Link>
        </div>
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {popular.map((p) => <PackageCard key={p._id} pkg={p} />)}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 pb-16 sm:px-6">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold tracking-[0.18em] text-saffron uppercase">Why Choose Us</p>
          <h2 className="mt-2 font-display text-3xl font-bold text-navy sm:text-4xl">A calmer way to plan a sacred trip</h2>
        </div>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {highlights.map((h) => (
            <div key={h.title} className="rounded-2xl border border-navy/10 bg-white p-6 shadow-soft">
              <div className="mb-4 h-10 w-10 rounded-full bg-saffron/10 ring-1 ring-saffron/20" />
              <h3 className="font-display text-xl font-semibold text-navy">{h.title}</h3>
              <p className="mt-2 text-sm leading-6 text-navy/70">{h.text}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
