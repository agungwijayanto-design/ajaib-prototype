import React from 'react';
import { CloseIcon } from '../components/ui.jsx';
import { FEE_NOTE, PlanRows, planLines, pxText } from '../components/PlanSummary.jsx';
import { pnlAt } from '../lib/plan.js';
import { rp, rpSigned } from '../lib/format.js';

// Pola mengikuti "Konfirmasi Trailing Stop" Ajaib, ditambah ringkasan rencana dan risiko.
// Muncul hanya saat Pengaturan Tambahan aktif (K6).
export default function Confirm({ stock, order, plan, result, account, marketClosed, onClose, onSend }) {
  const lines = planLines(result, plan, order.price, { showTrail: true });
  // v2: skenario terburuk satu hari = harga dibuka langsung di ARB hari itu (bukan selisih tetap dari SL).
  const arbPrice = stock.arb;
  const slBelowArb = result.sl !== null && result.sl <= arbPrice;
  const arbResult = !slBelowArb ? pnlAt(arbPrice, order.price, result.shares) : null;

  return (
    <div className="scrim" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Konfirmasi Order" onClick={(e) => e.stopPropagation()}>
        <div className="grab" />
        <div className="sh-head">
          <h2>Konfirmasi Order</h2>
          <button type="button" className="icon-btn" aria-label="Tutup" onClick={onClose}><CloseIcon /></button>
        </div>
        <div className="sh-body">
          <div className="confirm-hero">
            <div className="logo">{stock.code.slice(0, 2)}</div>
            <b>{stock.code}</b>
            <span className="muted">{stock.name}</span>
            <div className="big">{rp(result.total)}</div>
            <span className="muted">{order.lots} lot</span>
          </div>

          <div className="kv-list compact">
            <div><span>Nilai order</span><span>{rp(result.value)}</span></div>
            <div><span>Fee beli (0,15%)</span><span>{rp(result.fee)}</span></div>
            <div className="strong"><span>Total Beli</span><span>{rp(result.total)}</span></div>
            <div><span>Harga</span><span>{rp(order.price)}</span></div>
            <div><span>Periode</span><span>Order hari ini</span></div>
          </div>
          {marketClosed && <div className="notice warn">Market tutup. Order beli antre dan dikirim saat sesi dibuka.</div>}

          <div className="summary">
            <div className="s-head">Ringkasan rencana</div>
            <PlanRows lines={lines} />
            <div className="s-foot">{FEE_NOTE}</div>
          </div>

          <div className="summary risk">
            <div className="s-head">Risiko</div>
            {arbResult !== null && (
              <div className="s-row">
                <p>{result.sl !== null ? 'Jika harga dibuka langsung di ARB ' : 'Tanpa SL, jika harga turun sampai ARB '}<strong className="px">{pxText(arbPrice, order.price)}</strong>{result.sl !== null ? ', di bawah SL' : ''}</p>
                <span className="amt down">{rpSigned(arbResult)}</span>
              </div>
            )}
            {slBelowArb && (
              <div className="s-row"><p>SL di bawah ARB hari ini ({rp(arbPrice)}), jadi gap satu hari tidak melewatinya. Risiko terbesar: ARB berturut-turut.</p></div>
            )}
            <div className="s-row"><p>Jika ARB tanpa pembeli, order jual bisa tidak terisi dan rugi bisa bertambah.</p></div>
            <div className="s-row"><p>Jika rencana keluar berjalan sebelum order beli terisi penuh, sisa order beli dibatalkan otomatis.</p></div>
          </div>
        </div>
        <div className="sh-foot two">
          <button type="button" className="btn outline" onClick={onClose}>Ubah</button>
          <button type="button" className="btn primary" onClick={onSend}>Kirim Order</button>
        </div>
      </div>
    </div>
  );
}
