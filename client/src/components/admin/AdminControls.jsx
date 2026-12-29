import { useState } from 'react';

export const StatusPill = ({ label, tone = 'slate' }) => {
  const tones = {
    green: 'bg-emerald-100 text-emerald-800',
    amber: 'bg-amber-100 text-amber-800',
    red: 'bg-rose-100 text-rose-700',
    blue: 'bg-sky-100 text-sky-800',
    purple: 'bg-purple-100 text-purple-800',
    slate: 'bg-navy/10 text-navy',
  };
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${tones[tone] || tones.slate}`}>{label}</span>;
};

export const AdminPagination = ({ pagination, onPageChange }) => {
  if (!pagination || pagination.total === 0) return null;
  const { page = 1, pages = 1, total = 0 } = pagination;
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-navy/70">
      <span>
        Page {page} of {pages} · {total} record{total === 1 ? '' : 's'}
      </span>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="rounded-lg border border-navy/15 bg-white px-3 py-1.5 font-semibold text-navy disabled:opacity-40"
        >
          Previous
        </button>
        <button
          type="button"
          disabled={page >= pages}
          onClick={() => onPageChange(page + 1)}
          className="rounded-lg border border-navy/15 bg-white px-3 py-1.5 font-semibold text-navy disabled:opacity-40"
        >
          Next
        </button>
      </div>
    </div>
  );
};

const toDayKey = (d) => {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export const DateChipsInput = ({ label, value = [], onChange, max = 120, hint = '', minDate }) => {
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');

  const addDates = (dates) => {
    setError('');
    const merged = new Set(value);
    for (const d of dates) {
      if (merged.size >= max) {
        setError(`Maximum ${max} dates allowed`);
        break;
      }
      merged.add(d);
    }
    onChange([...merged].sort());
  };

  const addSingle = () => {
    if (!draft) {
      setError('Choose a date first');
      return;
    }
    addDates([draft]);
  };

  const addNextDays = (count) => {
    setError('');
    const start = draft ? new Date(`${draft}T00:00:00.000Z`) : null;
    const base = start && !Number.isNaN(start.getTime()) ? start : new Date();
    const baseUtc = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate()));
    const out = [];
    for (let i = 0; i < count; i++) {
      const d = new Date(baseUtc.getTime() + i * 86400000);
      out.push(toDayKey(d));
    }
    addDates(out);
  };

  const remove = (d) => onChange(value.filter((x) => x !== d));

  return (
    <div>
      {label && <span className="mb-1 block text-xs font-semibold text-navy">{label}</span>}
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="date"
          value={draft}
          min={minDate}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addSingle();
            }
          }}
          className="rounded-xl border border-navy/15 bg-white px-3 py-2 text-xs outline-none focus:border-saffron"
        />
        <button type="button" onClick={addSingle} className="rounded-lg bg-navy px-3 py-2 text-xs font-semibold text-white hover:bg-saffron">
          Add Date
        </button>
        <button type="button" onClick={() => addNextDays(7)} className="rounded-lg border border-navy/15 bg-white px-2.5 py-2 text-[11px] font-semibold text-navy hover:bg-cream">
          +7 days
        </button>
        <button type="button" onClick={() => addNextDays(30)} className="rounded-lg border border-navy/15 bg-white px-2.5 py-2 text-[11px] font-semibold text-navy hover:bg-cream">
          +30 days
        </button>
      </div>
      {hint && <p className="mt-1 text-[11px] text-navy/55">{hint}</p>}
      {error && <p className="mt-1 text-[11px] font-medium text-red-600">{error}</p>}
      {value.length > 0 && (
        <div className="mt-2 flex max-h-32 flex-wrap gap-1.5 overflow-y-auto rounded-xl bg-cream/70 p-2">
          {[...value].sort().map((d) => (
            <span key={d} className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-medium text-navy shadow-sm">
              {d}
              <button type="button" onClick={() => remove(d)} className="text-navy/50 hover:text-red-600" aria-label={`Remove ${d}`}>
                ×
              </button>
            </span>
          ))}
        </div>
      )}
      {value.length === 0 && <p className="mt-1 text-[11px] text-navy/50">No dates selected yet ({value.length}/{max}).</p>}
    </div>
  );
};
