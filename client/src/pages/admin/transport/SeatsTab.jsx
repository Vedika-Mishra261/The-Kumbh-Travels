import { useEffect, useState } from 'react';
import { fleetApi, formatApiError } from '../../../services/fleet.service.js';
import { StatusPill, AdminPagination } from '../../../components/admin/AdminControls.jsx';
import SeatMapGrid, { SeatMapLegend } from '../../../components/admin/SeatMapGrid.jsx';
import {
  TextInput,
  SelectInput,
  AlertBanner,
  FilterBar,
} from './transportUi.jsx';

export default function SeatsTab() {
  const [filters, setFilters] = useState({ schedule: '', vehicle: '', date: '', page: 1 });
  const [data, setData] = useState({ items: [], pagination: null });
  const [schedules, setSchedules] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState(null);
  const [selected, setSelected] = useState([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const [s, v] = await Promise.all([
          fleetApi.schedules.listAdmin({ limit: 50 }),
          fleetApi.vehicles.listAdmin({ limit: 50 }),
        ]);
        setSchedules(s.schedules || []);
        setVehicles(v.vehicles || []);
      } catch (e) {
        setErr(formatApiError(e));
      }
    })();
  }, []);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fleetApi.seatInventory.list({ ...filters, limit: 10 });
      setData(res);
    } catch (e) {
      setErr(formatApiError(e));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [filters.schedule, filters.vehicle, filters.date, filters.page]);

  const openDetail = async (id) => {
    setBusy(true); setErr(''); setMsg('');
    try {
      const res = await fleetApi.seatInventory.get(id);
      setDetail(res.inventory);
      setSelected([]);
    } catch (e) {
      setErr(formatApiError(e));
    } finally {
      setBusy(false);
    }
  };

  const syncSchedule = async () => {
    if (!filters.schedule) {
      setErr('Select a schedule filter first to sync its seat inventories.');
      return;
    }
    setBusy(true); setErr(''); setMsg('');
    try {
      const res = await fleetApi.seatInventory.sync(filters.schedule);
      setMsg(`Inventory synchronized across ${res.dates} departure date(s).`);
      await load();
    } catch (e) {
      setErr(formatApiError(e));
    } finally {
      setBusy(false);
    }
  };

  const toggleSeat = (seat) => {
    setSelected((cur) =>
      cur.includes(seat.seatNumber) ? cur.filter((n) => n !== seat.seatNumber) : [...cur, seat.seatNumber]
    );
  };

  const applyAction = async (action) => {
    if (!detail || !selected.length) return;
    setBusy(true); setErr(''); setMsg('');
    try {
      const res = await fleetApi.seatInventory.updateSeats(detail._id, selected, action);
      setDetail((d) => ({ ...d, seats: res.seats, summary: res.summary }));
      setMsg(`${action === 'block' ? 'Blocked' : 'Unblocked'} ${selected.length} seat(s): ${selected.join(', ')}`);
      setSelected([]);
      await load();
    } catch (e) {
      setErr(formatApiError(e));
      try {
        const fresh = await fleetApi.seatInventory.get(detail._id);
        setDetail(fresh.inventory);
        setSelected([]);
      } catch {
        // Keep current detail if refresh fails.
      }
    } finally {
      setBusy(false);
    }
  };

  const scheduleOptions = schedules.map((s) => [
    s._id,
    `${s.origin} → ${s.destination} · ${s.departureTime} · ${s.vehicle?.name || ''}`,
  ]);
  const vehicleOptions = vehicles.map((v) => [v._id, `${v.name} (${v.registrationNumber})`]);

  return (
    <div className="space-y-6">
      <AlertBanner msg={msg} err={err} />

      <div className="rounded-2xl bg-cream/80 px-4 py-3 text-xs text-navy/70">
        Each departure date of a schedule has one seat inventory document. Blocking applies atomically only to <strong>available</strong> seats; unblocking applies only to <strong>blocked</strong> seats (held or booked seats are never overwritten).
      </div>

      <FilterBar onSearchSubmit={load}>
        <div className="w-64">
          <SelectInput label="Schedule" value={filters.schedule} onChange={(v) => setFilters((f) => ({ ...f, schedule: v, page: 1 }))} includeAll="All schedules" options={scheduleOptions} />
        </div>
        <div className="w-52">
          <SelectInput label="Vehicle" value={filters.vehicle} onChange={(v) => setFilters((f) => ({ ...f, vehicle: v, page: 1 }))} includeAll="All vehicles" options={vehicleOptions} />
        </div>
        <TextInput label="Journey Date" type="date" value={filters.date} onChange={(v) => setFilters((f) => ({ ...f, date: v, page: 1 }))} />
        <button type="button" onClick={() => { setFilters({ schedule: '', vehicle: '', date: '', page: 1 }); setDetail(null); }} className="rounded-xl border border-navy/15 bg-white px-3 py-2.5 text-xs font-semibold text-navy hover:bg-cream">Reset</button>
        <button type="button" disabled={busy || !filters.schedule} onClick={syncSchedule} className="rounded-xl bg-navy px-4 py-2.5 text-xs font-semibold text-white hover:bg-saffron disabled:opacity-40" title="Rebuild inventory seats for the selected schedule">
          Sync Selected Schedule
        </button>
      </FilterBar>

      {detail && (
        <div className="rounded-2xl bg-white p-5 shadow-soft">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-display text-lg font-bold text-navy">
                {detail.vehicle?.name || 'Vehicle'} · {detail.journeyDate}
              </h3>
              <p className="text-xs text-navy/60">
                {detail.route?.origin || detail.schedule?.origin} → {detail.route?.destination || detail.schedule?.destination} · Departure {detail.schedule?.departureTime || ''}
                {detail.schedule?.isActive === false ? ' · (Schedule inactive)' : ''}
              </p>
              <div className="mt-2 flex flex-wrap gap-2 text-[11px] font-semibold">
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-emerald-800">Available: {detail.summary?.available ?? 0}</span>
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-amber-800">Held: {detail.summary?.held ?? 0}</span>
                <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-rose-700">Booked: {detail.summary?.booked ?? 0}</span>
                <span className="rounded-full bg-stone-200 px-2.5 py-0.5 text-stone-600">Blocked: {detail.summary?.blocked ?? 0}</span>
              </div>
            </div>
            <button type="button" onClick={() => { setDetail(null); setSelected([]); }} className="rounded-lg border border-navy/15 px-3 py-1.5 text-xs font-semibold text-navy hover:bg-cream">
              Close Map
            </button>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <SeatMapLegend showSelected />
            <span className="text-xs font-medium text-navy/70">Selected ({selected.length}): {selected.join(', ') || 'none'}</span>
          </div>

          <div className="mt-4 max-w-lg">
            <SeatMapGrid
              seats={detail.seats}
              selected={selected}
              onSeatClick={toggleSeat}
              selectableStatuses={['available', 'blocked']}
              showPrices
            />
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelected((detail.seats || []).filter((s) => s.status === 'available').map((s) => s.seatNumber))}
              className="rounded-lg border border-navy/15 px-3 py-2 text-xs font-semibold text-navy hover:bg-cream"
            >
              Select All Available
            </button>
            <button
              type="button"
              onClick={() => setSelected([])}
              className="rounded-lg border border-navy/15 px-3 py-2 text-xs font-semibold text-navy hover:bg-cream"
            >
              Clear Selection
            </button>
            <button
              type="button"
              disabled={busy || selected.length === 0}
              onClick={() => applyAction('block')}
              className="rounded-lg bg-stone-700 px-4 py-2 text-xs font-semibold text-white hover:bg-stone-900 disabled:opacity-40"
            >
              Block Selected
            </button>
            <button
              type="button"
              disabled={busy || selected.length === 0}
              onClick={() => applyAction('unblock')}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-40"
            >
              Unblock Selected
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <p className="text-sm text-navy/60">Loading seat inventories...</p>
      ) : data.items.length === 0 ? (
        <div className="rounded-2xl bg-white p-10 text-center text-sm text-navy/60 shadow-soft">
          No seat inventories found for these filters. Create a schedule or select a schedule and click “Sync Selected Schedule”.
        </div>
      ) : (
        <div className="space-y-3">
          {data.items.map((inv) => (
            <div key={inv._id} className="rounded-2xl bg-white p-4 shadow-soft">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-navy">{inv.journeyDate}</span>
                    <span className="text-xs text-navy/60">{inv.schedule?.origin} → {inv.schedule?.destination} · {inv.schedule?.departureTime}</span>
                    {inv.schedule?.isActive === false && <StatusPill label="Schedule Inactive" tone="red" />}
                    {inv.vehicle?.availabilityStatus && inv.vehicle.availabilityStatus !== 'available' && (
                      <StatusPill label={inv.vehicle.availabilityStatus} tone="amber" />
                    )}
                  </div>
                  <p className="mt-1 text-xs text-navy/65">
                    Vehicle: <strong>{inv.vehicle?.name}</strong> ({inv.vehicle?.registrationNumber}) · Total {inv.summary?.total ?? 0} · Available {inv.summary?.available ?? 0} · Held {inv.summary?.held ?? 0} · Booked {inv.summary?.booked ?? 0} · Blocked {inv.summary?.blocked ?? 0}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => openDetail(inv._id)}
                  className="rounded-lg bg-navy px-4 py-2 text-xs font-semibold text-white hover:bg-saffron"
                >
                  Open Seat Map
                </button>
              </div>
            </div>
          ))}
          <AdminPagination pagination={data.pagination} onPageChange={(page) => setFilters((f) => ({ ...f, page }))} />
        </div>
      )}
    </div>
  );
}
