import { useEffect, useRef } from 'react';
import { TM } from '../sim';

/* 최근 10초 정도의 계측값을 그리는 작은 그래프 (캔버스, 10 Hz 로 다시 그림) */
export default function Graph({ id }) {
  const cv = useRef();
  useEffect(() => {
    const draw = () => {
      const c = cv.current; if (!c) return;
      const dpr = window.devicePixelRatio || 1, W = c.clientWidth, H = c.clientHeight;
      if (c.width !== W * dpr) { c.width = W * dpr; c.height = H * dpr; }
      const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
      const defs = TM[id]?.series || [];
      c.style.display = defs.length ? 'block' : 'none';   // 그래프가 없는 실험은 칸을 숨김
      const series = defs.filter(s => s.data.some(Number.isFinite));
      if (!series.length) { g.fillStyle = '#64748b'; g.font = '12px sans-serif'; g.fillText('실험을 시작하면 그래프가 나타납니다', 10, H / 2); return; }
      let lo = Infinity, hi = -Infinity;
      for (const s of series) for (const v of s.data) if (Number.isFinite(v)) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
      if (lo > 0) lo = 0; if (hi < 0) hi = 0;
      if (hi - lo < 1e-6) { hi += 1; lo -= 1; }
      const pad = (hi - lo) * 0.1; hi += pad; lo -= pad;
      const y = (v) => H - 16 - (v - lo) / (hi - lo) * (H - 22);
      g.strokeStyle = '#334155'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, y(0)); g.lineTo(W, y(0)); g.stroke();
      g.fillStyle = '#64748b'; g.font = '10px sans-serif';
      g.fillText(hi.toPrecision(3), 2, 10); g.fillText(lo.toPrecision(3), 2, H - 18);
      series.forEach((s, k) => {
        g.strokeStyle = s.color; g.lineWidth = 1.6; g.beginPath();
        let first = true;
        s.data.forEach((v, i) => {
          if (!Number.isFinite(v)) { first = true; return; }
          const X = W * i / 299;
          if (first) { g.moveTo(X, y(v)); first = false; } else g.lineTo(X, y(v));
        });
        g.stroke();
        g.fillStyle = s.color; g.fillText('■ ' + s.label, 6 + k * (W / 2), H - 4);
      });
    };
    const h = setInterval(draw, 100); draw();
    return () => clearInterval(h);
  }, [id]);
  return <canvas ref={cv} className="graph" />;
}
