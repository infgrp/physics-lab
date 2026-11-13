import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { Line2 } from 'three/examples/jsm/lines/Line2.js';
import { LineMaterial } from 'three/examples/jsm/lines/LineMaterial.js';
import { LineGeometry } from 'three/examples/jsm/lines/LineGeometry.js';
import { useStore } from './store';
import { BY_ID } from './experiments';

export const TABLE_TOP = 0.8;
const ActiveCtx = createContext({ active: false, id: null });

/* 실험대 하나: 책상 + 클릭하면 선택 + 전체 보기에서 이름표 */
export function Station({ id, children }) {
  const e = BY_ID[id];
  const active = useStore((s) => s.activeExp === id);
  const setActive = useStore((s) => s.setActiveExp);
  const [hover, setHover] = useState(false);
  const select = (ev) => { ev.stopPropagation(); if (!active) setActive(id); };
  return (
    <group position={e.position}>
      <mesh position={[0, TABLE_TOP / 2, 0]} castShadow receiveShadow onClick={select}
        onPointerOver={(ev) => { ev.stopPropagation(); setHover(true); if (!active) document.body.style.cursor = 'pointer'; }}
        onPointerOut={() => { setHover(false); document.body.style.cursor = 'auto'; }}>
        <boxGeometry args={[3.2, TABLE_TOP, 1.6]} />
        <meshStandardMaterial color={e.color} roughness={0.55} emissive={hover && !active ? '#38bdf8' : '#000000'} emissiveIntensity={0.18} />
      </mesh>
      <ActiveCtx.Provider value={useMemo(() => ({ active, id }), [active, id])}>{children}</ActiveCtx.Provider>
      {/* 이름표는 늘 붙여 두고, 보일지는 CSS(body 의 data-view·data-cat)가 정한다 */}
      <Html position={[0, TABLE_TOP - 0.05, 0.82]} center zIndexRange={[5, 0]}>
        <button className="station-tag" data-cat={e.cat} onClick={() => setActive(id)}><i>{e.icon}</i>{e.no}. {e.title}</button>
      </Html>
    </group>
  );
}

/* 3D 공간의 작은 글자표 (한글은 DOM 으로 그려야 깨지지 않는다) */
export function Tag({ position, children, className = '' }) {
  const { active, id } = useContext(ActiveCtx);
  if (!active) return null;
  return (
    <Html position={position} center zIndexRange={[4, 0]} style={{ pointerEvents: 'none' }}>
      <div className={'tag3d ' + className} data-st={id}>{children}</div>
    </Html>
  );
}

/* 굵은 선 (three.js Line2). 색·굵기를 재질에 직접 넣어 확실하게 적용한다. */
export function FatLine({ points, color = '#ffffff', lineWidth = 1, dashed = false, dashSize = 0.05, gapSize = 0.05, transparent = false, opacity = 1 }) {
  const size = useThree((s) => s.size);
  const line = useMemo(() => new Line2(new LineGeometry(), new LineMaterial()), []);
  const key = JSON.stringify(points);
  useLayoutEffect(() => {
    const flat = points.flatMap((p) => (Array.isArray(p) ? [p[0], p[1], p[2] ?? 0] : [p.x, p.y, p.z]));
    const g = new LineGeometry(); g.setPositions(flat);
    line.geometry.dispose(); line.geometry = g; line.computeLineDistances();
  }, [key]);
  useLayoutEffect(() => {
    const m = line.material;
    m.color.set(color); m.linewidth = lineWidth; m.dashed = dashed; m.dashSize = dashSize; m.gapSize = gapSize;
    m.transparent = transparent || opacity < 1; m.opacity = opacity; m.resolution.set(size.width, size.height); m.needsUpdate = true;
  }, [color, lineWidth, dashed, dashSize, gapSize, transparent, opacity, size.width, size.height]);
  useEffect(() => () => { line.geometry.dispose(); line.material.dispose(); }, []);
  return <primitive object={line} />;
}
