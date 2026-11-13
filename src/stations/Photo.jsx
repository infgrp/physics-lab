import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Station, Tag, TABLE_TOP } from '../common';
import { FatLine as Line } from '../common';
import { useSim, useParams, useSampler, setValues, initSeries, fmt } from '../sim';
import { useEffect } from 'react';

const ID = 'photo';
const WORK = { Cs: 2.14, Na: 2.28, Zn: 4.33, Cu: 4.65 };
const NAME = { Cs: '세슘', Na: '나트륨', Zn: '아연', Cu: '구리' };
const MCOL = { Cs: '#d4b483', Na: '#c0c7cf', Zn: '#a8b3bd', Cu: '#c47a4a' };
const CY = TABLE_TOP + 0.42, XC = -0.55, XA = 0.55, D = XA - XC;   // 음극·양극 위치
const KV = 0.9;                // 화면 속력 = KV·√(운동 에너지[eV])
const MAXE = 260;
const _o = new THREE.Object3D();

// 파장(nm) → 보이는 색 (자외선은 보라빛으로 흐리게)
export function wlColor(wl) {
  let r = 0, g = 0, b = 0;
  if (wl < 380) { r = 0.45; g = 0.2; b = 0.9; }
  else if (wl < 440) { r = -(wl - 440) / 60; b = 1; }
  else if (wl < 490) { g = (wl - 440) / 50; b = 1; }
  else if (wl < 510) { g = 1; b = -(wl - 510) / 20; }
  else if (wl < 580) { r = (wl - 510) / 70; g = 1; }
  else if (wl < 645) { r = 1; g = -(wl - 645) / 65; }
  else { r = 1; }
  return new THREE.Color(r, g, b);
}

export default function Photo() {
  const [p, pr] = useParams(ID);
  const inst = useRef(), needle = useRef();
  const st = useRef({ e: Array.from({ length: MAXE }, () => ({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 })), acc: 0, hits: 0, I: 0 });
  const sample = useSampler(ID, 0.1);
  useEffect(() => initSeries(ID, [{ label: '광전류 (상댓값)', color: '#ec4899' }]), []);

  const hf = 1240 / p.wl, W = WORK[p.metal], Kmax = hf - W;
  useSim((dt) => {
    const s = st.current, q = pr.current;
    const Ephot = 1240 / q.wl, K = Ephot - WORK[q.metal];
    // 방출: 세기에 비례, 광자 에너지가 일함수보다 클 때만
    if (K > 0 && q.I > 0) {
      s.acc += dt * q.I * 0.9;
      while (s.acc >= 1) {
        s.acc -= 1;
        const e = s.e.find((x) => !x.on); if (!e) break;
        const ke = Math.random() * K, sp = KV * Math.sqrt(ke) + 0.02;
        const th = (Math.random() - 0.5) * 0.9, ph = Math.random() * Math.PI * 2;
        Object.assign(e, { on: true, x: XC + 0.03, y: (Math.random() - 0.5) * 0.26, z: (Math.random() - 0.5) * 0.26,
          vx: sp * Math.cos(th), vy: sp * Math.sin(th) * Math.cos(ph), vz: sp * Math.sin(th) * Math.sin(ph) });
      }
    }
    // 전기장: 양극 전압 V 이면 가속도 a = KV²·V/(2D)  (½·(v/KV)² = 운동 에너지 → 전위차만큼 변화)
    const a = KV * KV * q.V / (2 * D);
    let n = 0;
    for (const e of s.e) {
      if (!e.on) continue;
      e.vx += a * dt; e.x += e.vx * dt; e.y += e.vy * dt * 0.3; e.z += e.vz * dt * 0.3;
      e.y = THREE.MathUtils.clamp(e.y, -0.2, 0.2); e.z = THREE.MathUtils.clamp(e.z, -0.2, 0.2);
      if (e.x >= XA) { e.on = false; s.hits++; continue; }
      if (e.x < XC + 0.02 && e.vx < 0) { e.on = false; continue; }
      _o.position.set(e.x, CY + e.y, e.z); _o.updateMatrix(); inst.current.setMatrixAt(n++, _o.matrix);
    }
    inst.current.count = n; inst.current.instanceMatrix.needsUpdate = true;
    // 전류 = 양극에 도달한 전자 수 / 시간 (지수 평균)
    if (dt > 0) { s.I += (s.hits / dt - s.I) * Math.min(1, dt / 0.8); s.hits = 0; }
    needle.current.rotation.z = -THREE.MathUtils.clamp(s.I / 60, 0, 1) * 1.1 + 0.55;
    const frac = K <= 0 ? 0 : q.V >= 0 ? 1 : THREE.MathUtils.clamp(1 + q.V / K, 0, 1);
    setValues(ID, {
      '광자 에너지 hf = 1240/λ': fmt(Ephot, 2) + ' eV',
      ['일함수 W (' + NAME[q.metal] + ')']: fmt(WORK[q.metal], 2) + ' eV',
      '광전자 최대 운동 에너지': K > 0 ? fmt(K, 2) + ' eV' : '전자 방출 없음',
      '정지 전압 V₀ = Kₘₐₓ/e': K > 0 ? fmt(K, 2) + ' V' : '—',
      '한계 파장 λ₀ = 1240/W': fmt(1240 / WORK[q.metal], 0) + ' nm',
      '광전류 (측정)': fmt(s.I, 1),
      '광전류 (이론)': fmt(q.I * 0.9 * frac, 1),
    }, K <= 0 ? '빛의 세기를 100 % 로 올려도 전자가 나오지 않습니다. 파장을 줄여(진동수를 키워) 보세요.'
      : q.V < 0 ? '역전압을 키우면 느린 전자부터 되돌아갑니다. 전류가 0 이 되는 전압이 정지 전압입니다.'
      : '빛의 세기를 바꾸면 전류(전자 수)만 바뀌고, 최대 운동 에너지는 그대로입니다.');
    sample(dt, [s.I]);
  });

  const col = useMemo(() => wlColor(p.wl), [p.wl]);
  const lamp = [-1.15, TABLE_TOP + 0.95, 0.35];
  const beamGeo = useMemo(() => {
    const from = new THREE.Vector3(...lamp), to = new THREE.Vector3(XC + 0.03, CY, 0);
    const len = from.distanceTo(to);
    const g = new THREE.CylinderGeometry(0.03, 0.16, len, 32, 1, true); g.translate(0, -len / 2, 0);
    const m = new THREE.Matrix4().lookAt(from, to, new THREE.Vector3(0, 1, 0));
    const q = new THREE.Quaternion().setFromRotationMatrix(m).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2));
    return { g, q, from };
  }, []);

  return (
    <Station id={ID}>
      {/* 진공관 */}
      <mesh position={[0, CY, 0]} rotation={[0, 0, Math.PI / 2]}>
        <capsuleGeometry args={[0.3, 1.25, 8, 32]} />
        <meshPhysicalMaterial color="#e0f2fe" transparent opacity={0.16} roughness={0.05} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
      {/* 음극 금속판 · 양극 */}
      <mesh position={[XC, CY, 0]} castShadow><boxGeometry args={[0.03, 0.36, 0.36]} /><meshStandardMaterial color={MCOL[p.metal]} metalness={0.9} roughness={0.25} /></mesh>
      <mesh position={[XA, CY, 0]}><boxGeometry args={[0.02, 0.3, 0.3]} /><meshStandardMaterial color="#64748b" metalness={0.8} roughness={0.3} /></mesh>
      {[-0.4, 0.4].map((x) => <mesh key={x} position={[x * 1.6, (TABLE_TOP + CY - 0.3) / 2 + 0.02, 0]}><boxGeometry args={[0.05, CY - 0.3 - TABLE_TOP + 0.04, 0.2]} /><meshStandardMaterial color="#94a3b8" /></mesh>)}
      {/* 광원과 빛 */}
      <mesh position={lamp} castShadow><sphereGeometry args={[0.07, 20, 20]} /><meshStandardMaterial color={col} emissive={col} emissiveIntensity={p.I / 40} /></mesh>
      <mesh geometry={beamGeo.g} position={beamGeo.from} quaternion={beamGeo.q}>
        <meshBasicMaterial color={col} transparent opacity={0.08 + 0.3 * p.I / 100} depthWrite={false} side={THREE.DoubleSide} blending={THREE.AdditiveBlending} />
      </mesh>
      {/* 광전자 */}
      <instancedMesh ref={inst} args={[null, null, MAXE]} frustumCulled={false}>
        <sphereGeometry args={[0.012, 8, 8]} /><meshBasicMaterial color="#38bdf8" />
      </instancedMesh>
      {/* 전류계 */}
      <group position={[0.9, TABLE_TOP + 0.3, -0.5]}>
        <mesh castShadow><boxGeometry args={[0.46, 0.5, 0.1]} /><meshStandardMaterial color="#1e293b" /></mesh>
        <mesh position={[0, 0.04, 0.051]}><circleGeometry args={[0.19, 40, Math.PI * 0.15, Math.PI * 0.7]} /><meshBasicMaterial color="#f8fafc" /></mesh>
        <group ref={needle} position={[0, -0.09, 0.056]}><mesh position={[0, 0.1, 0]}><planeGeometry args={[0.008, 0.2]} /><meshBasicMaterial color="#db2777" /></mesh></group>
      </group>
      <Line points={[[XC, CY - 0.18, 0], [XC, TABLE_TOP + 0.01, 0.1], [0.75, TABLE_TOP + 0.01, -0.45]]} color="#111827" lineWidth={2} />
      <Line points={[[XA, CY - 0.15, 0], [XA, TABLE_TOP + 0.01, -0.1], [1.05, TABLE_TOP + 0.01, -0.45]]} color="#b91c1c" lineWidth={2} />
      <Tag position={[0.9, TABLE_TOP + 0.65, -0.5]}>전류계</Tag>
      <Tag position={[XC, CY + 0.42, 0]}>{NAME[p.metal]} (음극)</Tag>
      <Tag position={[XA, CY + 0.42, 0]}>양극 {p.V >= 0 ? '+' : ''}{p.V.toFixed(2)} V</Tag>
      <Tag position={[lamp[0], lamp[1] + 0.16, lamp[2]]}>{p.wl} nm{p.wl < 380 ? ' (자외선)' : ''}</Tag>
      {Kmax <= 0 && <Tag position={[0, CY + 0.6, 0]} className="big">hf &lt; W — 전자가 나오지 않음</Tag>}
    </Station>
  );
}
