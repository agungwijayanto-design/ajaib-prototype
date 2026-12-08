import React from 'react';
import { CloseIcon } from '../components/ui.jsx';
import { FEE_NOTE, PlanRows, planLines, pxText } from '../components/PlanSummary.jsx';
import { pnlAt } from '../lib/plan.js';
import { rp, rpSigned } from '../lib/format.js';

// Pola mengikuti "Konfirmasi Trailing Stop" Ajaib, ditambah ringkasan rencana dan risiko.
// Muncul hanya saat Pengaturan Tambahan aktif (K6).
export default function Confirm({ stock, order, plan, result, account, marketClosed, onClose, onSend }) {
  const lines = planLines(result, plan, order.price);
  const gapPrice = result.sl !== null ? result.sl - 20 : null;
  const gapResult = gapPrice !== null ? pnlAt(gapPrice, order.price, result.shares) : null;

  return (
    <div className="scrim" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Konfirmasi Order dan Rencana" onClick={(e) => e.stopPropagation()}>
        <div className="grab" />
        <div className="sh-head">
          <h2>Konfirmasi Order dan Rencana</h2>
          <button type="button" className="icon-btn" aria-label="Tutup" onClick={onClose}><CloseIcon /></button>
        </div>
        <div className="sh-body">
          <div className="confirm-hero">
            <div className="logo">{stock.code.slice(0, 2)}</div>
            <b>{stock.code}</b>
            <span className="muted">{stock.name}</span>
            <div className="big">{rp(result.total)}</div>
            <span className="muted">Beli {order.lots} lot di {rp(order.price)}</span>
          </div>

          <div className="kv-list">
            <div><span>Nilai order</span><span>{rp(result.value)}</span></div>
            <div><span>Fee beli (0,15%)</span><span>{rp(result.fee)}</span></div>
            <div className="strong"><span>Total Beli</span><span>{rp(result.total)}</span></div>
            <div><span>Sisa Buying Power</span><span>{rp(account.buyingPower - result.total)}</span></div>
            <div><span>Periode order beli</span><span>Hari</span></div>
            <div><span>Rencana berlaku</span><span>Sampai posisi ditutup</span></div>
          </div>
          {marketClosed && <div className="notice warn">Market tutup. Order beli antre dan dikirim saat sesi dibuka.</div>}

          <div className="summary">
            <div className="s-head">Ringkasan rencana</div>
            <PlanRows lines={lines} />
            <div className="s-foot">{FEE_NOTE}</div>
          </div>

          <div className="summary risk">
            <div className="s-head">Risiko</div>
            {gapResult !== null && (
              <div className="s-row">
                <p>Harga dibuka langsung di <strong className="px">{pxText(gapPrice, order.price)}</strong>, di bawah SL</p>
                <span className="amt down">{rpSigned(gapResult)}</span>
              </div>
            )}
            <div className="s-row"><p>Jika ARB tanpa pembeli, order jual bisa tidak terisi dan rugi bisa bertambah.</p></div>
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
