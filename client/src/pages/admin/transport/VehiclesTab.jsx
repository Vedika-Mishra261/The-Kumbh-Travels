import { useEffect, useMemo, useState } from 'react';
import {
  fleetApi,
  formatApiError,
  VEHICLE_TYPES,
  VEHICLE_TYPE_LABELS,
  SERVICE_CATEGORIES,
  SERVICE_CATEGORY_LABELS,
  PRICING_MODE_LABELS,
  AVAILABILITY_STATUS_LABELS,
} from '../../../services/fleet.service.js';
import { formatINR } from '../../../components/ui/PackageCard.jsx';
import { StatusPill, AdminPagination, DateChipsInput } from '../../../components/admin/AdminControls.jsx';
import AdminImagePicker from '../../../components/admin/AdminImagePicker.jsx';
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
  dayKeyOf,
} from './transportUi.jsx';

const isBus = (t) => t.includes('bus');

const defaultsForType = (type) => {
  if (type === 'ac_sleeper_bus' || type === 'non_ac_sleeper_bus') return { left: 1, right: 2, cap: 30 };
  if (isBus(type)) return { left: 2, right: 2, cap: 40 };
  if (type === 'sedan') return { left: 1, right: 1, cap: 4 };
  if (type === 'suv') return { left: 1, right: 1, cap: 6 };
  if (type === 'innova') return { left: 2, right: 1, cap: 7 };
  return { left: 1, right: 2, cap: 12 };
};

const emptyForm = () => ({
  name: '',
  registrationNumber: '',
  type: 'ac_seater_bus',
  operator: '',
  defaultDriver: '',
  seatingCapacity: 40,
  layoutLeft: 2,
  layoutRight: 2,
  pricingMode: 'per_seat',
  basePricePerSeat: 650,
  fullVehiclePrice: 15000,
  serviceCategories: ['intercity'],
  images: [],
  amenitiesText: '',
  description: '',
  modelYear: '',
  availableDates: [],
  blockedDates: [],
  availabilityStatus: 'available',
  isActive: true,
  isSample: false,
});

const buildPreviewTemplate = (type, cap, left, right, basePrice) => {
  const count = Math.max(1, Math.min(80, Number(cap) || 1));
  const l = Math.max(1, Math.min(3, Number(left) || 1));
  const r = Math.max(1, Math.min(3, Number(right) || 1));
  const out = [];
  const price = Number(basePrice) || 0;
  const posLeft = (i) => (l <= 1 ? 'window' : i === 0 ? 'window' : i === l - 1 ? 'aisle' : 'middle');
  const posRight = (i) => (r <= 1 ? 'window' : i === r - 1 ? 'window' : i === 0 ? 'aisle' : 'middle');
  if (!isBus(type)) {
    for (let i = 0; i < count; i++) {
      out.push({ seatNumber: String(i + 1), row: Math.floor(i / 2) + 1, column: (i % 2) + 1, deck: 'main', position: i % 2 === 0 ? 'window' : 'aisle', berth: 'seater', status: 'available', price });
    }
    return out;
  }
  if (type.includes('sleeper')) {
    const cols = l + r;
    const lowerCount = Math.ceil(count / 2);
    const upperCount = count - lowerCount;
    const fill = (n, deck, prefix) => {
      for (let j = 0; j < n; j++) {
        const row = Math.floor(j / cols) + 1;
        const p = j % cols;
        out.push({
          seatNumber: `${prefix}${j + 1}`,
          row,
          column: p + 1,
          deck,
          position: p < l ? posLeft(p) : posRight(p - l),
          berth: 'sleeper',
          status: 'available',
          price,
        });
      }
    };
    fill(lowerCount, 'lower', 'L');
    fill(upperCount, 'upper', 'U');
    return out;
  }
  const perRow = l + r;
  for (let i = 0; i < count; i++) {
    const p = i % perRow;
    out.push({
      seatNumber: String(i + 1),
      row: Math.floor(i / perRow) + 1,
      column: p + 1,
      deck: 'main',
      position: p < l ? posLeft(p) : posRight(p - l),
      berth: 'seater',
      status: 'available',
      price,
    });
  }
  return out;
};

export default function VehiclesTab({ onSwitchTab }) {
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [data, setData] = useState({ vehicles: [], pagination: null, stats: null });
  const [operators, setOperators] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [filters, setFilters] = useState({ type: '', availabilityStatus: '', isActive: '', search: '', page: 1 });
  const [appliedSearch, setAppliedSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [previewVehicle, setPreviewVehicle] = useState(null);

  const loadLists = async () => {
    try {
      const [ops, drs] = await Promise.all([
        fleetApi.operators.list({ limit: 50 }),
        fleetApi.drivers.list({ limit: 50 }),
      ]);
      setOperators(ops.operators || []);
      setDrivers(drs.drivers || []);
    } catch (e2) {
      setErr(formatApiError(e2));
    }
  };

  const loadVehicles = async () => {
    setLoading(true);
    try {
      const res = await fleetApi.vehicles.listAdmin({ ...filters, search: appliedSearch, limit: 10 });
      setData(res);
    } catch (e2) {
      setErr(formatApiError(e2));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadLists(); }, []);
  useEffect(() => { loadVehicles(); }, [filters.type, filters.availabilityStatus, filters.isActive, filters.page, appliedSearch]);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const onTypeChange = (type) => {
    const d = defaultsForType(type);
    set({
      type,
      layoutLeft: d.left,
      layoutRight: d.right,
      seatingCapacity: editingId ? form.seatingCapacity : d.cap,
      pricingMode: isBus(type) ? 'per_seat' : 'full_vehicle',
    });
  };

  const toggleCategory = (cat) => {
    const cur = new Set(form.serviceCategories);
    if (cur.has(cat)) {
      if (cur.size === 1) return;
      cur.delete(cat);
    } else cur.add(cat);
    set({ serviceCategories: [...cur] });
  };

  const startEdit = (v) => {
    setEditingId(v._id);
    setForm({
      name: v.name || '',
      registrationNumber: v.registrationNumber || '',
      type: v.type,
      operator: String(v.operator?._id || v.operator || ''),
      defaultDriver: v.defaultDriver ? String(v.defaultDriver._id || v.defaultDriver) : '',
      seatingCapacity: v.seatingCapacity,
      layoutLeft: v.layout?.left || 2,
      layoutRight: v.layout?.right || 2,
      pricingMode: v.pricingMode,
      basePricePerSeat: v.basePricePerSeat ?? 0,
      fullVehiclePrice: v.fullVehiclePrice ?? 0,
      serviceCategories: v.serviceCategories?.length ? v.serviceCategories : ['intercity'],
      images: v.images || [],
      amenitiesText: (v.amenities || []).join(', '),
      description: v.description || '',
      modelYear: v.modelYear || '',
      availableDates: (v.availableDates || []).map(dayKeyOf).filter(Boolean),
      blockedDates: (v.blockedDates || []).map(dayKeyOf).filter(Boolean),
      availabilityStatus: v.availabilityStatus || 'available',
      isActive: v.isActive !== false,
      isSample: Boolean(v.isSample),
    });
    setErr(''); setMsg('');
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
      const payload = {
        name: form.name.trim(),
        registrationNumber: form.registrationNumber.trim().toUpperCase(),
        type: form.type,
        operator: form.operator,
        defaultDriver: form.defaultDriver || null,
        seatingCapacity: Number(form.seatingCapacity),
        layout: { left: Number(form.layoutLeft), right: Number(form.layoutRight) },
        pricingMode: form.pricingMode,
        basePricePerSeat: Number(form.basePricePerSeat || 0),
        fullVehiclePrice: Number(form.fullVehiclePrice || 0),
        serviceCategories: form.serviceCategories,
        images: form.images,
        amenities: form.amenitiesText.split(',').map((s) => s.trim()).filter(Boolean),
        description: form.description.trim(),
        modelYear: form.modelYear ? Number(form.modelYear) : null,
        availableDates: form.availableDates,
        blockedDates: form.blockedDates,
        availabilityStatus: form.availabilityStatus,
        isActive: Boolean(form.isActive),
        isSample: Boolean(form.isSample),
      };
      if (editingId) {
        await fleetApi.vehicles.update(editingId, payload);
        setMsg('Vehicle updated. Linked schedule layouts and seat inventories synchronized.');
      } else {
        await fleetApi.vehicles.create(payload);
        setMsg('Vehicle created with seat template.');
      }
      resetForm();
      await Promise.all([loadVehicles(), loadLists()]);
    } catch (e2) {
      setErr(formatApiError(e2));
    } finally {
      setSaving(false);
    }
  };

  const changeAvailability = async (v, status) => {
    setMsg(''); setErr('');
    try {
      const res = await fleetApi.vehicles.setAvailability(v._id, status);
      setMsg(res.warning ? `Updated to ${status}. WARNING: ${res.warning}` : `Availability set to ${status}`);
      await loadVehicles();
    } catch (e2) {
      setErr(formatApiError(e2));
    }
  };

  const removeVehicle = async (v) => {
    if (!window.confirm(`Delete vehicle "${v.name}" (${v.registrationNumber})? Only allowed when no bookings or active schedules reference it.`)) return;
    setMsg(''); setErr('');
    try {
      await fleetApi.vehicles.remove(v._id);
      setMsg(`Vehicle "${v.name}" deleted`);
      if (previewVehicle?._id === v._id) setPreviewVehicle(null);
      await Promise.all([loadVehicles(), loadLists()]);
    } catch (e2) {
      setErr(formatApiError(e2));
    }
  };

  const previewSeats = useMemo(
    () => buildPreviewTemplate(form.type, form.seatingCapacity, form.layoutLeft, form.layoutRight, form.pricingMode === 'per_seat' ? form.basePricePerSeat : form.fullVehiclePrice),
    [form.type, form.seatingCapacity, form.layoutLeft, form.layoutRight, form.pricingMode, form.basePricePerSeat, form.fullVehiclePrice]
  );

  const stats = data.stats || { total: 0, active: 0, inactive: 0, byStatus: {} };

  return (
    <div className="space-y-6">
      <KpiCards
        items={[
          { label: 'Total Vehicles', value: stats.total },
          { label: 'Active Fleet', value: stats.active, color: 'text-emerald-700' },
          { label: 'Under Maintenance', value: stats.byStatus?.maintenance || 0, color: 'text-amber-700' },
          { label: 'Out of Service', value: stats.byStatus?.out_of_service || 0, color: 'text-rose-700' },
        ]}
      />

      <AlertBanner msg={msg} err={err} />

      <form onSubmit={submit} className="space-y-5 rounded-2xl bg-white p-5 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-navy">{editingId ? 'Edit Vehicle' : 'Add New Vehicle'}</h2>
            <p className="text-xs text-navy/60">Supports AC/Non-AC Seater & Sleeper buses, Sedan, SUV, Innova, and Tempo Traveller. Seat template is generated and stored on save.</p>
          </div>
          {editingId && (
            <button type="button" onClick={resetForm} className="rounded-lg border border-navy/15 px-3 py-1.5 text-xs font-semibold text-navy hover:bg-cream">
              Cancel Edit
            </button>
          )}
        </div>

        {operators.length === 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-amber-50 px-4 py-3 text-xs text-amber-900">
            <span>No transport operators exist yet. Every vehicle must belong to an operator.</span>
            <button type="button" onClick={() => onSwitchTab('operators')} className="rounded-lg bg-amber-600 px-3 py-1.5 font-semibold text-white hover:bg-amber-700">
              Create Operator First
            </button>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <TextInput label="Vehicle Name / Model" required value={form.name} onChange={(v) => set({ name: v })} placeholder="e.g. Volvo Multi-Axle AC Seater" />
          <TextInput label="Registration Number" required value={form.registrationNumber} onChange={(v) => set({ registrationNumber: v.toUpperCase() })} placeholder="UP-70-AB-1234" />
          <SelectInput label="Vehicle Type" required value={form.type} onChange={onTypeChange} options={VEHICLE_TYPES.map((t) => [t, VEHICLE_TYPE_LABELS[t]])} />
          <SelectInput
            label="Transport Operator"
            required
            value={form.operator}
            onChange={(v) => set({ operator: v })}
            includeAll="Select operator..."
            options={operators.map((o) => [o._id, `${o.name} (${o.code})${!o.isActive ? ' [inactive]' : ''}`])}
          />
          <SelectInput
            label="Default Driver (optional)"
            value={form.defaultDriver}
            onChange={(v) => set({ defaultDriver: v })}
            includeAll={drivers.length ? 'No default driver' : 'No drivers created yet'}
            options={drivers.map((d) => [d._id, `${d.fullName} (${d.status})`])}
            hint="Pre-fills new schedules for this vehicle"
          />
          <TextInput
            label="Seating / Berth Capacity"
            required
            type="number"
            min={1}
            max={80}
            value={form.seatingCapacity}
            onChange={(v) => set({ seatingCapacity: v })}
            hint="1 to 80 seats/berths"
          />
          <TextInput
            label="Left Columns"
            type="number"
            min={1}
            max={isBus(form.type) ? 3 : 2}
            value={form.layoutLeft}
            onChange={(v) => set({ layoutLeft: v })}
            hint={form.type.includes('sleeper') ? 'Sleeper: 1–2' : isBus(form.type) ? 'Bus: 1–3' : 'Cars auto-fit 2-wide'}
          />
          <TextInput
            label="Right Columns"
            type="number"
            min={1}
            max={isBus(form.type) ? 3 : 2}
            value={form.layoutRight}
            onChange={(v) => set({ layoutRight: v })}
          />
          <SelectInput
            label="Pricing Mode"
            value={form.pricingMode}
            onChange={(v) => set({ pricingMode: v })}
            options={[['per_seat', PRICING_MODE_LABELS.per_seat], ['full_vehicle', PRICING_MODE_LABELS.full_vehicle]]}
          />
          <TextInput
            label="Base Price per Seat (₹)"
            type="number"
            min={0}
            value={form.basePricePerSeat}
            onChange={(v) => set({ basePricePerSeat: v })}
            hint="Used for per-seat pricing"
          />
          <TextInput
            label="Full Vehicle Price (₹)"
            type="number"
            min={0}
            value={form.fullVehiclePrice}
            onChange={(v) => set({ fullVehiclePrice: v })}
            hint="Used for full-vehicle charter"
          />
          <SelectInput
            label="Availability Status"
            value={form.availabilityStatus}
            onChange={(v) => set({ availabilityStatus: v })}
            options={Object.entries(AVAILABILITY_STATUS_LABELS)}
          />
        </div>

        <Field label="Supported Service Categories" required hint="Must include route's service category when scheduling trips">
          <div className="flex flex-wrap gap-2">
            {SERVICE_CATEGORIES.map((cat) => {
              const active = form.serviceCategories.includes(cat);
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => toggleCategory(cat)}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${active ? 'bg-navy text-white' : 'bg-cream text-navy/70 hover:bg-saffron/10'}`}
                >
                  {SERVICE_CATEGORY_LABELS[cat]}
                </button>
              );
            })}
          </div>
        </Field>

        <div className="grid gap-4 lg:grid-cols-2">
          <DateChipsInput label="Available Dates Whitelist (optional)" value={form.availableDates} onChange={(dates) => set({ availableDates: dates })} minDate={new Date().toISOString().slice(0, 10)} hint="Leave empty so vehicle can run on any schedule date. Restricts to specific dates if set." />
          <DateChipsInput label="Blocked Dates" value={form.blockedDates} onChange={(dates) => set({ blockedDates: dates })} hint="Dates this vehicle cannot operate due to maintenance or off-duty blocks." />
        </div>

        <div className="grid gap-4 lg:grid-cols-3">
          <TextInput label="Amenities (comma separated)" value={form.amenitiesText} onChange={(v) => set({ amenitiesText: v })} placeholder="WiFi, Charging Point, Blanket, Water Bottle" className="lg:col-span-2" />
          <TextInput label="Model Year" type="number" min={1980} max={2100} value={form.modelYear} onChange={(v) => set({ modelYear: v })} placeholder="2024" />
          <TextInput label="Description" value={form.description} onChange={(v) => set({ description: v })} className="lg:col-span-3" placeholder="Vehicle highlights, luggage policy, etc." />
        </div>

        <AdminImagePicker images={form.images} onChange={(imgs) => set({ images: imgs })} max={8} />

        <div className="rounded-2xl border border-navy/10 bg-cream/40 p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-navy">Live Seat Layout Preview ({previewSeats.length} seats/berths)</span>
            <SeatMapLegend />
          </div>
          <SeatMapGrid seats={previewSeats} leftColumns={isBus(form.type) ? Number(form.layoutLeft) : 1} showPrices compact />
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <ToggleCheck label="Active (visible to public)" checked={form.isActive} onChange={(v) => set({ isActive: v })} />
          <ToggleCheck label="Mark as sample/demo record" checked={form.isSample} onChange={(v) => set({ isSample: v })} />
          <button
            type="submit"
            disabled={saving || operators.length === 0}
            className="rounded-xl bg-navy px-5 py-2.5 text-xs font-semibold text-white hover:bg-saffron disabled:opacity-50"
          >
            {saving ? 'Saving...' : editingId ? 'Update Vehicle' : 'Create Vehicle'}
          </button>
        </div>
      </form>

      <FilterBar
        onSearchSubmit={() => { setAppliedSearch(filters.search.trim()); setFilters((f) => ({ ...f, page: 1 })); }}
      >
        <div className="w-44">
          <SelectInput label="Type" value={filters.type} onChange={(v) => setFilters((f) => ({ ...f, type: v, page: 1 }))} includeAll="All types" options={VEHICLE_TYPES.map((t) => [t, VEHICLE_TYPE_LABELS[t]])} />
        </div>
        <div className="w-44">
          <SelectInput label="Availability" value={filters.availabilityStatus} onChange={(v) => setFilters((f) => ({ ...f, availabilityStatus: v, page: 1 }))} includeAll="All statuses" options={Object.entries(AVAILABILITY_STATUS_LABELS)} />
        </div>
        <div className="w-32">
          <SelectInput label="Visibility" value={filters.isActive} onChange={(v) => setFilters((f) => ({ ...f, isActive: v, page: 1 }))} includeAll="All" options={[['true', 'Active only'], ['false', 'Inactive only']]} />
        </div>
        <TextInput label="Search name or registration" value={filters.search} onChange={(v) => setFilters((f) => ({ ...f, search: v }))} className="w-56" placeholder="Search..." />
        <button className="rounded-xl bg-navy px-4 py-2.5 text-xs font-semibold text-white hover:bg-saffron">Search</button>
      </FilterBar>

      {loading ? (
        <p className="text-sm text-navy/60">Loading vehicles...</p>
      ) : data.vehicles.length === 0 ? (
        <div className="rounded-2xl bg-white p-10 text-center text-sm text-navy/60 shadow-soft">
          No vehicles match your filters yet. Create operators and vehicles above — nothing is pre-seeded or fake.
        </div>
      ) : (
        <div className="space-y-3">
          {data.vehicles.map((v) => (
            <div key={v._id} className="rounded-2xl bg-white p-4 shadow-soft">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex gap-4">
                  <div className="h-16 w-24 shrink-0 overflow-hidden rounded-xl bg-cream">
                    {v.images?.[0] ? (
                      <img src={v.images[0].startsWith('/uploads/') ? `${(import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace(/\/api\/?$/, '')}${v.images[0]}` : v.images[0]} alt={v.name} className="h-full w-full object-cover" />
                    ) : (
                      <div className="grid h-full place-items-center text-[10px] font-semibold text-navy/40">No photo</div>
                    )}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-navy">{v.name}</h3>
                      <span className="font-mono text-xs text-navy/60">{v.registrationNumber}</span>
                      <StatusPill label={VEHICLE_TYPE_LABELS[v.type] || v.type} tone="blue" />
                      <StatusPill label={AVAILABILITY_STATUS_LABELS[v.availabilityStatus]} tone={v.availabilityStatus === 'available' ? 'green' : 'amber'} />
                      {!v.isActive && <StatusPill label="Inactive" tone="red" />}
                      {v.isSample && <StatusPill label="Sample" tone="purple" />}
                    </div>
                    <p className="mt-1 text-xs text-navy/65">
                      {v.seatingCapacity} seats · {v.layout?.left}+{v.layout?.right} layout · {PRICING_MODE_LABELS[v.pricingMode]} · Operator: <strong>{v.operator?.name || '—'}</strong>
                      {v.defaultDriver ? ` · Default driver: ${v.defaultDriver.fullName}` : ''}
                    </p>
                    <p className="mt-1 text-xs text-navy/60">
                      {v.pricingMode === 'per_seat' ? `${formatINR(v.basePricePerSeat)} per seat` : `${formatINR(v.fullVehiclePrice)} full vehicle`} · Categories: {(v.serviceCategories || []).map((c) => SERVICE_CATEGORY_LABELS[c] || c).join(', ')}
                    </p>
                    <p className="mt-1 text-[11px] text-navy/50">
                      Whitelist: {v.availableDates?.length || 0} date(s) · Blocked: {v.blockedDates?.length || 0} date(s) · Images: {v.images?.length || 0}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={v.availabilityStatus}
                    onChange={(e) => changeAvailability(v, e.target.value)}
                    className="rounded-lg border border-navy/15 px-2 py-1.5 text-xs"
                  >
                    {Object.entries(AVAILABILITY_STATUS_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>{label}</option>
                    ))}
                  </select>
                  <button type="button" onClick={() => setPreviewVehicle(previewVehicle?._id === v._id ? null : v)} className="rounded-lg border border-navy/15 px-3 py-1.5 text-xs font-semibold text-navy hover:bg-cream">
                    {previewVehicle?._id === v._id ? 'Hide Seats' : 'Saved Seats'}
                  </button>
                  <button type="button" onClick={() => startEdit(v)} className="rounded-lg bg-navy px-3 py-1.5 text-xs font-semibold text-white hover:bg-saffron">
                    Edit
                  </button>
                  <button type="button" onClick={() => removeVehicle(v)} className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50">
                    Delete
                  </button>
                </div>
              </div>
              {previewVehicle?._id === v._id && (
                <div className="mt-4 border-t border-navy/10 pt-4">
                  <p className="mb-2 text-xs font-semibold text-navy">Saved seat template ({v.seatTemplate?.length || 0} seats):</p>
                  <SeatMapGrid seats={(v.seatTemplate || []).map((s) => ({ ...s, status: 'available' }))} leftColumns={v.layout?.left} compact />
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
