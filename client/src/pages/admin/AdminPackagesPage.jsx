import { useEffect, useState } from 'react';
import { catalogApi } from '../../services/catalog.service.js';
import { formatINR } from '../../components/ui/PackageCard.jsx';

const emptyForm = { title: '', slug: '', description: '', destination: '', pricePerPerson: 5000, durationDays: 3, durationNights: 2, totalSeats: 20, availableSeats: 20, category: 'spiritual', coverImage: '', isActive: true };

export default function AdminPackagesPage() {
  const [packages, setPackages] = useState([]);
  const [destinations, setDestinations] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = () => catalogApi.adminList({ limit: 50 }).then((d) => setPackages(d.packages)).catch(() => {});
  useEffect(() => {
    load();
    catalogApi.destinations().then((d) => setDestinations(d.destinations)).catch(() => {});
  }, []);

  const submit = async (e) => {
    e.preventDefault(); setMsg(''); setErr('');
    try {
      const payload = { ...form, pricePerPerson: Number(form.pricePerPerson), durationDays: Number(form.durationDays), durationNights: Number(form.durationNights), totalSeats: Number(form.totalSeats), availableSeats: Number(form.availableSeats), availableDates: [new Date(Date.now() + 14*86400000).toISOString()] };
      if (editingId) await catalogApi.update(editingId, payload);
      else await catalogApi.create(payload);
      setForm(emptyForm); setEditingId(null); setMsg('Saved successfully'); load();
    } catch (e2) { setErr(e2.response?.data?.message || 'Save failed'); }
  };

  const toggleActive = async (p) => {
    try { await catalogApi.update(p._id, { isActive: !p.isActive }); load(); }
    catch (e2) { setErr(e2.response?.data?.message || 'Update failed'); }
  };

  const remove = async (id) => {
    if (!window.confirm('Delete this package?')) return;
    try { await catalogApi.remove(id); load(); }
    catch (e2) { setErr(e2.response?.data?.message || 'Delete failed'); }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <h1 className="font-display text-3xl font-bold text-navy">Admin • Manage Packages</h1>
      <p className="mt-1 text-sm text-navy/60">Protected admin area. Manage package inventory and visibility.</p>
      {(msg || err) && <div className={`mt-4 rounded-xl px-4 py-3 text-sm ${err ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-800'}`}>{err || msg}</div>}

      <form onSubmit={submit} className="mt-6 grid gap-3 rounded-2xl border border-navy/10 bg-white p-5 shadow-soft md:grid-cols-4">
        <input placeholder="Title" required value={form.title} onChange={(e)=>setForm({...form,title:e.target.value, slug: editingId ? form.slug : e.target.value.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/(^-|-$)/g,'')})} className="rounded-xl border border-navy/15 px-3 py-2.5 text-sm" />
        <input placeholder="Slug" required value={form.slug} onChange={(e)=>setForm({...form,slug:e.target.value})} className="rounded-xl border border-navy/15 px-3 py-2.5 text-sm" />
        <select required value={form.destination} onChange={(e)=>setForm({...form,destination:e.target.value})} className="rounded-xl border border-navy/15 px-3 py-2.5 text-sm">
          <option value="">Select destination</option>
          {destinations.map((d)=><option key={d._id} value={d._id}>{d.name}</option>)}
        </select>
        <input placeholder="Price per person" type="number" required value={form.pricePerPerson} onChange={(e)=>setForm({...form,pricePerPerson:e.target.value})} className="rounded-xl border border-navy/15 px-3 py-2.5 text-sm" />
        <input placeholder="Short description" required value={form.description} onChange={(e)=>setForm({...form,description:e.target.value})} className="md:col-span-2 rounded-xl border border-navy/15 px-3 py-2.5 text-sm" />
        <input placeholder="Cover image URL" value={form.coverImage} onChange={(e)=>setForm({...form,coverImage:e.target.value})} className="rounded-xl border border-navy/15 px-3 py-2.5 text-sm" />
        <select value={form.category} onChange={(e)=>setForm({...form,category:e.target.value})} className="rounded-xl border border-navy/15 px-3 py-2.5 text-sm">
          {['budget','premium','family','group','vip','spiritual','custom'].map(c=><option key={c} value={c}>{c}</option>)}
        </select>
        <div className="flex gap-2 md:col-span-4">
          <button className="rounded-xl bg-navy px-5 py-2.5 text-sm font-semibold text-white hover:bg-saffron">{editingId ? 'Update Package' : 'Add Package'}</button>
          {editingId && <button type="button" onClick={()=>{setEditingId(null);setForm(emptyForm);}} className="rounded-xl border border-navy/15 px-4 py-2.5 text-sm">Cancel</button>}
        </div>
      </form>

      <div className="mt-8 overflow-x-auto rounded-2xl border border-navy/10 bg-white shadow-soft">
        <table className="w-full text-left text-sm">
          <thead className="bg-cream text-navy/70"><tr><th className="p-4">Title</th><th className="p-4">Price</th><th className="p-4">Seats</th><th className="p-4">Status</th><th className="p-4">Actions</th></tr></thead>
          <tbody>
            {packages.map((p) => (
              <tr key={p._id} className="border-t border-navy/5">
                <td className="p-4 font-medium text-navy">{p.title}</td>
                <td className="p-4">{formatINR(p.pricePerPerson)}</td>
                <td className="p-4">{p.availableSeats}/{p.totalSeats}</td>
                <td className="p-4"><span className={`rounded-full px-2.5 py-1 text-xs ${p.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-100 text-gray-600'}`}>{p.isActive ? 'Active' : 'Inactive'}</span></td>
                <td className="p-4 flex flex-wrap gap-2">
                  <button onClick={()=>{setEditingId(p._id); setForm({title:p.title, slug:p.slug, description:p.description, destination:p.destination?._id||p.destination, pricePerPerson:p.pricePerPerson, durationDays:p.durationDays, durationNights:p.durationNights, totalSeats:p.totalSeats, availableSeats:p.availableSeats, category:p.category, coverImage:p.coverImage||'', isActive:p.isActive});}} className="text-xs font-semibold text-saffron">Edit</button>
                  <button onClick={()=>toggleActive(p)} className="text-xs font-semibold text-navy">{p.isActive ? 'Deactivate' : 'Activate'}</button>
                  <button onClick={()=>remove(p._id)} className="text-xs font-semibold text-red-600">Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
