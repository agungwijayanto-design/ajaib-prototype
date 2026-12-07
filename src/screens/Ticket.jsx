import React, { useState } from 'react';
import { BoltIcon, ChevronDown, ChevronLeft, InfoIcon, Notice, Stepper } from '../components/ui.jsx';
import PlanSummary from '../components/PlanSummary.jsx';
import { ACCOUNTS, ORDERBOOK } from '../content.js';
import { pct, stepPrice } from '../lib/plan.js';
import { num, pctText, rp } from '../lib/format.js';

function ChangeText({ stock }) {
  const d = stock.last - stock.prev;
  const p = pct(stock.last, stock.prev);
  const cls = d > 0 ? 'up' : d < 0 ? 'down' : 'muted';
  return <span className={cls}>{stock.last} ({d > 0 ? '+' : ''}{pctText(p)})</span>;
}

export function OrderbookPanel({ stock }) {
  const rows = ORDERBOOK.bids.map((b, i) => ({ b, a: ORDERBOOK.asks[i] }));
  return (
    <>
      <div className="stats">
        <div><span>Open</span><span>{stock.open}</span></div>
        <div><span>Prev</span><span>{stock.prev}</span></div>
        <div><span>Lot</span><span>{stock.lotVolume}</span></div>
        <div><span>High</span><span className="up">{stock.high}</span></div>
        <div><span>ARA</span><span>{stock.ara}</span></div>
        <div><span>Val</span><span>{stock.value}</span></div>
        <div><span>Low</span><span className="down">{stock.low}</span></div>
        <div><span>ARB</span><span>{stock.arb}</span></div>
        <div><span>Avg</span><span>{stock.last}</span></div>
      </div>
      <div className="ob">
        <div className="ob-head"><span>Freq</span><span>Lot</span><span className="r">Bid</span><span style={{ paddingLeft: 8 }}>Ask</span><span className="r">Lot</span><span className="r">Freq</span></div>
        {rows.map(({ b, a }) => (
          <div className="ob-row" key={b.price}>
            <span className="faint">{b.freq}</span><span>{num(b.lot)}</span><span className="bid">{b.price}</span>
            <span className="ask">{a.price}</span><span className="r">{num(a.lot)}</span><span className="r faint">{a.freq}</span>
          </div>
        ))}
      </div>
    </>
  );
}

function PlanCards({ result, plan }) {
  return (
    <>
      {plan.tp.on && (
        <div className="plan-item">
          <div className="h"><b>Take Profit</b><span className="tag">Limit</span></div>
          <div className="kv"><span>Harga Aktivasi: <strong>{rp(plan.tp.price)}</strong></span></div>
        </div>
      )}
      {plan.sl.on && (
        <div className="plan-item">
          <div className="h"><b>Stop Loss</b><span className="tag">Limit</span></div>
          <div className="kv"><span>Harga Aktivasi: <strong>{rp(plan.sl.price)}</strong></span></div>
        </div>
      )}
      {plan.ts.on && (
        <div className="plan-item">
          <div className="h">
            <b>Trailing Stop</b>
            {result.triggerOn && <span className="tag new">Aktif setelah {rp(plan.ts.trigger)}</span>}
          </div>
          <div className="kv">
            <span>Harga Stop Awal: <strong>{result.tsStop !== null ? rp(result.tsStop) : '-'}</strong></span>
            <span>Persentase: <strong>{pctText(plan.ts.pct)}</strong></span>
          </div>
        </div>
      )}
    </>
  );
}

export default function Ticket({ stock, account, order, setOrder, plan, result, onBack, onOpenPlan, onSubmit }) {
  const [tab, setTab] = useState('orderbook');
  const priceErr = result.errors.find((e) => e.field === 'price');
  const lotErr = result.errors.find((e) => e.field === 'lots');
  const fundsErr = result.errors.find((e) => e.field === 'funds');
  const accountWarn = result.warnings.find((w) => w.code === 'W6');

  return (
    <>
      <div className="screen">
        <div className="topbar">
          <button type="button" className="back" aria-label="Kembali" onClick={onBack}><ChevronLeft /></button>
          <div className="title">
            <div className="code">{stock.code}</div>
            <div className="sub"><ChangeText stock={stock} /></div>
          </div>
          <span className="icon-btn" aria-hidden="true"><InfoIcon /></span>
        </div>

        <div className="seg-row">
          <div className="seg"><button type="button" className="on">Beli</button><button type="button">Jual</button></div>
          <button type="button" className="fast"><BoltIcon /> Fast</button>
        </div>

        <div className="card">
          <div className="row">
            <span className="label">Akun</span>
            <div className="chips">
              {ACCOUNTS.map((a) => (
                <button type="button" key={a.id} className={`chip${order.account === a.id ? ' on' : ''}`}
                  onClick={() => setOrder({ ...order, account: a.id })}>
                  {a.label}<br /><span className={`badge ${a.tone}`}>{a.badge}</span>
                </button>
              ))}
            </div>
          </div>
          {accountWarn && <Notice item={accountWarn} />}

          <div className="row">
            <span className="label">Tipe Order</span>
            <div className="select">Limit Order <ChevronDown /></div>
          </div>

          <div className="row">
            <span className="label">Harga</span>
            <div className="field-col">
              <Stepper ariaLabel="harga" value={order.price} error={Boolean(priceErr)}
                onStep={(d) => setOrder({ ...order, price: stepPrice(order.price, d) })}
                onCommit={(v) => setOrder({ ...order, price: v })} />
              {priceErr && <div className="field-msg err">{priceErr.text}</div>}
            </div>
          </div>

          <div className="row">
            <span className="label">Lot</span>
            <div className="field-col">
              <Stepper ariaLabel="lot" value={order.lots} error={Boolean(lotErr)}
                onStep={(d) => setOrder({ ...order, lots: Math.max(1, order.lots + d) })}
                onCommit={(v) => setOrder({ ...order, lots: v })} />
              {lotErr && <div className="field-msg err">{lotErr.text}</div>}
            </div>
          </div>

          <div className="row">
            <span className="label">Periode</span>
            <div className="select">Hari <ChevronDown /></div>
          </div>

          <div className="total"><span>Total Beli (Plus Fee)</span><span className="v">{rp(result.total)}</span></div>
          <div className="slider" aria-hidden="true" />
          <div className="funds"><span>Cash</span><span>{rp(account.buyingPower)}</span></div>
          {fundsErr && (
            <div className="error-line">
              <p>{fundsErr.text} Kurang {rp(result.fundsGap)}.</p>
              <button type="button" className="btn primary">Deposit</button>
            </div>
          )}

          <div className="divider" />
          <div className="settings-head">
            <div className="t">
              <b>Pengaturan Tambahan</b>
              <p>Take Profit, Stop Loss, Trailing Stop</p>
            </div>
            <button type="button" className="btn outline" onClick={onOpenPlan}>{result.hasPlan ? 'Ubah' : 'Tambah'}</button>
          </div>
          <PlanCards result={result} plan={plan} />
          <PlanSummary result={result} plan={plan} base={order.price} compact />
        </div>

        <div className="tabs" role="tablist">
          {[['orderbook', 'Orderbook'], ['open', 'Open Order (0)'], ['running', 'Running Trade']].map(([id, label]) => (
            <button type="button" role="tab" aria-selected={tab === id} key={id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{label}</button>
          ))}
        </div>
        {tab === 'orderbook' && <OrderbookPanel stock={stock} />}
        {tab !== 'orderbook' && <p className="muted" style={{ padding: 16, fontSize: 13 }}>Belum ada data.</p>}
      </div>

      <div className="bottom">
        <button type="button" className="btn primary block" disabled={!result.canSubmit} onClick={onSubmit}>Beli</button>
      </div>
    </>
  );
}
