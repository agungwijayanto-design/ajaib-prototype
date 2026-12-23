import React, { useMemo, useState } from 'react';
import { Check, CloseIcon, Notice, Stepper, Switch } from '../components/ui.jsx';
import { ceilTick, computePlan, floorTick, pct, stepPrice } from '../lib/plan.js';
import { pctText, rp, rpSigned } from '../lib/format.js';

const round2 = (n) => Math.round(n * 100) / 100;

export default function PlanSheet({ order, plan, stock, account, onClose, onSave, title = 'Pengaturan Tambahan', note = null, extra = null, guard = null }) {
  const [draft, setDraft] = useState(plan);
  const r = useMemo(() => computePlan(order, draft, stock, account), [order, draft, stock, account]);
  const set = (key, patch) => setDraft((d) => ({ ...d, [key]: { ...d[key], ...patch } }));
  const price = order.price;

  const byField = (f) => r.warnings.filter((w) => w.field === f);
  const errByField = (...fs) => r.errors.filter((e) => fs.includes(e.field) && !['E5', 'E6'].includes(e.code));

  const fix = (code) => {
    if (code === 'slOn') set('sl', { on: true, price: draft.sl.price ?? floorTick(price * 0.94) });
    if (code === 'tpOff') set('tp', { on: false });
    if (code === 'triggerOn') set('ts', { triggerOn: true, trigger: draft.ts.trigger ?? ceilTick(price * 1.1) });
  };
  const notices = (field) => byField(field).map((w) => <Notice key={w.code} item={w} onFix={fix} />);
  const errors = (...fs) => errByField(...fs).map((e) => <Notice key={e.code + e.field} item={e} tone="err" />);

  const tsAllowed = order.account === 'cash' || order.account === 'reguler';
  const guardMsg = guard ? guard(r) : null; // v2: cek tambahan saat rencana diubah setelah order terkirim

  return (
    <div className="scrim" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="grab" />
        <div className="sh-head">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" aria-label="Tutup" onClick={onClose}><CloseIcon /></button>
        </div>

        <div className="sh-body">
          {note && <div className="notice info" style={{ marginTop: 0 }}><span>{note}</span></div>}
          {/* Take Profit */}
          <div className="sec">
            <div className="check-row">
              <Check on={draft.tp.on} onChange={(v) => set('tp', { on: v, price: draft.tp.price ?? ceilTick(price * 1.2) })} label="Take Profit" />
              <span className="name">Take Profit</span>
              <span className="kind">Limit</span>
            </div>
            {draft.tp.on && (
              <>
                <div className="pair">
                  <div>
                    <label>Harga Aktivasi Take Profit (Rp)</label>
                    <Stepper ariaLabel="harga Take Profit" value={draft.tp.price}
                      error={errByField('tp').length > 0}
                      onStep={(d) => set('tp', { price: stepPrice(draft.tp.price, d) })}
                      onCommit={(v) => set('tp', { price: ceilTick(v) })} />
                  </div>
                  <div>
                    <label>Profit Rate %</label>
                    <Stepper ariaLabel="persen Take Profit" decimals={2} value={round2(pct(draft.tp.price, price))}
                      onStep={(d) => set('tp', { price: ceilTick(price * (1 + (round2(pct(draft.tp.price, price)) + d) / 100)) })}
                      onCommit={(v) => set('tp', { price: ceilTick(price * (1 + v / 100)) })} />
                  </div>
                </div>
                {r.tpResult !== null && <p className="est">Estimasi keuntungan <strong>{rpSigned(r.tpResult)}</strong>, termasuk fee.</p>}
                {errors('tp')}
                {notices('tp')}
              </>
            )}
          </div>

          {/* Stop Loss */}
          <div className="sec">
            <div className="check-row">
              <Check on={draft.sl.on} onChange={(v) => set('sl', { on: v, price: draft.sl.price ?? floorTick(price * 0.94) })} label="Stop Loss" />
              <span className="name">Stop Loss</span>
              <span className="kind">Limit</span>
            </div>
            {draft.sl.on && (
              <>
                <div className="pair">
                  <div>
                    <label>Harga Aktivasi Stop Loss (Rp)</label>
                    <Stepper ariaLabel="harga Stop Loss" value={draft.sl.price}
                      error={errByField('sl').length > 0}
                      onStep={(d) => set('sl', { price: stepPrice(draft.sl.price, d) })}
                      onCommit={(v) => set('sl', { price: ceilTick(v) })} />
                  </div>
                  <div>
                    <label>Loss Rate %</label>
                    <Stepper ariaLabel="persen Stop Loss" decimals={2} value={round2(-pct(draft.sl.price, price))}
                      onStep={(d) => set('sl', { price: ceilTick(price * (1 - (round2(-pct(draft.sl.price, price)) + d) / 100)) })}
                      onCommit={(v) => set('sl', { price: ceilTick(price * (1 - v / 100)) })} />
                  </div>
                </div>
                {r.slResult !== null && <p className="est">Estimasi kerugian <strong>{rpSigned(r.slResult)}</strong>, termasuk fee.</p>}
                {errors('sl')}
              </>
            )}
            {notices('sl')}
          </div>

          {/* Trailing Stop */}
          <div className="sec">
            <div className="check-row">
              <Check on={draft.ts.on} onChange={(v) => set('ts', { on: v })} label="Trailing Stop" />
              <span className="name">Trailing Stop<span className="chip-new">Baru</span></span>
            </div>
            {draft.ts.on && (
              <>
                <div className="pair">
                  <div>
                    <label>Harga Stop Awal (Rp)</label>
                    <Stepper readOnly ariaLabel="harga stop awal" value={r.tsStop ?? '-'} display={r.tsStop !== null ? rp(r.tsStop) : '-'} />
                  </div>
                  <div>
                    <label>Persentase %</label>
                    <Stepper ariaLabel="persentase trailing" decimals={2} value={draft.ts.pct}
                      error={errByField('ts').length > 0}
                      onStep={(d) => set('ts', { pct: Math.max(0.5, round2(draft.ts.pct + d * 0.5)) })}
                      onCommit={(v) => set('ts', { pct: v })} />
                  </div>
                </div>
                <p className="est">Jual saat harga turun {Number(draft.ts.pct).toLocaleString('id-ID')}% dari harga tertinggi terakhir.</p>
                {errors('ts')}
                {notices('ts')}

                <div className="switch-row">
                  <div className="txt">
                    <b>Aktifkan setelah harga naik</b>
                    <span>Trailing baru berjalan setelah harga mencapai trigger.</span>
                  </div>
                  <Switch on={draft.ts.triggerOn && tsAllowed} disabled={!tsAllowed}
                    onChange={(v) => set('ts', { triggerOn: v, trigger: draft.ts.trigger ?? ceilTick(price * 1.1) })} label="Aktifkan setelah harga naik" />
                </div>
                {!tsAllowed && notices('trigger')}

                {draft.ts.triggerOn && tsAllowed && (
                  <>
                    <div className="pair">
                      <div>
                        <label>Harga Trigger (Rp)</label>
                        <Stepper ariaLabel="harga trigger" value={draft.ts.trigger}
                          error={errByField('trigger').length > 0}
                          onStep={(d) => set('ts', { trigger: stepPrice(draft.ts.trigger, d) })}
                          onCommit={(v) => set('ts', { trigger: ceilTick(v) })} />
                      </div>
                      <div>
                        <label>Kenaikan dari Harga Beli (%)</label>
                        <Stepper ariaLabel="persen kenaikan trigger" decimals={2} value={round2(pct(draft.ts.trigger, price))}
                          onStep={(d) => set('ts', { trigger: ceilTick(price * (1 + (Math.round(pct(draft.ts.trigger, price)) + d) / 100)) })}
                          onCommit={(v) => set('ts', { trigger: ceilTick(price * (1 + v / 100)) })} />
                      </div>
                    </div>
                    {r.planValid && r.lockedResult !== null && (
                      <p className="est">Saat {rp(r.trigger)} tersentuh: stop {rp(r.tsStop)}, min. <strong>{rpSigned(r.lockedResult)}</strong> jika terisi di {rp(r.tsStop)} (termasuk fee).</p>
                    )}
                    {errors('trigger')}
                    {notices('trigger')}
                  </>
                )}
              </>
            )}
          </div>
          {extra}
        </div>

        <div className="sh-foot">
          {guardMsg && <div className="notice err" style={{ marginTop: 0, marginBottom: 8 }}><span>{guardMsg}</span></div>}
          <button type="button" className="btn primary block" disabled={!r.planValid || !!guardMsg}
            onClick={() => onSave({ ...draft, ts: { ...draft.ts, triggerOn: draft.ts.triggerOn && tsAllowed } })}>
            Simpan
          </button>
        </div>
      </div>
    </div>
  );
}
