import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { inventoryApi } from '../../services/inventory.service.js';
import { formatINR } from '../../components/ui/PackageCard.jsx';
import { useSelection } from '../../context/SelectionContext.jsx';

function RoomBookingBox({ room, hotel }) {
  const [form, setForm] = useState({ checkIn: '', checkOut: '', roomsRequested: 1, guests: Math.min(2, room.maxGuests) });
  const [quote, setQuote] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [added, setAdded] = useState(false);
  const { addRoom } = useSelection();

  const checkAvailability = async (e) => {
    e.preventDefault();
    setError(''); setQuote(null); setAdded(false); setLoading(true);
    try {
      const res = await inventoryApi.checkRoomAvailability({
        hotelId: hotel._id,
        roomId: room._id,
        checkIn: form.checkIn,
        checkOut: form.checkOut,
        roomsRequested: Number(form.roomsRequested),
        guests: Number(form.guests),
      });
      setQuote(res);
    } catch (err) {
      setError(err.response?.data?.message || 'Could not check availability');
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    if (!quote?.available) return;
    addRoom({
      hotelId: hotel._id,
      hotelName: hotel.name,
      roomId: room._id,
      roomType: room.type,
      checkIn: form.checkIn,
      checkOut: form.checkOut,
      roomsRequested: Number(form.roomsRequested),
      guests: Number(form.guests),
      nights: quote.nights,
      pricePerNight: quote.pricePerNight,
      totalAmount: quote.totalAmount,
      isSample: hotel.isSample,
    });
    setAdded(true);
  };

  return (
    <div className="rounded-2xl border border-navy/10 bg-cream/60 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-xl font-bold text-navy">{room.type}</h3>
          <p className="mt-1 text-sm text-navy/70">{room.description}</p>
          <div className="mt-2 flex flex-wrap gap-2 text-xs text-navy/65">
            <span className="rounded-md bg-white px-2 py-1">Max {room.maxGuests} guests</span>
            <span className="rounded-md bg-white px-2 py-1">{room.availableRooms} room(s) left</span>
            {(room.amenities || []).map((a) => <span key={a} className="rounded-md bg-white px-2 py-1">{a}</span>)}
          </div>
        </div>
        <div className="text-right">
          <div className="text-lg font-bold text-navy">{formatINR(room.pricePerNight)}</div>
          <div className="text-xs text-navy/60">per night</div>
        </div>
      </div>

      <form onSubmit={checkAvailability} className="mt-4 grid gap-3 sm:grid-cols-4">
        <label className="text-xs text-navy/70">Check-in
          <input type="date" required value={form.checkIn} onChange={(e) => { setForm({ ...form, checkIn: e.target.value }); setQuote(null); setAdded(false); }} className="mt-1 w-full rounded-xl border border-navy/15 bg-white px-3 py-2.5 text-sm" />
        </label>
        <label className="text-xs text-navy/70">Check-out
          <input type="date" required value={form.checkOut} onChange={(e) => { setForm({ ...form, checkOut: e.target.value }); setQuote(null); setAdded(false); }} className="mt-1 w-full rounded-xl border border-navy/15 bg-white px-3 py-2.5 text-sm" />
        </label>
        <label className="text-xs text-navy/70">Rooms
          <input type="number" min="1" max={room.totalRooms} value={form.roomsRequested} onChange={(e) => { setForm({ ...form, roomsRequested: e.target.value }); setQuote(null); setAdded(false); }} className="mt-1 w-full rounded-xl border border-navy/15 bg-white px-3 py-2.5 text-sm" />
        </label>
        <label className="text-xs text-navy/70">Guests
          <input type="number" min="1" value={form.guests} onChange={(e) => { setForm({ ...form, guests: e.target.value }); setQuote(null); setAdded(false); }} className="mt-1 w-full rounded-xl border border-navy/15 bg-white px-3 py-2.5 text-sm" />
        </label>
        <div className="sm:col-span-4">
          <button disabled={loading || !room.isActive || room.availableRooms < 1} className="rounded-xl bg-navy px-4 py-2.5 text-xs font-semibold text-white hover:bg-saffron disabled:opacity-50">
            {loading ? 'Checking...' : 'Check Live Availability'}
          </button>
        </div>
      </form>

      {error && <div className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{error}</div>}
      {quote && (
        <div className={`mt-3 rounded-xl px-4 py-3 text-sm ${quote.available ? 'bg-emerald-50 text-emerald-900' : 'bg-amber-50 text-amber-900'}`}>
          {quote.available ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span>{quote.roomsRequested} room(s) × {quote.nights} night(s) @ {formatINR(quote.pricePerNight)} = <strong>{formatINR(quote.totalAmount)}</strong></span>
              <button type="button" onClick={handleAdd} className="rounded-xl bg-saffron px-4 py-2 text-xs font-semibold text-white hover:bg-marigold">
                {added ? 'Added ✓ (Update)' : 'Add to Trip Selection'}
              </button>
            </div>
          ) : (
            <span>Unavailable: {quote.reason}</span>
          )}
          {added && <div className="mt-2 text-xs font-medium">Added to your selection. <Link to="/selection" className="underline">Review selection</Link></div>}
        </div>
      )}
    </div>
  );
}

export default function HotelDetailsPage() {
  const { slug } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    inventoryApi.hotelBySlug(slug)
      .then(setData)
      .catch(() => setError('Hotel not found.'))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) return <div className="mx-auto max-w-6xl px-4 py-20 text-sm text-navy/70">Loading hotel...</div>;
  if (error || !data) return <div className="mx-auto max-w-6xl px-4 py-20 text-navy"><p>{error}</p><Link to="/accommodation" className="mt-3 inline-block text-saffron">Back to accommodation</Link></div>;

  const { hotel, rooms } = data;
  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <Link to="/accommodation" className="text-sm text-saffron hover:text-navy">← All accommodation</Link>
      {hotel.images?.[0] && <img src={hotel.images[0]} alt={hotel.name} className="mt-4 h-72 w-full rounded-3xl object-cover sm:h-96" />}
      <div className="mt-5 flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-full bg-saffron/10 px-3 py-1 font-semibold text-saffron">{hotel.city}</span>
        <span className="rounded-full bg-white px-3 py-1 text-navy">{hotel.starRating} ★</span>
        {hotel.isSample && <span className="rounded-full bg-amber-100 px-3 py-1 font-semibold text-amber-800">Sample Inventory (Development Data)</span>}
      </div>
      <h1 className="mt-3 font-display text-4xl font-bold text-navy">{hotel.name}</h1>
      <p className="mt-1 text-sm text-navy/60">{hotel.address}</p>
      <p className="mt-4 leading-7 text-navy/80">{hotel.description}</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl bg-white p-4 text-sm shadow-soft"><strong>Check-in:</strong> {hotel.checkInTime}</div>
        <div className="rounded-xl bg-white p-4 text-sm shadow-soft"><strong>Check-out:</strong> {hotel.checkOutTime}</div>
        <div className="rounded-xl bg-white p-4 text-sm shadow-soft"><strong>Facilities:</strong> {(hotel.facilities || []).join(', ') || 'Basic amenities'}</div>
      </div>

      <h2 className="mt-10 font-display text-2xl font-bold text-navy">Rooms & Availability</h2>
      {rooms.length === 0 ? (
        <p className="mt-4 text-sm text-navy/70">No rooms are currently listed for this hotel.</p>
      ) : (
        <div className="mt-4 space-y-5">
          {rooms.map((r) => <RoomBookingBox key={r._id} room={r} hotel={hotel} />)}
        </div>
      )}
    </div>
  );
}
