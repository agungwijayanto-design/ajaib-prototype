// Semua angka contoh dan teks ada di file ini, supaya revisi kecil tidak menyentuh logika.

export const STOCK = {
  code: 'ABCD',
  name: 'Saham Contoh Tbk (fiktif)',
  last: 500,
  prev: 500,
  open: 500,
  high: 510,
  low: 495,
  // v2: mengikuti aturan BEI 19 Okt–31 Des 2026. ARA 25% (Rp200–Rp5.000), ARB asimetris 7%.
  // 500 × 93% = 465, dibulatkan ke atas ke fraksi Rp2 (harga di bawah Rp500) menjadi 466.
  // Mulai 1 Jan 2027 ARB kembali simetris dengan ARA; di produk angka ini diambil dari data bursa harian.
  ara: 625,
  arb: 466,
  lotVolume: '12,4K',
  value: '6,2M',
};

export const ACCOUNT = {
  buyingPower: 10000000,
};

export const ORDERBOOK = {
  bids: [
    { price: 500, lot: 1840, freq: 61 },
    { price: 495, lot: 2210, freq: 48 },
    { price: 490, lot: 3175, freq: 72 },
    { price: 485, lot: 1290, freq: 33 },
    { price: 480, lot: 4020, freq: 95 },
  ],
  asks: [
    { price: 505, lot: 960, freq: 27 },
    { price: 510, lot: 1510, freq: 39 },
    { price: 515, lot: 2380, freq: 44 },
    { price: 520, lot: 3120, freq: 58 },
    { price: 525, lot: 1770, freq: 30 },
  ],
};

// Nilai awal ticket (data contoh di dokumen spesifikasi).
export const DEFAULT_ORDER = {
  account: 'cash',
  price: 500,
  lots: 100,
};

// Semua opsi mati: trader yang menentukan sendiri (tanpa preset). Nilai hanya isian awal saat dicentang.
export const DEFAULT_PLAN = {
  tp: { on: false, price: null },
  sl: { on: false, price: null },
  ts: { on: false, pct: 3, triggerOn: false, trigger: null },
};

export const ACCOUNTS = [
  { id: 'cash', label: 'Cash', badge: 'Rp', tone: 'cash' },
  { id: 'reguler', label: 'Reguler', badge: '4x', tone: 'reguler' },
  { id: 'daytrade', label: 'Day Trade', badge: '6x', tone: 'daytrade' },
  { id: 'margin', label: 'Margin', badge: '2.85x', tone: 'margin' },
];

export const FEES = { buy: 0.0015, sell: 0.0025 };
