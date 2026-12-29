export default function StarRating({ value = 0, size = 16, onChange = null, label = '' }) {
  const rounded = Math.round(Number(value) || 0);
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={label || `Rating ${value} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => {
        const filled = n <= rounded;
        const star = (
          <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? '#F59E0B' : 'none'} stroke={filled ? '#F59E0B' : '#cbd5e1'} strokeWidth="2">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
          </svg>
        );
        return onChange ? (
          <button key={n} type="button" onClick={() => onChange(n)} className="p-0.5 transition hover:scale-110" aria-label={`${n} star${n > 1 ? 's' : ''}`}>
            {star}
          </button>
        ) : (
          <span key={n}>{star}</span>
        );
      })}
    </span>
  );
}
