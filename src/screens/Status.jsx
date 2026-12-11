import React from 'react';
import { ChevronLeft } from '../components/ui.jsx';
import { PHASES } from '../lib/sim.js';
import { pnlAt } from '../lib/plan.js';
import { rp, rpSigned } from '../lib/format.js';

const ORDER_STEPS = ['order', 'waiting', 'active', 'hit', 'done'];

function Phases({ phase, marketClosed }) {
  const idx = ORDER_STEPS.indexOf(phase === 'unfilled' ? 'hit' : phase);
  const labels = { order: marketClosed ? 'Order antre' : 'Tunggu terisi', waiting: 'Tunggu trigger', active: 'Aktif', hit: 'Stop tercapai', done: 'Tereksekusi' };
  return (
    <ol className="phases" aria-label="Fase rencana">
      {ORDER_STEPS.map((p, i) => (
        <li key={p} className={i < idx ? 'past' : i === idx ? 'now' : ''} aria-current={i === idx ? 'step' : undefined}>
          <span className="dot" />{labels[p]}
        </li>
      ))}
    </ol>
  );
}

// Struktur mengikuti "Keterangan Order" Ajaib, ditambah Harga Trigger dan fase rencana.
export default function Status({ stock, order, result, sim, onBack, onReinstall }) {
  const ph = PHASES[sim.phase];
  const shares = sim.filledLots * 100;
  const effectiveStop = sim.stop !== null ? Math.max(sim.stop, result.sl ?? 0) : result.sl;
  const locked = sim.phase === 'active' && effectiveStop !== null && shares > 0 ? pnlAt(effectiveStop, order.price, shares) : null;
  const floating = ['waiting', 'active'].includes(sim.phase) && shares > 0 ? pnlAt(sim.last, order.price, shares) : null;
  const toTrigger = sim.phase === 'waiting' && result.triggerOn ? result.trigger - sim.last : null;

  return (
    <div className="screen">
      <div className="topbar">
        <button type="button" className="back" aria-label="Kembali ke ticket" onClick={onBack}><ChevronLeft /></button>
        <div className="title"><div className="code" style={{ fontWeight: 900 }}>Keterangan Order</div></div>
      </div>

      <div className="card">
        <div className="st-head">
          <span><b className="blue">Beli {stock.code}</b> <span className="tag">Rencana</span></span>
          <span className={`pill ${ph.tone}`}>{sim.phase === 'order' && sim.marketClosed ? 'Order antre' : ph.label}</span>
        </div>
        <p className="muted" style={{ margin: '4px 0 0', fontSize: 13 }}>Harga terakhir {rp(sim.last)}</p>
        <Phases phase={sim.phase} marketClosed={sim.marketClosed} />

        {sim.phase === 'waiting' && toTrigger !== null && (
          <div className="notice info"><span>Kurang {rp(Math.max(0, toTrigger))} ({(Math.max(0, toTrigger) / sim.last * 100).toLocaleString('id-ID', { maximumFractionDigits: 1 })}%) ke trigger {rp(result.trigger)}. {result.sl !== null ? `SL ${rp(result.sl)} menjaga.` : 'Belum ada SL.'}</span></div>
        )}
        {sim.phase === 'active' && locked !== null && (
          <div className="notice info"><span>Stop saat ini {rp(effectiveStop)}, min. <b>{rpSigned(locked)}</b> jika terisi di {rp(effectiveStop)}, termasuk fee.</span></div>
        )}
        {sim.phase === 'unfilled' && (
          <div className="notice warn"><span>Stop sudah tersentuh, tetapi harga di ARB {rp(stock.arb)} tanpa pembeli. Order jual tetap antre sampai sesi berakhir, lalu dikirim ulang di sesi berikutnya.</span></div>
        )}
        {sim.phase === 'done' && sim.exit && (
          <div className={`notice ${sim.exit.pnl >= 0 ? 'ok' : 'err'}`}><span>Terjual {sim.filledLots} lot di {rp(sim.exit.price)}. Hasil setelah fee <b>{rpSigned(sim.exit.pnl)}</b>.</span></div>
        )}
        {sim.phase === 'failed' && (
          <div className="notice err"><span>Rencana gagal dipasang. {sim.filledLots > 0 ? 'Posisimu saat ini tidak terlindungi.' : 'Pasang ulang sebelum order terisi.'}
            <button type="button" className="act" onClick={onReinstall}>Pasang ulang</button></span>
          </div>
        )}
        {sim.phase === 'cancelled' && <div className="notice warn"><span>Rencana batal karena posisi sudah dijual manual.</span></div>}
      </div>

      <div className="card">
        <h3 className="card-title">Trailing Stop</h3>
        <div className="kv-list">
          <div><span>Harga Trigger</span><span>{result.triggerOn ? rp(result.trigger) : '-'}</span></div>
          <div><span>Persentase Trailing</span><span>{result.trailPct !== null ? `${result.trailPct}%` : '-'}</span></div>
          <div><span>Harga Stop Awal (saat aktif)</span><span>{result.tsStop !== null ? rp(result.tsStop) : '-'}</span></div>
          <div><span>Harga Tertinggi</span><span>{sim.high !== null ? rp(sim.high) : '-'}</span></div>
          <div className="strong"><span>Harga Stop Saat Ini</span><span>{sim.stop !== null ? rp(sim.stop) : '-'}</span></div>
          {floating !== null && (
            <div><span>Untung belum terealisasi (termasuk fee)</span><span className={floating >= 0 ? 'up' : 'down'}>{rpSigned(floating)}</span></div>
          )}
          <div><span>Stop Loss</span><span>{result.sl !== null ? rp(result.sl) : '-'}</span></div>
          <div><span>Take Profit</span><span>{result.tp !== null ? rp(result.tp) : '-'}</span></div>
        </div>
      </div>

      <div className="card">
        <h3 className="card-title">Order Beli</h3>
        <div className="kv-list">
          <div><span>Status</span><span>{sim.orderStatus}</span></div>
          <div><span>Harga</span><span>{rp(order.price)}</span></div>
          <div><span>Lot terisi</span><span>{sim.filledLots} / {order.lots}</span></div>
          <div><span>Total Beli (Plus Fee)</span><span>{rp(result.total)}</span></div>
        </div>
      </div>

      <div className="card">
        <h3 className="card-title">Riwayat</h3>
        <ul className="log">{sim.log.map((l, i) => <li key={i}>{l}</li>)}</ul>
      </div>
    </div>
  );
}
