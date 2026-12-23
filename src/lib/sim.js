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

// v2: rencana bisa gagal dipasang karena hal di luar rencana. Alasannya selalu ditampilkan.
export const FAIL_REASONS = {
  system: { label: 'Gangguan sistem', text: 'Gangguan koneksi ke sistem order.', next: 'Coba pasang ulang.' },
  locked: { label: 'Lot terkunci order lain', text: 'Lot sedang terkunci order jual lain.', next: 'Batalkan order jual itu, lalu pasang ulang.' },
  suspend: { label: 'Saham disuspensi', text: 'Saham sedang disuspensi bursa.', next: 'Pasang ulang setelah suspensi dicabut.' },
};

export function validPrices(lo, hi) {
  const out = [];
  let p = ceilTick(lo);
  while (p <= hi) { out.push(p); p = ceilTick(p + tickSize(p)); }
  return out;
}

// Lot yang benar-benar dipegang dan dijaga rencana: terisi dikurangi yang sudah dijual manual.
export const heldLots = (s) => s.filledLots - (s.soldLots || 0);

export function initSim(order, result, opts) {
  return {
    orderStatus: opts.marketClosed ? 'Pending' : 'Open',
    filledLots: 0,
    soldLots: 0,
    buyCancelled: 0,
    phase: 'order',
    last: order.price,
    high: null,
    stop: null,
    arbLock: false,
    marketClosed: opts.marketClosed,
    exit: null,
    failReason: null,
    cancelReason: null,
    log: [opts.marketClosed
      ? 'Market tutup. Order beli antre dan dikirim saat sesi dibuka.'
      : `Order beli ${order.lots} lot di Rp${order.price} terkirim. Rencana mulai setelah order terisi.`],
  };
}

const add = (s, msg) => ({ ...s, log: [msg, ...s.log].slice(0, 30) });

// v2: rencana keluar berjalan saat order beli belum terisi penuh, sisa order beli dibatalkan.
function cancelRestOfBuy(s, ctx) {
  const rest = ctx.order.lots - s.filledLots;
  if (rest <= 0 || s.buyCancelled) return s;
  return add({ ...s, orderStatus: 'Withdrawn', buyCancelled: rest },
    `Sisa ${rest} lot order beli dibatalkan otomatis karena rencana keluar sudah berjalan. Notifikasi dikirim.`);
}

function finish(s, ctx, price, reason) {
  const lots = heldLots(s);
  const pnl = pnlAt(price, ctx.order.price, lots * 100);
  const next = add({ ...s, phase: 'done', last: price, exit: { price, reason, pnl, lots } },
    `${reason ? `${reason} ` : ''}Terjual ${lots} lot di Rp${price}. Hasil setelah fee: ${pnl >= 0 ? '+' : '−'}Rp${Math.abs(pnl).toLocaleString('id-ID')}.`);
  return cancelRestOfBuy(next, ctx);
}

export const canFillMore = (s) => !s.buyCancelled && s.orderStatus === 'Partial Matched' && !['done', 'cancelled', 'hit', 'unfilled'].includes(s.phase);

export function fill(s, ctx, lots) {
  // Terisi sebagian lalu terisi penuh: sisa lot ikut masuk ke rencana.
  if (lots === ctx.order.lots && canFillMore(s)) {
    const rest = lots - s.filledLots;
    const next = { ...s, filledLots: lots, orderStatus: 'Matched' };
    return add(next, `Sisa ${rest} lot terisi. Rencana kini berlaku untuk ${heldLots(next)} lot.`);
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
    next = add({ ...next, phase: 'unfilled' }, `Harga di ARB Rp${ctx.stock.arb} tanpa pembeli. Order jual antre dan belum terisi.`);
    return cancelRestOfBuy(next, ctx);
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

export function failPlan(s, reasonKey = 'system') {
  if (['done', 'cancelled', 'hit', 'unfilled'].includes(s.phase)) return s;
  const reason = FAIL_REASONS[reasonKey];
  return add({ ...s, phase: 'failed', failReason: reasonKey }, s.filledLots > 0
    ? `Rencana gagal dipasang: ${reason.text} Notifikasi dikirim: posisimu saat ini tidak terlindungi.`
    : `Rencana gagal dipasang: ${reason.text} Notifikasi dikirim.`);
}

// Pasang rencana (baru atau hasil ubah) ke posisi yang sedang berjalan.
function arm(s, ctx) {
  const r = ctx.result;
  if (heldLots(s) <= 0) return { ...s, phase: 'order', high: null, stop: null };
  if (r.triggerOn) {
    if (s.high !== null || s.last >= r.trigger) {
      const high = Math.max(s.high ?? s.last, s.last);
      return { ...s, phase: 'active', high, stop: floorTick(high * (1 - r.trailPct / 100)) };
    }
    return { ...s, phase: 'waiting', high: null, stop: null };
  }
  if (r.tsStop !== null) {
    const high = Math.max(s.high ?? ctx.order.price, s.last);
    return { ...s, phase: 'active', high, stop: floorTick(high * (1 - r.trailPct / 100)) };
  }
  return { ...s, phase: 'waiting', high: null, stop: null };
}

export function reinstall(s, ctx) {
  if (s.phase !== 'failed') return s;
  // Order belum terisi: rencana kembali menunggu order, tombol order beli tetap bisa dipakai.
  if (s.filledLots === 0) return add({ ...s, phase: 'order', failReason: null }, 'Rencana dipasang ulang. Menunggu order beli terisi.');
  return add({ ...arm({ ...s, failReason: null }, ctx) }, 'Rencana dipasang ulang.');
}

// v2: Ubah Rencana dari Keterangan Order. ctx berisi rencana yang baru.
export function replan(s, ctx) {
  if (['done', 'cancelled', 'hit', 'unfilled', 'failed'].includes(s.phase)) return s;
  if (!ctx.result.hasPlan) return cancelPlan(s);
  if (s.phase === 'order') return add(s, 'Rencana diubah. Berlaku setelah order terisi.');
  const armed = arm(s, ctx);
  const msg = armed.phase === 'active'
    ? `Rencana diubah. Trailing aktif, stop Rp${armed.stop}. Berlaku untuk ${heldLots(s)} lot.`
    : `Rencana diubah. Berlaku untuk ${heldLots(s)} lot.`;
  // Evaluasi langsung di harga terakhir: kalau rencana baru sudah tersentuh, langsung jalan.
  return setPrice(add(armed, msg), ctx, s.last);
}

// v2: Batalkan Rencana. Posisi dan order beli tetap; hanya rencana keluar yang dihapus.
export function cancelPlan(s) {
  if (['done', 'cancelled', 'hit', 'unfilled'].includes(s.phase)) return s;
  return add({ ...s, phase: 'cancelled', cancelReason: 'user', failReason: null },
    s.filledLots > 0 ? 'Rencana dibatalkan. Posisi tetap dipegang tanpa Stop Loss dan Trailing Stop.' : 'Rencana dibatalkan. Order beli tetap berjalan tanpa rencana keluar.');
}

// v2: jual manual sebagian. Rencana menyesuaikan ke sisa lot.
export function sellPart(s, ctx, lots) {
  const held = heldLots(s);
  if (held <= 0 || ['done', 'cancelled', 'hit', 'unfilled'].includes(s.phase)) return s;
  const n = Math.min(lots, held);
  const pnl = pnlAt(s.last, ctx.order.price, n * 100);
  const next = { ...s, soldLots: (s.soldLots || 0) + n };
  const left = heldLots(next);
  const sold = `Jual manual ${n} lot di Rp${s.last} (${pnl >= 0 ? '+' : '−'}Rp${Math.abs(pnl).toLocaleString('id-ID')} setelah fee).`;
  if (left <= 0) return add({ ...next, phase: 'cancelled', cancelReason: 'sold' }, `${sold} Tidak ada lot tersisa, rencana selesai.`);
  return add(next, `${sold} Rencana kini berlaku untuk ${left} lot. Notifikasi dikirim.`);
}

export function sellAll(s) {
  if (['done', 'cancelled', 'order'].includes(s.phase)) return s;
  return add({ ...s, phase: 'cancelled', cancelReason: 'sold', soldLots: s.filledLots }, 'Posisi dijual manual seluruhnya. Rencana batal.');
}
