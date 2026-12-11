// Mesin simulasi fase rencana untuk demo. Semua perpindahan fase terjadi di sini.
import { ceilTick, floorTick, pnlAt, tickSize } from './plan.js';

export const PHASES = {
  order: { label: 'Menunggu terisi', tone: 'muted' },
  waiting: { label: 'Menunggu trigger', tone: 'muted' },
  active: { label: 'Trailing aktif', tone: 'blue' },
  hit: { label: 'Stop tercapai', tone: 'warn' },
  unfilled: { label: 'Stop tercapai, menunggu pembeli', tone: 'warn' },
  done: { label: 'Tereksekusi', tone: 'up' },
  cancelled: { label: 'Dibatalkan', tone: 'muted' },
  failed: { label: 'Rencana tidak aktif', tone: 'down' },
};

export function validPrices(lo, hi) {
  const out = [];
  let p = ceilTick(lo);
  while (p <= hi) { out.push(p); p = ceilTick(p + tickSize(p)); }
  return out;
}

export function initSim(order, result, opts) {
  return {
    orderStatus: opts.marketClosed ? 'Pending' : 'Open',
    filledLots: 0,
    phase: 'order',
    last: order.price,
    high: null,
    stop: null,
    arbLock: false,
    marketClosed: opts.marketClosed,
    exit: null,
    log: [opts.marketClosed
      ? 'Market tutup. Order beli antre dan dikirim saat sesi dibuka.'
      : `Order beli ${order.lots} lot di Rp${order.price} terkirim. Rencana mulai setelah order terisi.`],
  };
}

const add = (s, msg) => ({ ...s, log: [msg, ...s.log].slice(0, 30) });

function finish(s, ctx, price, reason) {
  const shares = s.filledLots * 100;
  const pnl = pnlAt(price, ctx.order.price, shares);
  return add({ ...s, phase: 'done', last: price, exit: { price, reason, pnl } },
    `${reason ? `${reason} ` : ''}Terjual ${s.filledLots} lot di Rp${price}. Hasil setelah fee: ${pnl >= 0 ? '+' : '−'}Rp${Math.abs(pnl).toLocaleString('id-ID')}.`);
}

export function fill(s, ctx, lots) {
  // Terisi sebagian lalu terisi penuh: sisa lot ikut masuk ke rencana.
  if (s.orderStatus === 'Partial Matched' && lots === ctx.order.lots && !['done', 'cancelled'].includes(s.phase)) {
    const rest = lots - s.filledLots;
    return add({ ...s, filledLots: lots, orderStatus: 'Matched' }, `Sisa ${rest} lot terisi. Rencana kini berlaku untuk ${lots} lot.`);
  }
  if (s.phase !== 'order') return s;
  const partial = lots < ctx.order.lots;
  let next = { ...s, filledLots: lots, orderStatus: partial ? 'Partial Matched' : 'Matched', marketClosed: false };
  next = add(next, partial
    ? `Order beli terisi sebagian: ${lots} dari ${ctx.order.lots} lot. Rencana berlaku untuk ${lots} lot yang terisi.`
    : `Order beli terisi ${lots} lot di Rp${ctx.order.price}.`);
  const r = ctx.result;
  if (r.triggerOn) {
    return add({ ...next, phase: 'waiting' }, `Rencana aktif. Menunggu harga menyentuh Rp${r.trigger}.${r.sl !== null ? ` Sebelum itu Stop Loss Rp${r.sl} yang menjaga.` : ''}`);
  }
  if (r.tsStop !== null) {
    return add({ ...next, phase: 'active', high: ctx.order.price, stop: r.tsStop }, `Trailing Stop langsung aktif dengan stop Rp${r.tsStop}.`);
  }
  if (!r.hasPlan) return add({ ...next, phase: 'waiting' }, 'Tidak ada rencana keluar yang terpasang.');
  return add({ ...next, phase: 'waiting' }, 'Rencana aktif dengan Stop Loss dan Take Profit.');
}

export function setPrice(s, ctx, price, { gap = false } = {}) {
  const r = ctx.result;
  let next = { ...s, last: price };
  if (['done', 'cancelled', 'failed', 'order'].includes(s.phase)) return next;
  if (s.marketClosed) return add(next, `Harga indikatif Rp${price}. Market tutup, rencana tidak dievaluasi.`);
  if (s.phase === 'unfilled') return next;

  if (r.tp !== null && price >= r.tp) return finish(next, ctx, r.tp, `Take Profit Rp${r.tp} tercapai.`);

  if (s.phase === 'waiting') {
    if (r.sl !== null && price <= r.sl) return hit(next, ctx, price, r.sl, 'Stop Loss', gap);
    if (r.triggerOn && price >= r.trigger) {
      const stop = floorTick(price * (1 - r.trailPct / 100));
      next = { ...next, phase: 'active', high: price, stop };
      return add(next, gap && price > r.trigger
        ? `Harga membuka di Rp${price}, di atas trigger. Trailing Stop langsung aktif dengan stop Rp${stop}.`
        : `Harga menyentuh Rp${price}. Trailing Stop aktif dengan stop Rp${stop}.`);
    }
    return next;
  }

  if (s.phase === 'active') {
    const high = Math.max(s.high, price);
    const stop = Math.max(s.stop, floorTick(high * (1 - r.trailPct / 100)));
    if (stop > s.stop) next = add(next, `Harga tertinggi Rp${high}. Stop naik ke Rp${stop}.`);
    next = { ...next, high, stop };
    const effective = Math.max(stop, r.sl ?? 0);
    if (price <= effective) return hit(next, ctx, price, effective, effective === stop ? 'Trailing Stop' : 'Stop Loss', gap);
  }
  return next;
}

// Saat sesi berjalan, harga turun melewati level stop, jadi order jual terisi di sekitar level itu.
// Terisi di bawah stop hanya saat gap: harga dibuka langsung di bawah stop.
function hit(s, ctx, price, level, kind, gap = false) {
  let next = add({ ...s, phase: 'hit' }, `${kind} Rp${level} tersentuh. Order jual market dikirim.`);
  if (s.arbLock) {
    return add({ ...next, phase: 'unfilled' }, `Harga di ARB Rp${ctx.stock.arb} tanpa pembeli. Order jual antre dan belum terisi.`);
  }
  const fillPrice = gap ? Math.min(price, level) : level;
  return finish(next, ctx, fillPrice, fillPrice < level ? `Harga dibuka di bawah stop (gap), terisi di harga tersedia.` : '');
}

export function arb(s, ctx) {
  const next = add({ ...s, arbLock: true }, `Harga turun ke ARB Rp${ctx.stock.arb}. Antrean beli kosong.`);
  return setPrice(next, ctx, ctx.stock.arb);
}

export function buyersReturn(s, ctx) {
  if (s.phase !== 'unfilled') return { ...s, arbLock: false };
  return finish({ ...s, arbLock: false }, ctx, ctx.stock.arb, 'Pembeli muncul di ARB.');
}

export function failPlan(s) {
  if (s.phase === 'done') return s;
  return add({ ...s, phase: 'failed' }, s.filledLots > 0
    ? 'Rencana gagal dipasang setelah order terisi. Notifikasi dikirim: posisimu saat ini tidak terlindungi.'
    : 'Rencana gagal dipasang. Notifikasi dikirim: pasang ulang sebelum order terisi.');
}

export function reinstall(s, ctx) {
  if (s.phase !== 'failed') return s;
  // Order belum terisi: rencana kembali menunggu order, tombol order beli tetap bisa dipakai.
  if (s.filledLots === 0) return add({ ...s, phase: 'order' }, 'Rencana dipasang ulang. Menunggu order beli terisi.');
  return add({ ...s, phase: ctx.result.triggerOn ? 'waiting' : 'active', high: s.high ?? ctx.order.price, stop: s.stop ?? ctx.result.tsStop }, 'Rencana dipasang ulang.');
}

export function sellAll(s) {
  if (['done', 'cancelled', 'order'].includes(s.phase)) return s;
  return add({ ...s, phase: 'cancelled' }, 'Posisi dijual manual seluruhnya. Rencana batal.');
}
