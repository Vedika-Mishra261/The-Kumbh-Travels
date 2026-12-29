import { Link, useSearchParams } from 'react-router-dom';
import VehiclesTab from './VehiclesTab.jsx';
import SchedulesTab from './SchedulesTab.jsx';
import RoutesTab from './RoutesTab.jsx';
import DriversTab from './DriversTab.jsx';
import OperatorsTab from './OperatorsTab.jsx';
import SeatsTab from './SeatsTab.jsx';
import TransportBookingsTab from './TransportBookingsTab.jsx';

const TABS = [
  { key: 'vehicles', label: 'Vehicles', component: VehiclesTab },
  { key: 'schedules', label: 'Schedules', component: SchedulesTab },
  { key: 'routes', label: 'Routes', component: RoutesTab },
  { key: 'drivers', label: 'Drivers', component: DriversTab },
  { key: 'operators', label: 'Operators', component: OperatorsTab },
  { key: 'seats', label: 'Seat Inventory', component: SeatsTab },
  { key: 'bookings', label: 'Transport Bookings', component: TransportBookingsTab },
];

export default function AdminTransportPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get('tab') || 'vehicles';
  const active = TABS.find((t) => t.key === requested) || TABS[0];
  const ActiveComponent = active.component;

  const switchTab = (key) => {
    if (!TABS.some((t) => t.key === key)) return;
    setSearchParams(key === 'vehicles' ? {} : { tab: key });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-[0.2em] text-saffron">Admin · Fleet &amp; Transportation</div>
          <h1 className="mt-1 font-display text-3xl font-bold text-navy">Transportation Management</h1>
          <p className="mt-1 max-w-3xl text-sm text-navy/65">
            Manage operators, drivers, vehicles, seat layouts, routes, schedules, and per-date seat inventories. Package bookings, legacy stay/transport add-ons, and payments continue to use the existing modules.
          </p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs font-semibold">
          <Link to="/admin/bookings" className="rounded-xl border border-navy/15 bg-white px-3 py-2 text-navy hover:bg-cream">Package Bookings</Link>
          <Link to="/admin/inventory" className="rounded-xl border border-navy/15 bg-white px-3 py-2 text-navy hover:bg-cream">Legacy Stays &amp; Add-ons</Link>
          <Link to="/transport" className="rounded-xl bg-saffron px-3 py-2 text-white hover:bg-navy">View Public Transport Page</Link>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap gap-2 rounded-2xl bg-white p-2 shadow-soft">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => switchTab(t.key)}
            className={`rounded-xl px-4 py-2.5 text-xs font-semibold transition ${
              active.key === t.key ? 'bg-navy text-white shadow-soft' : 'text-navy/75 hover:bg-cream'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="mt-6">
        <ActiveComponent onSwitchTab={switchTab} />
      </div>
    </div>
  );
}
