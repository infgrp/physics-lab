import { create } from 'zustand';
import { EXPERIMENTS } from './experiments';

export const DEFAULTS = Object.fromEntries(EXPERIMENTS.map(e => [e.id,
  Object.fromEntries(e.controls.filter(c => c.key).map(c => [c.key, c.default]))]));

// 화면에 영향을 주는 값만 상태로 둔다. 매 프레임 바뀌는 계측값은 telemetry.js 에 따로 둔다.
export const useStore = create((set) => ({
  activeExp: null,
  setActiveExp: (id) => set({ activeExp: id || null }),
  isPaused: false,
  togglePause: () => set((s) => ({ isPaused: !s.isPaused })),
  timeScale: 1,
  setTimeScale: (v) => set({ timeScale: v }),
  params: DEFAULTS,
  setParam: (id, key, v) => set((s) => ({ params: { ...s.params, [id]: { ...s.params[id], [key]: v } } })),
  setParams: (id, obj) => set((s) => ({ params: { ...s.params, [id]: { ...s.params[id], ...obj } } })),
  resetParams: (id) => set((s) => ({ params: { ...s.params, [id]: DEFAULTS[id] } })),
  // 화면 설정
  cat: 'all', setCat: (c) => set({ cat: c }),
  camNonce: 0, resetCam: () => set((s) => ({ camNonce: s.camNonce + 1 })),
  lite: (() => { try { return localStorage.getItem('lab-lite') === '1'; } catch { return false; } })(),
  setLite: (v) => { try { localStorage.setItem('lab-lite', v ? '1' : '0'); } catch {} set({ lite: v }); },
  fold: { ctl: false, meas: typeof innerWidth !== 'undefined' && innerWidth < 760 }, toggleFold: (k) => set((s) => ({ fold: { ...s.fold, [k]: !s.fold[k] } })),
  // 실험에 보내는 명령 (발사·주행 시작 등). n 이 바뀌면 실험이 반응한다.
  cmd: {},
  trigger: (id, name) => set((s) => ({ cmd: { ...s.cmd, [id]: { name, n: (s.cmd[id]?.n || 0) + 1 } } })),
}));
