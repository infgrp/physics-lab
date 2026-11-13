import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Station, Tag, TABLE_TOP } from '../common';
import { useSim, useParams, useSampler, setValues, initSeries, fmt } from '../sim';

const ID = 'gas';
const WX = 1.2, WZ = 0.6, R = 0.016, MAXN = 400;
const BOT = TABLE_TOP + 0.12;                  // 실린더 바닥 높이
const sigmaOf = (T) => 0.42 * Math.sqrt(T / 300);   // 속도 성분 표준편차 (∝ √T)
const gauss = () => { let u = 0, v = 0; while (u === 0) u = Math.random(); v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
const _o = new THREE.Object3D(), _c = new THREE.Color();

export default function Gas() {
  const [p, pr] = useParams(ID);
  const inst = useRef(), piston = useRef(), rod = useRef(), heater = useRef();
  const st = useRef({ pos: new Float32Array(MAXN * 3), vel: new Float32Array(MAXN * 3), n: 0, T: 300, H: 0.6, imp: 0, acc: 0, P: null });
  const sample = useSampler(ID, 0.1);

  // 분자 수를 바꾸면 새로 채움
  useEffect(() => {
    const s = st.current, sg = sigmaOf(pr.current.T);
    s.n = p.N; s.T = pr.current.T; s.H = pr.current.h; s.P = null;
    for (let i = 0; i < s.n; i++) {
      s.pos.set([R + Math.random() * (WX - 2 * R), R + Math.random() * (s.H - 2 * R), R + Math.random() * (WZ - 2 * R)], i * 3);
      s.vel.set([gauss() * sg, gauss() * sg, gauss() * sg], i * 3);
    }
    initSeries(ID, [{ label: '압력 (측정)', color: '#f97316' }, { label: '압력 (이론 NkT/V)', color: '#e2e8f0' }]);
  }, [p.N]);

  useSim((dt) => {
    const s = st.current, q = pr.current;
    // 온도 변화: 모든 속도를 √(T새/T옛) 배 (열 접촉 효과)
    if (q.T !== s.T) { const k = Math.sqrt(q.T / s.T); for (let i = 0; i < s.n * 3; i++) s.vel[i] *= k; s.T = q.T; }
    // 피스톤은 천천히 목표 높이로
    s.H += (q.h - s.H) * Math.min(1, dt * 4);
    const H = s.H, n = Math.ceil(dt / 0.004), h = dt / n;
    let imp = 0;
    for (let k = 0; k < n; k++) for (let i = 0; i < s.n; i++) {
      const j = i * 3, P = s.pos, Vv = s.vel;
      P[j] += Vv[j] * h; P[j + 1] += Vv[j + 1] * h; P[j + 2] += Vv[j + 2] * h;
      if (P[j] < R) { P[j] = 2 * R - P[j]; Vv[j] = Math.abs(Vv[j]); imp += 2 * Vv[j]; }
      else if (P[j] > WX - R) { P[j] = 2 * (WX - R) - P[j]; Vv[j] = -Math.abs(Vv[j]); imp -= 2 * Vv[j]; }
      if (P[j + 1] < R) { P[j + 1] = 2 * R - P[j + 1]; Vv[j + 1] = Math.abs(Vv[j + 1]); imp += 2 * Vv[j + 1]; }
      else if (P[j + 1] > H - R) { P[j + 1] = Math.min(2 * (H - R) - P[j + 1], H - R); Vv[j + 1] = -Math.abs(Vv[j + 1]); imp -= 2 * Vv[j + 1]; }
      if (P[j + 2] < R) { P[j + 2] = 2 * R - P[j + 2]; Vv[j + 2] = Math.abs(Vv[j + 2]); imp += 2 * Vv[j + 2]; }
      else if (P[j + 2] > WZ - R) { P[j + 2] = 2 * (WZ - R) - P[j + 2]; Vv[j + 2] = -Math.abs(Vv[j + 2]); imp -= 2 * Vv[j + 2]; }
    }
    // 압력 = 벽이 받은 충격량 / (시간 × 벽 넓이), 약 1초 지수 평균
    const A = 2 * (WX * H + WZ * H + WX * WZ), V = WX * WZ * H;
    if (dt > 0) { const inst = imp / (dt * A); s.P = s.P === null ? inst : s.P + (inst - s.P) * Math.min(1, dt / 1.0); }
    let v2 = 0;
    for (let i = 0; i < s.n; i++) {
      const j = i * 3, sp2 = s.vel[j] ** 2 + s.vel[j + 1] ** 2 + s.vel[j + 2] ** 2; v2 += sp2;
      _o.position.set(s.pos[j] - WX / 2, BOT + s.pos[j + 1], s.pos[j + 2] - WZ / 2); _o.updateMatrix();
      inst.current.setMatrixAt(i, _o.matrix);
      _c.setHSL(0.62 - 0.62 * Math.min(1, Math.sqrt(sp2) / 1.6), 0.85, 0.55); inst.current.setColorAt(i, _c);
    }
    inst.current.count = s.n;
    inst.current.instanceMatrix.needsUpdate = true; if (inst.current.instanceColor) inst.current.instanceColor.needsUpdate = true;
    const sg = sigmaOf(q.T), Pth = s.n * sg * sg / V;
    piston.current.position.y = BOT + H + 0.02; rod.current.position.y = BOT + H + 0.32;
    heater.current.material.emissiveIntensity = 0.2 + 1.8 * (q.T - 100) / 500;
    setValues(ID, {
      '온도 T': q.T + ' K',
      '부피 V (상댓값)': fmt(V * 1000, 0),
      '분자 수 N': s.n + ' 개',
      '압력 (벽 충돌로 측정)': fmt(s.P, 1),
      '압력 (이론 NkT/V)': fmt(Pth, 1),
      'PV / NT (일정해야 함)': fmt(s.P * V / (s.n * q.T) * 1e4, 2),
      '평균 운동 에너지 ∝ T': fmt(0.5 * v2 / s.n * 100, 2),
    }, '온도를 두 배로 하면 압력이 두 배가 되는지(부피 일정), 부피를 반으로 줄이면 압력이 두 배가 되는지(온도 일정) 확인해 보세요. 분자 색: 파랑 느림 → 빨강 빠름');
    sample(dt, [s.P, Pth]);
  });

  return (
    <Station id={ID}>
      {/* 가열판 */}
      <mesh ref={heater} position={[0, TABLE_TOP + 0.05, 0]} castShadow>
        <boxGeometry args={[WX + 0.16, 0.1, WZ + 0.16]} />
        <meshStandardMaterial color="#7f1d1d" emissive="#ef4444" emissiveIntensity={0.6} roughness={0.5} />
      </mesh>
      {/* 투명 실린더 벽 */}
      <mesh position={[0, BOT + 0.5, 0]}>
        <boxGeometry args={[WX + 0.02, 1.0, WZ + 0.02]} />
        <meshPhysicalMaterial color="#e0f2fe" transparent opacity={0.12} roughness={0.05} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      <lineSegments position={[0, BOT + 0.5, 0]}>
        <edgesGeometry args={[new THREE.BoxGeometry(WX + 0.02, 1.0, WZ + 0.02)]} /><lineBasicMaterial color="#94a3b8" />
      </lineSegments>
      <mesh ref={piston} castShadow><boxGeometry args={[WX, 0.04, WZ]} /><meshStandardMaterial color="#64748b" metalness={0.7} roughness={0.3} /></mesh>
      <mesh ref={rod}><cylinderGeometry args={[0.025, 0.025, 0.56, 12]} /><meshStandardMaterial color="#475569" metalness={0.7} /></mesh>
      <instancedMesh ref={inst} args={[null, null, MAXN]} frustumCulled={false}>
        <sphereGeometry args={[R, 10, 10]} />
        <meshStandardMaterial roughness={0.35} />
      </instancedMesh>
      <Tag position={[WX / 2 + 0.25, TABLE_TOP + 0.08, 0.3]}>가열판 {p.T} K</Tag>
    </Station>
  );
}
