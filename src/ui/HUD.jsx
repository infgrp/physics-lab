import { useEffect, useState } from 'react';
import { useStore } from '../store';
import { EXPERIMENTS, BY_ID, CATEGORIES, CAT_BY_ID } from '../experiments';
import { TM } from '../sim';
import Graph from './Graph';
import Glass from './Glass';

/* ---------------------------------------------------------------- 조작 요소 */
function Slider({ id, c }) {
  const v = useStore((s) => s.params[id][c.key]);
  const setParam = useStore((s) => s.setParam);
  const locked = useStore((s) => id === 'projectile' && c.key === 'angle' && s.params.projectile.monkey);
  const dec = (String(c.step).split('.')[1] || '').length;
  const pct = ((v - c.min) / (c.max - c.min)) * 100;
  const nudge = (k) => setParam(id, c.key, +Math.min(c.max, Math.max(c.min, v + k * c.step)).toFixed(6));
  return (
    <div className={'ctl' + (locked ? ' locked' : '')}>
      <div className="ctl-head"><span>{c.label}</span><b>{locked ? '자동 조준' : Number(v).toFixed(dec)}{!locked && c.unit ? ' ' + c.unit : ''}</b></div>
      <div className="slider-row">
        <button className="nudge" disabled={locked} onClick={() => nudge(-1)} aria-label="줄이기">−</button>
        <input type="range" min={c.min} max={c.max} step={c.step} value={v} disabled={locked} style={{ '--p': pct + '%' }}
          onChange={(e) => setParam(id, c.key, parseFloat(e.target.value))} />
        <button className="nudge" disabled={locked} onClick={() => nudge(1)} aria-label="늘리기">+</button>
      </div>
    </div>
  );
}
function Choice({ id, c }) {
  const v = useStore((s) => s.params[id][c.key]);
  const setParam = useStore((s) => s.setParam);
  if (c.options.length <= 4)
    return (
      <div className="ctl"><div className="ctl-head"><span>{c.label}</span></div>
        <div className={'seg n' + c.options.length}>
          {c.options.map(([k, t]) => <button key={k} className={k === v ? 'on' : ''} onClick={() => setParam(id, c.key, k)}>{t}</button>)}
        </div>
      </div>);
  return (
    <div className="ctl"><div className="ctl-head"><span>{c.label}</span></div>
      <select value={v} onChange={(e) => setParam(id, c.key, c.options.find(([k]) => String(k) === e.target.value)[0])}>
        {c.options.map(([k, t]) => <option key={k} value={k}>{t}</option>)}
      </select>
    </div>);
}
function Switch({ id, c }) {
  const v = useStore((s) => s.params[id][c.key]);
  const setParam = useStore((s) => s.setParam);
  return (
    <button className={'switch' + (v ? ' on' : '')} onClick={() => setParam(id, c.key, !v)} role="switch" aria-checked={v}>
      <span>{c.label}</span><i />
    </button>);
}
function Control({ id, c }) {
  const setParams = useStore((s) => s.setParams), trigger = useStore((s) => s.trigger);
  if (c.type === 'button')
    return <button className={c.action ? 'btn primary' : 'btn'} onClick={() => (c.set ? setParams(id, c.set) : trigger(id, c.action))}>{c.label}</button>;
  if (c.type === 'toggle') return <Switch id={id} c={c} />;
  if (c.type === 'select') return <Choice id={id} c={c} />;
  return <Slider id={id} c={c} />;
}

/* ---------------------------------------------------------------- 계측 */
function Telemetry({ id }) {
  const [, tick] = useState(0);
  useEffect(() => { const h = setInterval(() => tick((n) => n + 1), 100); return () => clearInterval(h); }, []);
  const t = TM[id] || { values: {}, note: '' };
  return (
    <>
      <div className="tm">{Object.entries(t.values).map(([k, v]) => <div className="tm-row" key={k}><span>{k}</span><b>{v}</b></div>)}</div>
      {t.note && <div className="note">💡 {t.note}</div>}
    </>);
}

/* ---------------------------------------------------------------- 도움말 */
function Help({ onClose }) {
  const lite = useStore((s) => s.lite), setLite = useStore((s) => s.setLite);
  return (
    <div className="modal-back" onClick={onClose}>
      <Glass className="modal" onClick={(e) => e.stopPropagation()}>
        <h3>사용 방법</h3>
        <ul className="keys">
          <li><kbd>클릭</kbd> 실험대를 누르면 그 실험으로 이동</li>
          <li><kbd>끌기</kbd> 회전 · <kbd>휠</kbd> 확대 · <kbd>오른쪽 끌기</kbd> 이동</li>
          <li><kbd>←</kbd><kbd>→</kbd> 이전·다음 실험 · <kbd>Esc</kbd> 전체 보기</li>
          <li><kbd>Space</kbd> 일시 정지 · <kbd>R</kbd> 시점 초기화 · <kbd>?</kbd> 이 창</li>
        </ul>
        <button className={'switch' + (lite ? ' on' : '')} onClick={() => setLite(!lite)}><span>유리 효과 줄이기 (느린 컴퓨터용)</span><i /></button>
        <button className="btn primary" onClick={onClose}>닫기</button>
      </Glass>
    </div>);
}

/* ---------------------------------------------------------------- 전체 화면 UI */
export default function HUD() {
  const activeExp = useStore((s) => s.activeExp), setActiveExp = useStore((s) => s.setActiveExp);
  const isPaused = useStore((s) => s.isPaused), togglePause = useStore((s) => s.togglePause);
  const timeScale = useStore((s) => s.timeScale), setTimeScale = useStore((s) => s.setTimeScale);
  const resetParams = useStore((s) => s.resetParams), resetCam = useStore((s) => s.resetCam);
  const cat = useStore((s) => s.cat), setCat = useStore((s) => s.setCat);
  const fold = useStore((s) => s.fold), toggleFold = useStore((s) => s.toggleFold);
  const lite = useStore((s) => s.lite);
  const [help, setHelp] = useState(false);
  const e = activeExp ? BY_ID[activeExp] : null;
  const idx = e ? EXPERIMENTS.indexOf(e) : -1;
  const go = (k) => setActiveExp(EXPERIMENTS[(idx + k + EXPERIMENTS.length) % EXPERIMENTS.length].id);

  useEffect(() => { document.body.classList.toggle('lite', lite); }, [lite]);
  // 3D 이름표 보이기 규칙은 CSS 가 body 속성을 보고 정한다
  useEffect(() => {
    const b = document.body.dataset; b.view = activeExp ? 'exp' : 'hub'; b.cat = cat; b.active = activeExp || '';
  }, [activeExp, cat]);
  useEffect(() => {
    const onKey = (ev) => {
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(ev.target.tagName)) return;
      const st = useStore.getState(), cur = st.activeExp ? EXPERIMENTS.findIndex((x) => x.id === st.activeExp) : -1;
      if (ev.code === 'Space') { ev.preventDefault(); st.togglePause(); }
      else if (ev.code === 'Escape') { setHelp(false); st.setActiveExp(null); }
      else if (ev.code === 'ArrowRight') st.setActiveExp(EXPERIMENTS[(cur + 1) % EXPERIMENTS.length].id);
      else if (ev.code === 'ArrowLeft') st.setActiveExp(EXPERIMENTS[(cur - 1 + EXPERIMENTS.length) % EXPERIMENTS.length].id);
      else if (ev.key === 'r' || ev.key === 'R') st.resetCam();
      else if (ev.key === '?' || ev.key === 'h' || ev.key === 'H') setHelp((h) => !h);
    };
    addEventListener('keydown', onKey); return () => removeEventListener('keydown', onKey);
  }, []);

  const shown = EXPERIMENTS.filter((x) => cat === 'all' || x.cat === cat);
  const cc = e ? CAT_BY_ID[e.cat] : null;

  return (
    <div className="hud">
      {/* 상단 막대 */}
      <Glass as="header" className="topbar">
        <div className="brand" onClick={() => setActiveExp(null)} title="전체 보기">
          <span className="logo">⚛</span>
          <div><b>고등학교 물리 실험실</b><small>가상 실험 {EXPERIMENTS.length}종</small></div>
        </div>
        <nav className="seg cats">
          {CATEGORIES.map((c) => (
            <button key={c.id} className={cat === c.id ? 'on' : ''} style={{ '--c': c.color || '#0f172a' }}
              onClick={() => { setCat(c.id); if (e && c.id !== 'all' && e.cat !== c.id) setActiveExp(null); }}>{c.label}</button>
          ))}
        </nav>
        <button className="icon-btn" onClick={() => setHelp(true)} title="사용 방법 (?)">?</button>
      </Glass>

      {/* 전체 보기: 실험 독 */}
      {!e && (
        <div className="dock-wrap">
          <div className="hint">실험대를 누르거나 아래에서 실험을 고르세요</div>
          <Glass className="dock">
            {shown.map((x) => (
              <Glass key={x.id} as="button" className="tile" tilt={14} onClick={() => setActiveExp(x.id)} style={{ '--c': CAT_BY_ID[x.cat].color }}>
                <span className="tile-icon">{x.icon}</span>
                <span className="tile-no">{String(x.no).padStart(2, '0')}</span>
                <span className="tile-title">{x.title}</span>
              </Glass>
            ))}
          </Glass>
        </div>
      )}

      {/* 실험 화면 */}
      {e && (
        <>
          <Glass className="crumb">
            <button className="icon-btn" onClick={() => setActiveExp(null)} title="전체 보기 (Esc)">⌂</button>
            <button className="icon-btn" onClick={() => go(-1)} title="이전 실험 (←)">‹</button>
            <div className="crumb-title">
              <span className="chip" style={{ '--c': cc.color }}>{cc.label}</span>
              <b>{e.icon} {e.no}. {e.title}</b>
            </div>
            <button className="icon-btn" onClick={() => go(1)} title="다음 실험 (→)">›</button>
          </Glass>

          <Glass as="aside" className={'panel right' + (fold.ctl ? ' folded' : '')}>
            <div className="panel-head" onClick={() => toggleFold('ctl')}><b>실험 조작</b><span className="fold">{fold.ctl ? '펼치기 ▾' : '접기 ▴'}</span></div>
            {!fold.ctl && (
              <div className="panel-body">
                <details className="principle" open>
                  <summary>원리</summary>
                  <p>{e.principle}</p>
                </details>
                {e.controls.map((c, i) => <Control key={activeExp + i} id={activeExp} c={c} />)}
                <button className="btn ghost" onClick={() => resetParams(activeExp)}>↺ 기본값으로</button>
              </div>
            )}
          </Glass>

          <Glass as="aside" tone="dark" className={'panel left' + (fold.meas ? ' folded' : '')}>
            <div className="panel-head" onClick={() => toggleFold('meas')}><b>실시간 계측</b><span className="fold">{fold.meas ? '펼치기 ▴' : '접기 ▾'}</span></div>
            {!fold.meas && <div className="panel-body"><Telemetry id={activeExp} /><Graph id={activeExp} /></div>}
          </Glass>

          <Glass className="transport">
            <button className="play" onClick={togglePause} title="재생/일시 정지 (Space)">{isPaused ? '▶' : '❚❚'}</button>
            <div className="seg speed">
              {[0.25, 0.5, 1, 2].map((v) => <button key={v} className={timeScale === v ? 'on' : ''} onClick={() => setTimeScale(v)}>{v}×</button>)}
            </div>
            <button className="icon-btn" onClick={resetCam} title="시점 초기화 (R)">⟲</button>
          </Glass>
        </>
      )}
      {help && <Help onClose={() => setHelp(false)} />}
    </div>
  );
}
