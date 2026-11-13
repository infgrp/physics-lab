import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Station, Tag, TABLE_TOP } from '../common';
import { useSim, useParams, useCommand, useSampler, setValues, initSeries, fmt } from '../sim';

const ID = 'doppler';
const C = 0.42;          // 화면 속 소리 속력 (단위/초)
const TE = 0.3;          // 화면 속 파면 방출 간격 (초)
const XS = -1.25, XE = 1.25, OBS = 1.48, Y = TABLE_TOP + 0.02;
const NR = 64;

export default function Doppler() {
  const [p, pr] = useParams(ID);
  const rings = useRef([]), src = useRef();
  const st = useRef(null);
  const sample = useSampler(ID, 0.05);
  const geo = useMemo(() => { const g = new THREE.RingGeometry(0.985, 1, 128); g.rotateX(-Math.PI / 2); return g; }, []);

  const restart = () => {
    st.current = { t: 0, x: XS, em: [], next: 0, arr: { L: [], R: [] }, fL: NaN, fR: NaN };
    initSeries(ID, [{ label: '앞 관측자 (Hz)', color: '#0ea5e9' }, { label: '뒤 관측자 (Hz)', color: '#f97316' }]);
  };
  useEffect(restart, [p.M]);
  useCommand(ID, (n) => n === 'restart' && restart());

  useSim((dt) => {
    const s = st.current; if (!s) return;
    const q = pr.current, vs = q.M * C;
    s.t += dt; s.x += vs * dt;
    if (s.x > XE) { restart(); return; }
    while (s.t >= s.next) { s.em.push({ t: s.next, x: s.x - vs * (s.t - s.next), hitL: false, hitR: false }); s.next += TE; }
    // 관측자에 파면이 도착하는 시각 → 받은 진동수 = 1 / 도착 간격
    for (const e of s.em) {
      const r = C * (s.t - e.t);
      for (const side of ['R', 'L']) {
        const k = 'hit' + side, xo = side === 'R' ? OBS : -OBS;
        if (!e[k] && r >= Math.abs(xo - e.x)) { e[k] = true; s.arr[side].push(e.t + Math.abs(xo - e.x) / C); }
      }
    }
    const fOf = (a) => (a.length >= 2 ? q.f * TE / (a[a.length - 1] - a[a.length - 2]) : NaN);
    s.fR = fOf(s.arr.R); s.fL = fOf(s.arr.L);
    s.em = s.em.filter((e) => C * (s.t - e.t) < 3.2);
    // 고리 그리기
    for (let i = 0; i < NR; i++) {
      const m = rings.current[i], e = s.em[s.em.length - 1 - i];
      if (!m) continue;
      if (!e) { m.visible = false; continue; }
      const r = Math.max(0.001, C * (s.t - e.t));
      m.visible = true; m.position.set(e.x, Y + 0.001 * (i % 3), 0); m.scale.set(r, 1, r);
      m.material.opacity = Math.max(0, 0.85 - r / 3.4);
    }
    src.current.position.x = s.x;
    const v = 340, Ms = q.M;
    const thF = Ms < 1 ? q.f / (1 - Ms) : NaN, thB = q.f / (1 + Ms);
    const front = s.x < OBS;   // 앞 관측자는 아직 음원보다 앞에 있음
    setValues(ID, {
      '음원 속력': fmt(Ms * v, 0) + ' m/s (마하 ' + fmt(Ms, 2) + ')',
      '음원 진동수 f': q.f + ' Hz',
      '앞 관측자 이론 f·v/(v−vₛ)': Ms < 1 ? fmt(thF, 0) + ' Hz' : '충격파 (음원이 소리보다 먼저 도착)',
      '앞 관측자 측정': front && Number.isFinite(s.fR) && Ms < 1 ? fmt(s.fR, 0) + ' Hz' : '—',
      '뒤 관측자 이론 f·v/(v+vₛ)': fmt(thB, 0) + ' Hz',
      '뒤 관측자 측정': Number.isFinite(s.fL) ? fmt(s.fL, 0) + ' Hz' : '—',
      '마하 원뿔 반각 sin⁻¹(1/M)': Ms > 1 ? fmt(Math.asin(1 / Ms) * 180 / Math.PI, 1) + '°' : '—',
    }, Ms >= 1 ? '음원이 소리보다 빠르면 파면이 한 점에 겹쳐 충격파(소닉 붐)가 생깁니다.' : '음원 앞쪽은 파면 간격이 좁고(높은 소리), 뒤쪽은 넓습니다(낮은 소리).');
    sample(dt, [Ms < 1 ? s.fR : NaN, s.fL]);
  });

  return (
    <Station id={ID}>
      <mesh position={[0, TABLE_TOP + 0.005, 0]} receiveShadow><boxGeometry args={[3.1, 0.01, 1.5]} /><meshStandardMaterial color="#0f3b46" roughness={0.8} /></mesh>
      {Array.from({ length: NR }, (_, i) => (
        <mesh key={i} ref={(el) => (rings.current[i] = el)} geometry={geo} visible={false}>
          <meshBasicMaterial color="#5eead4" transparent opacity={0.8} depthWrite={false} />
        </mesh>
      ))}
      <group ref={src} position={[XS, TABLE_TOP + 0.08, 0]}>
        <mesh castShadow><sphereGeometry args={[0.06, 24, 24]} /><meshStandardMaterial color="#f59e0b" emissive="#f59e0b" emissiveIntensity={0.4} /></mesh>
        <mesh position={[0, -0.04, 0]}><cylinderGeometry args={[0.07, 0.08, 0.03, 20]} /><meshStandardMaterial color="#334155" /></mesh>
      </group>
      {[OBS, -OBS].map((x) => (
        <group key={x} position={[x, TABLE_TOP, 0]}>
          <mesh position={[0, 0.12, 0]} castShadow><cylinderGeometry args={[0.03, 0.03, 0.24, 12]} /><meshStandardMaterial color="#475569" /></mesh>
          <mesh position={[0, 0.27, 0]}><sphereGeometry args={[0.045, 16, 16]} /><meshStandardMaterial color={x > 0 ? '#0ea5e9' : '#f97316'} /></mesh>
        </group>
      ))}
      <Tag position={[OBS - 0.1, TABLE_TOP + 0.42, 0]}>앞 관측자</Tag>
      <Tag position={[-OBS + 0.1, TABLE_TOP + 0.42, 0]}>뒤 관측자</Tag>
    </Station>
  );
}
