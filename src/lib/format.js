const nf = new Intl.NumberFormat('id-ID');

export const num = (n) => nf.format(n);

export const rp = (n) => `Rp${nf.format(Math.abs(Math.round(n)))}`;

// Rupiah bertanda: +Rp578.500 / −Rp319.250
export const rpSigned = (n) => `${n >= 0 ? '+' : '−'}${rp(n)}`;

export const pctText = (n, digits = 2) =>
  `${n.toLocaleString('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: digits })}%`;
