const SEAT_STYLES = {
  available: 'border-emerald-400 bg-emerald-50 text-emerald-900 hover:bg-emerald-100',
  held: 'border-amber-400 bg-amber-100 text-amber-900',
  booked: 'border-rose-300 bg-rose-100 text-rose-700',
  blocked: 'border-stone-300 bg-stone-200 text-stone-500',
};

const DECK_LABELS = { main: 'Seating Deck', lower: 'Lower Deck', upper: 'Upper Deck' };

export const SeatMapLegend = ({ showSelected = false }) => (
  <div className="flex flex-wrap items-center gap-3 text-[11px] text-navy/75">
    <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded border border-emerald-400 bg-emerald-50" />Available</span>
    <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded border border-amber-400 bg-amber-100" />Temporarily reserved</span>
    <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded border border-rose-300 bg-rose-100" />Booked</span>
    <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded border border-stone-300 bg-stone-200" />Blocked</span>
    {showSelected && <span className="inline-flex items-center gap-1.5"><span className="h-3 w-3 rounded border border-navy bg-navy" />Selected</span>}
  </div>
);

export default function SeatMapGrid({
  seats = [],
  selected = [],
  onSeatClick,
  leftColumns = null,
  showPrices = false,
  selectableStatuses = ['available'],
  compact = false,
}) {
  if (!seats.length) {
    return <p className="rounded-xl bg-cream p-4 text-xs text-navy/60">No seats configured for this vehicle layout yet.</p>;
  }

  const decks = [...new Set(seats.map((s) => s.deck || 'main'))];
  const selectedSet = new Set(selected.map(String));
  const isSleeper = seats.some((s) => s.berth === 'sleeper');

  const renderDeck = (deck) => {
    const deckSeats = seats.filter((s) => (s.deck || 'main') === deck);
    const rowsMap = new Map();
    for (const s of deckSeats) {
      if (!rowsMap.has(s.row)) rowsMap.set(s.row, []);
      rowsMap.get(s.row).push(s);
    }
    const rows = [...rowsMap.entries()].sort((a, b) => a[0] - b[0]);
    const maxCol = Math.max(1, ...deckSeats.map((s) => s.column || 1));
    const splitCol = leftColumns || Math.ceil(maxCol / 2);

    return (
      <div key={deck} className={decks.length > 1 ? 'rounded-xl border border-navy/10 bg-cream/50 p-3' : ''}>
        {decks.length > 1 && <div className="mb-3 text-xs font-bold text-navy">{DECK_LABELS[deck] || deck}</div>}
        <div className="mb-3 flex items-center justify-between rounded-lg bg-white px-3 py-1.5 text-[10px] font-semibold text-navy/50">
          <span>{isSleeper ? 'Berths' : 'Front of vehicle'}</span>
          <span className="rounded border border-navy/20 px-2 py-0.5">Driver</span>
        </div>
        <div className="space-y-1.5">
          {rows.map(([rowNum, rowSeats]) => {
            const sorted = [...rowSeats].sort((a, b) => a.column - b.column);
            const leftSeats = sorted.filter((s) => s.column <= splitCol);
            const rightSeats = sorted.filter((s) => s.column > splitCol);
            return (
              <div key={rowNum} className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-1.5">
                  {leftSeats.map((seat) => renderSeat(seat))}
                </div>
                <span className="w-5 text-center text-[9px] font-mono text-navy/35">{rowNum}</span>
                <div className="flex items-center gap-1.5">
                  {rightSeats.map((seat) => renderSeat(seat))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const renderSeat = (seat) => {
    const isSelected = selectedSet.has(String(seat.seatNumber));
    const canClick = Boolean(onSeatClick) && selectableStatuses.includes(seat.status);
    const baseStyle = isSelected
      ? 'border-navy bg-navy text-white ring-2 ring-saffron/50'
      : SEAT_STYLES[seat.status] || SEAT_STYLES.available;
    return (
      <button
        key={seat.seatNumber}
        type="button"
        disabled={!canClick}
        onClick={() => canClick && onSeatClick(seat)}
        title={`Seat ${seat.seatNumber} · ${seat.berth === 'sleeper' ? 'Sleeper berth' : seat.position} · ₹${seat.price ?? ''} · ${seat.status}`}
        className={`flex ${isSleeper ? 'h-12 w-14 flex-col' : compact ? 'h-9 w-11' : 'h-11 w-12 flex-col'} items-center justify-center rounded-lg border-2 text-[11px] font-bold transition ${baseStyle} ${canClick ? 'cursor-pointer' : 'cursor-default'}`}
      >
        <span>{seat.seatNumber}</span>
        {showPrices && seat.price !== undefined && (
          <span className={`text-[9px] font-semibold ${isSelected ? 'text-white/85' : 'opacity-75'}`}>₹{Number(seat.price || 0).toLocaleString('en-IN')}</span>
        )}
      </button>
    );
  };

  return (
    <div className="space-y-4">
      {decks.map(renderDeck)}
    </div>
  );
}
