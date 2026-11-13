import { useEffect, useMemo, useRef, useState } from 'react';
import { Station, Tag, TABLE_TOP } from '../common';
import { FatLine as Line } from '../common';
import { useSim, useParams, useCommand, useSampler, useTrail, setValues, initSeries, fmt } from '../sim';

const ID = 'projectile';
const G = 9.8;
const S = 0.3;                         // 화면 축척: 1 m → 0.3
const X0 = -1.35, Y0 = TABLE_TOP + 0.08; // 발사점(물리 원점)의 화면 좌표
const MD = 3.0, MH = 2.0;               // 원숭이 위치 (발사점 기준, m)
const toScreen = (x, y) => [X0 + x * S, Y0 + y * S, 0];

export default function Projectile() {
  const [p, pr] = useParams(ID);
  const ball = useRef(), monkey = useRef(), barrel = useRef();
  const sim = useRef({ t: 0, flying: false, x: 0, y: 0, my: MH, hit: false, maxY: 0, done: false });
  const [badge, setBadge] = useState(null);
  const trail = useTrail(400, '#2563eb', 0.8);
  const sample = useSampler(ID);
  const aim = (pp) => (pp.monkey ? Math.atan2(MH, MD) : pp.angle * Math.PI / 180);

  const reset = () => {
    sim.current = { t: 0, flying: false, x: 0, y: 0, my: MH, hit: false, maxY: 0, done: false };
    trail.clear(); setBadge(null);
    initSeries(ID, [{ label: '공의 높이 y (m)', color: '#2563eb' }, { label: '원숭이 높이 (m)', color: '#a16207' }]);
  };
  useEffect(reset, [p.v0, p.angle, p.monkey]);
  useCommand(ID, (n) => { if (n === 'fire') { reset(); sim.current.flying = true; } });

  useSim((dt) => {
    const s = sim.current, pp = pr.current, th = aim(pp);
    barrel.current.rotation.z = th;
    if (s.flying) {
      s.t += dt;
      // 해석해로 위치 계산 (오차 없음)
      s.x = pp.v0 * Math.cos(th) * s.t;
      s.y = pp.v0 * Math.sin(th) * s.t - 0.5 * G * s.t * s.t;
      if (pp.monkey) s.my = Math.max(0, MH - 0.5 * G * s.t * s.t);
      s.maxY = Math.max(s.maxY, s.y);
      if (pp.monkey && Math.hypot(s.x - MD, s.y - s.my) < 0.22) { s.flying = false; s.hit = true; setBadge('명중! 공과 원숭이가 같은 높이만큼 떨어졌습니다'); }
      else if (s.y <= 0 && s.t > 0.01) {
        // 바닥 착지 시각을 정확히 맞춤
        const tl = 2 * pp.v0 * Math.sin(th) / G; s.t = tl; s.x = pp.v0 * Math.cos(th) * tl; s.y = 0;
        s.flying = false; s.done = true;
        if (pp.monkey) setBadge('바닥에 먼저 닿았습니다 — 속력을 높여 보세요');
      }
      trail.push(...toScreen(s.x, s.y));
      sample(dt, [s.y, pp.monkey ? s.my : NaN]);
    }
    ball.current.position.set(...toScreen(s.x, s.y));
    if (monkey.current) monkey.current.position.set(...toScreen(MD, s.my));
    const v = pp.v0, sn = Math.sin(th), cs = Math.cos(th);
    setValues(ID, {
      '발사 각도': fmt(th * 180 / Math.PI, 1) + '°',
      '이론 도달 거리 v²sin2θ/g': fmt(v * v * Math.sin(2 * th) / G) + ' m',
      '이론 최고 높이': fmt((v * sn) ** 2 / (2 * G)) + ' m',
      '이론 체공 시간': fmt(2 * v * sn / G) + ' s',
      '측정: 시간 / 수평 거리': `${fmt(s.t)} s / ${fmt(s.x)} m`,
      '측정: 최고 높이': fmt(s.maxY) + ' m',
      '수평 속도 (일정)': fmt(v * cs) + ' m/s',
    }, pp.monkey ? '속력을 바꿔도 (바닥에 닿기 전이면) 항상 명중하는지 확인해 보세요.' : '같은 속력에서 45°일 때 가장 멀리 날아갑니다. 30°와 60°를 비교해 보세요.');
  });

  // 예상 궤적 (점선)
  const path = useMemo(() => {
    const th = aim(p), tl = 2 * p.v0 * Math.sin(th) / G, pts = [];
    for (let i = 0; i <= 60; i++) { const t = tl * i / 60; pts.push(toScreen(p.v0 * Math.cos(th) * t, p.v0 * Math.sin(th) * t - 0.5 * G * t * t)); }
    return pts;
  }, [p.v0, p.angle, p.monkey]);
  const [mx, my] = toScreen(MD, MH);

  return (
    <Station id={ID}>
      {/* 발사대 */}
      <mesh position={[X0, TABLE_TOP + 0.04, 0]} castShadow><boxGeometry args={[0.22, 0.08, 0.22]} /><meshStandardMaterial color="#334155" /></mesh>
      <group ref={barrel} position={[X0, Y0, 0]}>
        <mesh position={[0.11, 0, 0]} rotation={[0, 0, -Math.PI / 2]} castShadow><cylinderGeometry args={[0.035, 0.045, 0.24, 20]} /><meshStandardMaterial color="#1e3a8a" metalness={0.5} roughness={0.3} /></mesh>
      </group>
      <Line points={path} color="#60a5fa" dashed dashSize={0.04} gapSize={0.03} lineWidth={1.2} transparent opacity={0.7} />
      <primitive object={trail.line} />
      <mesh ref={ball} castShadow><sphereGeometry args={[0.045, 24, 24]} /><meshStandardMaterial color="#2563eb" metalness={0.3} roughness={0.3} /></mesh>
      {/* 원숭이와 나무 */}
      {p.monkey && (
        <>
          <mesh position={[mx + 0.22, (TABLE_TOP + my) / 2 + 0.05, -0.05]} castShadow><cylinderGeometry args={[0.035, 0.05, my - TABLE_TOP + 0.1, 12]} /><meshStandardMaterial color="#78350f" /></mesh>
          <mesh position={[mx + 0.1, my + 0.06, -0.05]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.015, 0.015, 0.26, 8]} /><meshStandardMaterial color="#78350f" /></mesh>
          <group ref={monkey}>
            <mesh castShadow><sphereGeometry args={[0.07, 20, 20]} /><meshStandardMaterial color="#a16207" /></mesh>
            <mesh position={[0, 0.09, 0]}><sphereGeometry args={[0.05, 20, 20]} /><meshStandardMaterial color="#ca8a04" /></mesh>
          </group>
          <Line points={[[X0, Y0, 0], [mx, my, 0]]} color="#f87171" dashed dashSize={0.03} gapSize={0.03} lineWidth={1} transparent opacity={0.6} />
        </>
      )}
      {badge && <Tag position={[0, TABLE_TOP + 1.55, 0]} className="big">{badge}</Tag>}
    </Station>
  );
}
