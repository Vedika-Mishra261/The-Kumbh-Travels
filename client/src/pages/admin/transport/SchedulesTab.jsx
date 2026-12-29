import { useEffect, useMemo, useState } from 'react';
import {
  fleetApi,
  formatApiError,
  SERVICE_CATEGORY_LABELS,
  PRICING_MODE_LABELS,
} from '../../../services/fleet.service.js';
import { formatINR } from '../../../components/ui/PackageCard.jsx';
import { StatusPill, AdminPagination, DateChipsInput } from '../../../components/admin/AdminControls.jsx';
import SeatMapGrid, { SeatMapLegend } from '../../../components/admin/SeatMapGrid.jsx';
import {
  TextInput,
  SelectInput,
  ToggleCheck,
  AlertBanner,
  KpiCards,
  FilterBar,
  Field,
  inputCls,
  todayLocalKey,
  fmtShortDay,
  mergeRefOptions,
} from './transportUi.jsx';

const emptyForm = () => ({
  route: '',
  vehicle: '',
  driverMode: 'default',
  driver: '',
  availableDates: [],
  departureTime: '08:00',
  arrivalTime: '11:00',
  pricingMode: '',
  pricePerSeat: '',
  fullVehiclePrice: '',
  boardingPoints: [{ name: '', time: '' }],
  dropoffPoints: [{ name: '', time: '' }],
  isActive: true,
  isSample: false,
  notes: '',
});

const toMinutes = (t) => {
  const [h, m] = String(t || '00:00').split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
};

const isOvernight = (dep, arr) => Boolean(dep && arr && toMinutes(arr) <= toMinutes(dep));

export default function SchedulesTab() {
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [editingRef, setEditingRef] = useState(null);
  const [data, setData] = useState({ schedules: [], pagination: null, stats: null });
  const [options, setOptions] = useState({ routes: [], vehicles: [], drivers: [] });
  const [filters, setFilters] = useState({ route: '', vehicle: '', isActive: '', date: '', search: '', page: 1 });
  const [appliedSearch, setAppliedSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [preview, setPreview] = useState({ id: null, date: '', data: null, loading: false, err: '' });

  const loadOptions = async () => {
    try {
      const [r, v, d] = await Promise.all([
        fleetApi.routes.listAdmin({ limit: 50 }),
        fleetApi.vehicles.listAdmin({ limit: 50 }),
        fleetApi.drivers.list({ limit: 50 }),
      ]);
      setOptions({ routes: r.routes || [], vehicles: v.vehicles || [], drivers: d.drivers || [] });
    } catch (e2) {
      setErr(formatApiError(e2));
    }
  };

  const loadSchedules = async () => {
    setLoading(true);
    try {
      const res = await fleetApi.schedules.listAdmin({ ...filters, search: appliedSearch, limit: 10 });
      setData(res);
    } catch (e2) {
      setErr(formatApiError(e2));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadOptions(); }, []);
  useEffect(() => { loadSchedules(); }, [filters.route, filters.vehicle, filters.isActive, filters.date, filters.page, appliedSearch]);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const selectedRoute = useMemo(
    () => options.routes.find((r) => String(r._id) === String(form.route)) || (editingRef?.route && String(editingRef.route._id || editingRef.route) === String(form.route) ? editingRef.route : null),
    [options.routes, form.route, editingRef]
  );
  const selectedVehicle = useMemo(
    () => options.vehicles.find((v) => String(v._id) === String(form.vehicle)) || (editingRef?.vehicle && String(editingRef.vehicle._id || editingRef.vehicle) === String(form.vehicle) ? editingRef.vehicle : null),
    [options.vehicles, form.vehicle, editingRef]
  );

  const routeOptions = useMemo(
    () => mergeRefOptions(options.routes, editingRef?.route, (r) => `${r.origin} → ${r.destination} (${r.code || r.name})${r.isActive === false ? ' [inactive]' : ''}`),
    [options.routes, editingRef]
  );
  const vehicleOptions = useMemo(
    () => mergeRefOptions(options.vehicles, editingRef?.vehicle, (v) => `${v.name} (${v.registrationNumber}) · ${v.seatingCapacity} seats${v.isActive === false ? ' [inactive]' : ''}`),
    [options.vehicles, editingRef]
  );
  const driverOptions = useMemo(
    () => mergeRefOptions(options.drivers, editingRef?.driver, (d) => `${d.fullName}${d.phone ? ` · ${d.phone}` : ''}${d.status !== 'available' || d.isActive === false ? ` [${d.status}]` : ''}`),
    [options.drivers, editingRef]
  );

  const onRouteChange = (routeId) => {
    const r = options.routes.find((x) => String(x._id) === routeId);
    set({
      route: routeId,
      boardingPoints: form.boardingPoints?.length && form.boardingPoints[0].name ? form.boardingPoints : r ? [{ name: r.origin, time: form.departureTime }] : form.boardingPoints,
      dropoffPoints: form.dropoffPoints?.length && form.dropoffPoints[0].name ? form.dropoffPoints : r ? [{ name: r.destination, time: form.arrivalTime }] : form.dropoffPoints,
    });
  };

  const startEdit = (s) => {
    setEditingId(s._id);
    setEditingRef(s);
    setForm({
      route: String(s.route?._id || s.route || ''),
      vehicle: String(s.vehicle?._id || s.vehicle || ''),
      driverMode: s.driver ? 'specific' : 'none',
      driver: s.driver ? String(s.driver._id || s.driver) : '',
      availableDates: (s.availableDates || []).map((d) => String(d).slice(0, 10)),
      departureTime: s.departureTime || '08:00',
      arrivalTime: s.arrivalTime || '11:00',
      pricingMode: s.pricingMode || 'per_seat',
      pricePerSeat: s.pricePerSeat ?? '',
      fullVehiclePrice: s.fullVehiclePrice ?? '',
      boardingPoints: (s.boardingPoints || []).map((p) => ({ name: p.name, time: p.time || '' })),
      dropoffPoints: (s.dropoffPoints || []).map((p) => ({ name: p.name, time: p.time || '' })),
      isActive: s.isActive !== false,
      isSample: Boolean(s.isSample),
      notes: s.notes || '',
    });
    setMsg(''); setErr('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const resetForm = () => {
    setForm(emptyForm());
    setEditingId(null);
    setEditingRef(null);
    setErr('');
  };

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true); setMsg(''); setErr('');
    try {
      const payload = {
        route: form.route,
        vehicle: form.vehicle,
        availableDates: form.availableDates,
        departureTime: form.departureTime,
        arrivalTime: form.arrivalTime,
        isActive: Boolean(form.isActive),
        isSample: Boolean(form.isSample),
        notes: form.notes.trim(),
      };
      if (form.driverMode === 'specific') payload.driver = form.driver || null;
      else if (form.driverMode === 'none') payload.driver = null;
      else if (selectedVehicle) payload.driver = selectedVehicle.defaultDriver ? String(selectedVehicle.defaultDriver._id || selectedVehicle.defaultDriver) : null;

      if (form.pricingMode) payload.pricingMode = form.pricingMode;
      if (form.pricePerSeat !== '' && form.pricePerSeat !== null) payload.pricePerSeat = Number(form.pricePerSeat);
      if (form.fullVehiclePrice !== '' && form.fullVehiclePrice !== null) payload.fullVehiclePrice = Number(form.fullVehiclePrice);

      const cleanPoints = (arr) => (arr || []).filter((p) => p.name.trim().length >= 2).map((p) => ({ name: p.name.trim(), time: (p.time || '').trim() }));
      const bp = cleanPoints(form.boardingPoints);
      const dp = cleanPoints(form.dropoffPoints);
      if (bp.length) payload.boardingPoints = bp;
      if (dp.length) payload.dropoffPoints = dp;

      if (editingId) {
        await fleetApi.schedules.update(editingId, payload);
        setMsg('Schedule updated and seat inventories synchronized.');
      } else {
        await fleetApi.schedules.create(payload);
        setMsg('Schedule created with per-date seat inventories.');
      }
      resetForm();
      await loadSchedules();
    } catch (e2) {
      setErr(formatApiError(e2));
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (s) => {
    setMsg(''); setErr('');
    try {
      await fleetApi.schedules.update(s._id, { isActive: !s.isActive });
      setMsg(s.isActive ? 'Schedule deactivated (hidden from public search)' : 'Schedule activated');
      await loadSchedules();
    } catch (e2) {
      setErr(formatApiError(e2));
    }
  };

  const removeSchedule = async (s) => {
    if (!window.confirm(`Delete schedule ${s.origin} → ${s.destination} at ${s.departureTime}? Schedules with held/booked seats cannot be deleted.`)) return;
    setMsg(''); setErr('');
    try {
      await fleetApi.schedules.remove(s._id);
      setMsg('Schedule deleted');
      if (preview.id === s._id) setPreview({ id: null, date: '', data: null, loading: false, err: '' });
      await loadSchedules();
    } catch (e2) {
      setErr(formatApiError(e2));
    }
  };

  const openPreview = async (s, dateOverride) => {
    const date = dateOverride || preview.date || s.summaryDate || s.availableDates?.[0] || todayLocalKey();
    setPreview({ id: s._id, date, data: preview.id === s._id && dateOverride === undefined && preview.data ? preview.data : null, loading: true, err: '' });
    try {
      const data = await fleetApi.schedules.seats(s._id, date);
      setPreview({ id: s._id, date, data, loading: false, err: '' });
    } catch (e2) {
      setPreview({ id: s._id, date, data: null, loading: false, err: formatApiError(e2) });
    }
  };

  const setPoint = (kind, idx, patch) => {
    const key = kind === 'board' ? 'boardingPoints' : 'dropoffPoints';
    set({ [key]: form[key].map((p, i) => (i === idx ? { ...p, ...patch } : p)) });
  };

  const stats = data.stats || { total: 0, active: 0, inactive: 0 };
  const overnight = isOvernight(form.departureTime, form.arrivalTime);

  return (
    <div className="space-y-6">
      <KpiCards
        items={[
          { label: 'Total Schedules', value: stats.total },
          { label: 'Active Schedules', value: stats.active, color: 'text-emerald-700' },
          { label: 'Inactive Schedules', value: stats.inactive, color: 'text-rose-700' },
          { label: 'Turnaround Buffer', value: '30 min', color: 'text-sky-700' },
        ]}
      />

      <AlertBanner msg={msg} err={err} />

      <form onSubmit={submit} className="space-y-5 rounded-2xl bg-white p-5 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-navy">{editingId ? 'Edit Schedule' : 'Add Travel Schedule'}</h2>
            <p className="text-xs text-navy/60">Vehicle, driver, and 30-minute turnaround conflicts (including overnight trips) are checked automatically.</p>
          </div>
          {editingId && (
            <button type="button" onClick={resetForm} className="rounded-lg border border-navy/15 px-3 py-1.5 text-xs font-semibold text-navy hover:bg-cream">Cancel Edit</button>
          )}
        </div>

        {options.routes.length === 0 || options.vehicles.length === 0 ? (
          <div className="rounded-xl bg-amber-50 px-4 py-3 text-xs text-amber-900">
            You need at least one route and one vehicle before creating schedules. Create them in the Routes and Vehicles tabs first.
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <SelectInput
            label="Route"
            required
            value={form.route}
            onChange={onRouteChange}
            includeAll="Select route..."
            options={routeOptions}
          />
          <SelectInput
            label="Vehicle"
            required
            value={form.vehicle}
            onChange={(v) => set({ vehicle: v })}
            includeAll="Select vehicle..."
            options={vehicleOptions}
            hint={selectedRoute && selectedVehicle?.serviceCategories && !selectedVehicle.serviceCategories.includes(selectedRoute.serviceType)
              ? `Warning: this vehicle does not list "${SERVICE_CATEGORY_LABELS[selectedRoute.serviceType]}" in its service categories.`
              : selectedVehicle ? `Supported: ${(selectedVehicle.serviceCategories || []).map((c) => SERVICE_CATEGORY_LABELS[c] || c).join(', ')}` : ''}
          />
          <Field label="Driver Assignment" hint="Conflicts are checked for assigned drivers too">
            <div className="space-y-2">
              <select value={form.driverMode} onChange={(e) => set({ driverMode: e.target.value, driver: e.target.value === 'specific' ? form.driver : '' })} className={inputCls}>
                <option value="default">Vehicle default driver (auto){selectedVehicle?.defaultDriver?.fullName ? `: ${selectedVehicle.defaultDriver.fullName}` : ''}</option>
                <option value="specific">Specific driver</option>
                <option value="none">Unassigned (no driver)</option>
              </select>
              {form.driverMode === 'specific' && (
                <select value={form.driver} onChange={(e) => set({ driver: e.target.value })} className={inputCls} required>
                  <option value="">Select driver...</option>
                  {driverOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              )}
            </div>
          </Field>

          <TextInput label="Departure Time" type="time" required value={form.departureTime} onChange={(v) => set({ departureTime: v })} />
          <TextInput
            label="Arrival Time"
            type="time"
            required
            value={form.arrivalTime}
            onChange={(v) => set({ arrivalTime: v })}
            hint={overnight ? 'Overnight trip: arrives next day (+1 day)' : 'Arrives same day'}
          />
          <SelectInput
            label="Pricing Mode"
            value={form.pricingMode}
            onChange={(v) => set({ pricingMode: v })}
            includeAll={`Auto (${selectedVehicle?.pricingMode ? PRICING_MODE_LABELS[selectedVehicle.pricingMode] : 'from vehicle'})`}
            options={[['per_seat', PRICING_MODE_LABELS.per_seat], ['full_vehicle', PRICING_MODE_LABELS.full_vehicle]]}
          />
          <TextInput label="Price per Seat (₹)" type="number" min={0} value={form.pricePerSeat} onChange={(v) => set({ pricePerSeat: v })} hint={`Auto: ${selectedRoute?.basePricePerSeat > 0 ? formatINR(selectedRoute.basePricePerSeat) : selectedVehicle ? formatINR(selectedVehicle.basePricePerSeat) : 'vehicle default'}`} />
          <TextInput label="Full Vehicle Price (₹)" type="number" min={0} value={form.fullVehiclePrice} onChange={(v) => set({ fullVehiclePrice: v })} hint={`Auto: ${selectedRoute?.baseFullVehiclePrice > 0 ? formatINR(selectedRoute.baseFullVehiclePrice) : selectedVehicle ? formatINR(selectedVehicle.fullVehiclePrice) : 'vehicle default'}`} />
        </div>

        <DateChipsInput
          label="Departure Dates (future dates only, max 120)"
          value={form.availableDates}
          onChange={(dates) => set({ availableDates: dates })}
          max={120}
          minDate={todayLocalKey()}
          hint="Each date gets its own real-time seat inventory document."
        />

        <div className="grid gap-4 lg:grid-cols-2">
          {[
            ['board', 'Boarding Points', form.boardingPoints, selectedRoute?.origin || 'Origin'],
            ['drop', 'Drop-off Points', form.dropoffPoints, selectedRoute?.destination || 'Destination'],
          ].map(([kind, title, points, fallback]) => (
            <div key={kind} className="rounded-2xl border border-navy/10 bg-cream/40 p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold text-navy">{title}</span>
                <button
                  type="button"
                  disabled={points.length >= 20}
                  onClick={() => set({ [kind === 'board' ? 'boardingPoints' : 'dropoffPoints']: [...points, { name: '', time: '' }] })}
                  className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-navy hover:bg-saffron/10"
                >
                  + Add
                </button>
              </div>
              {points.length === 0 ? (
                <p className="text-[11px] text-navy/50">Defaults to {fallback}</p>
              ) : (
                <div className="space-y-2">
                  {points.map((p, idx) => (
                    <div key={idx} className="flex items-center gap-2">
                      <input value={p.name} onChange={(e) => setPoint(kind, idx, { name: e.target.value })} placeholder={`Point ${idx + 1} name`} className={inputCls} />
                      <input value={p.time} onChange={(e) => setPoint(kind, idx, { time: e.target.value })} placeholder="Time" className={`${inputCls} max-w-[90px]`} />
                      <button type="button" onClick={() => set({ [kind === 'board' ? 'boardingPoints' : 'dropoffPoints']: points.filter((_, i) => i !== idx) })} className="text-xs font-bold text-red-600">×</button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        <TextInput label="Internal Notes" value={form.notes} onChange={(v) => set({ notes: v })} placeholder="Operations notes (not shown to customers)" />

        <div className="flex flex-wrap items-center gap-4">
          <ToggleCheck label="Active (visible & bookable)" checked={form.isActive} onChange={(v) => set({ isActive: v })} />
          <ToggleCheck label="Mark as sample/demo record" checked={form.isSample} onChange={(v) => set({ isSample: v })} />
          <button type="submit" disabled={saving || options.routes.length === 0 || options.vehicles.length === 0} className="rounded-xl bg-navy px-5 py-2.5 text-xs font-semibold text-white hover:bg-saffron disabled:opacity-50">
            {saving ? 'Saving...' : editingId ? 'Update Schedule' : 'Create Schedule'}
          </button>
        </div>
      </form>

      <FilterBar onSearchSubmit={() => { setAppliedSearch(filters.search.trim()); setFilters((f) => ({ ...f, page: 1 })); }}>
        <div className="w-48">
          <SelectInput label="Route" value={filters.route} onChange={(v) => setFilters((f) => ({ ...f, route: v, page: 1 }))} includeAll="All routes" options={routeOptions} />
        </div>
        <div className="w-48">
          <SelectInput label="Vehicle" value={filters.vehicle} onChange={(v) => setFilters((f) => ({ ...f, vehicle: v, page: 1 }))} includeAll="All vehicles" options={vehicleOptions} />
        </div>
        <div className="w-32">
          <SelectInput label="Status" value={filters.isActive} onChange={(v) => setFilters((f) => ({ ...f, isActive: v, page: 1 }))} includeAll="All" options={[['true', 'Active'], ['false', 'Inactive']]} />
        </div>
        <TextInput label="Date" type="date" value={filters.date} onChange={(v) => setFilters((f) => ({ ...f, date: v, page: 1 }))} />
        <TextInput label="Search" value={filters.search} onChange={(v) => setFilters((f) => ({ ...f, search: v }))} className="w-44" placeholder="Origin, vehicle..." />
        <button className="rounded-xl bg-navy px-4 py-2.5 text-xs font-semibold text-white hover:bg-saffron">Search</button>
        <button type="button" onClick={() => { setFilters({ route: '', vehicle: '', isActive: '', date: '', search: '', page: 1 }); setAppliedSearch(''); }} className="rounded-xl border border-navy/15 bg-white px-3 py-2.5 text-xs font-semibold text-navy hover:bg-cream">Reset</button>
      </FilterBar>

      {loading ? (
        <p className="text-sm text-navy/60">Loading schedules...</p>
      ) : data.schedules.length === 0 ? (
        <div className="rounded-2xl bg-white p-10 text-center text-sm text-navy/60 shadow-soft">No schedules match these filters.</div>
      ) : (
        <div className="space-y-3">
          {data.schedules.map((s) => (
            <div key={s._id} className="rounded-2xl bg-white p-4 shadow-soft">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold text-navy">{s.origin} → {s.destination}</h3>
                    <span className="text-xs font-semibold text-saffron">{s.departureTime} – {s.arrivalTime}{s.arrivalDayOffset ? ' (+1 day)' : ''}</span>
                    <StatusPill label={SERVICE_CATEGORY_LABELS[s.serviceType] || s.serviceType} tone="blue" />
                    {!s.isActive && <StatusPill label="Inactive" tone="red" />}
                    {s.isSample && <StatusPill label="Sample" tone="purple" />}
                  </div>
                  <p className="mt-1 text-xs text-navy/70">
                    Vehicle: <strong>{s.vehicle?.name || s.vehicleSnapshot?.name}</strong> ({s.vehicle?.registrationNumber || s.vehicleSnapshot?.registrationNumber}) · Operator: {s.operator?.name || '—'}
                    {' '}· Driver: <strong>{s.driver?.fullName || s.driverName || 'Unassigned'}</strong>
                  </p>
                  <p className="mt-1 text-xs text-navy/65">
                    {s.pricingMode === 'per_seat' ? `${formatINR(s.pricePerSeat)} / seat` : `${formatINR(s.fullVehiclePrice)} full vehicle`} · {(s.availableDates || []).length} date(s)
                    {s.seatSummary ? ` · Seats on ${s.summaryDate}: ${s.seatSummary.available}/${s.seatSummary.total} available (${s.seatSummary.held} held, ${s.seatSummary.booked} booked, ${s.seatSummary.blocked} blocked)` : ''}
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {(s.availableDates || []).slice(0, 8).map((d) => (
                      <button key={d} type="button" onClick={() => openPreview(s, d)} className="rounded-full bg-cream px-2 py-0.5 text-[10px] font-medium text-navy hover:bg-saffron/15" title="Preview seats on this date">
                        {fmtShortDay(d)}
                      </button>
                    ))}
                    {(s.availableDates || []).length > 8 && <span className="text-[10px] text-navy/50">+{s.availableDates.length - 8} more</span>}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button type="button" onClick={() => preview.id === s._id ? setPreview({ id: null, date: '', data: null, loading: false, err: '' }) : openPreview(s)} className="rounded-lg border border-navy/15 px-3 py-1.5 text-xs font-semibold text-navy hover:bg-cream">
                    {preview.id === s._id ? 'Hide Seats' : 'Seat Preview'}
                  </button>
                  <button type="button" onClick={() => toggleActive(s)} className="rounded-lg border border-navy/15 px-3 py-1.5 text-xs font-semibold text-navy hover:bg-cream">
                    {s.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                  <button type="button" onClick={() => startEdit(s)} className="rounded-lg bg-navy px-3 py-1.5 text-xs font-semibold text-white hover:bg-saffron">Edit</button>
                  <button type="button" onClick={() => removeSchedule(s)} className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50">Delete</button>
                </div>
              </div>

              {preview.id === s._id && (
                <div className="mt-4 rounded-xl border border-navy/10 bg-cream/40 p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-navy">Seat map for</span>
                      <input
                        type="date"
                        value={preview.date}
                        onChange={(e) => openPreview(s, e.target.value)}
                        className="rounded-lg border border-navy/15 bg-white px-2 py-1 text-xs"
                      />
                      {preview.data?.bookable && (
                        <StatusPill label={preview.data.bookable.allowed ? 'Bookable' : preview.data.bookable.reason} tone={preview.data.bookable.allowed ? 'green' : 'amber'} />
                      )}
                    </div>
                    <SeatMapLegend />
                  </div>
                  {preview.loading ? (
                    <p className="text-xs text-navy/60">Loading seat map...</p>
                  ) : preview.err ? (
                    <p className="text-xs font-medium text-red-600">{preview.err}</p>
                  ) : preview.data ? (
                    <div className="max-w-md">
                      <SeatMapGrid
                        seats={preview.data.seats}
                        leftColumns={s.vehicle?.layout?.left || null}
                        showPrices
                        compact
                        selectableStatuses={[]}
                      />
                    </div>
                  ) : null}
                </div>
              )}
            </div>
          ))}
          <AdminPagination pagination={data.pagination} onPageChange={(page) => setFilters((f) => ({ ...f, page }))} />
        </div>
      )}
    </div>
  );
}
