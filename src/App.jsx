import React, { useMemo, useState } from 'react';
import { ACCOUNT, DEFAULT_ORDER, DEFAULT_PLAN, STOCK } from './content.js';
import { computePlan } from './lib/plan.js';
import * as S from './lib/sim.js';
import Detail from './screens/Detail.jsx';
import Ticket from './screens/Ticket.jsx';
import PlanSheet from './screens/PlanSheet.jsx';
import Confirm from './screens/Confirm.jsx';
import Status from './screens/Status.jsx';
import SimPanel from './components/SimPanel.jsx';
import { CloseIcon } from './components/ui.jsx';

function Intro({ onStart }) {
  return (
    <div className="screen" style={{ padding: '32px 24px' }}>
      <p className="muted" style={{ fontSize: 13, margin: 0 }}>Prototipe case study · bukan aplikasi resmi Ajaib</p>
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

export default function App() {
  const [screen, setScreen] = useState('intro');
  const [order, setOrder] = useState(DEFAULT_ORDER);
  const [plan, setPlan] = useState(DEFAULT_PLAN);
  const [sheet, setSheet] = useState(null); // 'plan' | 'confirm' | 'sent'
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
    fail: () => act((s) => S.failPlan(s)),
    sellAll: () => act((s) => S.sellAll(s)),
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
            onReinstall={() => act((s) => S.reinstall(s, ctx))} />
        )}
        {sheet === 'plan' && (
          <PlanSheet order={order} plan={plan} stock={stock} account={account}
            onClose={() => setSheet(null)} onSave={(p) => { setPlan(p); setSheet(null); }} />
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
