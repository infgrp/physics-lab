import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Station, Tag, TABLE_TOP } from '../common';
import { FatLine as Line } from '../common';
import { useSim, useParams, useSampler, setValues, initSeries, fmt } from '../sim';

const ID = 'induction';
const CY = TABLE_TOP + 0.42;     // 코일 중심 높이
const A = 0.2;                   // 코일 반지름
const LC = 0.42;                 // 코일 길이
const AMP = 1.0;                 // 자석 왕복 진폭
const K = 0.2;                   // 자속 → 기전력(mV) 환산 비례 상수

// 축 위 자기 쌍극자가 반지름 A 고리를 지나는 자속 ∝ A² / (A² + z²)^{3/2}, 코일 전체 고리에 대해 평균
const ZS = Array.from({ length: 21 }, (_, i) => -LC / 2 + LC * i / 20);
const flux = (xm) => ZS.reduce((s, z) => s + A * A / (2 * Math.pow(A * A + (xm - z) ** 2, 1.5)), 0) / ZS.length;

export default function Induction() {
  const [p, pr] = useParams(ID);
  const magnet = useRef(), needle = useRef(), led = useRef(), ledMat = useRef();
  const sim = useRef({ ph: 0, x: -AMP, phi: null, emf: 0 });
  const sample = useSampler(ID);

  useEffect(() => { initSeries(ID, [{ label: '유도 기전력 ε (mV)', color: '#16a34a' }, { label: '자속 Φ (상댓값 ×5)', color: '#9333ea' }]); }, []);

  useSim((dt) => {
    const s = sim.current, q = pr.current;
    if (q.motion === 'auto') s.ph += 2 * Math.PI * q.f * dt;
    s.x = -AMP * Math.cos(s.ph);
    const sign = q.flip ? -1 : 1;
    const phi = sign * q.strength * flux(s.x);
    s.emf = s.phi === null || dt <= 0 ? 0 : -q.N * (phi - s.phi) / dt * K / 100;
    s.phi = phi;
    magnet.current.position.x = s.x;
    const ang = THREE.MathUtils.clamp(s.emf / 12, -1, 1) * 1.1;
    needle.current.rotation.z = -ang;
    const b = Math.min(1, Math.abs(s.emf) / 8);
    ledMat.current.emissiveIntensity = 0.1 + 3 * b;
    const v = q.motion === 'auto' ? AMP * Math.sin(s.ph) * 2 * Math.PI * q.f : 0;
    setValues(ID, {
      '자석 위치 / 속도': `${fmt(s.x)} m / ${fmt(v)} m/s`,
      '코일 자속 Φ (상댓값)': fmt(phi * 100, 2),
      '유도 기전력 ε': fmt(s.emf, 2) + ' mV',
      '코일 감은 수 N': p.N + ' 회',
      '전류 방향 (검류계)': Math.abs(s.emf) < 0.05 ? '흐르지 않음' : s.emf > 0 ? '오른쪽 (+)' : '왼쪽 (−)',
    }, '자석이 코일에 들어갈 때와 나올 때 바늘 방향이 반대인지, 자석이 멈추면 전류가 0 인지 확인해 보세요.');
    sample(dt, [s.emf, phi * 5]);
  });

  // 코일 (나선관)
  const coil = useMemo(() => {
    const turns = 16, pts = [];
    for (let i = 0; i <= turns * 40; i++) {
      const t = i / 40 * Math.PI * 2;
      pts.push(new THREE.Vector3(-LC / 2 + LC * i / (turns * 40), A * Math.sin(t), A * Math.cos(t)));
    }
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), turns * 40, 0.012, 8, false);
  }, []);
  const n = p.flip ? ['#3b82f6', '#ef4444'] : ['#ef4444', '#3b82f6'];   // [오른쪽 끝, 왼쪽 끝]
  const G = [0.95, TABLE_TOP + 0.3, -0.45];

  return (
    <Station id={ID}>
      <mesh geometry={coil} position={[0, CY, 0]} castShadow><meshStandardMaterial color="#b45309" metalness={0.8} roughness={0.3} /></mesh>
      <mesh position={[0, CY, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[A - 0.015, A - 0.015, LC + 0.04, 32, 1, true]} /><meshStandardMaterial color="#fde68a" transparent opacity={0.18} side={THREE.DoubleSide} /></mesh>
      {[-0.22, 0.22].map((x) => (
        <mesh key={x} position={[x, (TABLE_TOP + CY - A) / 2, 0]}><boxGeometry args={[0.04, CY - A - TABLE_TOP, 0.2]} /><meshStandardMaterial color="#64748b" /></mesh>
      ))}
      {/* 막대자석: 오른쪽 N(빨강)·왼쪽 S(파랑) 이 기본 */}
      <group ref={magnet} position={[-AMP, CY, 0]}>
        <mesh position={[0.13, 0, 0]} castShadow><boxGeometry args={[0.26, 0.09, 0.09]} /><meshStandardMaterial color={n[0]} roughness={0.4} /></mesh>
        <mesh position={[-0.13, 0, 0]} castShadow><boxGeometry args={[0.26, 0.09, 0.09]} /><meshStandardMaterial color={n[1]} roughness={0.4} /></mesh>
      </group>
      <Tag position={[-1.25, CY + 0.25, 0]}>{p.flip ? '오른쪽 끝 S · 왼쪽 끝 N' : '오른쪽 끝 N · 왼쪽 끝 S'}</Tag>
      {/* 검류계 */}
      <group position={G}>
        <mesh castShadow><boxGeometry args={[0.5, 0.6, 0.12]} /><meshStandardMaterial color="#1e293b" /></mesh>
        <mesh position={[0, 0.05, 0.061]}><circleGeometry args={[0.22, 40, Math.PI * 0.15, Math.PI * 0.7]} /><meshBasicMaterial color="#f8fafc" /></mesh>
        {Array.from({ length: 11 }, (_, i) => { const a = (i - 5) / 5 * 1.1; return (
          <mesh key={i} position={[0.19 * Math.sin(a), 0.05 - 0.15 + 0.19 * Math.cos(a), 0.063]} rotation={[0, 0, -a]}><planeGeometry args={[0.006, i === 5 ? 0.05 : 0.03]} /><meshBasicMaterial color="#0f172a" /></mesh>); })}
        <group ref={needle} position={[0, -0.1, 0.066]}>
          <mesh position={[0, 0.11, 0]}><planeGeometry args={[0.008, 0.22]} /><meshBasicMaterial color="#dc2626" /></mesh>
        </group>
        <mesh ref={led} position={[0, -0.22, 0.07]}><sphereGeometry args={[0.03, 16, 16]} /><meshStandardMaterial ref={ledMat} color="#22c55e" emissive="#22c55e" emissiveIntensity={0.1} /></mesh>
      </group>
      <Tag position={[G[0], G[1] + 0.42, G[2]]}>검류계</Tag>
      <Line points={[[-LC / 2, CY - A, 0], [-LC / 2, TABLE_TOP + 0.01, 0.1], [G[0] - 0.1, TABLE_TOP + 0.01, G[2]], [G[0] - 0.1, G[1] - 0.3, G[2]]]} color="#b91c1c" lineWidth={2} />
      <Line points={[[LC / 2, CY - A, 0], [LC / 2, TABLE_TOP + 0.01, -0.05], [G[0] + 0.1, TABLE_TOP + 0.01, G[2]], [G[0] + 0.1, G[1] - 0.3, G[2]]]} color="#111827" lineWidth={2} />
    </Station>
  );
}
