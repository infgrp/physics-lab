import { useEffect, useMemo } from 'react';
import { Station, Tag, TABLE_TOP } from '../common';
import { FatLine as Line } from '../common';
import { useParams, setValues, fmt } from '../sim';

const ID = 'optics';
const R = 1.0;                 // 각도기 반지름
const Y = TABLE_TOP + 0.075;   // 광선 높이
const deg = (r) => r * 180 / Math.PI;

// 경계면은 x 축 (z = 0), 법선은 z 축. 매질1 = z > 0 (빛이 오는 쪽), 매질2 = z < 0
function trace(angleDeg, n1, n2) {
  const t1 = angleDeg * Math.PI / 180, s2 = n1 / n2 * Math.sin(t1);
  const tir = s2 > 1;
  const t2 = tir ? NaN : Math.asin(s2);
  let Rf = 1;
  if (!tir) {
    const c1 = Math.cos(t1), c2 = Math.cos(t2);
    const rs = (n1 * c1 - n2 * c2) / (n1 * c1 + n2 * c2), rp = (n2 * c1 - n1 * c2) / (n2 * c1 + n1 * c2);
    Rf = (rs * rs + rp * rp) / 2;
  }
  return {
    tir, t1, t2, R: Rf,
    inc: [[-R * Math.sin(t1), Y, R * Math.cos(t1)], [0, Y, 0]],
    refl: [[0, Y, 0], [R * Math.sin(t1), Y, R * Math.cos(t1)]],          // 법선에 대해 대칭, 매질1 쪽으로
    refr: tir ? null : [[0, Y, 0], [R * Math.sin(t2), Y, -R * Math.cos(t2)]],
    crit: n1 > n2 ? Math.asin(n2 / n1) : NaN,
  };
}

const tint = (n) => 0.06 + 0.42 * (n - 1) / 1.5;   // 굴절률이 클수록 진하게

export default function Optics() {
  const [p] = useParams(ID);
  const r = useMemo(() => trace(p.angle, p.n1, p.n2), [p.angle, p.n1, p.n2]);

  useEffect(() => {
    setValues(ID, {
      '입사각 θ₁': fmt(p.angle, 1) + '°',
      '굴절각 θ₂': r.tir ? '없음 (전반사)' : fmt(deg(r.t2), 1) + '°',
      '임계각 θc': Number.isFinite(r.crit) ? fmt(deg(r.crit), 1) + '°' : '없음 (n₁ ≤ n₂)',
      'n₁sinθ₁ / n₂sinθ₂': r.tir ? `${fmt(p.n1 * Math.sin(r.t1), 3)} / —` : `${fmt(p.n1 * Math.sin(r.t1), 3)} / ${fmt(p.n2 * Math.sin(r.t2), 3)}`,
      '반사율 / 투과율': `${fmt(100 * r.R, 1)} % / ${fmt(100 * (1 - r.R), 1)} %`,
      '상태': r.tir ? '전반사 발생' : '굴절 + 부분 반사',
    }, p.n1 > p.n2 ? '입사각을 천천히 키우며 임계각을 넘는 순간 굴절광이 사라지는 것을 보세요.' : '빛이 굴절률이 큰 매질로 들어가면 법선 쪽으로 꺾입니다.');
  }, [p, r]);

  // 각도기 눈금
  const ticks = useMemo(() => {
    const out = [];
    for (let a = 0; a < 360; a += 10) {
      const t = a * Math.PI / 180, l = a % 30 === 0 ? 0.08 : 0.04;
      out.push([[Math.sin(t) * R, Y - 0.02, Math.cos(t) * R], [Math.sin(t) * (R + l), Y - 0.02, Math.cos(t) * (R + l)]]);
    }
    return out;
  }, []);
  const circle = useMemo(() => Array.from({ length: 129 }, (_, i) => { const t = i / 128 * Math.PI * 2; return [Math.sin(t) * R, Y - 0.02, Math.cos(t) * R]; }), []);
  const src = r.inc[0];

  return (
    <Station id={ID}>
      {/* 매질1 (위쪽 반원, z>0) · 매질2 (아래쪽 반원, z<0) */}
      <mesh position={[0, TABLE_TOP + 0.04, 0]}>
        <cylinderGeometry args={[R * 0.98, R * 0.98, 0.06, 64, 1, false, -Math.PI / 2, Math.PI]} />
        <meshPhysicalMaterial color="#7dd3fc" transparent opacity={tint(p.n1)} roughness={0.1} depthWrite={false} />
      </mesh>
      <mesh position={[0, TABLE_TOP + 0.04, 0]}>
        <cylinderGeometry args={[R * 0.98, R * 0.98, 0.06, 64, 1, false, Math.PI / 2, Math.PI]} />
        <meshPhysicalMaterial color="#7dd3fc" transparent opacity={tint(p.n2)} roughness={0.1} depthWrite={false} />
      </mesh>
      <Line points={circle} color="#94a3b8" lineWidth={1} />
      {ticks.map((t, i) => <Line key={i} points={t} color="#94a3b8" lineWidth={1} />)}
      {/* 경계면과 법선 */}
      <Line points={[[-R * 1.15, Y - 0.01, 0], [R * 1.15, Y - 0.01, 0]]} color="#e2e8f0" lineWidth={1.5} />
      <Line points={[[0, Y - 0.01, R * 1.15], [0, Y - 0.01, -R * 1.15]]} color="#cbd5e1" dashed dashSize={0.04} gapSize={0.04} lineWidth={1} />
      {/* 광선 */}
      <Line points={r.inc} color="#ef4444" lineWidth={4} />
      <Line points={r.refl} color="#ef4444" lineWidth={1 + 3 * r.R} transparent opacity={0.25 + 0.75 * r.R} />
      {r.refr && <Line points={r.refr} color="#ef4444" lineWidth={1 + 3 * (1 - r.R)} transparent opacity={0.25 + 0.75 * (1 - r.R)} />}
      {/* 레이저 광원 */}
      <mesh position={[src[0] * 1.12, Y, src[2] * 1.12]} rotation={[0, -r.t1, 0]} castShadow>
        <boxGeometry args={[0.07, 0.07, 0.22]} /><meshStandardMaterial color="#0f172a" metalness={0.5} roughness={0.3} />
      </mesh>
      <Tag position={[-0.62, Y + 0.05, 0.5]}>매질1 n₁ = {p.n1.toFixed(2)}</Tag>
      <Tag position={[0.62, Y + 0.05, -0.5]}>매질2 n₂ = {p.n2.toFixed(2)}</Tag>
      <Tag position={[0, Y + 0.05, R * 1.25]}>법선</Tag>
      {r.tir && <Tag position={[0, Y + 0.45, -0.3]} className="big">전반사!</Tag>}
    </Station>
  );
}
