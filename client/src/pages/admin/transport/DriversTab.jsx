import { useEffect, useState } from 'react';
import {
  fleetApi,
  formatApiError,
  DRIVER_STATUS_LABELS,
} from '../../../services/fleet.service.js';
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
  todayLocalKey,
  dayKeyOf,
} from './transportUi.jsx';

const emptyForm = {
  fullName: '',
  phone: '',
  licenseNumber: '',
  licenseExpiry: '',
  licenseCategoriesText: 'LMV, HMV',
  experienceYears: 3,
  alternatePhone: '',
  email: '',
  address: '',
  emergencyContact: '',
  languagesText: 'Hindi',
  status: 'available',
  isActive: true,
  notes: '',
};

const statusTone = (s) => (s === 'available' ? 'green' : s === 'on_trip' ? 'blue' : s === 'suspended' ? 'red' : 'amber');

export default function DriversTab() {
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [data, setData] = useState({ drivers: [], pagination: null, stats: null });
  const [filters, setFilters] = useState({ status: '', isActive: '', search: '', page: 1 });
  const [appliedSearch, setAppliedSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const res = await fleetApi.drivers.list({ ...filters, search: appliedSearch, limit: 10 });
      setData(res);
    } catch (e2) {
      setErr(formatApiError(e2));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [filters.status, filters.isActive, filters.page, appliedSearch]);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true); setMsg(''); setErr('');
    try {
      const payload = {
        fullName: form.fullName.trim(),
        phone: form.phone.trim(),
        licenseNumber: form.licenseNumber.trim().toUpperCase(),
        licenseExpiry: form.licenseExpiry || null,
        licenseCategories: form.licenseCategoriesText.split(',').map((s) => s.trim().toUpperCase()).filter(Boolean),
        experienceYears: Number(form.experienceYears || 0),
        alternatePhone: form.alternatePhone.trim(),
        email: form.email.trim(),
        address: form.address.trim(),
        emergencyContact: form.emergencyContact.trim(),
        languages: form.languagesText.split(',').map((s) => s.trim()).filter(Boolean),
        status: form.status,
        isActive: Boolean(form.isActive),
        notes: form.notes.trim(),
      };
      if (editingId) {
        await fleetApi.drivers.update(editingId, payload);
        setMsg('Driver profile updated');
      } else {
        await fleetApi.drivers.create(payload);
        setMsg('Driver added to fleet');
      }
      setForm(emptyForm);
      setEditingId(null);
      await load();
    } catch (e2) {
      setErr(formatApiError(e2));
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (d) => {
    setEditingId(d._id);
    setForm({
      fullName: d.fullName || '',
      phone: d.phone || '',
      licenseNumber: d.licenseNumber || '',
      licenseExpiry: d.licenseExpiry ? dayKeyOf(d.licenseExpiry) : '',
      licenseCategoriesText: (d.licenseCategories || []).join(', '),
      experienceYears: d.experienceYears ?? 0,
      alternatePhone: d.alternatePhone || '',
      email: d.email || '',
      address: d.address || '',
      emergencyContact: d.emergencyContact || '',
      languagesText: (d.languages || []).join(', '),
      status: d.status || 'available',
      isActive: d.isActive !== false,
      notes: d.notes || '',
    });
    setErr(''); setMsg('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const remove = async (d) => {
    if (!window.confirm(`Delete driver "${d.fullName}"?`)) return;
    setMsg(''); setErr('');
    try {
      await fleetApi.drivers.remove(d._id);
      setMsg(`Driver "${d.fullName}" deleted`);
      await load();
    } catch (e2) {
      setErr(formatApiError(e2));
    }
  };

  const stats = data.stats || { total: 0, active: 0, byStatus: {} };

  return (
    <div className="space-y-6">
      <KpiCards
        items={[
          { label: 'Total Drivers', value: stats.total },
          { label: 'Available Now', value: stats.byStatus?.available || 0, color: 'text-emerald-700' },
          { label: 'On Trip', value: stats.byStatus?.on_trip || 0, color: 'text-sky-700' },
          { label: 'Active Profiles', value: stats.active },
        ]}
      />
      <AlertBanner msg={msg} err={err} />

      <div className="rounded-xl bg-sky-50 px-4 py-3 text-xs text-sky-900">
        Privacy & security: Driver phone numbers, license numbers, and emergency contacts are accessible only to authenticated admins. Public APIs never return driver contact or license details.
      </div>

      <form onSubmit={submit} className="space-y-4 rounded-2xl bg-white p-5 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-bold text-navy">{editingId ? 'Edit Driver' : 'Add Driver'}</h2>
          </div>
          {editingId && (
            <button type="button" onClick={() => { setEditingId(null); setForm(emptyForm); }} className="rounded-lg border border-navy/15 px-3 py-1.5 text-xs font-semibold text-navy hover:bg-cream">
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <TextInput label="Full Name" required value={form.fullName} onChange={(v) => set({ fullName: v })} />
          <TextInput label="Mobile Number" required value={form.phone} onChange={(v) => set({ phone: v })} placeholder="+91 90000 00000" />
          <TextInput label="License Number" required value={form.licenseNumber} onChange={(v) => set({ licenseNumber: v.toUpperCase() })} placeholder="UP70-2020-0012345" />
          <TextInput label="License Expiry Date" type="date" min={todayLocalKey()} value={form.licenseExpiry} onChange={(v) => set({ licenseExpiry: v })} hint="Must not be in the past" />
          <TextInput label="License Categories (comma separated)" value={form.licenseCategoriesText} onChange={(v) => set({ licenseCategoriesText: v })} placeholder="LMV, HMV, HPS" />
          <TextInput label="Experience (years)" type="number" min={0} max={60} value={form.experienceYears} onChange={(v) => set({ experienceYears: v })} />
          <SelectInput label="Duty Status" value={form.status} onChange={(v) => set({ status: v })} options={Object.entries(DRIVER_STATUS_LABELS)} />
          <TextInput label="Languages (comma separated)" value={form.languagesText} onChange={(v) => set({ languagesText: v })} placeholder="Hindi, English" />
          <TextInput label="Alternate Phone" value={form.alternatePhone} onChange={(v) => set({ alternatePhone: v })} />
          <TextInput label="Email" type="email" value={form.email} onChange={(v) => set({ email: v })} />
          <TextInput label="Emergency Contact" value={form.emergencyContact} onChange={(v) => set({ emergencyContact: v })} />
          <TextInput label="Address" value={form.address} onChange={(v) => set({ address: v })} />
        </div>
        <Field label="Notes">
          <textarea rows={2} maxLength={1000} value={form.notes} onChange={(e) => set({ notes: e.target.value })} className={inputCls} placeholder="Home town, preferred routes, permits, etc." />
        </Field>
        <div className="flex flex-wrap items-center gap-4">
          <ToggleCheck label="Active driver" checked={form.isActive} onChange={(v) => set({ isActive: v })} />
          <button type="submit" disabled={saving} className="rounded-xl bg-navy px-5 py-2.5 text-xs font-semibold text-white hover:bg-saffron disabled:opacity-50">
            {saving ? 'Saving...' : editingId ? 'Update Driver' : 'Add Driver'}
          </button>
        </div>
      </form>

      <FilterBar onSearchSubmit={() => { setAppliedSearch(filters.search.trim()); setFilters((f) => ({ ...f, page: 1 })); }}>
        <div className="w-40">
          <SelectInput label="Duty Status" value={filters.status} onChange={(v) => setFilters((f) => ({ ...f, status: v, page: 1 }))} includeAll="All statuses" options={Object.entries(DRIVER_STATUS_LABELS)} />
        </div>
        <div className="w-32">
          <SelectInput label="Profile" value={filters.isActive} onChange={(v) => setFilters((f) => ({ ...f, isActive: v, page: 1 }))} includeAll="All" options={[['true', 'Active'], ['false', 'Inactive']]} />
        </div>
        <TextInput label="Search" value={filters.search} onChange={(v) => setFilters((f) => ({ ...f, search: v }))} className="w-56" placeholder="Name, phone, license..." />
        <button className="rounded-xl bg-navy px-4 py-2.5 text-xs font-semibold text-white">Search</button>
      </FilterBar>

      {loading ? (
        <p className="text-sm text-navy/60">Loading drivers...</p>
      ) : data.drivers.length === 0 ? (
        <div className="rounded-2xl bg-white p-10 text-center text-sm text-navy/60 shadow-soft">No drivers found. Add drivers to assign them as default or schedule drivers.</div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data.drivers.map((d) => (
            <div key={d._id} className="rounded-2xl bg-white p-5 shadow-soft">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold text-navy">{d.fullName}</h3>
                    <StatusPill label={DRIVER_STATUS_LABELS[d.status] || d.status} tone={statusTone(d.status)} />
                    {!d.isActive && <StatusPill label="Profile Inactive" tone="red" />}
                  </div>
                  <p className="mt-1 text-xs text-navy/70">Phone: {d.phone} {d.alternatePhone ? ` · Alt: ${d.alternatePhone}` : ''}</p>
                  <p className="mt-1 text-xs text-navy/60">
                    License: <span className="font-mono">{d.licenseNumber}</span> {(d.licenseCategories || []).length ? `(${d.licenseCategories.join(', ')})` : ''}
                  </p>
                  <p className="mt-1 text-xs text-navy/60">
                    Expiry: {d.licenseExpiry ? dayKeyOf(d.licenseExpiry) : 'Not recorded'} · Experience: {d.experienceYears || 0} yrs · Languages: {(d.languages || []).join(', ')}
                  </p>
                  {(d.emergencyContact || d.email) && (
                    <p className="mt-1 text-[11px] text-navy/50">Emergency: {d.emergencyContact || '—'} {d.email ? `· ${d.email}` : ''}</p>
                  )}
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={() => startEdit(d)} className="rounded-lg bg-navy px-3 py-1.5 text-xs font-semibold text-white hover:bg-saffron">Edit</button>
                  <button type="button" onClick={() => remove(d)} className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50">Delete</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      <AdminPagination pagination={data.pagination} onPageChange={(page) => setFilters((f) => ({ ...f, page }))} />
    </div>
  );
}
