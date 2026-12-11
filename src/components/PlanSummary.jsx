import React from 'react';
import { rp, rpSigned } from '../lib/format.js';

// Komponen "ringkasan rencana": baris hanya lahir dari rencana yang valid (aturan 1 di spesifikasi).
export const signedPct = (to, from) => {
  const v = Math.round(((to - from) / from) * 1000) / 10;
  return `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toLocaleString('id-ID')}%`;
};
export const pxText = (v, base) => `${rp(v)} (${signedPct(v, base)})`;

// Baris diurutkan seperti tangga harga: tertinggi di atas.
export function planLines(r, plan, base, opts = {}) {
  const lines = [];
  if (r.tp !== null) {
    lines.push({ key: 'tp', at: r.tp, head: `Naik ke ${pxText(r.tp, base)}`, tail: 'TP tersentuh, jual', amt: r.tpResult });
  }
  if (plan.ts.on && r.tsStop !== null) {
    const trail = opts.showTrail ? ` (trailing ${Number(plan.ts.pct).toLocaleString('id-ID')}%)` : '';
    if (r.triggerOn) {
      lines.push({ key: 'ts', at: r.trigger, head: `Naik ke ${pxText(r.trigger, base)}`, tail: `TS aktif${trail}, stop ${pxText(r.tsStop, base)}`, amt: r.lockedResult, min: true });
    } else {
      lines.push({ key: 'ts', at: base, head: 'Sejak order terisi', tail: `TS aktif${trail}, stop ${pxText(r.tsStop, base)}`, amt: r.lockedResult });
    }
  }
  if (r.sl !== null) {
    lines.push({ key: 'sl', at: r.sl, head: `Turun ke ${pxText(r.sl, base)}`, tail: 'SL tersentuh, jual', amt: r.slResult });
  }
  return lines.sort((a, b) => b.at - a.at);
}

export function PlanRows({ lines }) {
  return lines.map((l) => (
    <div className="s-row" key={l.key}>
      <p><strong className="px">{l.head}</strong> → {l.tail}</p>
      <span className={`amt ${l.amt >= 0 ? 'up' : 'down'}`}>{l.min ? 'min. ' : ''}{rpSigned(l.amt)}</span>
    </div>
  ));
}

export const FEE_NOTE = 'Jumlah termasuk fee, jika terisi di harga tersebut.';

export default function PlanSummary({ result, plan, base }) {
  if (!result.hasPlan) return null;
  if (!result.planValid) {
    return (
      <div className="summary" aria-live="polite">
        <div className="s-head">Rencana belum valid</div>
        {result.errors.filter((e) => !['E5', 'E6'].includes(e.code)).map((e) => (
          <div className="s-row" key={e.code + e.field}><p className="down">{e.text}</p></div>
        ))}
      </div>
    );
  }
  return (
    <div className="summary" aria-live="polite">
      <div className="s-head">Ringkasan rencana</div>
      <PlanRows lines={planLines(result, plan, base)} />
      <div className="s-foot">{FEE_NOTE}</div>
    </div>
  );
}
