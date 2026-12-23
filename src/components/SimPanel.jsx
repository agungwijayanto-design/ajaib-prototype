import React from 'react';
import { FAIL_REASONS, canFillMore, heldLots, validPrices } from '../lib/sim.js';
import { ceilTick, floorTick, tickSize } from '../lib/plan.js';
import { rp } from '../lib/format.js';
import { signedPct } from './PlanSummary.jsx';

// Tombol "setelah trigger tersentuh": dihitung dari harga tertinggi dan stop saat ini.
function afterTrigger(sim, sl, arbPrice) {
  const high = sim.high;
  const stop = Math.max(sim.stop, sl ?? 0);
  let above = floorTick((high + stop) / 2);
  if (above <= stop) above = ceilTick(stop + tickSize(stop));
  return [
    { key: 'above', label: 'Turun, belum kena stop', p: above, gap: false, show: above < high },
    { key: 'stop', label: 'Turun ke stop', p: stop, gap: false, show: true },
    // v2: gap paling dalam dalam satu hari adalah ARB.
    { key: 'gap', label: 'Gap melewati stop', p: Math.max(arbPrice, floorTick(stop * 0.95)), gap: true, show: Math.max(arbPrice, floorTick(stop * 0.95)) < stop },
    { key: 'up', label: 'Naik lagi', p: ceilTick(high * 1.05), gap: false, show: true },
  ].filter((b) => b.show);
}

// Panel simulasi: hanya untuk demo, bukan bagian dari aplikasi.
export default function SimPanel({ stock, screen, sim, order, result, flags, setFlags, actions, onResetPage, onResetAll }) {
  const prices = validPrices(stock.arb, 700); // di atas ARA hari ini = hari berikutnya
  const idx = sim ? Math.max(0, prices.indexOf(sim.last)) : 0;
  const onStatus = screen === 'status' && sim;

  return (
    <aside className="sim" aria-label="Panel simulasi">
      <h3>Panel simulasi</h3>
      <p className="muted">Bukan bagian dari aplikasi. Dipakai untuk menunjukkan setiap kondisi dalam satu menit.</p>

      {['ticket', 'status'].includes(screen) && <div className="sim-group">
        <b>Sebelum order</b>
        <label className="sim-toggle"><input type="checkbox" checked={flags.lowFunds} onChange={(e) => setFlags({ ...flags, lowFunds: e.target.checked })} /> Dana kurang</label>
        <label className="sim-toggle"><input type="checkbox" checked={flags.marketClosed} onChange={(e) => setFlags({ ...flags, marketClosed: e.target.checked })} /> Market tutup</label>
      </div>}

      {onStatus ? (
        <>
          <div className="sim-group">
            <b>Order beli</b>
            <div className="sim-btns">
              <button type="button" disabled={!(sim.phase === 'order' || canFillMore(sim))} onClick={() => actions.fill(order.lots)}>Terisi penuh</button>
              <button type="button" disabled={sim.phase !== 'order'} onClick={() => actions.fill(Math.max(1, Math.floor(order.lots * 0.4)))}>Terisi sebagian (40%)</button>
            </div>
          </div>
          <div className="sim-group">
            <b>Harga terakhir: {rp(sim.last)}</b>
            <span className="muted">Di atas ARA {rp(stock.ara)} berarti hari berikutnya.</span>
            <input type="range" min="0" max={prices.length - 1} value={idx} aria-label="Harga terakhir"
              onChange={(e) => actions.price(prices[Number(e.target.value)])} />
            <div className="sim-btns">
              {[480, 520, 575, 600, 630, 650].map((p) => (
                <button type="button" key={p} onClick={() => actions.price(p)}>{p}</button>
              ))}
            </div>
          </div>
          {sim.phase === 'active' && sim.high !== null && (
            <div className="sim-group">
              <b>Setelah trigger tersentuh</b>
              <span className="muted">Persen dari harga tertinggi {rp(sim.high)}.</span>
              <div className="sim-btns">
                {afterTrigger(sim, result.sl, stock.arb).map((b) => (
                  <button type="button" key={b.key} onClick={() => (b.gap ? actions.gap(b.p) : actions.price(b.p))}>
                    {b.label}: {rp(b.p)} ({signedPct(b.p, sim.high)})
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="sim-group">
            <b>Kondisi pasar</b>
            <div className="sim-btns">
              <button type="button" onClick={() => actions.gap(600)}>Gap naik ke 600</button>
              <button type="button" onClick={() => actions.gap(stock.arb)}>Gap turun ke ARB {stock.arb}</button>
              <button type="button" onClick={actions.arb}>Kena ARB</button>
              <button type="button" disabled={sim.phase !== 'unfilled'} onClick={actions.buyers}>Pembeli muncul</button>
            </div>
          </div>
          <div className="sim-group">
            <b>Kejadian lain</b>
            <div className="sim-btns">
              <button type="button" disabled={!(['waiting', 'active'].includes(sim.phase) && heldLots(sim) > 1)}
                onClick={() => actions.sellPart(Math.floor(heldLots(sim) / 2))}>Jual manual sebagian (50%)</button>
              <button type="button" onClick={actions.sellAll}>Jual manual semua (rencana batal)</button>
            </div>
            <span className="muted">Rencana gagal dibuat, karena:</span>
            <div className="sim-btns">
              {Object.entries(FAIL_REASONS).map(([k, v]) => (
                <button type="button" key={k} disabled={['done', 'cancelled', 'hit', 'unfilled', 'failed'].includes(sim.phase)} onClick={() => actions.fail(k)}>{v.label}</button>
              ))}
            </div>
          </div>
        </>
      ) : (
        <p className="muted">Kirim order dulu untuk mensimulasikan harga dan fase rencana.</p>
      )}
      <div className="sim-reset">
        <button type="button" className="btn outline" disabled={!['ticket', 'status'].includes(screen)} onClick={onResetPage}
          title={screen === 'status' ? 'Harga dan fase kembali ke saat order terkirim; rencana tetap' : 'Isian order dan rencana dikosongkan'}>Ulang halaman ini</button>
        <button type="button" className="btn outline" onClick={onResetAll}>Ulang dari awal</button>
      </div>
      <p className="muted" style={{ marginTop: 6 }}>{screen === 'status' ? 'Ulang halaman ini: harga dan fase kembali ke saat order terkirim, rencana tetap.' : screen === 'ticket' ? 'Ulang halaman ini: isian order dan rencana dikosongkan.' : ''}</p>
    </aside>
  );
}
