import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { Station, Tag, TABLE_TOP } from '../common';
import { FatLine as Line } from '../common';
import { useParams, setValues, fmt } from '../sim';

const ID = 'lens';
const AY = TABLE_TOP + 0.42;   // 광축 높이
const HO = 0.16;               // 물체 높이
const XMAX = 1.5, YLIM = 0.4;
const P = (x, y) => [x, AY + y, 0];

// 직선을 x 범위·높이 범위 안에서 자름
function seg(x0, y0, x1, y1) {
  const dx = x1 - x0, dy = y1 - y0;
  let t1 = 1;
  if (Math.abs(y0 + dy * t1) > YLIM && dy !== 0) t1 = Math.min(t1, ((dy > 0 ? YLIM : -YLIM) - y0) / dy);
  return [P(x0, y0), P(x0 + dx * t1, y0 + dy * t1)];
}

function Arrow({ x, h, color, ghost }) {
  if (Math.abs(h) < 1e-3) return null;
  const up = h > 0, L = Math.abs(h);
  return (
    <group position={[x, AY, 0]} rotation={[0, 0, up ? 0 : Math.PI]}>
      <mesh position={[0, (L - 0.05) / 2, 0]}><cylinderGeometry args={[0.012, 0.012, Math.max(0.01, L - 0.05), 10]} /><meshStandardMaterial color={color} transparent={ghost} opacity={ghost ? 0.45 : 1} /></mesh>
      <mesh position={[0, L - 0.025, 0]}><coneGeometry args={[0.035, 0.06, 16]} /><meshStandardMaterial color={color} transparent={ghost} opacity={ghost ? 0.45 : 1} /></mesh>
    </group>
  );
}

export default function Lens() {
  const [p] = useParams(ID);
  const f = p.type === 'convex' ? p.f : -p.f, a = p.a;
  const inv = 1 / f - 1 / a;
  const b = Math.abs(inv) < 1e-6 ? Infinity : 1 / inv;   // 상 거리 (+ 실상, − 허상)
  const m = -b / a, hi = m * HO;
  const real = b > 0 && Number.isFinite(b);

  // 렌즈 모양 (회전체)
  const geo = useMemo(() => {
    const Rl = 0.3, pts = [], t = (r) => (p.type === 'convex' ? 0.012 + 0.05 * (1 - (r / Rl) ** 2) : 0.012 + 0.045 * (r / Rl) ** 2);
    for (let i = 0; i <= 24; i++) { const r = Rl * i / 24; pts.push(new THREE.Vector2(r, -t(r))); }
    for (let i = 24; i >= 0; i--) { const r = Rl * i / 24; pts.push(new THREE.Vector2(r, t(r))); }
    const g = new THREE.LatheGeometry(pts, 64); g.rotateZ(Math.PI / 2); return g;
  }, [p.type]);

  // 주요 광선 3개 (물체 끝 Q = (−a, HO) 에서 출발)
  const rays = useMemo(() => {
    const out = [], back = [];
    const qx = -a, qy = HO;
    // 1) 광축에 나란히 → 렌즈 뒤 초점(f, 0)을 지남 (오목: 앞 초점에서 나온 것처럼 퍼짐)
    out.push([...seg(qx, qy, 0, qy)], seg(0, qy, XMAX, qy + (0 - qy) / f * XMAX));
    // 2) 렌즈 중심을 지나 그대로 직진
    out.push(seg(qx, qy, XMAX, qy + (0 - qy) / (0 - qx) * (XMAX - qx)));
    // 3) 앞 초점(−f, 0) 쪽으로 향함 → 렌즈 뒤에서 광축에 나란히
    const s3 = (0 - qy) / (-f - qx), y3 = qy + s3 * (0 - qx);
    if (Math.abs(y3) < YLIM) { out.push(seg(qx, qy, 0, y3), seg(0, y3, XMAX, y3)); }
    // 허상: 나간 광선을 뒤로 연장 (점선)
    if (!real && Number.isFinite(b) && b > -XMAX) {
      back.push(seg(0, qy, b, hi), seg(0, 0, b, hi));
      if (Math.abs(y3) < YLIM) back.push(seg(0, y3, b, hi));
    }
    return { out, back };
  }, [a, f, b, hi, real]);

  useEffect(() => {
    const kind = !Number.isFinite(b) ? '상이 생기지 않음 (물체가 초점에 있음)'
      : `${real ? '실상' : '허상'} · ${m < 0 ? '거꾸로 선 상' : '바로 선 상'} · ${Math.abs(m) > 1 ? '확대' : '축소'}`;
    setValues(ID, {
      '렌즈': p.type === 'convex' ? '볼록 (f > 0)' : '오목 (f < 0)',
      '물체 거리 a': fmt(a) + ' m',
      '상 거리 b': Number.isFinite(b) ? fmt(b) + ' m' + (b < 0 ? ' (렌즈 앞)' : '') : '∞',
      '1/a + 1/b  vs  1/f': Number.isFinite(b) ? `${fmt(1 / a + 1 / b, 3)}  vs  ${fmt(1 / f, 3)}` : '—',
      '배율 m = −b/a': Number.isFinite(b) ? fmt(m, 2) : '∞',
      '상의 종류': kind,
    }, p.type === 'convex' ? '물체를 2f 밖 → 2f → f 와 2f 사이 → f 안으로 옮기며 상의 크기와 방향 변화를 관찰해 보세요.' : '오목 렌즈는 물체 위치와 상관없이 바로 선 축소 허상이 생깁니다.');
  }, [a, b, f, m, real, p.type]);

  const marks = [[-2 * Math.abs(f), '2F'], [-Math.abs(f), 'F'], [Math.abs(f), 'F′'], [2 * Math.abs(f), '2F′']].filter(([x]) => Math.abs(x) < XMAX);
  const showImg = Number.isFinite(b) && Math.abs(b) < XMAX && Math.abs(hi) < YLIM + 0.2;

  return (
    <Station id={ID}>
      {/* 광학대 */}
      <mesh position={[0, TABLE_TOP + 0.03, 0]} castShadow><boxGeometry args={[3.0, 0.05, 0.12]} /><meshStandardMaterial color="#334155" metalness={0.6} roughness={0.3} /></mesh>
      <Line points={[P(-XMAX, 0), P(XMAX, 0)]} color="#94a3b8" lineWidth={1} dashed dashSize={0.03} gapSize={0.02} />
      {/* 렌즈 + 받침 */}
      <mesh geometry={geo} position={[0, AY, 0]}><meshPhysicalMaterial color="#bae6fd" transparent opacity={0.45} roughness={0.05} metalness={0} clearcoat={1} depthWrite={false} /></mesh>
      <mesh position={[0, (TABLE_TOP + AY - 0.3) / 2 + 0.03, 0]}><cylinderGeometry args={[0.015, 0.015, AY - 0.3 - TABLE_TOP, 8]} /><meshStandardMaterial color="#475569" /></mesh>
      {marks.map(([x, t]) => (
        <group key={t}>
          <mesh position={P(x, 0)}><sphereGeometry args={[0.014, 12, 12]} /><meshBasicMaterial color="#0f172a" /></mesh>
          <Tag position={P(x, -0.07)}>{t}</Tag>
        </group>
      ))}
      {/* 물체 · 상 */}
      <Arrow x={-a} h={HO} color="#f97316" />
      <Tag position={P(-a, HO + 0.08)}>물체</Tag>
      {showImg && <Arrow x={b} h={hi} color="#7c3aed" ghost={!real} />}
      {showImg && <Tag position={P(b, hi + (hi > 0 ? 0.08 : -0.08))}>{real ? '실상' : '허상'}</Tag>}
      {real && showImg && (
        <mesh position={[b + 0.01, AY, 0]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[0.5, 0.75]} /><meshStandardMaterial color="#f8fafc" transparent opacity={0.35} side={THREE.DoubleSide} depthWrite={false} /></mesh>
      )}
      {!showImg && <Tag position={P(0.9, 0.35)} className="big">{Number.isFinite(b) ? '상이 실험대 밖에 생김' : '상이 생기지 않음'}</Tag>}
      {/* 광선 */}
      {p.rays && rays.out.map((pts, i) => <Line key={'o' + i} points={pts} color="#ef4444" lineWidth={2} />)}
      {p.rays && rays.back.map((pts, i) => <Line key={'b' + i} points={pts} color="#ef4444" lineWidth={1} dashed dashSize={0.025} gapSize={0.02} transparent opacity={0.7} />)}
    </Station>
  );
}
