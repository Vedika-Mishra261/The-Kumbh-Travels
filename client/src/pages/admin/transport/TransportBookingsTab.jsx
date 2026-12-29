import { useEffect, useState } from 'react';
import {
  fleetApi,
  formatApiError,
  TRANSPORT_BOOKING_STATUS_LABELS,
} from '../../../services/fleet.service.js';
import { formatINR } from '../../../components/ui/PackageCard.jsx';
import { StatusPill, AdminPagination } from '../../../components/admin/AdminControls.jsx';
import {
  TextInput,
  AlertBanner,
  FilterBar,
  KpiCards,
} from './transportUi.jsx';

const statusTone = (s) => {
  if (s === 'confirmed') return 'green';
  if (s === 'hold' || s === 'payment_pending') return 'amber';
  if (s === 'cancelled' || s === 'refunded') return 'red';
  return 'blue';
};

export default function TransportBookingsTab() {
  const [filters, setFilters] = useState({ status: '', date: '', search: '', page: 1 });
  const [appliedSearch, setAppliedSearch] = useState('');
  const [data, setData] = useState({ bookings: [], pagination: null, statusCounts: null, totalRecords: 0 });
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const res = await fleetApi.transportBookings.adminAll({ ...filters, search: appliedSearch, limit: 10 });
      setData(res);
    } catch (e) {
      setErr(formatApiError(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [filters.status, filters.date, filters.page, appliedSearch]);

  const counts = data.statusCounts || {};

  return (
    <div className="space-y-6">
      <KpiCards
        items={[
          { label: 'Total Transport Bookings', value: data.totalRecords || 0 },
          { label: 'Confirmed', value: counts.confirmed || 0, color: 'text-emerald-700' },
          { label: 'On Hold / Payment Pending', value: (counts.hold || 0) + (counts.payment_pending || 0), color: 'text-amber-700' },
          { label: 'Cancelled / Refunded', value: (counts.cancelled || 0) + (counts.refunded || 0), color: 'text-rose-700' },
        ]}
      />

      <div className="rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs text-sky-900">
        <strong>Real records only:</strong> this list reads live transport bookings linked to the main Booking order system (reused for invoices and Razorpay payments). The customer transport booking &amp; seat-selection checkout UI is delivered in <strong>Phase 2</strong>, and online payment confirmation in <strong>Phase 4</strong>.
      </div>

      <AlertBanner err={err} />

      <FilterBar onSearchSubmit={() => { setAppliedSearch(filters.search.trim()); setFilters((f) => ({ ...f, page: 1 })); }}>
        <TextInput label="Journey Date" type="date" value={filters.date} onChange={(v) => setFilters((f) => ({ ...f, date: v, page: 1 }))} />
        <TextInput label="Search booking no., passenger, vehicle" value={filters.search} onChange={(v) => setFilters((f) => ({ ...f, search: v }))} className="w-72" placeholder="Search..." />
        <button className="rounded-xl bg-navy px-4 py-2.5 text-xs font-semibold text-white hover:bg-saffron">Search</button>
        <button type="button" onClick={() => { setFilters({ status: '', date: '', search: '', page: 1 }); setAppliedSearch(''); }} className="rounded-xl border border-navy/15 bg-white px-3 py-2.5 text-xs font-semibold text-navy hover:bg-cream">Reset</button>
      </FilterBar>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setFilters((f) => ({ ...f, status: '', page: 1 }))}
          className={`rounded-full px-3 py-1.5 text-xs font-semibold ${filters.status === '' ? 'bg-navy text-white' : 'bg-white text-navy hover:bg-cream'}`}
        >
          All ({data.totalRecords || 0})
        </button>
        {Object.entries(TRANSPORT_BOOKING_STATUS_LABELS).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilters((f) => ({ ...f, status: key, page: 1 }))}
            className={`rounded-full px-3 py-1.5 text-xs font-semibold ${filters.status === key ? 'bg-navy text-white' : 'bg-white text-navy hover:bg-cream'}`}
          >
            {label} ({counts[key] || 0})
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-sm text-navy/60">Loading transport bookings...</p>
      ) : data.bookings.length === 0 ? (
        <div className="rounded-2xl bg-white p-10 text-center text-sm text-navy/60 shadow-soft">
          No transport bookings found for the selected filters.
        </div>
      ) : (
        <div className="space-y-3">
          {data.bookings.map((b) => (
            <div key={b._id} className="rounded-2xl bg-white p-4 shadow-soft">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-navy">{b.bookingNumber}</span>
                    <StatusPill label={TRANSPORT_BOOKING_STATUS_LABELS[b.status] || b.status} tone={statusTone(b.status)} />
                    {b.ticketCode && <span className="rounded bg-emerald-50 px-2 py-0.5 font-mono text-[11px] text-emerald-800">Ticket: {b.ticketCode}</span>}
                  </div>
                  <p className="mt-1 text-xs text-navy/75">
                    <strong>{b.vehicleSnapshot?.name || 'Vehicle'}</strong> ({b.vehicleSnapshot?.registrationNumber || ''}) · {b.routeSnapshot?.origin} → {b.routeSnapshot?.destination}
                    {' '}· {String(b.journeyDate || '').slice(0, 10)} {b.departureTime || ''}
                  </p>
                  <p className="mt-1 text-xs text-navy/60">
                    Customer: <strong>{b.user?.name || '—'}</strong> ({b.user?.email || '—'}) · Linked main order: <span className="font-mono">{b.booking?.bookingId || b.booking || '—'}</span>
                    {' '}· Mode: {b.mode === 'per_seat' ? `Seats ${(b.seats || []).map((s) => s.seatNumber).join(', ')}` : 'Full vehicle charter'}
                    {' '}· Passengers: {b.passengerCount || b.passengers?.length || 0}
                  </p>
                  {b.driverName && <p className="mt-0.5 text-[11px] text-navy/55">Assigned driver: {b.driverName}</p>}
                </div>
                <div className="text-right">
                  <div className="font-display text-lg font-bold text-navy">{formatINR(b.pricing?.totalAmount || 0)}</div>
                  <div className="text-[11px] text-navy/50">{b.pricing?.currency || 'INR'}</div>
                </div>
              </div>
            </div>
          ))}
          <AdminPagination pagination={data.pagination} onPageChange={(page) => setFilters((f) => ({ ...f, page }))} />
        </div>
      )}
    </div>
  );
}
