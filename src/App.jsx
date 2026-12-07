import React, { useMemo, useState } from 'react';
import { ACCOUNT, DEFAULT_ORDER, DEFAULT_PLAN, STOCK } from './content.js';
import { computePlan } from './lib/plan.js';
import Detail from './screens/Detail.jsx';
import Ticket from './screens/Ticket.jsx';
import PlanSheet from './screens/PlanSheet.jsx';

function Intro({ onStart }) {
  return (
    <div className="screen" style={{ padding: '32px 24px' }}>
      <p className="muted" style={{ fontSize: 13, margin: 0 }}>Prototipe case study · bukan aplikasi resmi Ajaib</p>
      <h1 style={{ fontSize: 26, fontWeight: 900, lineHeight: 1.25 }}>Rencana keluar bersyarat, dipasang saat membeli</h1>
      <p style={{ lineHeight: 1.6 }}>
        Trailing Stop di Ajaib langsung aktif dari harga beli. Trader harus memilih antara stop ketat yang kena fluktuasi sesaat,
        atau memantau layar untuk memasangnya belakangan.
      </p>
      <p style={{ lineHeight: 1.6 }}>
        Prototipe ini menambah satu opsi: Trailing Stop baru berjalan setelah harga menyentuh trigger. Sebelum itu, Stop Loss yang menjaga.
        Konsekuensinya ditulis dalam rupiah sebelum order dikirim.
      </p>
      <p className="muted" style={{ fontSize: 13, lineHeight: 1.6 }}>Data saham ABCD fiktif. Fee mengikuti Ajaib: beli 0,15%, jual 0,25%.</p>
      <button type="button" className="btn primary block" style={{ marginTop: 16 }} onClick={onStart}>Mulai</button>
    </div>
  );
}

export default function App() {
  const [screen, setScreen] = useState('intro');
  const [order, setOrder] = useState(DEFAULT_ORDER);
  const [plan, setPlan] = useState(DEFAULT_PLAN);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [toast, setToast] = useState('');
  const account = ACCOUNT;
  const stock = STOCK;

  const result = useMemo(() => computePlan(order, plan, stock, account), [order, plan, stock, account]);

  return (
    <div className="stage">
      <div className="phone">
        {screen === 'intro' && <Intro onStart={() => setScreen('detail')} />}
        {screen === 'detail' && <Detail stock={stock} onBuy={() => setScreen('ticket')} onShowIntro={() => setScreen('intro')} />}
        {screen === 'ticket' && (
          <Ticket
            stock={stock} account={account} order={order} setOrder={setOrder} plan={plan} result={result}
            onBack={() => setScreen('detail')}
            onOpenPlan={() => setSheetOpen(true)}
            onSubmit={() => { setToast('Layar konfirmasi menyusul di versi berikutnya.'); setTimeout(() => setToast(''), 2500); }}
          />
        )}
        {sheetOpen && (
          <PlanSheet order={order} plan={plan} stock={stock} account={account}
            onClose={() => setSheetOpen(false)}
            onSave={(p) => { setPlan(p); setSheetOpen(false); }} />
        )}
        {toast && (
          <div role="status" style={{ position: 'absolute', left: 16, right: 16, bottom: 96, background: '#171f2c', color: '#fff', padding: '12px 14px', borderRadius: 10, fontSize: 14 }}>{toast}</div>
        )}
      </div>
    </div>
  );
}
