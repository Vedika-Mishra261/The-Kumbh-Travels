export const inputCls =
  'w-full rounded-xl border border-navy/15 bg-white px-3 py-2.5 text-xs outline-none focus:border-saffron';

export const todayLocalKey = () => {
  const n = new Date();
  const m = String(n.getMonth() + 1).padStart(2, '0');
  const d = String(n.getDate()).padStart(2, '0');
  return `${n.getFullYear()}-${m}-${d}`;
};

export const dayKeyOf = (d) => {
  if (!d) return '';
  return new Date(d).toISOString().slice(0, 10);
};

export const fmtShortDay = (key) => {
  if (!key) return '';
  const dt = new Date(`${String(key).slice(0, 10)}T00:00:00.000Z`);
  if (Number.isNaN(dt.getTime())) return key;
  return dt.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });
};

export const Field = ({ label, children, className = '', hint = '', required = false }) => (
  <label className={`block ${className}`}>
    {label && (
      <span className="mb-1 block text-xs font-semibold text-navy">
        {label}{required && <span className="text-saffron"> *</span>}
      </span>
    )}
    {children}
    {hint && <span className="mt-1 block text-[11px] leading-snug text-navy/55">{hint}</span>}
  </label>
);

export const TextInput = ({ label, value, onChange, className = '', hint = '', required = false, type = 'text', ...rest }) => (
  <Field label={label} className={className} hint={hint} required={required}>
    <input
      type={type}
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value)}
      className={inputCls}
      required={required}
      {...rest}
    />
  </Field>
);

export const SelectInput = ({ label, value, onChange, options = [], className = '', hint = '', required = false, includeAll = null }) => (
  <Field label={label} className={className} hint={hint} required={required}>
    <select value={value ?? ''} onChange={(e) => onChange(e.target.value)} className={inputCls} required={required}>
      {includeAll && <option value="">{includeAll}</option>}
      {options.map((opt) => {
        const [val, text] = Array.isArray(opt) ? opt : [opt.value, opt.label];
        return (
          <option key={val} value={val}>
            {text}
          </option>
        );
      })}
    </select>
  </Field>
);

export const ToggleCheck = ({ label, checked, onChange, className = '' }) => (
  <label className={`flex items-center gap-2 text-xs text-navy/80 ${className}`}>
    <input type="checkbox" checked={Boolean(checked)} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 accent-saffron" />
    {label}
  </label>
);

export const AlertBanner = ({ msg, err }) => {
  if (!msg && !err) return null;
  return (
    <div className={`mt-4 rounded-xl px-4 py-3 text-xs font-medium whitespace-pre-line ${err ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-800'}`}>
      {err || msg}
    </div>
  );
};

export const KpiCards = ({ items = [] }) => (
  <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
    {items.map((it) => (
      <div key={it.label} className="rounded-2xl bg-white p-4 shadow-soft">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-navy/50">{it.label}</div>
        <div className={`mt-1 font-display text-2xl font-bold ${it.color || 'text-navy'}`}>{it.value}</div>
      </div>
    ))}
  </div>
);

export const FilterBar = ({ children, onSearchSubmit }) => (
  <form
    onSubmit={(e) => {
      e.preventDefault();
      onSearchSubmit?.();
    }}
    className="flex flex-wrap items-end gap-3 rounded-2xl bg-white p-4 shadow-soft"
  >
    {children}
  </form>
);

export const mergeRefOptions = (list, currentRef, labelFn) => {
  const opts = (list || []).filter(Boolean).map((item) => ({ value: String(item._id), label: labelFn(item) }));
  if (currentRef && typeof currentRef === 'object' && currentRef._id) {
    const id = String(currentRef._id);
    if (!opts.some((o) => o.value === id)) {
      opts.unshift({ value: id, label: `${labelFn(currentRef)} (inactive/unlisted)` });
    }
  }
  return opts;
};
