import { useEffect, useRef } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { CameraControls, ContactShadows, Environment, Lightformer } from '@react-three/drei';
import { useStore } from './store';
import { BY_ID, HUB_VIEW } from './experiments';
import HUD from './ui/HUD';
import { GlassFilter } from './ui/Glass';
import Pendulum from './stations/Pendulum';
import Projectile from './stations/Projectile';
import Collision from './stations/Collision';
import Energy from './stations/Energy';
import Gas from './stations/Gas';
import Lorentz from './stations/Lorentz';
import Induction from './stations/Induction';
import Ripple from './stations/Ripple';
import Optics from './stations/Optics';
import Lens from './stations/Lens';
import Doppler from './stations/Doppler';
import Photo from './stations/Photo';

function Laboratory() {
  const activeExp = useStore((s) => s.activeExp);
  const camNonce = useStore((s) => s.camNonce);
  const controls = useRef();
  const aspect = useThree((s) => s.size.width / s.size.height);
  useEffect(() => {
    const v = activeExp ? BY_ID[activeExp].cam : HUB_VIEW;
    // 세로로 긴 화면에서는 같은 장면이 들어오도록 카메라를 뒤로 물린다
    const k = aspect >= 1.3 ? 1 : activeExp ? Math.min(2.4, 1.45 / aspect) : Math.min(1.7, 1.15 / aspect);
    const pos = v.pos.map((p, i) => v.look[i] + (p - v.look[i]) * k);
    // 세로 화면의 실험 보기: 아래쪽 조작 패널에 가리지 않게 장치를 화면 위쪽으로
    const look = activeExp && aspect < 1 ? [v.look[0], v.look[1] - 0.55, v.look[2]] : v.look;
    if (activeExp && aspect < 1) pos[1] -= 0.55;
    controls.current?.setLookAt(...pos, ...look, true);
  }, [activeExp, camNonce, aspect < 1.3 ? Math.round(aspect * 10) : 0]);

  return (
    <>
      <CameraControls ref={controls} makeDefault minDistance={1.2} maxDistance={28} maxPolarAngle={Math.PI * 0.48} smoothTime={0.45} />
      <color attach="background" args={['#dbe4ee']} />
      <fog attach="fog" args={['#dbe4ee', 24, 64]} />
      <ambientLight intensity={0.45} />
      <directionalLight position={[7, 14, 8]} intensity={1.6} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004}
        shadow-camera-left={-13} shadow-camera-right={13} shadow-camera-top={12} shadow-camera-bottom={-12} shadow-camera-far={40} />
      {/* 인터넷 없이도 되는 환경광 (HDR 파일을 내려받지 않음) */}
      <Environment resolution={256}>
        <Lightformer intensity={2} position={[0, 6, -10]} scale={[20, 5, 1]} />
        <Lightformer intensity={1.2} position={[-10, 4, 2]} rotation-y={Math.PI / 2} scale={[14, 4, 1]} />
        <Lightformer intensity={1.2} position={[10, 4, 2]} rotation-y={-Math.PI / 2} scale={[14, 4, 1]} />
        <Lightformer intensity={0.6} position={[0, 8, 0]} rotation-x={Math.PI / 2} scale={[24, 24, 1]} />
      </Environment>
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[80, 80]} />
        <meshStandardMaterial color="#eef2f7" roughness={0.85} />
      </mesh>
      <gridHelper args={[48, 48, '#cbd5e1', '#e2e8f0']} position={[0, 0.002, 0]} />
      <ContactShadows position={[0, 0.003, 0]} resolution={1024} scale={30} blur={2.2} opacity={0.45} far={4} />
      <Pendulum /><Projectile /><Collision /><Energy />
      <Gas /><Lorentz /><Induction /><Ripple />
      <Optics /><Lens /><Doppler /><Photo />
    </>
  );
}

export default function App() {
  return (
    <div className="app">
      <GlassFilter />
      <Canvas shadows dpr={[1, 2]} camera={{ position: HUB_VIEW.pos, fov: 45, near: 0.05, far: 120 }}
        onPointerMissed={() => (document.body.style.cursor = 'auto')}>
        <Laboratory />
      </Canvas>
      <HUD />
    </div>
  );
}
