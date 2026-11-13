import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { Station, TABLE_TOP } from '../common';
import { useSim, useParams, setValues, fmt } from '../sim';

const ID = 'ripple';
const TW = 2.8, TD = 1.36;          // 물결통 크기
const SY = TABLE_TOP + 0.09;        // 수면 높이
const SZ = -0.5;                    // 파원 줄의 z (물결통 뒤쪽)

const VS = /* glsl */`
  uniform float uT, uK, uW, uTwo, uAnti, uFront;
  uniform vec2 uS1, uS2;
  varying vec3 vPos; varying float vH, vEnv, vSum;
  float amp(float r){ return 1.0 / sqrt(1.0 + 10.0 * r); }
  void main(){
    vec3 p = position;
    vec2 q = p.xz;
    float r1 = length(q - uS1), r2 = length(q - uS2);
    float ph2 = uAnti > 0.5 ? 3.14159265 : 0.0;
    // 파원에서 퍼져 나간 거리까지만 물결이 있음
    float f1 = smoothstep(0.0, 0.08, uFront - r1), f2 = smoothstep(0.0, 0.08, uFront - r2);
    float h = amp(r1) * sin(uK * r1 - uW * uT) * f1 + uTwo * amp(r2) * sin(uK * r2 - uW * uT + ph2) * f2;
    float a1 = amp(r1), a2 = uTwo * amp(r2);
    vEnv = sqrt(max(0.0, a1 * a1 + a2 * a2 + 2.0 * a1 * a2 * cos(uK * (r2 - r1) + ph2)));
    vSum = a1 + a2;
    vH = h / max(vSum, 1e-3);
    p.y += h * 0.018;
    vec4 wp = modelMatrix * vec4(p, 1.0);
    vPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;
const FS = /* glsl */`
  uniform float uPattern;
  varying vec3 vPos; varying float vH, vEnv, vSum;
  void main(){
    vec3 n = normalize(cross(dFdx(vPos), dFdy(vPos)));
    if (n.y < 0.0) n = -n;
    vec3 L = normalize(vec3(-0.4, 1.0, 0.5));
    float diff = 0.55 + 0.45 * max(dot(n, L), 0.0);
    vec3 deep = vec3(0.06, 0.32, 0.55), crest = vec3(0.72, 0.9, 1.0);
    float u = clamp(0.5 + 0.5 * vH, 0.0, 1.0);
    vec3 c = mix(deep, crest, u) * diff;
    if (uPattern > 0.5) {
      float e = clamp(vEnv / max(vSum, 1e-3), 0.0, 1.0);
      c = mix(vec3(0.02, 0.05, 0.12), vec3(1.0, 0.85, 0.35), pow(e, 1.3));
    }
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }`;

export default function Ripple() {
  const [p, pr] = useParams(ID);
  const t = useRef(0);
  const s1 = useRef(), s2 = useRef();
  const uniforms = useMemo(() => ({
    uT: { value: 0 }, uK: { value: 1 }, uW: { value: 1 }, uTwo: { value: 1 }, uAnti: { value: 0 }, uFront: { value: 0 },
    uS1: { value: new THREE.Vector2() }, uS2: { value: new THREE.Vector2() }, uPattern: { value: 0 },
  }), []);
  const geo = useMemo(() => { const g = new THREE.PlaneGeometry(TW, TD, 360, 180); g.rotateX(-Math.PI / 2); return g; }, []);

  useSim((dt) => {
    const q = pr.current;
    t.current += dt;
    const k = 2 * Math.PI / q.lambda, w = 2 * Math.PI * q.f, v = q.lambda * q.f;
    const two = q.two ? 1 : 0;
    const x1 = two ? -q.d / 2 : 0, x2 = q.d / 2;
    uniforms.uT.value = t.current; uniforms.uK.value = k; uniforms.uW.value = w;
    uniforms.uTwo.value = two; uniforms.uAnti.value = q.anti ? 1 : 0; uniforms.uPattern.value = q.pattern ? 1 : 0;
    uniforms.uFront.value = v * t.current;
    uniforms.uS1.value.set(x1, SZ); uniforms.uS2.value.set(x2, SZ);
    const bob = Math.sin(w * t.current) * 0.012;
    s1.current.position.set(x1, SY + 0.06 + bob, SZ);
    s2.current.position.set(x2, SY + 0.06 + (q.anti ? -bob : bob), SZ); s2.current.visible = !!two;
    // 마디선 개수: 경로차가 반파장의 홀수 배(같은 위상) 또는 파장의 정수 배(반대 위상)인 쌍곡선 수
    let nodes = 0;
    if (two) {
      if (!q.anti) { for (let m = 0; (m + 0.5) * q.lambda < q.d; m++) nodes += 2; }
      else { nodes = 1; for (let m = 1; m * q.lambda < q.d; m++) nodes += 2; }
    }
    setValues(ID, {
      '물결의 속력 v = fλ': fmt(v, 3) + ' m/s',
      '파장 / 파원 간격': `${fmt(q.lambda, 2)} m / ${two ? fmt(q.d, 2) + ' m' : '—'}`,
      'd / λ': two ? fmt(q.d / q.lambda, 2) : '—',
      '예상 마디선 수': two ? nodes + ' 개' : '파원 1개 (간섭 없음)',
    }, '‘간섭 무늬 보기’를 켜면 밝은 곳(보강)과 어두운 곳(마디선)이 뚜렷하게 보입니다.');
  });

  // 진동수·파장을 바꾸면 처음부터 다시 퍼지게
  useEffect(() => { t.current = 0; }, [p.lambda, p.f, p.d, p.two, p.anti]);

  return (
    <Station id={ID}>
      {/* 물결통 */}
      <mesh position={[0, TABLE_TOP + 0.03, 0]} receiveShadow><boxGeometry args={[TW + 0.12, 0.06, TD + 0.12]} /><meshStandardMaterial color="#1e3a5f" roughness={0.6} /></mesh>
      <mesh geometry={geo} position={[0, SY, 0]}>
        <shaderMaterial vertexShader={VS} fragmentShader={FS} uniforms={uniforms} />
      </mesh>
      {/* 파원 막대 */}
      <mesh position={[0, SY + 0.32, SZ]}><boxGeometry args={[1.4, 0.03, 0.03]} /><meshStandardMaterial color="#475569" /></mesh>
      <mesh ref={s1}><sphereGeometry args={[0.03, 16, 16]} /><meshStandardMaterial color="#f8fafc" /></mesh>
      <mesh ref={s2}><sphereGeometry args={[0.03, 16, 16]} /><meshStandardMaterial color="#f8fafc" /></mesh>
    </Station>
  );
}
