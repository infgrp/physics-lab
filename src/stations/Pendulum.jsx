import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Station, TABLE_TOP } from '../common';
import { FatLine as Line } from '../common';
import { useSim, useParams, useCommand, useSampler, useTrail, setValues, initSeries, placeRod, fmt } from '../sim';

const ID = 'pendulum';
const PIVOT = new THREE.Vector3(0, 3.05, 0);

export default function Pendulum() {
  const [p, pr] = useParams(ID);
  const sim = useRef(null);
  const bob = useRef(), rod = useRef();
  const trail = useTrail(160, '#f59e0b', 0.55);
  const sample = useSampler(ID);

  const reset = () => {
    const th = pr.current.angle * Math.PI / 180;
    sim.current = { th, w: 0, t: 0, th0: th, lastCross: null, period: NaN, E0: null };
    trail.clear();
    initSeries(ID, [{ label: '각도 θ (°)', color: '#f59e0b' }]);
  };
  // 매개변수가 바뀌면 처음 상태로 (공기 저항만 바꿀 때는 이어서)
  useEffect(reset, [p.L, p.angle, p.m, p.g]);
  useCommand(ID, (n) => n === 'release' && reset());

  // θ'' = −(g/L) sinθ − γ θ'   (4차 룽게-쿠타)
  const f = (th, w) => [w, -(pr.current.g / pr.current.L) * Math.sin(th) - pr.current.damp * w];
  useSim((dt) => {
    const s = sim.current; if (!s) return;
    const { L, g } = pr.current;
    const n = Math.ceil(dt / 0.002), h = dt / n;
    for (let i = 0; i < n; i++) {
      const prev = s.th;
      const [a1, b1] = f(s.th, s.w), [a2, b2] = f(s.th + a1 * h / 2, s.w + b1 * h / 2);
      const [a3, b3] = f(s.th + a2 * h / 2, s.w + b2 * h / 2), [a4, b4] = f(s.th + a3 * h, s.w + b3 * h);
      s.th += h * (a1 + 2 * a2 + 2 * a3 + a4) / 6; s.w += h * (b1 + 2 * b2 + 2 * b3 + b4) / 6; s.t += h;
      // 음→양으로 0 을 지날 때마다 한 주기 (선형 보간으로 시각 보정)
      if (prev < 0 && s.th >= 0) {
        const tc = s.t - h * s.th / (s.th - prev);
        if (s.lastCross !== null) s.period = tc - s.lastCross;
        s.lastCross = tc;
      }
    }
    const x = L * Math.sin(s.th), y = -L * Math.cos(s.th);
    const pos = new THREE.Vector3(PIVOT.x + x, PIVOT.y + y, PIVOT.z);
    bob.current.position.copy(pos);
    placeRod(rod.current, PIVOT, pos);
    trail.push(pos.x, pos.y, pos.z + 0.001);
    const E = 0.5 * L * L * s.w * s.w + g * L * (1 - Math.cos(s.th));
    if (s.E0 === null) s.E0 = g * L * (1 - Math.cos(s.th0));
    const T0 = 2 * Math.PI * Math.sqrt(L / g), a = s.th0;
    const Tbig = T0 * (1 + a * a / 16 + 11 * a ** 4 / 3072);
    setValues(ID, {
      '이론 주기 (작은 진폭)': fmt(T0, 3) + ' s',
      '이론 주기 (진폭 보정)': fmt(Tbig, 3) + ' s',
      '측정 주기': Number.isFinite(s.period) ? fmt(s.period, 3) + ' s' : '측정 중…',
      '현재 각도': fmt(s.th * 180 / Math.PI, 1) + '°',
      '추의 속력': fmt(Math.abs(s.w) * L, 2) + ' m/s',
      '역학적 에너지 (처음 대비)': fmt(100 * E / s.E0, 1) + ' %',
    }, '추의 질량을 바꿔도 주기는 변하지 않는지 확인해 보세요.');
    sample(dt, [s.th * 180 / Math.PI]);
  });

  const r = 0.07 + 0.05 * Math.cbrt(p.m);
  const stand = useMemo(() => [[-1.2, TABLE_TOP, 0], [-1.2, 3.15, 0], [0.15, 3.15, 0]], []);
  return (
    <Station id={ID}>
      {/* 스탠드 */}
      <mesh position={[-1.2, TABLE_TOP + 0.02, 0]} castShadow><boxGeometry args={[0.5, 0.04, 0.5]} /><meshStandardMaterial color="#475569" metalness={0.6} roughness={0.3} /></mesh>
      <Line points={stand} color="#64748b" lineWidth={6} />
      <mesh position={PIVOT.toArray()}><boxGeometry args={[0.1, 0.1, 0.1]} /><meshStandardMaterial color="#334155" /></mesh>
      {/* 연직 기준선 */}
      <Line points={[PIVOT.toArray(), [0, PIVOT.y - 2.1, 0]]} color="#94a3b8" dashed dashSize={0.05} gapSize={0.05} lineWidth={1} />
      <mesh ref={rod}><cylinderGeometry args={[0.006, 0.006, 1, 6]} /><meshStandardMaterial color="#1e293b" /></mesh>
      <mesh ref={bob} castShadow><sphereGeometry args={[r, 32, 32]} /><meshStandardMaterial color="#f59e0b" metalness={0.5} roughness={0.25} /></mesh>
      <primitive object={trail.line} />
    </Station>
  );
}
