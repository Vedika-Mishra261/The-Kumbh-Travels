import { Link } from 'react-router-dom';
import { formatINR } from './PackageCard.jsx';

export default function HotelCard({ hotel }) {
  const image = hotel.images?.[0];
  return (
    <article className="overflow-hidden rounded-2xl border border-navy/10 bg-white shadow-soft transition hover:-translate-y-0.5">
      <Link to={'/accommodation/' + hotel.slug} className="block aspect-[16/10] overflow-hidden bg-navy/10">
        {image && <img src={image} alt={hotel.name} loading="lazy" className="h-full w-full object-cover transition duration-300 hover:scale-105" />}
      </Link>
      <div className="p-5">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-full bg-saffron/10 px-2.5 py-1 font-semibold text-saffron">{hotel.city}</span>
          <span className="text-navy/60">{hotel.starRating} ★</span>
          {hotel.isSample && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">Sample</span>}
        </div>
        <h3 className="mt-3 font-display text-xl font-bold text-navy">
          <Link to={'/accommodation/' + hotel.slug} className="hover:text-saffron">{hotel.name}</Link>
        </h3>
        <p className="mt-1 text-xs text-navy/60 line-clamp-2">{hotel.area || hotel.address || 'Prayagraj & pilgrimage cities'}</p>
        <div className="mt-2 text-xs text-navy/60">
          {hotel.availableRoomsCount > 0 ? `${hotel.availableRoomsCount} rooms available across ${hotel.availableRoomTypes} room type(s)` : 'Currently no rooms available'}
        </div>
        <div className="mt-5 flex items-center justify-between">
          <div>
            <div className="text-xs text-navy/60">{hotel.startingPrice ? 'From' : 'Availability'}</div>
            <div className="text-lg font-bold text-navy">
              {hotel.startingPrice ? formatINR(hotel.startingPrice) : 'Unavailable'}
              {hotel.startingPrice ? <span className="text-xs font-normal text-navy/60"> / night</span> : ''}
            </div>
          </div>
          <Link to={'/accommodation/' + hotel.slug} className="rounded-full bg-navy px-4 py-2 text-xs font-semibold text-white hover:bg-saffron">Check Rooms</Link>
        </div>
      </div>
    </article>
  );
}
