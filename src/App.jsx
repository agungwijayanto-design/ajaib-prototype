import React, { useMemo, useState } from 'react';
import { ACCOUNT, DEFAULT_ORDER, DEFAULT_PLAN, STOCK } from './content.js';
import { computePlan } from './lib/plan.js';
import * as S from './lib/sim.js';
import Detail from './screens/Detail.jsx';
import Ticket, { OrderbookPanel } from './screens/Ticket.jsx';
import PlanSheet from './screens/PlanSheet.jsx';
import Confirm from './screens/Confirm.jsx';
import Status from './screens/Status.jsx';
import SimPanel from './components/SimPanel.jsx';
import { CloseIcon } from './components/ui.jsx';
import { rp } from './lib/format.js';

function Intro({ onStart }) {
  return (
    <div className="screen" style={{ padding: '32px 24px' }}>
      <p className="muted" style={{ fontSize: 13, margin: 0 }}>Prototipe case study · bukan aplikasi resmi Ajaib</p>
      <p style={{ margin: '10px 0 0' }}><span className="v2-tag">v2 · dibuat setelah submit</span></p>
      <h1 style={{ fontSize: 26, fontWeight: 900, lineHeight: 1.25 }}>Rencana keluar bersyarat, dipasang saat membeli</h1>
      <p style={{ lineHeight: 1.6 }}>
        Trailing Stop di Ajaib langsung aktif sejak order beli terisi. Trader yang tidak bisa terus memantau layar harus memilih antara stop ketat
        yang kena fluktuasi sesaat, atau kembali ke aplikasi untuk memasangnya belakangan.
      </p>
      <p style={{ lineHeight: 1.6 }}>
        Prototipe ini menggabungkan blok yang sudah ada di Ajaib: Trailing Stop baru berjalan setelah harga mencapai trigger, Stop Loss menjaga
        sebelum itu jika diaktifkan, dan konsekuensinya dijelaskan sebelum order dikirim.
      </p>
      <p className="muted" style={{ fontSize: 13, lineHeight: 1.6 }}>Coba: Beli → Ubah Pengaturan Tambahan → Beli → Kirim Order, lalu gerakkan harga di panel simulasi. Data ABCD fiktif; fee mengikuti Ajaib (beli 0,15%, jual 0,25%).</p>
      <p className="muted" style={{ fontSize: 13, lineHeight: 1.6 }}>Tambahan v2 dari evaluasi: Batalkan dan Ubah Rencana di Keterangan Order, jual manual sebagian, risiko gap memakai ARB harian (7%), sisa order beli dibatalkan saat rencana keluar berjalan, dan alasan saat rencana gagal.</p>
      <button type="button" className="btn primary block" style={{ marginTop: 16 }} onClick={onStart}>Mulai</button>
    </div>
  );
}

function SentSheet({ marketClosed, onSee, onClose }) {
  const [toast, setToast] = useState(false);
  return (
    <div className="scrim" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Order Beli Dikirim" onClick={(e) => e.stopPropagation()}>
        <div className="grab" />
        <div className="sh-head"><span /><button type="button" className="icon-btn" aria-label="Tutup" onClick={onClose}><CloseIcon /></button></div>
        <div className="sh-body" style={{ textAlign: 'center' }}>
          <div className="ok-badge">✓</div>
          <h2 style={{ fontSize: 22, margin: '12px 0 6px' }}>Order Beli Dikirim</h2>
          <p className="muted" style={{ margin: 0 }}>{marketClosed ? 'Market tutup. Order antre dan dikirim saat sesi dibuka; rencana aktif setelah order terisi.' : 'Rencana aktif setelah order terisi. Pantau fasenya di Keterangan Order.'}</p>
        </div>
        <div className="sh-foot">
          <button type="button" className="btn primary block" onClick={onSee}>Lihat Order</button>
          <button type="button" className="btn text block" onClick={() => setToast(true)}>Bagikan ke Feed</button>
          {toast && <p className="muted toast-note" role="status">Bagikan ke Feed tidak tersedia di prototipe.</p>}
        </div>
      </div>
    </div>
  );
}

// v2: konfirmasi sebelum rencana dibatalkan dari Keterangan Order.
function CancelPlanSheet({ sim, onConfirm, onClose }) {
  const held = S.heldLots(sim);
  return (
    <div className="scrim" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Batalkan rencana" onClick={(e) => e.stopPropagation()}>
        <div className="grab" />
        <div className="sh-head"><h2>Batalkan rencana?</h2><button type="button" className="icon-btn" aria-label="Tutup" onClick={onClose}><CloseIcon /></button></div>
        <div className="sh-body">
          <p style={{ margin: 0, lineHeight: 1.5 }}>
            {held > 0
              ? `Stop Loss, Trailing Stop, dan Take Profit untuk ${held} lot akan dihapus. Saham tetap kamu pegang, tanpa perlindungan otomatis.`
              : 'Rencana keluar dihapus. Order beli tetap berjalan; saat terisi, tidak ada Stop Loss atau Trailing Stop yang menjaga.'}
          </p>
        </div>
        <div className="sh-foot two">
          <button type="button" className="btn outline" onClick={onClose}>Kembali</button>
          <button type="button" className="btn primary" onClick={onConfirm}>Batalkan Rencana</button>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [screen, setScreen] = useState('intro');
  const [order, setOrder] = useState(DEFAULT_ORDER);
  const [plan, setPlan] = useState(DEFAULT_PLAN);
  const [sheet, setSheet] = useState(null); // 'plan' | 'confirm' | 'sent' | 'edit' | 'cancelPlan'
  const [flags, setFlags] = useState({ lowFunds: false, marketClosed: false });
  const [sim, setSim] = useState(null);
  const [simOpen, setSimOpen] = useState(false);
  const stock = STOCK;
  const account = useMemo(() => ({ ...ACCOUNT, buyingPower: flags.lowFunds ? 3000000 : ACCOUNT.buyingPower }), [flags.lowFunds]);
  const result = useMemo(() => computePlan(order, plan, stock, account), [order, plan, stock, account]);
  const ctx = { order, result, stock };

  const send = () => {
    setSim(S.initSim(order, result, { marketClosed: flags.marketClosed }));
    setSheet('sent');
  };
  const submit = () => (result.hasPlan ? setSheet('confirm') : send());
  const act = (fn) => setSim((s) => (s ? fn(s) : s));
  const actions = {
    fill: (lots) => act((s) => S.fill(s, ctx, lots)),
    price: (p) => act((s) => S.setPrice(s, ctx, p)),
    gap: (p) => act((s) => S.setPrice({ ...s, marketClosed: false }, ctx, p, { gap: true })),
    arb: () => act((s) => S.arb(s, ctx)),
    buyers: () => act((s) => S.buyersReturn(s, ctx)),
    fail: (reason) => act((s) => S.failPlan(s, reason)),
    sellPart: (lots) => act((s) => S.sellPart(s, ctx, lots)),
    sellAll: () => act((s) => S.sellAll(s)),
  };
  // v2: Ubah Rencana memakai sheet Pengaturan Tambahan yang sama, rencana baru langsung dievaluasi.
  const savePlanEdit = (p) => {
    const nextResult = computePlan(order, p, stock, account);
    setPlan(p);
    setSheet(null);
    act((s) => S.replan(s, { order, result: nextResult, stock }));
  };
  const editGuard = (r) => {
    if (!sim || !['waiting', 'active'].includes(sim.phase)) return null;
    if (r.sl !== null && r.sl >= sim.last) return `Stop Loss harus di bawah harga terakhir ${rp(sim.last)}.`;
    if (r.tp !== null && r.tp <= sim.last) return `Take Profit harus di atas harga terakhir ${rp(sim.last)}.`;
    return null;
  };
  const resetAll = () => {
    setOrder(DEFAULT_ORDER); setPlan(DEFAULT_PLAN); setFlags({ lowFunds: false, marketClosed: false });
    setSim(null); setSheet(null); setSimOpen(false); setScreen('intro');
  };
  const resetPage = () => {
    setSheet(null);
    if (screen === 'ticket') { setOrder(DEFAULT_ORDER); setPlan(DEFAULT_PLAN); }
    if (screen === 'status') setSim(S.initSim(order, result, { marketClosed: flags.marketClosed }));
  };

  const panel = (
    <SimPanel stock={stock} screen={screen} sim={sim} order={order} result={result} flags={flags} setFlags={setFlags} actions={actions} onResetPage={resetPage} onResetAll={resetAll} />
  );

  return (
    <div className="stage">
      <div className="phone">
        {screen === 'intro' && <Intro onStart={() => setScreen('detail')} />}
        {screen === 'detail' && <Detail stock={stock} onBuy={() => setScreen('ticket')} onShowIntro={() => setScreen('intro')} />}
        {screen === 'ticket' && (
          <Ticket stock={stock} account={account} order={order} setOrder={setOrder} plan={plan} result={result}
            onBack={() => setScreen('detail')} onOpenPlan={() => setSheet('plan')} onSubmit={submit} />
        )}
        {screen === 'status' && sim && (
          <Status stock={stock} order={order} result={result} sim={sim} onBack={() => setScreen('ticket')}
            onReinstall={() => act((s) => S.reinstall(s, ctx))}
            onCancelPlan={() => setSheet('cancelPlan')} onEditPlan={() => setSheet('edit')} />
        )}
        {sheet === 'plan' && (
          <PlanSheet order={order} plan={plan} stock={stock} account={account}
            onClose={() => setSheet(null)} onSave={(p) => { setPlan(p); setSheet(null); }} />
        )}
        {sheet === 'edit' && sim && (
          <PlanSheet order={order} plan={plan} stock={stock} account={account} guard={editGuard}
            note={`Mengubah rencana untuk ${S.heldLots(sim) > 0 ? `${S.heldLots(sim)} lot yang kamu pegang` : `${order.lots} lot yang menunggu terisi`}. Harga terakhir ${rp(sim.last)}.`}
            extra={<div className="sec"><h3 className="card-title" style={{ margin: '4px 0 8px' }}>Orderbook</h3><OrderbookPanel stock={{ ...stock, high: Math.max(stock.high, sim.high ?? 0, sim.last), low: Math.min(stock.low, sim.last) }} center={sim.last} /></div>}
            onClose={() => setSheet(null)} onSave={savePlanEdit} />
        )}
        {sheet === 'cancelPlan' && sim && (
          <CancelPlanSheet sim={sim} onClose={() => setSheet(null)}
            onConfirm={() => { act((s) => S.cancelPlan(s)); setSheet(null); }} />
        )}
        {sheet === 'confirm' && (
          <Confirm stock={stock} order={order} plan={plan} result={result} account={account} marketClosed={flags.marketClosed}
            onClose={() => setSheet(null)} onSend={send} />
        )}
        {sheet === 'sent' && (
          <SentSheet marketClosed={flags.marketClosed} onClose={() => { setSheet(null); setScreen('status'); }}
            onSee={() => { setSheet(null); setScreen('status'); }} />
        )}
        <button type="button" className="sim-fab" onClick={() => setSimOpen(true)}>Simulasi</button>
        {simOpen && (
          <div className="scrim sim-mobile" onClick={() => setSimOpen(false)}>
            <div className="sheet" onClick={(e) => e.stopPropagation()}>
              <div className="sh-head"><h2>Simulasi</h2><button type="button" className="icon-btn" aria-label="Tutup" onClick={() => setSimOpen(false)}><CloseIcon /></button></div>
              <div className="sh-body">{panel}</div>
            </div>
          </div>
        )}
      </div>
      <div className="sim-desktop">{panel}</div>
    </div>
  );
}
