import { useEffect, useRef, useState } from 'react';
import { Station, Tag, TABLE_TOP } from '../common';
import { useSim, useParams, useCommand, useSampler, setValues, initSeries, fmt } from '../sim';

const ID = 'collision';
const W = 0.22;                 // 수레 길이 (m, 화면 단위와 같음)
const END = 1.42;               // 트랙 끝 (완충기 안쪽 면)
const Y = TABLE_TOP + 0.17;

export default function Collision() {
  const [p, pr] = useParams(ID);
  const c1 = useRef(), c2 = useRef();
  const sim = useRef(null);
  const [msg, setMsg] = useState(null);
  const sample = useSampler(ID);

  const reset = (run = false) => {
    const q = pr.current;
    sim.current = { x1: -0.75, x2: 0.75, v1: run ? q.v1 : 0, v2: run ? q.v2 : 0, run, t: 0, before: null, after: null };
    setMsg(run && q.v1 <= q.v2 ? '수레1이 수레2보다 느려서 충돌하지 않습니다' : null);
    initSeries(ID, [{ label: '수레1 속도 (m/s)', color: '#2563eb' }, { label: '수레2 속도 (m/s)', color: '#dc2626' }]);
  };
  useEffect(() => reset(false), [p.m1, p.m2, p.v1, p.v2, p.e]);
  useCommand(ID, (n) => n === 'launch' && reset(true));

  useSim((dt) => {
    const s = sim.current; if (!s) return;
    const { m1, m2, e } = pr.current;
    if (s.run) {
      const n = Math.ceil(dt / 0.001), h = dt / n;
      for (let i = 0; i < n; i++) {
        s.x1 += s.v1 * h; s.x2 += s.v2 * h; s.t += h;
        // 서로 다가갈 때만 충돌 처리
        if (s.x2 - s.x1 <= W && s.v1 > s.v2) {
          const P = m1 * s.v1 + m2 * s.v2;
          s.before = { P, K: 0.5 * m1 * s.v1 ** 2 + 0.5 * m2 * s.v2 ** 2 };
          const v1f = (P - m2 * e * (s.v1 - s.v2)) / (m1 + m2);
          const v2f = (P + m1 * e * (s.v1 - s.v2)) / (m1 + m2);
          s.v1 = v1f; s.v2 = v2f;
          const mid = (s.x1 + s.x2) / 2; s.x1 = mid - W / 2; s.x2 = mid + W / 2;
          s.after = { P: m1 * s.v1 + m2 * s.v2, K: 0.5 * m1 * s.v1 ** 2 + 0.5 * m2 * s.v2 ** 2 };
        }
        // 트랙 끝 완충기에서 멈춤
        if (s.x1 - W / 2 < -END) { s.x1 = -END + W / 2; s.v1 = 0; }
        if (s.x2 + W / 2 > END) { s.x2 = END - W / 2; s.v2 = 0; }
        if (s.x1 + W / 2 > END) { s.x1 = END - W / 2; s.v1 = 0; }
        if (s.x2 - W / 2 < -END) { s.x2 = -END + W / 2; s.v2 = 0; }
      }
      sample(dt, [s.v1, s.v2]);
    }
    c1.current.position.x = s.x1; c2.current.position.x = s.x2;
    const P = m1 * s.v1 + m2 * s.v2, K = 0.5 * m1 * s.v1 ** 2 + 0.5 * m2 * s.v2 ** 2;
    const b = s.before, a = s.after;
    setValues(ID, {
      '수레1 / 수레2 속도': `${fmt(s.v1)} / ${fmt(s.v2)} m/s`,
      '총 운동량 (지금)': fmt(P, 3) + ' kg·m/s',
      '총 운동 에너지 (지금)': fmt(K, 3) + ' J',
      '충돌 전 운동량 → 후': b ? `${fmt(b.P, 3)} → ${fmt(a.P, 3)}` : '충돌 전',
      '충돌 전 운동 에너지 → 후': b ? `${fmt(b.K, 3)} → ${fmt(a.K, 3)} J` : '충돌 전',
      '운동 에너지 손실': b ? fmt(100 * (1 - a.K / b.K), 1) + ' %' : '—',
    }, '‘주행 시작’을 누르세요. 반발 계수를 0, 0.5, 1 로 바꿔 운동 에너지 손실을 비교해 보세요.');
  });

  const s1 = 0.7 + 0.3 * Math.cbrt(p.m1), s2 = 0.7 + 0.3 * Math.cbrt(p.m2);
  return (
    <Station id={ID}>
      {/* 에어트랙 */}
      <mesh position={[0, TABLE_TOP + 0.06, 0]} castShadow receiveShadow><boxGeometry args={[3.0, 0.08, 0.16]} /><meshStandardMaterial color="#94a3b8" metalness={0.7} roughness={0.25} /></mesh>
      {[-1, 1].map((k) => (
        <mesh key={k} position={[k * (END + 0.04), TABLE_TOP + 0.16, 0]} castShadow><boxGeometry args={[0.08, 0.14, 0.22]} /><meshStandardMaterial color="#334155" /></mesh>
      ))}
      {/* 공기 구멍 무늬 */}
      {Array.from({ length: 28 }, (_, i) => (
        <mesh key={i} position={[-1.35 + i * 0.1, TABLE_TOP + 0.101, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.008, 8]} /><meshBasicMaterial color="#475569" /></mesh>
      ))}
      <group ref={c1} position={[-0.75, Y, 0]}>
        <mesh scale={[1, s1, 1]} castShadow><boxGeometry args={[W, 0.1, 0.2]} /><meshStandardMaterial color="#2563eb" metalness={0.2} roughness={0.35} /></mesh>
        <Tag position={[0, 0.16, 0]}>m₁ {p.m1.toFixed(1)} kg</Tag>
      </group>
      <group ref={c2} position={[0.75, Y, 0]}>
        <mesh scale={[1, s2, 1]} castShadow><boxGeometry args={[W, 0.1, 0.2]} /><meshStandardMaterial color="#dc2626" metalness={0.2} roughness={0.35} /></mesh>
        <Tag position={[0, 0.16, 0]}>m₂ {p.m2.toFixed(1)} kg</Tag>
      </group>
      {msg && <Tag position={[0, TABLE_TOP + 0.6, 0]} className="big">{msg}</Tag>}
    </Station>
  );
}
