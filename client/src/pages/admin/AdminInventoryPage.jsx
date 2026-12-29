import { useEffect, useState } from 'react';
import { inventoryApi } from '../../services/inventory.service.js';
import { formatINR } from '../../components/ui/PackageCard.jsx';

const emptyHotel = { name: '', slug: '', city: '', area: '', address: '', description: '', imagesText: '', facilitiesText: '', checkInTime: '12:00 PM', checkOutTime: '11:00 AM', starRating: 3, isActive: true, isSample: false };
const emptyRoom = { hotel: '', type: '', description: '', pricePerNight: 3000, totalRooms: 10, availableRooms: 10, maxGuests: 2, amenitiesText: '', isActive: true, isSample: false };
const emptyTransport = { name: '', type: 'private_car', pickupLocation: '', dropLocation: '', datesText: '', passengerCapacity: 4, pricingType: 'per_vehicle', price: 2000, journeyDurationHours: 2, totalUnits: 5, availableUnits: 5, amenitiesText: '', description: '', isActive: true, isSample: false };

const splitList = (s) => (s || '').split(',').map((x) => x.trim()).filter(Boolean);

export default function AdminInventoryPage() {
  const [tab, setTab] = useState('hotels');
  const [hotels, setHotels] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [transports, setTransports] = useState([]);
  const [hotelForm, setHotelForm] = useState(emptyHotel);
  const [editingHotel, setEditingHotel] = useState(null);
  const [roomForm, setRoomForm] = useState(emptyRoom);
  const [editingRoom, setEditingRoom] = useState(null);
  const [transportForm, setTransportForm] = useState(emptyTransport);
  const [editingTransport, setEditingTransport] = useState(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const loadAll = async () => {
    try {
      const [h, r, t] = await Promise.all([
        inventoryApi.hotels({ admin: 'true', limit: 50 }),
        inventoryApi.adminListRooms({}),
        inventoryApi.transports({ admin: 'true' }),
      ]);
      setHotels(h.hotels); setRooms(r.rooms); setTransports(t.transports);
    } catch { setErr('Failed to load inventory'); }
  };

  useEffect(() => { loadAll(); }, []);

  const wrap = (fn) => async (e) => {
    e?.preventDefault?.();
    setMsg(''); setErr('');
    try { await fn(); await loadAll(); } catch (e2) { setErr(e2.response?.data?.message || 'Operation failed'); }
  };

  const submitHotel = wrap(async () => {
    const payload = {
      name: hotelForm.name, slug: hotelForm.slug, city: hotelForm.city, area: hotelForm.area, address: hotelForm.address,
      description: hotelForm.description, images: splitList(hotelForm.imagesText), facilities: splitList(hotelForm.facilitiesText),
      checkInTime: hotelForm.checkInTime, checkOutTime: hotelForm.checkOutTime, starRating: Number(hotelForm.starRating),
      isActive: hotelForm.isActive, isSample: hotelForm.isSample,
    };
    if (editingHotel) await inventoryApi.updateHotel(editingHotel, payload);
    else await inventoryApi.createHotel(payload);
    setHotelForm(emptyHotel); setEditingHotel(null); setMsg('Hotel saved');
  });

  const submitRoom = wrap(async () => {
    const payload = {
      hotel: roomForm.hotel, type: roomForm.type, description: roomForm.description,
      pricePerNight: Number(roomForm.pricePerNight), totalRooms: Number(roomForm.totalRooms), availableRooms: Number(roomForm.availableRooms),
      maxGuests: Number(roomForm.maxGuests), amenities: splitList(roomForm.amenitiesText), isActive: roomForm.isActive, isSample: roomForm.isSample,
    };
    if (editingRoom) await inventoryApi.updateRoom(editingRoom, payload);
    else await inventoryApi.createRoom(payload);
    setRoomForm(emptyRoom); setEditingRoom(null); setMsg('Room saved');
  });

  const submitTransport = wrap(async () => {
    const payload = {
      name: transportForm.name, type: transportForm.type, pickupLocation: transportForm.pickupLocation, dropLocation: transportForm.dropLocation,
      availableDates: splitList(transportForm.datesText), passengerCapacity: Number(transportForm.passengerCapacity), pricingType: transportForm.pricingType,
      price: Number(transportForm.price), journeyDurationHours: Number(transportForm.journeyDurationHours), totalUnits: Number(transportForm.totalUnits),
      availableUnits: Number(transportForm.availableUnits), amenities: splitList(transportForm.amenitiesText), description: transportForm.description,
      isActive: transportForm.isActive, isSample: transportForm.isSample,
    };
    if (editingTransport) await inventoryApi.updateTransport(editingTransport, payload);
    else await inventoryApi.createTransport(payload);
    setTransportForm(emptyTransport); setEditingTransport(null); setMsg('Transport saved');
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <h1 className="font-display text-3xl font-bold text-navy">Admin • Manage Stays & Transport</h1>
      <div className="mt-4 flex gap-2">
        {[['hotels', 'Hotels'], ['rooms', 'Rooms'], ['transport', 'Transport']].map(([k, label]) => (
          <button key={k} onClick={() => { setTab(k); setMsg(''); setErr(''); }} className={`rounded-full px-4 py-2 text-sm font-semibold ${tab === k ? 'bg-navy text-white' : 'bg-white text-navy border border-navy/10'}`}>{label}</button>
        ))}
      </div>

      {(msg || err) && <div className={`mt-4 rounded-xl px-4 py-3 text-sm ${err ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-800'}`}>{err || msg}</div>}

      {tab === 'hotels' && (
        <div className="mt-6 space-y-8">
          <form onSubmit={submitHotel} className="grid gap-3 rounded-2xl bg-white p-5 shadow-soft md:grid-cols-4">
            <input placeholder="Hotel name" required value={hotelForm.name} onChange={(e) => setHotelForm({ ...hotelForm, name: e.target.value, slug: editingHotel ? hotelForm.slug : e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') })} className="rounded-xl border border-navy/15 px-3 py-2.5 text-sm" />
            <input placeholder="Slug" required value={hotelForm.slug} onChange={(e) => setHotelForm({ ...hotelForm, slug: e.target.value })} className="rounded-xl border border-navy/15 px-3 py-2.5 text-sm" />
            <input placeholder="City" required value={hotelForm.city} onChange={(e) => setHotelForm({ ...hotelForm, city: e.target.value })} className="rounded-xl border border-navy/15 px-3 py-2.5 text-sm" />
            <input placeholder="Area" value={hotelForm.area} onChange={(e) => setHotelForm({ ...hotelForm, area: e.target.value })} className="rounded-xl border border-navy/15 px-3 py-2.5 text-sm" />
            <input placeholder="Address" value={hotelForm.address} onChange={(e) => setHotelForm({ ...hotelForm, address: e.target.value })} className="md:col-span-2 rounded-xl border border-navy/15 px-3 py-2.5 text-sm" />
            <input placeholder="Facilities (comma separated)" value={hotelForm.facilitiesText} onChange={(e) => setHotelForm({ ...hotelForm, facilitiesText: e.target.value })} className="rounded-xl border border-navy/15 px-3 py-2.5 text-sm" />
            <input placeholder="Image URLs (comma separated)" value={hotelForm.imagesText} onChange={(e) => setHotelForm({ ...hotelForm, imagesText: e.target.value })} className="rounded-xl border border-navy/15 px-3 py-2.5 text-sm" />
            <input placeholder="Description" value={hotelForm.description} onChange={(e) => setHotelForm({ ...hotelForm, description: e.target.value })} className="md:col-span-3 rounded-xl border border-navy/15 px-3 py-2.5 text-sm" />
            <label className="flex items-center gap-2 text-xs text-navy/70"><input type="checkbox" checked={hotelForm.isActive} onChange={(e) => setHotelForm({ ...hotelForm, isActive: e.target.checked })} /> Active</label>
            <label className="flex items-center gap-2 text-xs text-navy/70"><input type="checkbox" checked={hotelForm.isSample} onChange={(e) => setHotelForm({ ...hotelForm, isSample: e.target.checked })} /> Sample inventory</label>
            <div className="flex gap-2 md:col-span-2">
              <button className="rounded-xl bg-navy px-4 py-2.5 text-sm font-semibold text-white hover:bg-saffron">{editingHotel ? 'Update Hotel' : 'Add Hotel'}</button>
              {editingHotel && <button type="button" onClick={() => { setEditingHotel(null); setHotelForm(emptyHotel); }} className="text-xs text-navy">Cancel</button>}
            </div>
          </form>

          <div className="overflow-x-auto rounded-2xl bg-white shadow-soft">
            <table className="w-full text-left text-sm">
              <thead className="bg-cream text-navy/70"><tr><th className="p-4">Hotel</th><th className="p-4">City</th><th className="p-4">Rooms</th><th className="p-4">Status</th><th className="p-4">Actions</th></tr></thead>
              <tbody>
                {hotels.map((h) => (
                  <tr key={h._id} className="border-t border-navy/5">
                    <td className="p-4 font-medium text-navy">{h.name} {h.isSample && <span className="text-xs text-amber-700">(Sample)</span>}</td>
                    <td className="p-4">{h.city}</td>
                    <td className="p-4">{h.availableRoomsCount} avail</td>
                    <td className="p-4">{h.isActive ? 'Active' : 'Inactive'}</td>
                    <td className="p-4 flex flex-wrap gap-3">
                      <button onClick={() => { setEditingHotel(h._id); setHotelForm({ ...emptyHotel, name: h.name, slug: h.slug, city: h.city, area: h.area || '', address: h.address || '', description: h.description || '', imagesText: (h.images || []).join(', '), facilitiesText: (h.facilities || []).join(', '), checkInTime: h.checkInTime, checkOutTime: h.checkOutTime, starRating: h.starRating, isActive: h.isActive, isSample: h.isSample }); }} className="text-xs font-semibold text-saffron">Edit</button>
                      <button onClick={wrap(async () => { await inventoryApi.updateHotel(h._id, { isActive: !h.isActive }); setMsg('Updated'); })} className="text-xs font-semibold text-navy">{h.isActive ? 'Deactivate' : 'Activate'}</button>
                      <button onClick={wrap(async () => { if (window.confirm('Delete hotel and its rooms?')) { await inventoryApi.deleteHotel(h._id); setMsg('Deleted'); } })} className="text-xs font-semibold text-red-600">Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'rooms' && (
        <div className="mt-6 space-y-8">
          <form onSubmit={submitRoom} className="grid gap-3 rounded-2xl bg-white p-5 shadow-soft md:grid-cols-4">
            <select required value={roomForm.hotel} onChange={(e) => setRoomForm({ ...roomForm, hotel: e.target.value })} className="rounded-xl border border-navy/15 px-3 py-2.5 text-sm">
              <option value="">Select hotel</option>
              {hotels.map((h) => <option key={h._id} value={h._id}>{h.name} ({h.city})</option>)}
            </select>
            <input placeholder="Room type" required value={roomForm.type} onChange={(e) => setRoomForm({ ...roomForm, type: e.target.value })} className="rounded-xl border border-navy/15 px-3 py-2.5 text-sm" />
            <input type="number" placeholder="Price/night" required value={roomForm.pricePerNight} onChange={(e) => setRoomForm({ ...roomForm, pricePerNight: e.target.value })} className="rounded-xl border border-navy/15 px-3 py-2.5 text-sm" />
            <input type="number" placeholder="Max guests" required value={roomForm.maxGuests} onChange={(e) => setRoomForm({ ...roomForm, maxGuests: e.target.value })} className="rounded-xl border border-navy/15 px-3 py-2.5 text-sm" />
            <input type="number" placeholder="Total rooms" required value={roomForm.totalRooms} onChange={(e) => setRoomForm({ ...roomForm, totalRooms: e.target.value })} className="rounded-xl border border-navy/15 px-3 py-2.5 text-sm" />
            <input type="number" placeholder="Available rooms" required value={roomForm.availableRooms} onChange={(e) => setRoomForm({ ...roomForm, availableRooms: e.target.value })} className="rounded-xl border border-navy/15 px-3 py-2.5 text-sm" />
            <input placeholder="Amenities (comma separated)" value={roomForm.amenitiesText} onChange={(e) => setRoomForm({ ...roomForm, amenitiesText: e.target.value })} className="md:col-span-2 rounded-xl border border-navy/15 px-3 py-2.5 text-sm" />
            <label className="flex items-center gap-2 text-xs text-navy/70"><input type="checkbox" checked={roomForm.isActive} onChange={(e) => setRoomForm({ ...roomForm, isActive: e.target.checked })} /> Active</label>
            <label className="flex items-center gap-2 text-xs text-navy/70"><input type="checkbox" checked={roomForm.isSample} onChange={(e) => setRoomForm({ ...roomForm, isSample: e.target.checked })} /> Sample inventory</label>
            <div className="flex gap-2 md:col-span-2">
              <button className="rounded-xl bg-navy px-4 py-2.5 text-sm font-semibold text-white hover:bg-saffron">{editingRoom ? 'Update Room' : 'Add Room'}</button>
              {editingRoom && <button type="button" onClick={() => { setEditingRoom(null); setRoomForm(emptyRoom); }} className="text-xs text-navy">Cancel</button>}
            </div>
          </form>

          <div className="overflow-x-auto rounded-2xl bg-white shadow-soft">
            <table className="w-full text-left text-sm">
              <thead className="bg-cream text-navy/70"><tr><th className="p-4">Hotel</th><th className="p-4">Type</th><th className="p-4">Price</th><th className="p-4">Rooms</th><th className="p-4">Status</th><th className="p-4">Actions</th></tr></thead>
              <tbody>
                {rooms.map((r) => (
                  <tr key={r._id} className="border-t border-navy/5">
                    <td className="p-4">{r.hotel?.name}</td>
                    <td className="p-4 font-medium text-navy">{r.type}</td>
                    <td className="p-4">{formatINR(r.pricePerNight)}</td>
                    <td className="p-4">{r.availableRooms}/{r.totalRooms}</td>
                    <td className="p-4">{r.isActive ? 'Active' : 'Inactive'}</td>
                    <td className="p-4 flex flex-wrap gap-3">
                      <button onClick={() => { setEditingRoom(r._id); setRoomForm({ hotel: r.hotel?._id || r.hotel, type: r.type, description: r.description || '', pricePerNight: r.pricePerNight, totalRooms: r.totalRooms, availableRooms: r.availableRooms, maxGuests: r.maxGuests, amenitiesText: (r.amenities || []).join(', '), isActive: r.isActive, isSample: r.isSample }); }} className="text-xs font-semibold text-saffron">Edit</button>
                      <button onClick={wrap(async () => { await inventoryApi.updateRoom(r._id, { isActive: !r.isActive }); setMsg('Updated'); })} className="text-xs font-semibold text-navy">{r.isActive ? 'Deactivate' : 'Activate'}</button>
                      <button onClick={wrap(async () => { if (window.confirm('Delete this room type?')) { await inventoryApi.deleteRoom(r._id); setMsg('Deleted'); } })} className="text-xs font-semibold text-red-600">Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'transport' && (
        <div className="mt-6 space-y-8">
          <form onSubmit={submitTransport} className="grid gap-3 rounded-2xl bg-white p-5 shadow-soft md:grid-cols-4">
            <input placeholder="Service name" required value={transportForm.name} onChange={(e) => setTransportForm({ ...transportForm, name: e.target.value })} className="md:col-span-2 rounded-xl border border-navy/15 px-3 py-2.5 text-sm" />
            <select value={transportForm.type} onChange={(e) => setTransportForm({ ...transportForm, type: e.target.value })} className="rounded-xl border border-navy/15 px-3 py-2.5 text-sm">
              <option value="bus">Bus</option><option value="private_car">Private Car</option><option value="tempo_traveller">Tempo Traveller</option>
            </select>
            <select value={transportForm.pricingType} onChange={(e) => setTransportForm({ ...transportForm, pricingType: e.target.value })} className="rounded-xl border border-navy/15 px-3 py-2.5 text-sm">
              <option value="per_vehicle">Per vehicle</option><option value="per_seat">Per seat</option>
            </select>
            <input placeholder="Pickup location" required value={transportForm.pickupLocation} onChange={(e) => setTransportForm({ ...transportForm, pickupLocation: e.target.value })} className="rounded-xl border border-navy/15 px-3 py-2.5 text-sm" />
            <input placeholder="Drop location" required value={transportForm.dropLocation} onChange={(e) => setTransportForm({ ...transportForm, dropLocation: e.target.value })} className="rounded-xl border border-navy/15 px-3 py-2.5 text-sm" />
            <input type="number" placeholder="Price" required value={transportForm.price} onChange={(e) => setTransportForm({ ...transportForm, price: e.target.value })} className="rounded-xl border border-navy/15 px-3 py-2.5 text-sm" />
            <input type="number" placeholder="Passenger capacity" required value={transportForm.passengerCapacity} onChange={(e) => setTransportForm({ ...transportForm, passengerCapacity: e.target.value })} className="rounded-xl border border-navy/15 px-3 py-2.5 text-sm" />
            <input type="number" step="0.5" placeholder="Duration (hours)" required value={transportForm.journeyDurationHours} onChange={(e) => setTransportForm({ ...transportForm, journeyDurationHours: e.target.value })} className="rounded-xl border border-navy/15 px-3 py-2.5 text-sm" />
            <input type="number" placeholder="Total units" required value={transportForm.totalUnits} onChange={(e) => setTransportForm({ ...transportForm, totalUnits: e.target.value })} className="rounded-xl border border-navy/15 px-3 py-2.5 text-sm" />
            <input type="number" placeholder="Available units" required value={transportForm.availableUnits} onChange={(e) => setTransportForm({ ...transportForm, availableUnits: e.target.value })} className="rounded-xl border border-navy/15 px-3 py-2.5 text-sm" />
            <input placeholder="Available dates (YYYY-MM-DD, comma separated)" value={transportForm.datesText} onChange={(e) => setTransportForm({ ...transportForm, datesText: e.target.value })} className="md:col-span-2 rounded-xl border border-navy/15 px-3 py-2.5 text-sm" />
            <label className="flex items-center gap-2 text-xs text-navy/70"><input type="checkbox" checked={transportForm.isActive} onChange={(e) => setTransportForm({ ...transportForm, isActive: e.target.checked })} /> Active</label>
            <label className="flex items-center gap-2 text-xs text-navy/70"><input type="checkbox" checked={transportForm.isSample} onChange={(e) => setTransportForm({ ...transportForm, isSample: e.target.checked })} /> Sample inventory</label>
            <div className="flex gap-2 md:col-span-2">
              <button className="rounded-xl bg-navy px-4 py-2.5 text-sm font-semibold text-white hover:bg-saffron">{editingTransport ? 'Update Transport' : 'Add Transport'}</button>
              {editingTransport && <button type="button" onClick={() => { setEditingTransport(null); setTransportForm(emptyTransport); }} className="text-xs text-navy">Cancel</button>}
            </div>
          </form>

          <div className="overflow-x-auto rounded-2xl bg-white shadow-soft">
            <table className="w-full text-left text-sm">
              <thead className="bg-cream text-navy/70"><tr><th className="p-4">Service</th><th className="p-4">Route</th><th className="p-4">Price</th><th className="p-4">Units</th><th className="p-4">Status</th><th className="p-4">Actions</th></tr></thead>
              <tbody>
                {transports.map((t) => (
                  <tr key={t._id} className="border-t border-navy/5">
                    <td className="p-4 font-medium text-navy">{t.name}</td>
                    <td className="p-4 text-xs">{t.pickupLocation} → {t.dropLocation}</td>
                    <td className="p-4">{formatINR(t.price)}</td>
                    <td className="p-4">{t.availableUnits}/{t.totalUnits}</td>
                    <td className="p-4">{t.isActive ? 'Active' : 'Inactive'}</td>
                    <td className="p-4 flex flex-wrap gap-3">
                      <button onClick={() => { setEditingTransport(t._id); setTransportForm({ name: t.name, type: t.type, pickupLocation: t.pickupLocation, dropLocation: t.dropLocation, datesText: (t.availableDates || []).map((d) => new Date(d).toISOString().slice(0, 10)).join(', '), passengerCapacity: t.passengerCapacity, pricingType: t.pricingType, price: t.price, journeyDurationHours: t.journeyDurationHours, totalUnits: t.totalUnits, availableUnits: t.availableUnits, amenitiesText: (t.amenities || []).join(', '), description: t.description || '', isActive: t.isActive, isSample: t.isSample }); }} className="text-xs font-semibold text-saffron">Edit</button>
                      <button onClick={wrap(async () => { await inventoryApi.updateTransport(t._id, { isActive: !t.isActive }); setMsg('Updated'); })} className="text-xs font-semibold text-navy">{t.isActive ? 'Deactivate' : 'Activate'}</button>
                      <button onClick={wrap(async () => { if (window.confirm('Delete this transport service?')) { await inventoryApi.deleteTransport(t._id); setMsg('Deleted'); } })} className="text-xs font-semibold text-red-600">Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
