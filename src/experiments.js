// 실험 목록: 분야·위치·카메라·조작 항목·원리 설명을 한곳에서 정의한다.
// 조작 항목: 슬라이더(기본) | select(선택지 4개 이하면 버튼 묶음으로 표시) | toggle | button(action: 명령, set: 값 일괄 변경)
export const CATEGORIES = [
  { id: 'all', label: '전체' },
  { id: 'mech', label: '역학', color: '#2563eb' },
  { id: 'heat', label: '열', color: '#ea580c' },
  { id: 'em', label: '전자기', color: '#7c3aed' },
  { id: 'wave', label: '파동·빛', color: '#0891b2' },
  { id: 'modern', label: '현대 물리', color: '#db2777' },
];

const LIST = [
  /* ------------------------------------------------------------------ 역학 */
  {
    id: 'pendulum', cat: 'mech', icon: '⏱', title: '진자와 단진동', color: '#e2e8f0', cam: { h: 2.7, d: 4.6, ly: 1.9 },
    principle: '진폭이 작을 때 주기 T = 2π√(L/g) 는 추의 질량·진폭과 무관하고, 줄 길이와 중력 가속도에만 의존합니다. 진폭이 커지면 실제 주기는 조금 길어집니다.',
    controls: [
      { key: 'L', label: '줄 길이', min: 0.5, max: 2.0, step: 0.05, default: 1.2, unit: 'm' },
      { key: 'angle', label: '처음 각도', min: 5, max: 80, step: 1, default: 20, unit: '°' },
      { key: 'm', label: '추의 질량', min: 0.1, max: 2, step: 0.1, default: 0.5, unit: 'kg' },
      { key: 'g', type: 'select', label: '중력 가속도', default: 9.8,
        options: [[9.8, '지구'], [1.62, '달'], [3.71, '화성'], [24.8, '목성']] },
      { key: 'damp', label: '공기 저항', min: 0, max: 0.5, step: 0.01, default: 0 },
      { type: 'button', action: 'release', label: '다시 놓기' },
    ],
  },
  {
    id: 'projectile', cat: 'mech', icon: '🎯', title: '포물선 운동과 원숭이 사냥', color: '#cbd5e1', cam: { h: 2.3, d: 3.9, ly: 1.35 },
    principle: '수평 방향은 등속 운동, 연직 방향은 중력에 의한 등가속도 운동입니다. 원숭이 사냥: 원숭이를 겨누고 쏘는 순간 원숭이가 떨어지면 둘이 같은 가속도로 낙하하므로, 공이 바닥에 닿기 전에 도달하기만 하면 속력과 관계없이 명중합니다.',
    controls: [
      { key: 'v0', label: '발사 속력', min: 3, max: 9, step: 0.1, default: 6.5, unit: 'm/s' },
      { key: 'angle', label: '발사 각도', min: 10, max: 80, step: 1, default: 45, unit: '°' },
      { key: 'monkey', type: 'toggle', label: '원숭이 사냥 모드 (자동 조준)', default: false },
      { type: 'button', action: 'fire', label: '발사' },
    ],
  },
  {
    id: 'collision', cat: 'mech', icon: '💥', title: '충돌과 운동량 보존', color: '#e2e8f0', cam: { h: 2.2, d: 3.4, ly: 0.95 },
    principle: '외력이 없으면 충돌 전후 운동량의 합이 보존됩니다: m₁v₁ + m₂v₂ = m₁v₁′ + m₂v₂′. 반발 계수 e = −(v₁′ − v₂′)/(v₁ − v₂). e = 1 이면 운동 에너지도 보존(탄성 충돌), e = 0 이면 두 수레가 붙어서 함께 움직입니다.',
    controls: [
      { key: 'm1', label: '수레1 질량', min: 0.5, max: 3, step: 0.1, default: 1, unit: 'kg' },
      { key: 'm2', label: '수레2 질량', min: 0.5, max: 3, step: 0.1, default: 1, unit: 'kg' },
      { key: 'v1', label: '수레1 처음 속도', min: -2, max: 2, step: 0.1, default: 1.2, unit: 'm/s' },
      { key: 'v2', label: '수레2 처음 속도', min: -2, max: 2, step: 0.1, default: -0.8, unit: 'm/s' },
      { key: 'e', label: '반발 계수 e', min: 0, max: 1, step: 0.05, default: 1 },
      { type: 'button', action: 'launch', label: '주행 시작' },
    ],
  },
  {
    id: 'energy', cat: 'mech', icon: '🎢', title: '역학적 에너지 보존', color: '#e0e7ff', cam: { h: 2.2, d: 3.5, ly: 1.15 },
    principle: '마찰이 없으면 운동 에너지와 위치 에너지의 합(역학적 에너지)이 일정합니다: ½mv² + mgh = 일정. 마찰이 있으면 줄어든 역학적 에너지만큼 열에너지가 생겨, 전체 에너지는 여전히 보존됩니다.',
    controls: [
      { key: 'h0', label: '출발 높이', min: 0.2, max: 0.72, step: 0.01, default: 0.6, unit: 'm' },
      { key: 'm', label: '공의 질량', min: 0.1, max: 2, step: 0.1, default: 0.5, unit: 'kg' },
      { key: 'mu', label: '마찰 계수 μ', min: 0, max: 0.2, step: 0.005, default: 0 },
      { type: 'button', action: 'release', label: '공 놓기' },
    ],
  },
  /* ------------------------------------------------------------------ 열 */
  {
    id: 'gas', cat: 'heat', icon: '🌡', title: '기체 분자 운동과 기체 법칙', color: '#ffedd5', cam: { h: 2.3, d: 3.2, ly: 1.3 },
    principle: '기체의 압력은 분자들이 벽에 부딪치며 주는 충격량에서 생깁니다. 이상 기체에서 PV = NkT 이고, 분자의 평균 운동 에너지는 절대 온도에 비례합니다(½m⟨v²⟩ = 3/2 kT). 온도 일정 → 보일 법칙, 압력 일정 → 샤를 법칙.',
    controls: [
      { key: 'T', label: '온도 T', min: 100, max: 600, step: 10, default: 300, unit: 'K' },
      { key: 'h', label: '피스톤 높이 (부피)', min: 0.25, max: 0.9, step: 0.01, default: 0.6, unit: '' },
      { key: 'N', label: '분자 수 N', min: 40, max: 400, step: 10, default: 200, unit: '개' },
    ],
  },
  /* ------------------------------------------------------------------ 전자기 */
  {
    id: 'lorentz', cat: 'em', icon: '🧲', title: '로렌츠 힘', color: '#fed7aa', cam: { h: 2.5, d: 3.7, ly: 1.55 },
    principle: 'F = q(E + v × B). 자기장에 수직인 속도 성분은 원운동(반지름 r = mv⊥/|q|B, 주기 T = 2πm/|q|B), 평행한 성분은 등속 운동을 하므로 입자는 나선을 그립니다. 전기장을 더하면 입자가 E × B 방향으로 표류합니다.',
    controls: [
      { key: 'sign', type: 'select', label: '입자 전하', default: 1, options: [[1, '양전하 +'], [-1, '음전하 −']] },
      { key: 'qm', label: '비전하 q/m', min: 0.5, max: 4, step: 0.1, default: 2 },
      { key: 'B', label: '자기장 B', min: 0.2, max: 2, step: 0.05, default: 1 },
      { key: 'v', label: '입자 속력', min: 0.3, max: 2, step: 0.05, default: 1 },
      { key: 'alpha', label: '속도와 B 사이 각', min: 0, max: 90, step: 1, default: 75, unit: '°' },
      { key: 'E', label: '전기장 E (앞쪽 방향)', min: 0, max: 1, step: 0.05, default: 0 },
      { type: 'button', action: 'launch', label: '다시 발사' },
    ],
  },
  {
    id: 'induction', cat: 'em', icon: '⚡', title: '전자기 유도', color: '#bbf7d0', cam: { h: 2.3, d: 3.4, ly: 1.1 },
    principle: '코일을 지나는 자속이 변하면 유도 기전력 ε = −N dΦ/dt 가 생깁니다(패러데이 법칙). 유도 전류는 자속의 변화를 방해하는 방향으로 흐릅니다(렌츠 법칙). 자석이 빠를수록, 감은 수가 많을수록 기전력이 큽니다.',
    controls: [
      { key: 'motion', type: 'select', label: '자석 움직임', default: 'auto', options: [['auto', '자동 왕복'], ['stop', '멈춤']] },
      { key: 'f', label: '왕복 진동수', min: 0.1, max: 2, step: 0.05, default: 0.5, unit: 'Hz' },
      { key: 'N', label: '코일 감은 수', min: 50, max: 500, step: 10, default: 200, unit: '회' },
      { key: 'strength', label: '자석 세기', min: 0.5, max: 2, step: 0.1, default: 1 },
      { key: 'flip', type: 'toggle', label: '자석 극 뒤집기', default: false },
    ],
  },
  /* ------------------------------------------------------------------ 파동·빛 */
  {
    id: 'ripple', cat: 'wave', icon: '🌊', title: '물결파 간섭', color: '#bfdbfe', cam: { h: 2.6, d: 2.6, ly: 0.85 },
    principle: '두 파원에서 온 물결의 경로차가 |r₁ − r₂| = mλ 인 곳은 보강 간섭, (m + ½)λ 인 곳은 상쇄 간섭(마디선)이 일어납니다. 파원 간격이 넓거나 파장이 짧을수록 마디선이 많아집니다.',
    controls: [
      { key: 'lambda', label: '파장 λ', min: 0.12, max: 0.4, step: 0.01, default: 0.22, unit: 'm' },
      { key: 'f', label: '진동수', min: 0.5, max: 3, step: 0.1, default: 1.2, unit: 'Hz' },
      { key: 'd', label: '파원 간격 d', min: 0.1, max: 0.9, step: 0.01, default: 0.45, unit: 'm' },
      { key: 'two', type: 'toggle', label: '파원 2개', default: true },
      { key: 'anti', type: 'toggle', label: '두 파원 반대 위상', default: false },
      { key: 'pattern', type: 'toggle', label: '간섭 무늬(진폭 지도) 보기', default: false },
    ],
  },
  {
    id: 'optics', cat: 'wave', icon: '🔦', title: '굴절과 전반사', color: '#334155', cam: { h: 3.0, d: 2.4, ly: 0.85 },
    principle: '스넬 법칙 n₁ sinθ₁ = n₂ sinθ₂. 빛이 굴절률이 큰 매질에서 작은 매질로 갈 때 입사각이 임계각 θc = sin⁻¹(n₂/n₁) 보다 크면 모두 반사됩니다(전반사). 반사광 세기는 프레넬 식으로 계산합니다.',
    controls: [
      { key: 'angle', label: '입사각 θ₁', min: 0, max: 89, step: 1, default: 30, unit: '°' },
      { key: 'n1', label: '매질1 굴절률 n₁ (빛이 오는 쪽)', min: 1, max: 2.5, step: 0.01, default: 1.0 },
      { key: 'n2', label: '매질2 굴절률 n₂', min: 1, max: 2.5, step: 0.01, default: 1.5 },
      { type: 'button', label: '공기 → 유리', set: { n1: 1.0, n2: 1.5 } },
      { type: 'button', label: '유리 → 공기 (전반사)', set: { n1: 1.5, n2: 1.0, angle: 50 } },
      { type: 'button', label: '물 → 공기', set: { n1: 1.33, n2: 1.0 } },
    ],
  },
  {
    id: 'lens', cat: 'wave', icon: '🔍', title: '렌즈와 상', color: '#f1f5f9', cam: { h: 1.75, d: 3.2, ly: 1.15 },
    principle: '렌즈 방정식 1/a + 1/b = 1/f, 배율 m = −b/a. 볼록 렌즈는 물체가 초점 밖에 있으면 거꾸로 선 실상, 초점 안에 있으면 바로 선 확대 허상(돋보기)을 만듭니다. 오목 렌즈는 항상 바로 선 축소 허상을 만듭니다.',
    controls: [
      { key: 'type', type: 'select', label: '렌즈 종류', default: 'convex', options: [['convex', '볼록 렌즈'], ['concave', '오목 렌즈']] },
      { key: 'f', label: '초점 거리 |f|', min: 0.15, max: 0.6, step: 0.01, default: 0.35, unit: 'm' },
      { key: 'a', label: '물체 거리 a', min: 0.1, max: 1.4, step: 0.01, default: 0.75, unit: 'm' },
      { key: 'rays', type: 'toggle', label: '주요 광선 3개 작도', default: true },
    ],
  },
  {
    id: 'doppler', cat: 'wave', icon: '🔊', title: '도플러 효과', color: '#ccfbf1', cam: { h: 2.9, d: 2.7, ly: 0.85 },
    principle: '음원이 다가오면 파면 간격이 좁아져 높은 소리(f′ = f·v/(v − vₛ)), 멀어지면 낮은 소리(f′ = f·v/(v + vₛ))가 들립니다. 음원이 소리보다 빠르면(마하 1 이상) 파면이 겹쳐 충격파(마하 원뿔)가 생깁니다.',
    controls: [
      { key: 'M', label: '음원 속력 (음속의 몇 배)', min: 0, max: 1.5, step: 0.05, default: 0.5, unit: '×v' },
      { key: 'f', label: '음원 진동수', min: 200, max: 1000, step: 10, default: 440, unit: 'Hz' },
      { type: 'button', action: 'restart', label: '처음부터' },
    ],
  },
  /* ------------------------------------------------------------------ 현대 물리 */
  {
    id: 'photo', cat: 'modern', icon: '💡', title: '광전 효과', color: '#fce7f3', cam: { h: 2.2, d: 3.3, ly: 1.15 },
    principle: '빛은 hf 의 에너지를 가진 광자입니다. 광자 에너지가 금속의 일함수 W 보다 클 때만 전자가 튀어나오고(Kₘₐₓ = hf − W), 빛이 아무리 세도 진동수가 한계 진동수보다 작으면 전자가 나오지 않습니다. 빛의 세기는 튀어나오는 전자의 수를 바꿉니다.',
    controls: [
      { key: 'wl', label: '빛의 파장 λ', min: 200, max: 700, step: 5, default: 400, unit: 'nm' },
      { key: 'I', label: '빛의 세기', min: 0, max: 100, step: 1, default: 60, unit: '%' },
      { key: 'metal', type: 'select', label: '금속판', default: 'Na',
        options: [['Cs', '세슘 2.14 eV'], ['Na', '나트륨 2.28 eV'], ['Zn', '아연 4.33 eV'], ['Cu', '구리 4.65 eV']] },
      { key: 'V', label: '양극 전압 (− 이면 역전압)', min: -3, max: 3, step: 0.05, default: 0, unit: 'V' },
    ],
  },
];

// 3 × 4 격자에 분야 순서대로 배치하고, 카메라는 실험대 위치에서 계산
const XS = [-6, -2, 2, 6], ZS = [-5, -0.5, 4];
export const EXPERIMENTS = LIST.map((e, i) => {
  const position = [XS[i % 4], 0, ZS[Math.floor(i / 4)]];
  const c = e.cam;
  return { ...e, no: i + 1, position,
    cam: { pos: [position[0], c.h, position[2] + c.d], look: [position[0], c.ly, position[2]] } };
});
export const BY_ID = Object.fromEntries(EXPERIMENTS.map(e => [e.id, e]));
export const CAT_BY_ID = Object.fromEntries(CATEGORIES.map(c => [c.id, c]));
export const HUB_VIEW = { pos: [0, 11.5, 14.5], look: [0, 0, -0.4] };
