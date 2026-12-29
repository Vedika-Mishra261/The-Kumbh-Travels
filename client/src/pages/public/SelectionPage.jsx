import { Link } from 'react-router-dom';
import { useSelection } from '../../context/SelectionContext.jsx';
import { formatINR } from '../../components/ui/PackageCard.jsx';

export default function SelectionPage() {
  const { selection, removeRoom, removeTransport, clearSelection, totalAmount } = useSelection();
  const isEmpty = selection.rooms.length === 0 && selection.transports.length === 0;

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <p className="text-sm font-semibold tracking-[0.18em] text-saffron uppercase">Your Plan</p>
      <h1 className="mt-2 font-display text-4xl font-bold text-navy">Selected Stay & Transport</h1>
      <p className="mt-2 text-sm text-navy/70">Items below were verified against live inventory on the server when added. Final inventory hold and payment happen securely at checkout.</p>

      {isEmpty ? (
        <div className="mt-8 rounded-2xl bg-white p-10 text-center shadow-soft">
          <p className="text-navy/70">You haven't added any accommodation or transport yet.</p>
          <div className="mt-5 flex justify-center gap-3">
            <Link to="/accommodation" className="rounded-xl bg-navy px-4 py-2.5 text-sm font-semibold text-white hover:bg-saffron">Browse Stays</Link>
            <Link to="/transport" className="rounded-xl border border-navy/15 px-4 py-2.5 text-sm font-semibold text-navy hover:bg-cream">Browse Transport</Link>
          </div>
        </div>
      ) : (
        <div className="mt-8 space-y-6">
          {selection.rooms.length > 0 && (
            <section className="rounded-2xl bg-white p-6 shadow-soft">
              <h2 className="font-display text-xl font-bold text-navy">Accommodation</h2>
              <div className="mt-4 divide-y divide-navy/10">
                {selection.rooms.map((r) => (
                  <div key={r.key} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                    <div>
                      <div className="font-semibold text-navy">{r.hotelName} • {r.roomType} {r.isSample && <span className="ml-1 text-xs text-amber-700">(Sample)</span>}</div>
                      <div className="text-xs text-navy/60">{r.checkIn} → {r.checkOut} • {r.roomsRequested} room(s) • {r.guests} guest(s) • {r.nights} night(s)</div>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="font-semibold text-navy">{formatINR(r.totalAmount)}</span>
                      <button onClick={() => removeRoom(r.key)} className="text-xs text-red-600 hover:underline">Remove</button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {selection.transports.length > 0 && (
            <section className="rounded-2xl bg-white p-6 shadow-soft">
              <h2 className="font-display text-xl font-bold text-navy">Transport</h2>
              <div className="mt-4 divide-y divide-navy/10">
                {selection.transports.map((t) => (
                  <div key={t.key} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                    <div>
                      <div className="font-semibold text-navy">{t.name} {t.isSample && <span className="ml-1 text-xs text-amber-700">(Sample)</span>}</div>
                      <div className="text-xs text-navy/60">{t.date} • {t.pickupLocation} → {t.dropLocation} • {t.quantity} {t.pricingType === 'per_seat' ? 'seat(s)' : 'vehicle(s)'} • {t.passengers} passenger(s)</div>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="font-semibold text-navy">{formatINR(t.totalAmount)}</span>
                      <button onClick={() => removeTransport(t.key)} className="text-xs text-red-600 hover:underline">Remove</button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-navy p-6 text-white">
            <div>
              <div className="text-xs text-white/70">Services subtotal (packages are added separately at checkout)</div>
              <div className="font-display text-2xl font-bold text-gold">{formatINR(totalAmount)}</div>
            </div>
            <div className="flex flex-wrap gap-3">
              <button onClick={clearSelection} className="rounded-xl border border-white/25 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/10">Clear Selection</button>
              <Link to="/checkout" className="rounded-xl bg-saffron px-4 py-2.5 text-xs font-semibold text-white hover:bg-marigold">Proceed to Checkout →</Link>
            </div>
          </div>
          <p className="text-xs text-navy/60">You can also optionally attach a tour package at checkout. All prices are recalculated on the server.</p>
        </div>
      )}
    </div>
  );
}
