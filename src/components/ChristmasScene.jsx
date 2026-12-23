import React, { useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { OrbitControls, Float, Html, Sparkles, Stars } from '@react-three/drei';
import * as THREE from 'three';

function Snowfall({ count = 420 }) {
  const pointsRef = useRef();
  const { positions, speeds } = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const spd = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 28;
      pos[i * 3 + 1] = Math.random() * 16;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 28;
      spd[i] = 0.015 + Math.random() * 0.025;
    }
    return { positions: pos, speeds: spd };
  }, [count]);

  useFrame(() => {
    if (!pointsRef.current) return;
    const arr = pointsRef.current.geometry.attributes.position.array;
    for (let i = 0; i < count; i++) {
      arr[i * 3 + 1] -= speeds[i];
      if (arr[i * 3 + 1] < -0.5) {
        arr[i * 3 + 1] = 15.5;
        arr[i * 3] = (Math.random() - 0.5) * 28;
        arr[i * 3 + 2] = (Math.random() - 0.5) * 28;
      }
    }
    pointsRef.current.geometry.attributes.position.needsUpdate = true;
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={count}
          array={positions}
          itemSize={3}
        />
      </bufferGeometry>
      <pointsMaterial color="#f8fafc" size={0.09} transparent opacity={0.85} />
    </points>
  );
}

function ChristmasTree() {
  const starRef = useRef();
  const ornaments = useMemo(() => {
    const colors = ['#ef4444', '#fbbf24', '#38bdf8', '#f472b6', '#a3e635'];
    const list = [];
    const tiers = [
      { y: 1.55, r: 1.45, count: 9 },
      { y: 2.55, r: 1.15, count: 8 },
      { y: 3.45, r: 0.85, count: 6 },
      { y: 4.25, r: 0.52, count: 4 },
    ];
    let idx = 0;
    tiers.forEach((tier) => {
      for (let i = 0; i < tier.count; i++) {
        const angle = (i / tier.count) * Math.PI * 2 + tier.y;
        list.push({
          pos: [Math.cos(angle) * tier.r, tier.y, Math.sin(angle) * tier.r],
          color: colors[idx % colors.length],
        });
        idx++;
      }
    });
    return list;
  }, []);

  useFrame((_, delta) => {
    if (starRef.current) {
      starRef.current.rotation.y += delta * 0.9;
    }
  });

  return (
    <group position={[0, 0, 0]}>
      {/* Trunk */}
      <mesh position={[0, 0.55, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.32, 0.42, 1.2, 16]} />
        <meshStandardMaterial color="#5c3a21" roughness={0.9} />
      </mesh>

      {/* Pine Tiers */}
      <mesh position={[0, 1.75, 0]} castShadow receiveShadow>
        <coneGeometry args={[1.75, 1.7, 24]} />
        <meshStandardMaterial color="#0f5132" roughness={0.75} />
      </mesh>
      <mesh position={[0, 2.75, 0]} castShadow receiveShadow>
        <coneGeometry args={[1.4, 1.5, 24]} />
        <meshStandardMaterial color="#146c43" roughness={0.75} />
      </mesh>
      <mesh position={[0, 3.65, 0]} castShadow receiveShadow>
        <coneGeometry args={[1.05, 1.35, 24]} />
        <meshStandardMaterial color="#198754" roughness={0.7} />
      </mesh>
      <mesh position={[0, 4.45, 0]} castShadow receiveShadow>
        <coneGeometry args={[0.68, 1.05, 24]} />
        <meshStandardMaterial color="#1ea968" roughness={0.65} />
      </mesh>

      {/* Ornaments */}
      {ornaments.map((o, i) => (
        <mesh key={i} position={o.pos} castShadow>
          <sphereGeometry args={[0.095, 16, 16]} />
          <meshStandardMaterial
            color={o.color}
            emissive={o.color}
            emissiveIntensity={0.45}
            metalness={0.5}
            roughness={0.2}
          />
        </mesh>
      ))}

      {/* Golden Topper Star */}
      <Float speed={2} rotationIntensity={0.3} floatIntensity={0.25}>
        <group position={[0, 5.15, 0]} ref={starRef}>
          <mesh>
            <octahedronGeometry args={[0.28, 0]} />
            <meshStandardMaterial
              color="#fcd34d"
              emissive="#f59e0b"
              emissiveIntensity={1.6}
              metalness={0.7}
              roughness={0.15}
            />
          </mesh>
          <pointLight color="#fbbf24" intensity={3.5} distance={7} />
        </group>
      </Float>

      <Sparkles count={45} scale={[3.4, 4.5, 3.4]} position={[0, 2.8, 0]} size={2.2} speed={0.4} color="#fde68a" />
    </group>
  );
}

function SantaClaus({ giftCount }) {
  const armRef = useRef();

  useFrame(({ clock }) => {
    if (armRef.current) {
      armRef.current.rotation.z = Math.sin(clock.getElapsedTime() * 3) * 0.28 + 0.45;
    }
  });

  return (
    <group position={[2.6, 0, 1.1]} rotation={[0, -0.5, 0]}>
      {/* Boots */}
      <mesh position={[-0.2, 0.18, 0]} castShadow>
        <boxGeometry args={[0.22, 0.36, 0.32]} />
        <meshStandardMaterial color="#1e293b" roughness={0.6} />
      </mesh>
      <mesh position={[0.2, 0.18, 0]} castShadow>
        <boxGeometry args={[0.22, 0.36, 0.32]} />
        <meshStandardMaterial color="#1e293b" roughness={0.6} />
      </mesh>

      {/* Red Coat Body */}
      <mesh position={[0, 0.85, 0]} castShadow>
        <cylinderGeometry args={[0.42, 0.56, 1.05, 20]} />
        <meshStandardMaterial color="#dc2626" roughness={0.6} />
      </mesh>

      {/* White Fur Trim */}
      <mesh position={[0, 0.38, 0]}>
        <cylinderGeometry args={[0.57, 0.57, 0.12, 20]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.9} />
      </mesh>

      {/* Black Belt & Gold Buckle */}
      <mesh position={[0, 0.78, 0]}>
        <cylinderGeometry args={[0.49, 0.5, 0.13, 20]} />
        <meshStandardMaterial color="#0f172a" roughness={0.4} />
      </mesh>
      <mesh position={[0, 0.78, 0.48]}>
        <boxGeometry args={[0.2, 0.16, 0.06]} />
        <meshStandardMaterial color="#fbbf24" metalness={0.8} roughness={0.2} />
      </mesh>

      {/* Head */}
      <mesh position={[0, 1.58, 0]} castShadow>
        <sphereGeometry args={[0.3, 20, 20]} />
        <meshStandardMaterial color="#fed7aa" roughness={0.6} />
      </mesh>

      {/* Beard */}
      <mesh position={[0, 1.43, 0.22]}>
        <sphereGeometry args={[0.22, 16, 16]} />
        <meshStandardMaterial color="#ffffff" roughness={0.9} />
      </mesh>

      {/* Eyes */}
      <mesh position={[-0.1, 1.63, 0.26]}>
        <sphereGeometry args={[0.035, 10, 10]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>
      <mesh position={[0.1, 1.63, 0.26]}>
        <sphereGeometry args={[0.035, 10, 10]} />
        <meshStandardMaterial color="#0f172a" />
      </mesh>

      {/* Santa Hat */}
      <mesh position={[0, 1.82, 0]}>
        <cylinderGeometry args={[0.32, 0.32, 0.1, 20]} />
        <meshStandardMaterial color="#ffffff" roughness={0.9} />
      </mesh>
      <mesh position={[0, 2.08, -0.04]} rotation={[-0.15, 0, 0]}>
        <coneGeometry args={[0.29, 0.55, 20]} />
        <meshStandardMaterial color="#dc2626" roughness={0.6} />
      </mesh>
      <mesh position={[0, 2.34, -0.08]}>
        <sphereGeometry args={[0.09, 12, 12]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>

      {/* Left Arm */}
      <mesh position={[-0.5, 1.0, 0]} rotation={[0, 0, 0.35]} castShadow>
        <cylinderGeometry args={[0.11, 0.1, 0.55, 12]} />
        <meshStandardMaterial color="#dc2626" />
      </mesh>

      {/* Waving Right Arm */}
      <group position={[0.45, 1.18, 0]} ref={armRef}>
        <mesh position={[0.18, 0.15, 0]} rotation={[0, 0, -0.6]} castShadow>
          <cylinderGeometry args={[0.11, 0.1, 0.55, 12]} />
          <meshStandardMaterial color="#dc2626" />
        </mesh>
        <mesh position={[0.38, 0.34, 0]}>
          <sphereGeometry args={[0.1, 12, 12]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
      </group>

      {/* Santa's Velvet Gift Bag */}
      <group position={[-0.85, 0.42, 0.35]}>
        <mesh castShadow>
          <sphereGeometry args={[0.46, 20, 20]} />
          <meshStandardMaterial color="#991b1b" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.42, 0]}>
          <cylinderGeometry args={[0.22, 0.18, 0.2, 16]} />
          <meshStandardMaterial color="#b91c1c" roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.36, 0]}>
          <torusGeometry args={[0.19, 0.035, 10, 24]} />
          <meshStandardMaterial color="#fbbf24" metalness={0.6} roughness={0.3} />
        </mesh>
        <Html position={[0, 0.88, 0]} center distanceFactor={10} zIndexRange={[10, 0]}>
          <div className="pointer-events-none whitespace-nowrap rounded-full border border-amber-400/40 bg-slate-900/90 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200 shadow-lg">
            🎅 Santa&apos;s Bag ({giftCount} gifts)
          </div>
        </Html>
      </group>
    </group>
  );
}

function LetterOrGift3D({ item, position, onSelect }) {
  const [hovered, setHovered] = useState(false);
  const isGift = item.type === 'gift';

  return (
    <Float speed={1.8} rotationIntensity={0.12} floatIntensity={0.2}>
      <group
        position={position}
        onClick={(e) => {
          e.stopPropagation();
          onSelect(item);
        }}
        onPointerOver={() => {
          setHovered(true);
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          setHovered(false);
          document.body.style.cursor = 'auto';
        }}
        scale={hovered ? 1.15 : 1}
      >
        {isGift ? (
          <group>
            {/* Wrapped Gift Box */}
            <mesh castShadow>
              <boxGeometry args={[0.52, 0.44, 0.52]} />
              <meshStandardMaterial
                color={hovered ? '#ef4444' : '#be123c'}
                roughness={0.35}
                metalness={0.2}
              />
            </mesh>
            {/* Gold Ribbons */}
            <mesh>
              <boxGeometry args={[0.54, 0.46, 0.1]} />
              <meshStandardMaterial color="#fbbf24" metalness={0.7} roughness={0.2} />
            </mesh>
            <mesh>
              <boxGeometry args={[0.1, 0.46, 0.54]} />
              <meshStandardMaterial color="#fbbf24" metalness={0.7} roughness={0.2} />
            </mesh>
            {/* Bow */}
            <mesh position={[0, 0.27, 0]}>
              <torusKnotGeometry args={[0.09, 0.03, 36, 8]} />
              <meshStandardMaterial color="#fde047" metalness={0.8} roughness={0.2} />
            </mesh>
          </group>
        ) : (
          <group rotation={[-0.25, 0, 0]}>
            {/* Cream Envelope */}
            <mesh castShadow>
              <boxGeometry args={[0.56, 0.36, 0.07]} />
              <meshStandardMaterial color={hovered ? '#fef3c7' : '#fde68a'} roughness={0.5} />
            </mesh>
            {/* Red Wax Seal */}
            <mesh position={[0, 0, 0.045]}>
              <cylinderGeometry args={[0.07, 0.07, 0.025, 16]} rotation={[Math.PI / 2, 0, 0]} />
              <meshStandardMaterial color="#dc2626" roughness={0.4} />
            </mesh>
          </group>
        )}

        <Html position={[0, 0.52, 0]} center distanceFactor={10} zIndexRange={[10, 0]}>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelect(item);
            }}
            className={`whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold shadow-md transition ${
              isGift
                ? 'border-amber-300/60 bg-rose-950/90 text-amber-200 hover:bg-rose-900'
                : 'border-sky-300/50 bg-slate-900/90 text-sky-100 hover:bg-slate-800'
            }`}
          >
            {isGift ? '🎁' : '✉️'} To: {item.recipient_name} {item.locked ? '🔒' : '✨'}
          </button>
        </Html>
      </group>
    </Float>
  );
}

export default function ChristmasScene({ items, onSelectItem }) {
  const ringItems = useMemo(() => {
    return items.map((item, idx) => {
      const total = Math.max(items.length, 1);
      const angle = (idx / total) * Math.PI * 2 + 0.6;
      const radius = 2.75 + (idx % 2) * 0.65;
      return {
        item,
        position: [Math.cos(angle) * radius, 0.36, Math.sin(angle) * radius],
      };
    });
  }, [items]);

  const giftCount = items.filter((i) => i.type === 'gift').length;

  return (
    <div className="relative h-full w-full">
      <Canvas shadows camera={{ position: [0, 3.6, 8.2], fov: 46 }}>
        <color attach="background" args={['#060d1f']} />
        <fog attach="fog" args={['#060d1f', 10, 26]} />

        <ambientLight intensity={0.48} />
        <directionalLight position={[6, 10, 6]} intensity={1.3} castShadow shadow-mapSize={[1024, 1024]} />
        <pointLight position={[-4, 4, -3]} intensity={0.8} color="#38bdf8" />

        <Stars radius={40} depth={30} count={1400} factor={3} saturation={0.2} fade />
        <Snowfall />

        {/* Snowy Ground */}
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
          <circleGeometry args={[14, 64]} />
          <meshStandardMaterial color="#e2e8f0" roughness={0.95} />
        </mesh>

        <ChristmasTree />
        <SantaClaus giftCount={giftCount} />

        {ringItems.map(({ item, position }) => (
          <LetterOrGift3D
            key={item.id}
            item={item}
            position={position}
            onSelect={onSelectItem}
          />
        ))}

        <OrbitControls
          enablePan={false}
          minDistance={4.2}
          maxDistance={13.5}
          maxPolarAngle={Math.PI / 2 - 0.06}
          target={[0, 2.0, 0]}
        />
      </Canvas>
    </div>
  );
}
