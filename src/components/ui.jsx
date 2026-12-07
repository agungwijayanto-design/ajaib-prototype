import React, { useEffect, useState } from 'react';

export const ChevronLeft = () => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
);
export const ChevronDown = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6" /></svg>
);
export const InfoIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><path d="M12 11v6M12 7.5v.5" strokeLinecap="round" /></svg>
);
export const CloseIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
);
export const BoltIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" /></svg>
);
export const CheckMark = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12l5 5 9-10" /></svg>
);

// Stepper -/+ seperti di Ajaib. Nilai bisa diketik; disimpan saat blur atau Enter.
export function Stepper({ value, display, onStep, onCommit, error, readOnly, ariaLabel, decimals = 0 }) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => setDraft(String(value)), [value]);
  if (readOnly) {
    return <div className="stepper readonly" aria-label={ariaLabel}>{display ?? value}</div>;
  }
  const commit = () => {
    const n = Number(String(draft).replace(',', '.').replace(/[^0-9.]/g, ''));
    if (Number.isFinite(n) && n > 0) onCommit(decimals ? Math.round(n * 10 ** decimals) / 10 ** decimals : Math.round(n));
    else setDraft(String(value));
  };
  return (
    <div className={`stepper${error ? ' err' : ''}`}>
      <button type="button" aria-label={`Kurangi ${ariaLabel}`} onClick={() => onStep(-1)}>&minus;</button>
      <input
        aria-label={ariaLabel}
        inputMode="decimal"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      />
      <button type="button" aria-label={`Tambah ${ariaLabel}`} onClick={() => onStep(1)}>+</button>
    </div>
  );
}

export function Switch({ on, onChange, disabled, label }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled}
      className={`switch${on ? ' on' : ''}`} onClick={() => onChange(!on)} />
  );
}

export function Check({ on, onChange, label }) {
  return (
    <button type="button" role="checkbox" aria-checked={on} aria-label={label}
      className={`check${on ? ' on' : ''}`} onClick={() => onChange(!on)}>
      {on && <CheckMark />}
    </button>
  );
}

export function Notice({ item, tone = 'warn', onFix }) {
  return (
    <div className={`notice ${tone}`} role={tone === 'err' ? 'alert' : 'status'}>
      <div>
        {item.text}
        {item.action && onFix && (
          <button type="button" className="act" onClick={() => onFix(item.fix)}>{item.action}</button>
        )}
      </div>
    </div>
  );
}
