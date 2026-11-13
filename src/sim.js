// 시뮬레이션 공통 도구
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useStore } from './store';

/* ---------- 계측값 (React 상태 밖에 두고 HUD 가 주기적으로 읽는다) ---------- */
export const TM = {};   // id -> { values: {}, series: [{label, color, data: []}], note }
const slot = (id) => (TM[id] ||= { values: {}, series: [], note: '' });
export const setValues = (id, values, note = '') => { const s = slot(id); s.values = values; s.note = note; };
export const initSeries = (id, defs) => { slot(id).series = defs.map(d => ({ ...d, data: [] })); };
export function pushSample(id, vals, max = 300) {
  for (const [i, v] of vals.entries()) {
    const s = slot(id).series[i]; if (!s) continue;
    s.data.push(v); if (s.data.length > max) s.data.shift();
  }
}

/* ---------- 프레임마다 실제 시간 × 배속 만큼 진행 (정지 중에는 멈춤) ---------- */
export function useSim(step) {
  const ref = useRef(step); ref.current = step;
  useFrame((_, delta) => {
    const { isPaused, timeScale } = useStore.getState();
    if (isPaused) return;
    ref.current(Math.min(delta, 0.05) * timeScale);
  });
}

/* ---------- 실험 매개변수: 렌더에는 상태로, 프레임 계산에는 ref 로 ---------- */
export function useParams(id) {
  const p = useStore((s) => s.params[id]);
  const ref = useRef(p); ref.current = p;
  return [p, ref];
}

/* ---------- 명령(발사 등) 받기 ---------- */
export function useCommand(id, handler) {
  const cmd = useStore((s) => s.cmd[id]);
  const h = useRef(handler); h.current = handler;
  useEffect(() => { if (cmd) h.current(cmd.name); }, [cmd]);
}

/* ---------- 일정한 간격으로 표본 기록 ---------- */
export function useSampler(id, every = 1 / 30) {
  const acc = useRef(0);
  return (dt, vals) => { acc.current += dt; if (acc.current >= every) { acc.current %= every; pushSample(id, vals); } };
}

/* ---------- 자취 선 (최근 max 개 점) ---------- */
export function useTrail(max, color, opacity = 1) {
  return useMemo(() => {
    const g = new THREE.BufferGeometry();
    const arr = new Float32Array(max * 3);
    g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    g.setDrawRange(0, 0);
    const line = new THREE.Line(g, new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity }));
    line.frustumCulled = false;
    let n = 0;
    return {
      line,
      push(x, y, z) {
        if (n < max) { arr[n * 3] = x; arr[n * 3 + 1] = y; arr[n * 3 + 2] = z; n++; }
        else { arr.copyWithin(0, 3); arr[(max - 1) * 3] = x; arr[(max - 1) * 3 + 1] = y; arr[(max - 1) * 3 + 2] = z; }
        g.attributes.position.needsUpdate = true; g.setDrawRange(0, n);
      },
      clear() { n = 0; g.setDrawRange(0, 0); },
    };
  }, [max, color, opacity]);
}

/* ---------- 두 점을 잇는 막대(원기둥) 배치 ---------- */
const _up = new THREE.Vector3(0, 1, 0), _d = new THREE.Vector3();
export function placeRod(mesh, a, b) {
  _d.subVectors(b, a); const len = _d.length();
  mesh.position.copy(a).addScaledVector(_d, 0.5);
  mesh.scale.set(1, Math.max(len, 1e-4), 1);
  if (len > 1e-6) mesh.quaternion.setFromUnitVectors(_up, _d.normalize());
}

export const fmt = (v, d = 2) => (Number.isFinite(v) ? v.toFixed(d) : '—');
