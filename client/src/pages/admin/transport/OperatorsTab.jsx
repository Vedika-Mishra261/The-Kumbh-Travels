import { useEffect, useState } from 'react';
import { fleetApi, formatApiError } from '../../../services/fleet.service.js';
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

const emptyForm = {
  name: '',
  code: '',
  contactPerson: '',
  phone: '',
  email: '',
  gstNumber: '',
  city: '',
  address: '',
  permitNumber: '',
  commissionPercent: 0,
  isActive: true,
  notes: '',
};

export default function OperatorsTab() {
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [data, setData] = useState({ operators: [], pagination: null, stats: null });
  const [filters, setFilters] = useState({ search: '', isActive: '', page: 1 });
  const [appliedSearch, setAppliedSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const res = await fleetApi.operators.list({ ...filters, search: appliedSearch, limit: 10 });
      setData(res);
    } catch (e2) {
      setErr(formatApiError(e2));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [filters.isActive, filters.page, appliedSearch]);

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true); setMsg(''); setErr('');
    try {
      const payload = {
        ...form,
        code: form.code.trim(),
        commissionPercent: Number(form.commissionPercent || 0),
      };
      if (editingId) {
        await fleetApi.operators.update(editingId, payload);
        setMsg('Operator updated');
      } else {
        await fleetApi.operators.create(payload);
        setMsg('Transport operator created');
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

  const startEdit = (o) => {
    setEditingId(o._id);
    setForm({
      name: o.name || '',
      code: o.code || '',
      contactPerson: o.contactPerson || '',
      phone: o.phone || '',
      email: o.email || '',
      gstNumber: o.gstNumber || '',
      city: o.city || '',
      address: o.address || '',
      permitNumber: o.permitNumber || '',
      commissionPercent: o.commissionPercent ?? 0,
      isActive: o.isActive !== false,
      notes: o.notes || '',
    });
    setErr(''); setMsg('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const remove = async (o) => {
    if (!window.confirm(`Delete operator "${o.name}"?`)) return;
    setMsg(''); setErr('');
    try {
      await fleetApi.operators.remove(o._id);
      setMsg(`Operator "${o.name}" deleted`);
      await load();
    } catch (e2) {
      setErr(formatApiError(e2));
    }
  };

  const stats = data.stats || { total: 0, active: 0, inactive: 0 };

  return (
    <div className="space-y-6">
      <KpiCards
        items={[
          { label: 'Total Operators', value: stats.total },
          { label: 'Active', value: stats.active, color: 'text-emerald-700' },
          { label: 'Inactive', value: stats.inactive, color: 'text-amber-700' },
          { label: 'Operators Listed', value: data.operators.length },
        ]}
      />
      <AlertBanner msg={msg} err={err} />

      <form onSubmit={submit} className="space-y-4 rounded-2xl bg-white p-5 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-xl font-bold text-navy">{editingId ? 'Edit Operator' : 'Add Transport Operator'}</h2>
            <p className="text-xs text-navy/60">Bus operators, cab agencies, and fleet contractors with permits and GST details.</p>
          </div>
          {editingId && (
            <button type="button" onClick={() => { setEditingId(null); setForm(emptyForm); }} className="rounded-lg border border-navy/15 px-3 py-1.5 text-xs font-semibold text-navy hover:bg-cream">
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <TextInput label="Operator / Agency Name" required value={form.name} onChange={(v) => set({ name: v })} placeholder="Shree Triveni Travels" />
          <TextInput label="Code (auto if blank)" value={form.code} onChange={(v) => set({ code: v.toUpperCase() })} placeholder="STT" hint="2–20 letters, digits or hyphens" />
          <TextInput label="Contact Person" value={form.contactPerson} onChange={(v) => set({ contactPerson: v })} />
          <TextInput label="Phone" required value={form.phone} onChange={(v) => set({ phone: v })} placeholder="+91 98765 43210" />
          <TextInput label="Email (optional)" type="email" value={form.email} onChange={(v) => set({ email: v })} />
          <TextInput label="GST Number" value={form.gstNumber} onChange={(v) => set({ gstNumber: v.toUpperCase() })} placeholder="09AABCT1234F1Z5" />
          <TextInput label="Permit Number" value={form.permitNumber} onChange={(v) => set({ permitNumber: v.toUpperCase() })} placeholder="State / National permit" />
          <TextInput label="City" value={form.city} onChange={(v) => set({ city: v })} placeholder="Prayagraj" />
          <TextInput label="Commission %" type="number" min={0} max={50} value={form.commissionPercent} onChange={(v) => set({ commissionPercent: v })} />
          <TextInput label="Address" value={form.address} onChange={(v) => set({ address: v })} className="sm:col-span-3" />
        </div>
        <Field label="Internal Notes">
          <textarea rows={2} maxLength={1000} value={form.notes} onChange={(e) => set({ notes: e.target.value })} className={inputCls} placeholder="Contract terms, preferred pickup yards, etc." />
        </Field>
        <div className="flex flex-wrap items-center gap-4">
          <ToggleCheck label="Active (can operate vehicles)" checked={form.isActive} onChange={(v) => set({ isActive: v })} />
          <button type="submit" disabled={saving} className="rounded-xl bg-navy px-5 py-2.5 text-xs font-semibold text-white hover:bg-saffron disabled:opacity-50">
            {saving ? 'Saving...' : editingId ? 'Update Operator' : 'Create Operator'}
          </button>
        </div>
      </form>

      <FilterBar onSearchSubmit={() => { setAppliedSearch(filters.search.trim()); setFilters((f) => ({ ...f, page: 1 })); }}>
        <div className="w-36">
          <SelectInput label="Status" value={filters.isActive} onChange={(v) => setFilters((f) => ({ ...f, isActive: v, page: 1 }))} includeAll="All" options={[['true', 'Active'], ['false', 'Inactive']]} />
        </div>
        <TextInput label="Search" value={filters.search} onChange={(v) => setFilters((f) => ({ ...f, search: v }))} className="w-64" placeholder="Name, code, city, phone..." />
        <button className="rounded-xl bg-navy px-4 py-2.5 text-xs font-semibold text-white">Search</button>
      </FilterBar>

      {loading ? (
        <p className="text-sm text-navy/60">Loading operators...</p>
      ) : data.operators.length === 0 ? (
        <div className="rounded-2xl bg-white p-10 text-center text-sm text-navy/60 shadow-soft">No operators found. Add your first transport operator above.</div>
      ) : (
        <div className="overflow-x-auto rounded-2xl bg-white shadow-soft">
          <table className="w-full text-left text-xs">
            <thead className="bg-cream text-navy/70">
              <tr>
                <th className="p-4">Operator</th>
                <th className="p-4">Contact</th>
                <th className="p-4">GST / Permit</th>
                <th className="p-4">Vehicles</th>
                <th className="p-4">Status</th>
                <th className="p-4">Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.operators.map((o) => (
                <tr key={o._id} className="border-t border-navy/5">
                  <td className="p-4">
                    <div className="font-semibold text-navy">{o.name} <span className="font-mono text-[11px] text-navy/50">({o.code})</span></div>
                    <div className="text-navy/55">{o.city || '—'}</div>
                  </td>
                  <td className="p-4">
                    <div>{o.contactPerson || '—'}</div>
                    <div className="font-medium text-navy">{o.phone}</div>
                    <div className="text-navy/50">{o.email}</div>
                  </td>
                  <td className="p-4">
                    <div>{o.gstNumber || '—'}</div>
                    <div className="text-navy/55">{o.permitNumber || ''}</div>
                  </td>
                  <td className="p-4"><span className="rounded-full bg-cream px-2.5 py-1 font-semibold text-navy">{o.vehicleCount || 0}</span></td>
                  <td className="p-4">{o.isActive ? <StatusPill label="Active" tone="green" /> : <StatusPill label="Inactive" tone="red" />}</td>
                  <td className="p-4">
                    <div className="flex gap-2">
                      <button type="button" onClick={() => startEdit(o)} className="rounded-lg bg-navy px-3 py-1.5 font-semibold text-white hover:bg-saffron">Edit</button>
                      <button type="button" onClick={() => remove(o)} className="rounded-lg border border-red-200 px-3 py-1.5 font-semibold text-red-600 hover:bg-red-50">Delete</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <AdminPagination pagination={data.pagination} onPageChange={(page) => setFilters((f) => ({ ...f, page }))} />
    </div>
  );
}
