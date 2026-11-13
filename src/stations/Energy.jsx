import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Station, Tag, TABLE_TOP } from '../common';
import { useSim, useParams, useCommand, useSampler, setValues, initSeries, fmt } from '../sim';

const ID = 'energy';
const G = 9.8, R = 0.05, X0 = 1.42;
const BASE = TABLE_TOP + 0.08;
// 궤도 모양: 양 끝이 높은 골짜기 + 가운데 오른쪽의 작은 언덕
const y = (x) => 0.75 * (x / X0) ** 2 + 0.24 * Math.exp(-(((x - 0.45) / 0.22) ** 2));
const dy = (x, e = 1e-4) => (y(x + e) - y(x - e)) / (2 * e);
const ddy = (x, e = 1e-3) => (y(x + e) - 2 * y(x) + y(x - e)) / (e * e);
const H_MIN = (() => { let m = Infinity; for (let x = -X0; x <= X0; x += 0.001) m = Math.min(m, y(x)); return m; })();
// 왼쪽 비탈에서 높이 h 인 지점 찾기 (이분법)
const xAt = (h) => { let a = -X0, b = -0.02; for (let i = 0; i < 50; i++) { const m = (a + b) / 2; (y(m) - H_MIN > h) ? (a = m) : (b = m); } return (a + b) / 2; };

export default function Energy() {
  const [p, pr] = useParams(ID);
  const ball = useRef(), bars = useRef([]);
  const sim = useRef(null);
  const sample = useSampler(ID);

  const reset = (run) => {
    const x = xAt(pr.current.h0);
    sim.current = { x, v: 0, run, E0: pr.current.m * G * (y(x) - H_MIN), Q: 0, stopped: false };
    initSeries(ID, [{ label: '운동 E', color: '#2563eb' }, { label: '위치 E', color: '#16a34a' }, { label: '역학적 E', color: '#e2e8f0' }]);
  };
  useEffect(() => reset(false), [p.h0, p.m, p.mu]);
  useCommand(ID, (n) => n === 'release' && reset(true));

  useSim((dt) => {
    const s = sim.current; if (!s) return;
    const { m, mu } = pr.current;
    if (s.run && !s.stopped) {
      const n = Math.ceil(dt / 0.0005), h = dt / n;
      for (let i = 0; i < n; i++) {
        const d1 = dy(s.x), k = Math.sqrt(1 + d1 * d1), sin = d1 / k, cos = 1 / k;
        const kappa = ddy(s.x) / (k * k * k);
        const N = Math.max(0, G * cos + s.v * s.v * kappa);          // 수직항력 / m
        let a = -G * sin;
        if (mu > 0 && Math.abs(s.v) > 1e-4) a -= Math.sign(s.v) * mu * N;
        const vOld = s.v;
        s.v += a * h;
        // 마찰로 방향이 바뀌면 그 자리에서 멈추는지 확인 (정지 마찰)
        if (mu > 0 && vOld !== 0 && Math.sign(s.v) !== Math.sign(vOld)) {
          if (Math.abs(G * sin) <= mu * G * cos) { s.v = 0; s.stopped = true; }
        }
        s.x += s.v / k * h;
        if (s.x < -X0) { s.x = -X0; s.v = Math.abs(s.v) * 0; } if (s.x > X0) { s.x = X0; s.v = 0; }
      }
    }
    const hh = y(s.x) - H_MIN, K = 0.5 * m * s.v * s.v, U = m * G * hh;
    const Q = Math.max(0, s.E0 - K - U);
    // 공 위치: 궤도 법선 방향으로 반지름만큼 띄움
    const d1 = dy(s.x), k = Math.sqrt(1 + d1 * d1);
    ball.current.position.set(s.x - d1 / k * (R + 0.012), BASE + y(s.x) + 1 / k * (R + 0.012), 0);
    ball.current.rotation.z -= s.v * dt / R;
    // 에너지 막대
    const E0 = s.E0 || 1;
    [K, U, Q, K + U].forEach((v, i) => { const b = bars.current[i]; if (!b) return; const hgt = Math.max(0.002, 0.6 * v / E0); b.scale.y = hgt; b.position.y = TABLE_TOP + hgt / 2; });
    setValues(ID, {
      '높이 h': fmt(hh) + ' m',
      '속력 v': fmt(Math.abs(s.v)) + ' m/s',
      '운동 에너지 ½mv²': fmt(K, 3) + ' J',
      '위치 에너지 mgh': fmt(U, 3) + ' J',
      '마찰로 생긴 열': fmt(Q, 3) + ' J',
      '역학적 에너지 (처음 대비)': fmt(100 * (K + U) / E0, 1) + ' %',
      '가장 낮은 곳 이론 속력 √(2gh₀)': fmt(Math.sqrt(2 * G * p.h0)) + ' m/s',
    }, s.run ? (pr.current.mu > 0 ? '마찰이 있으면 역학적 에너지가 줄지만, 줄어든 만큼 열이 생깁니다.' : '공이 처음 높이까지 다시 올라가는지 확인해 보세요.') : '‘공 놓기’를 누르세요.');
    if (s.run) sample(dt, [K, U, K + U]);
  });

  const tube = useMemo(() => {
    const pts = []; for (let i = 0; i <= 200; i++) { const x = -X0 + 2 * X0 * i / 200; pts.push(new THREE.Vector3(x, BASE + y(x), 0)); }
    const c = new THREE.CatmullRomCurve3(pts);
    return [-0.035, 0.035].map((z) => { const g = new THREE.TubeGeometry(c, 300, 0.009, 8); g.translate(0, 0, z); return g; });
  }, []);
  const posts = [-1.3, -0.9, -0.45, 0, 0.45, 0.9, 1.3];
  const barDefs = [['운동', '#2563eb'], ['위치', '#16a34a'], ['열', '#dc2626'], ['역학적', '#94a3b8']];

  return (
    <Station id={ID}>
      {tube.map((g, i) => <mesh key={i} geometry={g} castShadow><meshStandardMaterial color="#475569" metalness={0.8} roughness={0.25} /></mesh>)}
      {posts.map((x) => (
        <mesh key={x} position={[x, (TABLE_TOP + BASE + y(x)) / 2 - 0.005, -0.045]}><boxGeometry args={[0.02, BASE + y(x) - TABLE_TOP, 0.02]} /><meshStandardMaterial color="#94a3b8" /></mesh>
      ))}
      <mesh ref={ball} castShadow>
        <sphereGeometry args={[R, 32, 32]} />
        <meshStandardMaterial color="#e11d48" metalness={0.3} roughness={0.3} />
      </mesh>
      {/* 에너지 막대 (뒤쪽) */}
      {barDefs.map(([t, c], i) => (
        <group key={t}>
          <mesh ref={(el) => (bars.current[i] = el)} position={[-0.45 + i * 0.3, TABLE_TOP + 0.1, -0.55]} castShadow>
            <boxGeometry args={[0.18, 1, 0.12]} /><meshStandardMaterial color={c} roughness={0.4} transparent opacity={0.9} />
          </mesh>
          <Tag position={[-0.45 + i * 0.3, TABLE_TOP + 0.03, -0.4]}>{t}</Tag>
        </group>
      ))}
      <mesh position={[0.0, TABLE_TOP + 0.6, -0.62]}><boxGeometry args={[1.2, 0.004, 0.004]} /><meshBasicMaterial color="#64748b" /></mesh>
      <Tag position={[0.72, TABLE_TOP + 0.6, -0.6]}>처음 에너지</Tag>
    </Station>
  );
}
