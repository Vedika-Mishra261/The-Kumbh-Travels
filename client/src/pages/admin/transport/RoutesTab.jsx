import { useEffect, useState } from 'react';
import {
  fleetApi,
  formatApiError,
  SERVICE_CATEGORIES,
  SERVICE_CATEGORY_LABELS,
  LOCATION_TYPES,
} from '../../../services/fleet.service.js';
import { formatINR } from '../../../components/ui/PackageCard.jsx';
import { StatusPill, AdminPagination } from '../../../components/admin/AdminControls.jsx';
import {
  TextInput,
  SelectInput,
  ToggleCheck,
  AlertBanner,
  KpiCards,
  FilterBar,
  Field,
  inputCls,
} from './transportUi.jsx';

const emptyForm = () => ({
  name: '',
  code: '',
  origin: '',
  destination: '',
  originType: 'city',
  destinationType: 'city',
  serviceType: 'intercity',
  stops: [],
  distanceKm: 0,
  estimatedDurationMinutes: 120,
  basePricePerSeat: 0,
  baseFullVehiclePrice: 0,
  description: '',
  isActive: true,
  isSample: false,
});

export default function RoutesTab() {
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [data, setData] = useState({ routes: [], pagination: null, stats: null });
  const [locOptions, setLocOptions] = useState({ origins: [], destinations: [] });
  const [filters, setFilters] = useState({ serviceType: '', isActive: '', search: '', page: 1 });
  const [appliedSearch, setAppliedSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadLocations = async () => {
    try {
      const res = await fleetApi.routes.locations();
      setLocOptions({ origins: res.origins || [], destinations: res.destinations || [] });
    } catch {
      // Suggestions are optional; typing custom locations still works.
    }
  };

  const load = async () => {
    setLoading(true);
    try {
      const res = await fleetApi.routes.listAdmin({ ...filters, search: appliedSearch, limit: 10 });
      setData(res);
    } catch (e2) {
      setErr(formatApiError(e2));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadLocations(); }, []);
  useEffect(() => { load(); }, [filters.serviceType, filters.isActive, filters.page, appliedSearch]);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const setStop = (idx, patch) => {
    set({
      stops: form.stops.map((s, i) => (i === idx ? { ...s, ...patch } : s)),
    });
  };

  const addStop = () => {
    const last = form.stops[form.stops.length - 1];
    const baseOffset = last ? Number(last.departureOffsetMinutes || 0) + 15 : 30;
    set({
      stops: [
        ...form.stops,
        { name: '', city: '', arrivalOffsetMinutes: baseOffset, departureOffsetMinutes: baseOffset },
      ],
    });
  };

  const startEdit = (r) => {
    setEditingId(r._id);
    setForm({
      name: r.name || '',
      code: r.code || '',
      origin: r.origin || '',
      destination: r.destination || '',
      originType: r.originType || 'city',
      destinationType: r.destinationType || 'city',
      serviceType: r.serviceType || 'intercity',
      stops: (r.stops || []).map((s) => ({
        name: s.name || '',
        city: s.city || '',
        arrivalOffsetMinutes: s.arrivalOffsetMinutes ?? 0,
        departureOffsetMinutes: s.departureOffsetMinutes ?? 0,
      })),
      distanceKm: r.distanceKm ?? 0,
      estimatedDurationMinutes: r.estimatedDurationMinutes ?? 120,
      basePricePerSeat: r.basePricePerSeat ?? 0,
      baseFullVehiclePrice: r.baseFullVehiclePrice ?? 0,
      description: r.description || '',
      isActive: r.isActive !== false,
      isSample: Boolean(r.isSample),
    });
    setMsg(''); setErr('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const resetForm = () => {
    setForm(emptyForm());
    setEditingId(null);
    setErr('');
  };

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true); setMsg(''); setErr('');
    try {
      const stops = form.stops
        .filter((s) => s.name.trim().length >= 2)
        .map((s) => ({
          name: s.name.trim(),
          city: (s.city || '').trim(),
          arrivalOffsetMinutes: Number(s.arrivalOffsetMinutes || 0),
          departureOffsetMinutes: Number(s.departureOffsetMinutes || 0),
        }));
      const badStop = stops.find((s) => s.departureOffsetMinutes < s.arrivalOffsetMinutes);
      if (badStop) {
        setErr(`Stop "${badStop.name}" has departure offset earlier than arrival offset`);
        setSaving(false);
        return;
      }

      const payload = {
        name: form.name.trim(),
        origin: form.origin.trim(),
        destination: form.destination.trim(),
        originType: form.originType,
        destinationType: form.destinationType,
        serviceType: form.serviceType,
        stops,
        distanceKm: Number(form.distanceKm || 0),
        estimatedDurationMinutes: Number(form.estimatedDurationMinutes || 120),
        basePricePerSeat: Number(form.basePricePerSeat || 0),
        baseFullVehiclePrice: Number(form.baseFullVehiclePrice || 0),
        description: form.description.trim(),
        isActive: Boolean(form.isActive),
        isSample: Boolean(form.isSample),
      };
      if (form.code.trim()) payload.code = form.code.trim().toUpperCase();

      if (editingId) {
        await fleetApi.routes.update(editingId, payload);
        setMsg('Route updated and linked schedule snapshots synchronized.');
      } else {
        await fleetApi.routes.create(payload);
        setMsg('Route created.');
      }
      resetForm();
      await Promise.all([load(), loadLocations()]);
    } catch (e2) {
      setErr(formatApiError(e2));
    } finally {
      setSaving(false);
    }
  };

  const removeRoute = async (r) => {
    if (!window.confirm(`Delete route "${r.name}" (${r.code})? Routes with schedules cannot be deleted.`)) return;
    setMsg(''); setErr('');
    try {
      await fleetApi.routes.remove(r._id);
      setMsg(`Route "${r.name}" deleted`);
      if (editingId === r._id) resetForm();
      await Promise.all([load(), loadLocations()]);
    } catch (e2) {
      setErr(formatApiError(e2));
    }
  };

  const stats = data.stats || { total: 0, active: 0, inactive: 0 };

  return (
    <div className="space-y-6">
      <KpiCards
        items={[
          { label: 'Total Routes', value: stats.total },
          { label: 'Active Routes', value: stats.active, color: 'text-emerald-700' },
          { label: 'Inactive Routes', value: stats.inactive, color: 'text-rose-700' },
          { label: 'Suggested Locations', value: locOptions.origins.length, color: 'text-sky-700' },
        ]}
      />

      <AlertBanner msg={msg} err={err} />

      <form onSubmit={submit} className="space-y-5 rounded-2xl bg-white p-5 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-navy">{editingId ? 'Edit Route' : 'Add Transport Route'}</h2>
            <p className="text-xs text-navy/60">Routes connect origins to destinations for intercity, airport, railway, and local sightseeing trips.</p>
          </div>
          {editingId && (
            <button type="button" onClick={resetForm} className="rounded-lg border border-navy/15 px-3 py-1.5 text-xs font-semibold text-navy hover:bg-cream">
              Cancel Edit
            </button>
          )}
        </div>

        <datalist id="route-origin-suggestions">
          {locOptions.origins.map((o) => <option key={o} value={o} />)}
        </datalist>
        <datalist id="route-destination-suggestions">
          {locOptions.destinations.map((o) => <option key={o} value={o} />)}
        </datalist>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <TextInput label="Route Name (optional)" value={form.name} onChange={(v) => set({ name: v })} placeholder="Auto: Origin to Destination" />
          <TextInput label="Route Code (optional)" value={form.code} onChange={(v) => set({ code: v.toUpperCase() })} placeholder="Auto-generated" hint="2–20 letters, digits, hyphens" />
          <TextInput label="Origin" required list="route-origin-suggestions" value={form.origin} onChange={(v) => set({ origin: v })} placeholder="e.g. Prayagraj" />
          <TextInput label="Destination" required list="route-destination-suggestions" value={form.destination} onChange={(v) => set({ destination: v })} placeholder="e.g. Varanasi" />
          <SelectInput label="Origin Type" value={form.originType} onChange={(v) => set({ originType: v })} options={LOCATION_TYPES} />
          <SelectInput label="Destination Type" value={form.destinationType} onChange={(v) => set({ destinationType: v })} options={LOCATION_TYPES} />
          <SelectInput label="Service Category" required value={form.serviceType} onChange={(v) => set({ serviceType: v })} options={SERVICE_CATEGORIES.map((s) => [s, SERVICE_CATEGORY_LABELS[s]])} hint="Vehicles on this route must support this category" />
          <TextInput label="Distance (km)" type="number" min={0} max={20000} value={form.distanceKm} onChange={(v) => set({ distanceKm: v })} />
          <TextInput label="Estimated Duration (minutes)" type="number" min={15} max={10000} value={form.estimatedDurationMinutes} onChange={(v) => set({ estimatedDurationMinutes: v })} hint="Minimum 15 minutes" />
          <TextInput label="Default Price per Seat (₹)" type="number" min={0} value={form.basePricePerSeat} onChange={(v) => set({ basePricePerSeat: v })} hint="0 = use vehicle's base seat price" />
          <TextInput label="Default Full Vehicle Price (₹)" type="number" min={0} value={form.baseFullVehiclePrice} onChange={(v) => set({ baseFullVehiclePrice: v })} hint="0 = use vehicle's full-vehicle price" />
          <TextInput label="Description" value={form.description} onChange={(v) => set({ description: v })} placeholder="Highway route, highway via…" />
        </div>

        <div className="rounded-2xl border border-navy/10 bg-cream/40 p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold text-navy">Intermediate Stops ({form.stops.length}/30)</span>
              <p className="text-[11px] text-navy/55">Offsets are minutes after departure from origin. Departure offset must be ≥ arrival offset.</p>
            </div>
            <button type="button" onClick={addStop} disabled={form.stops.length >= 30} className="rounded-lg bg-navy px-3 py-1.5 text-xs font-semibold text-white hover:bg-saffron disabled:opacity-50">
              + Add Stop
            </button>
          </div>
          {form.stops.length === 0 ? (
            <p className="text-xs text-navy/50">No intermediate stops (direct route).</p>
          ) : (
            <div className="space-y-2">
              {form.stops.map((s, idx) => (
                <div key={idx} className="grid items-end gap-2 rounded-xl bg-white p-3 sm:grid-cols-12">
                  <div className="sm:col-span-1 text-xs font-bold text-navy/50">#{idx + 1}</div>
                  <div className="sm:col-span-3">
                    <Field label="Stop Name">
                      <input value={s.name} onChange={(e) => setStop(idx, { name: e.target.value })} placeholder="e.g. Mirzapur Bus Stand" className={inputCls} />
                    </Field>
                  </div>
                  <div className="sm:col-span-2">
                    <Field label="City">
                      <input value={s.city} onChange={(e) => setStop(idx, { city: e.target.value })} className={inputCls} />
                    </Field>
                  </div>
                  <div className="sm:col-span-2">
                    <Field label="Arrival (+min)">
                      <input type="number" min={0} value={s.arrivalOffsetMinutes} onChange={(e) => setStop(idx, { arrivalOffsetMinutes: e.target.value })} className={inputCls} />
                    </Field>
                  </div>
                  <div className="sm:col-span-2">
                    <Field label="Departure (+min)">
                      <input type="number" min={0} value={s.departureOffsetMinutes} onChange={(e) => setStop(idx, { departureOffsetMinutes: e.target.value })} className={inputCls} />
                    </Field>
                  </div>
                  <div className="sm:col-span-2">
                    <button type="button" onClick={() => set({ stops: form.stops.filter((_, i) => i !== idx) })} className="w-full rounded-lg border border-red-200 px-2 py-2 text-xs font-semibold text-red-600 hover:bg-red-50">
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <ToggleCheck label="Active (bookable)" checked={form.isActive} onChange={(v) => set({ isActive: v })} />
          <ToggleCheck label="Mark as sample/demo record" checked={form.isSample} onChange={(v) => set({ isSample: v })} />
          <button type="submit" disabled={saving} className="rounded-xl bg-navy px-5 py-2.5 text-xs font-semibold text-white hover:bg-saffron disabled:opacity-50">
            {saving ? 'Saving...' : editingId ? 'Update Route' : 'Create Route'}
          </button>
        </div>
      </form>

      <FilterBar onSearchSubmit={() => { setAppliedSearch(filters.search.trim()); setFilters((f) => ({ ...f, page: 1 })); }}>
        <div className="w-48">
          <SelectInput label="Service Category" value={filters.serviceType} onChange={(v) => setFilters((f) => ({ ...f, serviceType: v, page: 1 }))} includeAll="All categories" options={SERVICE_CATEGORIES.map((s) => [s, SERVICE_CATEGORY_LABELS[s]])} />
        </div>
        <div className="w-32">
          <SelectInput label="Status" value={filters.isActive} onChange={(v) => setFilters((f) => ({ ...f, isActive: v, page: 1 }))} includeAll="All" options={[['true', 'Active'], ['false', 'Inactive']]} />
        </div>
        <TextInput label="Search origin, destination, code" value={filters.search} onChange={(v) => setFilters((f) => ({ ...f, search: v }))} className="w-56" />
        <button className="rounded-xl bg-navy px-4 py-2.5 text-xs font-semibold text-white hover:bg-saffron">Search</button>
      </FilterBar>

      {loading ? (
        <p className="text-sm text-navy/60">Loading routes...</p>
      ) : data.routes.length === 0 ? (
        <div className="rounded-2xl bg-white p-10 text-center text-sm text-navy/60 shadow-soft">
          No routes yet. Add a route above (e.g. Prayagraj to Varanasi).
        </div>
      ) : (
        <div className="space-y-3">
          {data.routes.map((r) => (
            <div key={r._id} className="rounded-2xl bg-white p-4 shadow-soft">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold text-navy">{r.name}</h3>
                    <span className="rounded bg-cream px-2 py-0.5 font-mono text-[11px] text-navy/70">{r.code}</span>
                    <StatusPill label={SERVICE_CATEGORY_LABELS[r.serviceType] || r.serviceType} tone="blue" />
                    {!r.isActive && <StatusPill label="Inactive" tone="red" />}
                    {r.isSample && <StatusPill label="Sample" tone="purple" />}
                  </div>
                  <p className="mt-1 text-xs text-navy/70">
                    <strong>{r.origin}</strong> ({r.originType}) → <strong>{r.destination}</strong> ({r.destinationType}) · {r.distanceKm} km · ~{Math.round((r.estimatedDurationMinutes || 0) / 60 * 10) / 10}h
                  </p>
                  <p className="mt-1 text-xs text-navy/60">
                    {r.stops?.length ? `Stops: ${r.stops.map((s) => s.name).join(', ')}` : 'Direct route (no intermediate stops)'} · {r.scheduleCount} schedule(s)
                  </p>
                  <p className="mt-1 text-xs text-navy/60">
                    Defaults: {r.basePricePerSeat > 0 ? `${formatINR(r.basePricePerSeat)}/seat` : 'seat price from vehicle'} · {r.baseFullVehiclePrice > 0 ? `${formatINR(r.baseFullVehiclePrice)} full vehicle` : 'charter price from vehicle'}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => startEdit(r)} className="rounded-lg bg-navy px-3 py-1.5 text-xs font-semibold text-white hover:bg-saffron">Edit</button>
                  <button type="button" onClick={() => removeRoute(r)} className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50">Delete</button>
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
