import { useRef } from 'react';

/* 리퀴드 글래스 판
   층 구조: 굴절(배경을 SVG 변위 필터로 일렁이게) → 색조 → 빛 반사 테두리 → 내용
   마우스를 따라 반사광이 움직이고, tilt 를 주면 살짝 기울어져 입체감이 생긴다. */
export default function Glass({ as: Tag = 'div', className = '', tone = 'light', tilt = 0, children, style, ...rest }) {
  const ref = useRef();
  const onMove = (e) => {
    const el = ref.current; if (!el) return;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    el.style.setProperty('--mx', `${x * 100}%`); el.style.setProperty('--my', `${y * 100}%`);
    if (tilt) { el.style.setProperty('--rx', `${(0.5 - y) * tilt}deg`); el.style.setProperty('--ry', `${(x - 0.5) * tilt}deg`); }
  };
  const onLeave = () => { const el = ref.current; if (!el) return; el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); };
  return (
    <Tag ref={ref} className={`glass ${tone} ${tilt ? 'tilt' : ''} ${className}`} style={style} onPointerMove={onMove} onPointerLeave={onLeave} {...rest}>
      <span className="g-refract" aria-hidden />
      <span className="g-tint" aria-hidden />
      <span className="g-shine" aria-hidden />
      <span className="g-body">{children}</span>
    </Tag>
  );
}

/* 굴절 왜곡용 SVG 필터 (index 에 한 번만 넣음) */
export function GlassFilter() {
  return (
    <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden>
      <filter id="lg-distort" x="0%" y="0%" width="100%" height="100%" filterUnits="objectBoundingBox">
        <feTurbulence type="fractalNoise" baseFrequency="0.008 0.012" numOctaves="2" seed="7" result="noise" />
        <feGaussianBlur in="noise" stdDeviation="2.5" result="soft" />
        <feDisplacementMap in="SourceGraphic" in2="soft" scale="34" xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  );
}
