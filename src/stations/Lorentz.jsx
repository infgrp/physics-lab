import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Station, Tag, TABLE_TOP } from '../common';
import { useSim, useParams, useCommand, useSampler, useTrail, setValues, initSeries, fmt } from '../sim';

const ID = 'lorentz';
const C = new THREE.Vector3(0, 1.62, 0);        // 자기장 영역 중심
const HB = new THREE.Vector3(1.0, 0.72, 0.6);    // 영역 반 크기

function Arrow({ from, dir, len, color, r = 0.012 }) {
  const q = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...dir).normalize()), [dir]);
  return (
    <group position={from} quaternion={q}>
      <mesh position={[0, len / 2, 0]}><cylinderGeometry args={[r, r, len, 8]} /><meshStandardMaterial color={color} transparent opacity={0.55} /></mesh>
      <mesh position={[0, len + 0.04, 0]}><coneGeometry args={[r * 3.2, 0.09, 12]} /><meshStandardMaterial color={color} transparent opacity={0.7} /></mesh>
    </group>
  );
}

export default function Lorentz() {
  const [p, pr] = useParams(ID);
  const dot = useRef(), glow = useRef();
  const sim = useRef(null);
  const trail = useTrail(1500, '#f97316', 0.95);
  const sample = useSampler(ID);

  const launch = () => {
    const q = pr.current, a = q.alpha * Math.PI / 180;
    sim.current = {
      x: new THREE.Vector3(C.x, C.y - HB.y + 0.08, C.z),
      v: new THREE.Vector3(q.v * Math.sin(a), q.v * Math.cos(a), 0),
      t: 0,
    };
    trail.clear();
    initSeries(ID, [{ label: 'x 위치', color: '#f97316' }, { label: 'z 위치', color: '#38bdf8' }]);
  };
  useEffect(launch, [p.sign, p.qm, p.B, p.v, p.alpha, p.E]);
  useCommand(ID, (n) => n === 'launch' && launch());

  // 보리스 방법: 자기장 속 회전을 에너지 오차 없이 계산
  const vm = new THREE.Vector3(), vp = new THREE.Vector3(), tv = new THREE.Vector3(), sv = new THREE.Vector3(), tmp = new THREE.Vector3();
  useSim((dt) => {
    const s = sim.current; if (!s) return;
    const q = pr.current, k = q.sign * q.qm;
    const B = new THREE.Vector3(0, q.B, 0), E = new THREE.Vector3(0, 0, q.E);
    const n = Math.ceil(dt / 0.002), h = dt / n;
    for (let i = 0; i < n; i++) {
      vm.copy(s.v).addScaledVector(E, k * h / 2);
      tv.copy(B).multiplyScalar(k * h / 2);
      sv.copy(tv).multiplyScalar(2 / (1 + tv.lengthSq()));
      vp.copy(vm).add(tmp.crossVectors(vm, tv));
      vm.add(tmp.crossVectors(vp, sv));
      s.v.copy(vm).addScaledVector(E, k * h / 2);
      s.x.addScaledVector(s.v, h); s.t += h;
    }
    const d = s.x.clone().sub(C);
    if (Math.abs(d.x) > HB.x || Math.abs(d.y) > HB.y || Math.abs(d.z) > HB.z) launch();
    dot.current.position.copy(s.x); glow.current.position.copy(s.x);
    trail.push(s.x.x, s.x.y, s.x.z);
    const vpar = Math.abs(s.v.y), vperp = Math.hypot(s.v.x, s.v.z) ;
    const a = q.alpha * Math.PI / 180, w = q.qm * q.B;
    const r = q.v * Math.sin(a) / w, T = 2 * Math.PI / w;
    setValues(ID, {
      '이론 반지름 r = mv⊥/|q|B': fmt(r, 3),
      '이론 주기 T = 2πm/|q|B': fmt(T, 3),
      '나선 간격 v∥·T': fmt(q.v * Math.cos(a) * T, 3),
      '현재 속력 |v|': fmt(s.v.length(), 4),
      'v⊥ / v∥': `${fmt(vperp, 3)} / ${fmt(vpar, 3)}`,
      'E×B 표류 속도 E/B': fmt(q.E / q.B, 3),
    }, q.E > 0 ? '전기장이 있으면 입자가 옆으로 표류합니다. 양·음전하 모두 같은 방향으로 표류하는지 확인해 보세요.'
      : '자기력은 속도에 늘 수직이라 일을 하지 않습니다. 속력 |v| 가 변하지 않는 것을 확인하세요.');
    sample(dt, [s.x.x - C.x, s.x.z - C.z]);
  });

  const grid = [];
  for (const gx of [-0.75, 0, 0.75]) for (const gz of [-0.4, 0.4]) grid.push([gx, gz]);
  const col = p.sign > 0 ? '#ef4444' : '#3b82f6';
  return (
    <Station id={ID}>
      {/* 자석 극판 (위 N, 아래 S) */}
      <mesh position={[C.x, C.y - HB.y - 0.05, C.z]} castShadow><boxGeometry args={[HB.x * 2 + 0.2, 0.06, HB.z * 2 + 0.2]} /><meshStandardMaterial color="#3b82f6" metalness={0.4} roughness={0.4} /></mesh>
      <mesh position={[C.x, C.y + HB.y + 0.05, C.z]}><boxGeometry args={[HB.x * 2 + 0.2, 0.06, HB.z * 2 + 0.2]} /><meshStandardMaterial color="#ef4444" metalness={0.4} roughness={0.4} transparent opacity={0.35} /></mesh>
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b], i) => (
        <mesh key={i} position={[C.x + a * (HB.x + 0.06), (TABLE_TOP + C.y + HB.y) / 2 + 0.03, C.z + b * (HB.z + 0.06)]}><cylinderGeometry args={[0.02, 0.02, C.y + HB.y - TABLE_TOP + 0.06, 8]} /><meshStandardMaterial color="#64748b" /></mesh>
      ))}
      <lineSegments position={C.toArray()}>
        <edgesGeometry args={[new THREE.BoxGeometry(HB.x * 2, HB.y * 2, HB.z * 2)]} />
        <lineBasicMaterial color="#64748b" />
      </lineSegments>
      {grid.map(([gx, gz], i) => <Arrow key={i} from={[C.x + gx, C.y - HB.y + 0.05, C.z + gz]} dir={[0, 1, 0]} len={HB.y * 2 - 0.22} color="#6366f1" />)}
      {p.E > 0 && [-0.5, 0.5].map((gx, i) => <Arrow key={'e' + i} from={[C.x + gx, C.y + 0.45, C.z - HB.z + 0.05]} dir={[0, 0, 1]} len={HB.z * 2 - 0.2} color="#f59e0b" r={0.009 + 0.01 * p.E} />)}
      <Tag position={[C.x - HB.x + 0.1, C.y + HB.y + 0.16, C.z]}>B ↑ (N 극 위)</Tag>
      {p.E > 0 && <Tag position={[C.x + 0.5, C.y + 0.62, C.z + HB.z]}>E (앞쪽)</Tag>}
      <primitive object={trail.line} />
      <mesh ref={dot}><sphereGeometry args={[0.035, 20, 20]} /><meshStandardMaterial color={col} emissive={col} emissiveIntensity={0.8} /></mesh>
      <mesh ref={glow}><sphereGeometry args={[0.07, 16, 16]} /><meshBasicMaterial color={col} transparent opacity={0.25} depthWrite={false} /></mesh>
    </Station>
  );
}
