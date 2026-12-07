import React from 'react';
import { rp, rpSigned } from '../lib/format.js';

// Komponen "ringkasan rencana": kalimat hanya lahir dari rencana yang valid (aturan 1 di spesifikasi).
export function planLines(r, plan) {
  const lines = [];
  if (r.sl !== null) {
    lines.push({
      key: 'sl',
      text: `Jika harga turun ke ${rp(r.sl)}, order jual dikirim untuk membatasi kerugian.`,
      amt: r.slResult,
      note: `jika terisi di ${r.sl}`,
    });
  }
  if (plan.ts.on) {
    if (r.triggerOn) {
      lines.push({
        key: 'ts',
        text: `Jika harga naik ke ${rp(r.trigger)}, Trailing Stop aktif dengan stop ${rp(r.tsStop)}, lalu ikut naik ${r.trailPct}% di bawah harga tertinggi.`,
        amt: r.lockedResult,
        note: `minimal, jika terisi di ${r.tsStop}`,
      });
    } else {
      lines.push({
        key: 'ts',
        text: `Trailing Stop aktif sejak order terisi dengan stop awal ${rp(r.tsStop)}, lalu ikut naik ${r.trailPct}% di bawah harga tertinggi.`,
        amt: r.lockedResult,
        note: `jika terisi di ${r.tsStop}`,
      });
    }
  }
  if (r.tp !== null) {
    lines.push({
      key: 'tp',
      text: `Jika harga naik ke ${rp(r.tp)}, order jual dikirim untuk mengambil untung.`,
      amt: r.tpResult,
      note: `jika terisi di ${r.tp}`,
    });
  }
  return lines;
}

export default function PlanSummary({ result, plan, compact }) {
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
  const lines = planLines(result, plan);
  return (
    <div className="summary" aria-live="polite">
      <div className="s-head">Ringkasan rencana · hasil setelah fee</div>
      {lines.map((l) => (
        <div className="s-row" key={l.key}>
          <p>{l.text}<br /><span className="faint">{l.note}</span></p>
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
