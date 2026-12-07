// Satu sumber kebenaran: semua angka, validasi, dan kalimat ringkasan dihitung dari sini.
import { FEES } from '../content.js';

export const SHARES_PER_LOT = 100;

// Fraksi harga (tick) saham IDX.
export function tickSize(price) {
  if (price < 200) return 1;
  if (price < 500) return 2;
  if (price < 2000) return 5;
  if (price < 5000) return 10;
  return 25;
}

// Pembulatan ke bawah ke tick valid (K7: jarak stop tidak pernah lebih ketat dari yang diminta).
export function floorTick(x) {
  let p = Math.floor(x + 1e-9);
  while (p > 1 && p % tickSize(p) !== 0) p -= 1;
  return p;
}

// Pembulatan ke atas ke tick valid (dipakai untuk harga trigger).
export function ceilTick(x) {
  let p = Math.ceil(x - 1e-9);
  while (p % tickSize(p) !== 0) p += 1;
  return p;
}

export function isValidTick(p) {
  return Number.isInteger(p) && p > 0 && p % tickSize(p) === 0;
}

export function stepPrice(p, dir) {
  if (dir > 0) return p + tickSize(p);
  const down = p - tickSize(p - 1);
  return Math.max(1, down);
}

// Fee dibulatkan ke atas per rupiah, seperti yang terlihat di Ajaib (PADI 4,2 -> Rp5).
export const buyFee = (value) => Math.ceil(value * FEES.buy);
export const sellFee = (value) => Math.ceil(value * FEES.sell);

// Hasil bersih jika posisi terjual di harga tertentu.
export function pnlAt(sellPrice, buyPrice, shares) {
  const buyValue = buyPrice * shares;
  const sellValue = sellPrice * shares;
  return sellValue - buyValue - buyFee(buyValue) - sellFee(sellValue);
}

export const pct = (a, b) => ((a - b) / b) * 100;

export function trailingStopFrom(high, trailPct) {
  return floorTick(high * (1 - trailPct / 100));
}

export function computePlan(order, plan, stock, account) {
  const shares = order.lots * SHARES_PER_LOT;
  const value = order.price * shares;
  const fee = buyFee(value);
  const total = value + fee;
  const errors = [];
  const warnings = [];

  // Order beli
  if (order.lots < 1) errors.push({ code: 'E5', field: 'lots', text: 'Jumlah lot minimal 1.' });
  if (!isValidTick(order.price)) {
    errors.push({ code: 'E5', field: 'price', text: `Harga harus kelipatan Rp${tickSize(order.price)}.` });
  } else if (order.price > stock.ara) {
    errors.push({ code: 'E5', field: 'price', text: `Harga di atas ARA (${stock.ara}).` });
  } else if (order.price < stock.arb) {
    errors.push({ code: 'E5', field: 'price', text: `Harga di bawah ARB (${stock.arb}).` });
  }
  const fundsShort = total > account.buyingPower;
  if (fundsShort) {
    errors.push({ code: 'E6', field: 'funds', text: 'Buying Power tidak cukup. Deposit untuk membeli saham ini.' });
  }

  const tp = plan.tp.on ? plan.tp.price : null;
  const sl = plan.sl.on ? plan.sl.price : null;
  const ts = plan.ts.on ? plan.ts : null;

  if (sl !== null && sl >= order.price) errors.push({ code: 'E4', field: 'sl', text: `Stop Loss harus di bawah harga beli Rp${order.price}.` });
  if (tp !== null && tp <= order.price) errors.push({ code: 'E4', field: 'tp', text: `Take Profit harus di atas harga beli Rp${order.price}.` });

  let tsStop = null;
  let trigger = null;
  const triggerAllowed = order.account === 'cash' || order.account === 'reguler';
  const triggerOn = Boolean(ts && ts.triggerOn && triggerAllowed);
  if (ts) {
    if (!(ts.pct > 0 && ts.pct < 100)) {
      errors.push({ code: 'E2', field: 'ts', text: 'Jarak trailing harus antara 0% dan 100%.' });
    }
    if (triggerOn) {
      trigger = ts.trigger;
      if (trigger <= order.price) {
        errors.push({ code: 'E1', field: 'trigger', text: `Harga trigger harus di atas harga beli Rp${order.price}.` });
      }
      tsStop = trailingStopFrom(trigger, ts.pct);
    } else {
      tsStop = trailingStopFrom(order.price, ts.pct);
    }
  }

  const planErrors = errors.filter((e) => !['E5', 'E6'].includes(e.code));
  const planValid = planErrors.length === 0;

  if (planValid && ts) {
    if (triggerOn) {
      if (tp !== null && tp <= trigger) {
        warnings.push({ code: 'W1', field: 'tp', text: `Take Profit Rp${tp} menjual duluan, jadi Trailing Stop tidak akan pernah aktif.`, action: 'Matikan Take Profit', fix: 'tpOff' });
      }
      if (sl === null) {
        warnings.push({ code: 'W2', field: 'sl', text: `Sebelum harga menyentuh Rp${trigger}, posisi ini tidak punya batas rugi.`, action: 'Aktifkan Stop Loss', fix: 'slOn' });
      }
      if (tsStop < order.price) {
        warnings.push({ code: 'W3', field: 'ts', text: `Saat aktif, stop di Rp${tsStop} masih di bawah harga beli. Rencana ini belum mengunci untung.` });
      }
      if (trigger > stock.ara) {
        warnings.push({ code: 'W4', field: 'trigger', text: `Rp${trigger} tidak bisa tercapai hari ini (ARA Rp${stock.ara}). Rencana baru bisa aktif di hari berikutnya.` });
      }
    } else if (sl !== null && tsStop <= sl) {
      warnings.push({ code: 'W5', field: 'ts', text: `Stop awal Trailing Stop Rp${tsStop} tidak di atas Stop Loss Rp${sl}, jadi belum menambah perlindungan.`, action: 'Coba "Aktifkan setelah harga naik"', fix: 'triggerOn' });
    }
  }
  if (planValid && sl !== null && sl <= stock.arb) {
    warnings.push({ code: 'W7', field: 'sl', text: `Stop Loss Rp${sl} berada di batas ARB hari ini. Stop bisa tersentuh tetapi tidak terisi.` });
  }
  if ((order.account === 'daytrade' || order.account === 'margin') && ts && ts.triggerOn) {
    warnings.push({ code: 'W6', field: 'trigger', text: 'Trigger tidak tersedia untuk akun ini: posisi Day Trade dijual otomatis menjelang penutupan, dan Margin bisa kena margin call lebih dulu.' });
  }

  return {
    shares,
    value,
    fee,
    total,
    fundsShort,
    fundsGap: Math.max(0, total - account.buyingPower),
    tp,
    sl,
    tsStop,
    trigger,
    trailPct: ts ? ts.pct : null,
    triggerOn,
    slResult: sl !== null ? pnlAt(sl, order.price, shares) : null,
    tpResult: tp !== null ? pnlAt(tp, order.price, shares) : null,
    lockedResult: tsStop !== null ? pnlAt(tsStop, order.price, shares) : null,
    errors,
    warnings,
    planValid,
    canSubmit: errors.length === 0,
    hasPlan: Boolean(tp !== null || sl !== null || ts),
  };
}
