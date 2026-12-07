import React from 'react';
import { rp, rpSigned } from '../lib/format.js';

// Komponen "ringkasan rencana": kalimat hanya lahir dari rencana yang valid (aturan 1 di spesifikasi).
const signedPct = (to, from) => {
  const v = Math.round(((to - from) / from) * 1000) / 10;
  return `${v > 0 ? '+' : v < 0 ? '\u2212' : ''}${Math.abs(v).toLocaleString('id-ID')}%`;
};
// Harga ditulis tebal dengan persen terhadap harga beli: Rp470 (−6%).
const Px = ({ v, base }) => <strong className="px">{rp(v)} ({signedPct(v, base)})</strong>;

export function planLines(r, plan, base) {
  const lines = [];
  if (r.sl !== null) {
    lines.push({
      key: 'sl',
      node: <>Jika harga turun ke <Px v={r.sl} base={base} />, order jual dikirim untuk membatasi kerugian.</>,
      amt: r.slResult,
      note: `jika terisi di ${r.sl}`,
    });
  }
  if (plan.ts.on) {
    if (r.triggerOn) {
      lines.push({
        key: 'ts',
        node: <>Jika harga naik ke <Px v={r.trigger} base={base} />, Trailing Stop aktif dengan stop <Px v={r.tsStop} base={base} />, lalu ikut naik {r.trailPct}% di bawah harga tertinggi.</>,
        amt: r.lockedResult,
        note: `minimal, jika terisi di ${r.tsStop}`,
      });
    } else {
      lines.push({
        key: 'ts',
        node: <>Trailing Stop aktif sejak order terisi dengan stop awal <Px v={r.tsStop} base={base} />, lalu ikut naik {r.trailPct}% di bawah harga tertinggi.</>,
        amt: r.lockedResult,
        note: `jika terisi di ${r.tsStop}`,
      });
    }
  }
  if (r.tp !== null) {
    lines.push({
      key: 'tp',
      node: <>Jika harga naik ke <Px v={r.tp} base={base} />, order jual dikirim untuk mengambil untung.</>,
      amt: r.tpResult,
      note: `jika terisi di ${r.tp}`,
    });
  }
  return lines;
}

export default function PlanSummary({ result, plan, base, compact }) {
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
  const lines = planLines(result, plan, base);
  return (
    <div className="summary" aria-live="polite">
      <div className="s-head">Ringkasan rencana · hasil setelah fee</div>
      {lines.map((l) => (
        <div className="s-row" key={l.key}>
          <p>{l.node}<br /><span className="faint">{l.note}</span></p>
          <span className={`amt ${l.amt >= 0 ? 'up' : 'down'}`}>{rpSigned(l.amt)}</span>
        </div>
      ))}
      {!compact && (
        <div className="s-row">
          <p className="muted">Gap atau ARB bisa membuat order jual terisi lebih rendah, atau tidak terisi sama sekali.</p>
        </div>
      )}
    </div>
  );
}
