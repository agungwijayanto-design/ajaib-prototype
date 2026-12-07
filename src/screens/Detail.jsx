import React from 'react';
import { ChevronLeft } from '../components/ui.jsx';
import { OrderbookPanel } from './Ticket.jsx';

// Grafik statis sederhana (data ilustrasi).
const POINTS = [488, 492, 485, 490, 497, 494, 501, 498, 505, 503, 499, 507, 510, 504, 500];

function MiniChart() {
  const w = 358, h = 160, min = 480, max = 515;
  const x = (i) => (i / (POINTS.length - 1)) * (w - 40);
  const y = (v) => h - ((v - min) / (max - min)) * h;
  const d = POINTS.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${w} ${h + 10}`} width="100%" role="img" aria-label="Grafik harga ABCD hari ini (ilustrasi)">
      {[485, 495, 505].map((g) => (
        <g key={g}>
          <line x1="0" x2={w - 40} y1={y(g)} y2={y(g)} stroke="#e3e8ea" />
          <text x={w - 34} y={y(g) + 4} fontSize="11" fill="#445b70">{g}</text>
        </g>
      ))}
      <path d={d} fill="none" stroke="#2f9d5b" strokeWidth="2" />
    </svg>
  );
}

export default function Detail({ stock, onBuy, onShowIntro }) {
  return (
    <>
      <div className="screen">
        <div className="topbar">
          <button type="button" className="back" aria-label="Kembali ke pengantar" onClick={onShowIntro}><ChevronLeft /></button>
          <div className="title">
            <div className="code" style={{ fontWeight: 900 }}>{stock.code}</div>
            <div className="sub">{stock.name}</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontWeight: 900, fontSize: 18 }}>{stock.last}</div>
            <div className="sub">0 (0%)</div>
          </div>
        </div>
        <div style={{ padding: '8px 16px' }}><MiniChart /></div>
        <div className="tabs"><button type="button" className="on">Orderbook</button><button type="button">Trade Activity</button><button type="button">Informasi Broker</button></div>
        <OrderbookPanel stock={stock} />
      </div>
      <div className="bottom">
        <button type="button" className="btn primary block" onClick={onBuy}>Beli</button>
      </div>
    </>
  );
}
