import React, { useMemo, useRef, useState } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import {
  OrbitControls,
  Float,
  Html,
  Sparkles,
  Stars,
  Environment,
  Lightformer,
} from '@react-three/drei';
import * as THREE from 'three';

// Procedural canvas textures so PBR materials have real surface detail with zero external network failures
function createSnowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#e8eff7';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = 215 + Math.floor(Math.random() * 40);
    ctx.fillStyle = `rgb(${v},${v + 2},${255})`;
    ctx.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  return tex;
}

function createBarkTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#3d2412';
  ctx.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 220; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2b180b' : '#52321b';
    ctx.fillRect(Math.random() * 128, Math.random() * 256, 3 + Math.random() * 5, 18 + Math.random() * 30);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createPineTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0d3b22';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const g = 55 + Math.floor(Math.random() * 65);
    ctx.strokeStyle = `rgb(${10 + Math.floor(Math.random() * 15)}, ${g}, ${28 + Math.floor(Math.random() * 25)})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (Math.random() - 0.5) * 10, y + 6 + Math.random() * 8);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 2);
  return tex;
}

function Snowfall({ count = 900 }) {
  const pointsRef = useRef();
  const { positions, speeds, drifts } = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const spd = new Float32Array(count);
    const drf = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 44;
      pos[i * 3 + 1] = Math.random() * 20;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 44;
      spd[i] = 0.014 + Math.random() * 0.028;
      drf[i] = Math.random() * Math.PI * 2;
    }
    return { positions: pos, speeds: spd, drifts: drf };
  }, [count]);

  useFrame(({ clock }) => {
    if (!pointsRef.current) return;
    const t = clock.getElapsedTime();
    const arr = pointsRef.current.geometry.attributes.position.array;
    for (let i = 0; i < count; i++) {
      arr[i * 3 + 1] -= speeds[i];
      arr[i * 3] += Math.sin(t * 0.8 + drifts[i]) * 0.004;
      if (arr[i * 3 + 1] < -0.2) {
        arr[i * 3 + 1] = 19.5;
        arr[i * 3] = (Math.random() - 0.5) * 44;
        arr[i * 3 + 2] = (Math.random() - 0.5) * 44;
      }
    }
    pointsRef.current.geometry.attributes.position.needsUpdate = true;
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={count} array={positions} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial color="#f1f5f9" size={0.085} transparent opacity={0.85} depthWrite={false} />
    </points>
  );
}

// 5-pointed beveled star geometry
function createStarGeometry() {
  const shape = new THREE.Shape();
  const outer = 0.34;
  const inner = 0.14;
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, {
    depth: 0.08,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.025,
    bevelThickness: 0.025,
  });
}

function RealisticChristmasTree() {
  const starRef = useRef();
  const lightsRef = useRef([]);

  const barkTex = useMemo(() => createBarkTexture(), []);
  const pineTex = useMemo(() => createPineTexture(), []);
  const starGeo = useMemo(() => createStarGeometry(), []);

  // Multi-layered pine boughs for organic silhouette
  const boughLayers = useMemo(() => {
    const layers = [];
    const total = 9;
    for (let i = 0; i < total; i++) {
      const t = i / (total - 1);
      const y = 1.2 + t * 3.55;
      const radius = 1.95 * (1 - t * 0.72);
      const height = 1.25 - t * 0.35;
      const subBranches = Math.max(5, Math.round(10 - t * 5));
      layers.push({ y, radius, height, subBranches, rot: i * 0.55 });
    }
    return layers;
  }, []);

  // Spiral golden garland
  const garlandGeo = useMemo(() => {
    const pts = [];
    const turns = 5.5;
    const steps = 110;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const angle = t * Math.PI * 2 * turns;
      const r = (1.88 * (1 - t * 0.78)) + 0.06;
      const y = 1.15 + t * 3.7;
      pts.push(new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    return new THREE.TubeGeometry(curve, 120, 0.032, 8, false);
  }, []);

  // Reflective ornaments + warm fairy lights
  const { ornaments, fairyLights } = useMemo(() => {
    const palette = ['#dc2626', '#fbbf24', '#0284c7', '#e11d48', '#f59e0b', '#e2e8f0'];
    const orns = [];
    const lights = [];
    for (let i = 0; i < 42; i++) {
      const t = (i + 0.5) / 42;
      const angle = i * 2.39996; // Golden angle distribution
      const r = 1.82 * (1 - t * 0.76);
      const y = 1.25 + t * 3.55;
      orns.push({
        pos: [Math.cos(angle) * r, y, Math.sin(angle) * r],
        color: palette[i % palette.length],
        size: 0.085 + (i % 3) * 0.018,
      });
    }
    for (let i = 0; i < 64; i++) {
      const t = i / 64;
      const angle = t * Math.PI * 2 * 6.5 + 0.4;
      const r = 1.86 * (1 - t * 0.78);
      const y = 1.18 + t * 3.65;
      lights.push({
        pos: [Math.cos(angle) * r, y, Math.sin(angle) * r],
        phase: i * 0.7,
        color: i % 3 === 0 ? '#fde68a' : i % 3 === 1 ? '#fb923c' : '#fef08a',
      });
    }
    return { ornaments: orns, fairyLights: lights };
  }, []);

  useFrame(({ clock }, delta) => {
    if (starRef.current) starRef.current.rotation.y += delta * 0.65;
    const t = clock.getElapsedTime();
    lightsRef.current.forEach((mesh, idx) => {
      if (!mesh) return;
      const pulse = 0.7 + 0.6 * Math.sin(t * 2.6 + fairyLights[idx].phase);
      mesh.material.emissiveIntensity = pulse;
    });
  });

  return (
    <group position={[0, 0, 0]}>
      {/* Textured Trunk + Root Flare */}
      <mesh position={[0, 0.65, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.26, 0.44, 1.4, 20]} />
        <meshStandardMaterial map={barkTex} roughness={0.95} />
      </mesh>

      {/* Organic Multi-Branch Pine Layers */}
      {boughLayers.map((layer, idx) => (
        <group key={idx} position={[0, layer.y, 0]} rotation={[0, layer.rot, 0]}>
          <mesh castShadow receiveShadow>
            <coneGeometry args={[layer.radius, layer.height, 24]} />
            <meshStandardMaterial
              map={pineTex}
              color="#14532d"
              roughness={0.85}
              metalness={0.05}
            />
          </mesh>
          {/* Protruding branch clusters for realistic silhouette */}
          {Array.from({ length: layer.subBranches }).map((_, bIdx) => {
            const a = (bIdx / layer.subBranches) * Math.PI * 2;
            const br = layer.radius * 0.56;
            return (
              <mesh
                key={bIdx}
                position={[Math.cos(a) * br, -layer.height * 0.22, Math.sin(a) * br]}
                rotation={[0.45 * Math.sin(a), a, -0.45 * Math.cos(a)]}
                castShadow
                receiveShadow
              >
                <coneGeometry args={[layer.radius * 0.38, layer.height * 0.62, 10]} />
                <meshStandardMaterial map={pineTex} color="#166534" roughness={0.88} />
              </mesh>
            );
          })}
        </group>
      ))}

      {/* Golden Garland */}
      <mesh geometry={garlandGeo} castShadow>
        <meshStandardMaterial color="#fbbf24" metalness={0.88} roughness={0.22} />
      </mesh>

      {/* Metallic Glass Ornaments */}
      {ornaments.map((o, i) => (
        <group key={i} position={o.pos}>
          <mesh castShadow>
            <sphereGeometry args={[o.size, 20, 20]} />
            <meshPhysicalMaterial
              color={o.color}
              metalness={0.82}
              roughness={0.12}
              clearcoat={1}
              clearcoatRoughness={0.08}
            />
          </mesh>
          <mesh position={[0, o.size + 0.015, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 0.03, 8]} />
            <meshStandardMaterial color="#fbbf24" metalness={0.9} roughness={0.2} />
          </mesh>
        </group>
      ))}

      {/* Twinkling Fairy Lights */}
      {fairyLights.map((l, i) => (
        <mesh
          key={i}
          position={l.pos}
          ref={(el) => {
            lightsRef.current[i] = el;
          }}
        >
          <sphereGeometry args={[0.034, 8, 8]} />
          <meshStandardMaterial color={l.color} emissive={l.color} emissiveIntensity={1.2} />
        </mesh>
      ))}

      {/* 3D Beveled Golden Star Topper */}
      <Float speed={1.6} rotationIntensity={0.15} floatIntensity={0.18}>
        <group position={[0, 5.28, 0]} ref={starRef}>
          <mesh geometry={starGeo} position={[0, 0, -0.04]} castShadow>
            <meshStandardMaterial
              color="#fde047"
              emissive="#f59e0b"
              emissiveIntensity={1.4}
              metalness={0.9}
              roughness={0.15}
            />
          </mesh>
          <pointLight color="#fbbf24" intensity={4.5} distance={9} decay={2} />
        </group>
      </Float>

      <Sparkles count={60} scale={[3.8, 4.8, 3.8]} position={[0, 2.8, 0]} size={2} speed={0.35} color="#fef3c7" />
    </group>
  );
}

function SantaClaus({ giftCount }) {
  const armRef = useRef();

  useFrame(({ clock }) => {
    if (armRef.current) {
      armRef.current.rotation.z = Math.sin(clock.getElapsedTime() * 2.6) * 0.25 + 0.45;
    }
  });

  return (
    <group position={[2.8, 0, 1.25]} rotation={[0, -0.55, 0]}>
      {/* Leather Boots */}
      <mesh position={[-0.2, 0.18, 0.04]} castShadow>
        <boxGeometry args={[0.23, 0.36, 0.34]} />
        <meshStandardMaterial color="#18181b" roughness={0.35} metalness={0.2} />
      </mesh>
      <mesh position={[0.2, 0.18, 0.04]} castShadow>
        <boxGeometry args={[0.23, 0.36, 0.34]} />
        <meshStandardMaterial color="#18181b" roughness={0.35} metalness={0.2} />
      </mesh>

      {/* Velvet Red Coat */}
      <mesh position={[0, 0.86, 0]} castShadow>
        <cylinderGeometry args={[0.42, 0.58, 1.08, 24]} />
        <meshPhysicalMaterial color="#b91c1c" roughness={0.72} sheen={0.8} sheenColor="#fca5a5" />
      </mesh>

      {/* Plush White Fur Trim */}
      <mesh position={[0, 0.36, 0]} castShadow>
        <cylinderGeometry args={[0.59, 0.6, 0.14, 24]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.95} />
      </mesh>

      {/* Leather Belt & Gold Buckle */}
      <mesh position={[0, 0.8, 0]}>
        <cylinderGeometry args={[0.5, 0.51, 0.13, 24]} />
        <meshStandardMaterial color="#09090b" roughness={0.3} metalness={0.25} />
      </mesh>
      <mesh position={[0, 0.8, 0.49]}>
        <boxGeometry args={[0.22, 0.17, 0.06]} />
        <meshStandardMaterial color="#fbbf24" metalness={0.9} roughness={0.18} />
      </mesh>

      {/* Head */}
      <mesh position={[0, 1.6, 0]} castShadow>
        <sphereGeometry args={[0.3, 24, 24]} />
        <meshStandardMaterial color="#fdba74" roughness={0.55} />
      </mesh>

      {/* Rosy Nose */}
      <mesh position={[0, 1.58, 0.3]}>
        <sphereGeometry args={[0.055, 14, 14]} />
        <meshStandardMaterial color="#fb7185" roughness={0.4} />
      </mesh>

      {/* Layered Beard & Mustache */}
      <mesh position={[0, 1.42, 0.21]} castShadow>
        <sphereGeometry args={[0.24, 20, 20]} />
        <meshStandardMaterial color="#ffffff" roughness={0.95} />
      </mesh>
      <mesh position={[-0.08, 1.5, 0.27]} rotation={[0, 0, 0.2]}>
        <sphereGeometry args={[0.09, 14, 14]} />
        <meshStandardMaterial color="#ffffff" roughness={0.95} />
      </mesh>
      <mesh position={[0.08, 1.5, 0.27]} rotation={[0, 0, -0.2]}>
        <sphereGeometry args={[0.09, 14, 14]} />
        <meshStandardMaterial color="#ffffff" roughness={0.95} />
      </mesh>

      {/* Eyes */}
      <mesh position={[-0.1, 1.66, 0.26]}>
        <sphereGeometry args={[0.032, 12, 12]} />
        <meshStandardMaterial color="#0f172a" roughness={0.2} />
      </mesh>
      <mesh position={[0.1, 1.66, 0.26]}>
        <sphereGeometry args={[0.032, 12, 12]} />
        <meshStandardMaterial color="#0f172a" roughness={0.2} />
      </mesh>

      {/* Santa Hat */}
      <mesh position={[0, 1.84, 0]}>
        <cylinderGeometry args={[0.32, 0.33, 0.11, 24]} />
        <meshStandardMaterial color="#ffffff" roughness={0.95} />
      </mesh>
      <mesh position={[0, 2.11, -0.04]} rotation={[-0.16, 0, 0]} castShadow>
        <coneGeometry args={[0.29, 0.58, 24]} />
        <meshPhysicalMaterial color="#b91c1c" roughness={0.72} sheen={0.7} />
      </mesh>
      <mesh position={[0, 2.38, -0.09]}>
        <sphereGeometry args={[0.09, 14, 14]} />
        <meshStandardMaterial color="#ffffff" roughness={0.95} />
      </mesh>

      {/* Left Arm */}
      <mesh position={[-0.5, 1.0, 0]} rotation={[0, 0, 0.35]} castShadow>
        <cylinderGeometry args={[0.11, 0.1, 0.55, 14]} />
        <meshPhysicalMaterial color="#b91c1c" roughness={0.72} />
      </mesh>

      {/* Waving Right Arm */}
      <group position={[0.45, 1.18, 0]} ref={armRef}>
        <mesh position={[0.18, 0.15, 0]} rotation={[0, 0, -0.6]} castShadow>
          <cylinderGeometry args={[0.11, 0.1, 0.55, 14]} />
          <meshPhysicalMaterial color="#b91c1c" roughness={0.72} />
        </mesh>
        <mesh position={[0.38, 0.34, 0]}>
          <sphereGeometry args={[0.1, 14, 14]} />
          <meshStandardMaterial color="#ffffff" roughness={0.9} />
        </mesh>
      </group>

      {/* Velvet Santa's Gift Bag */}
      <group position={[-0.9, 0.44, 0.35]}>
        <mesh castShadow receiveShadow>
          <sphereGeometry args={[0.48, 24, 24]} />
          <meshPhysicalMaterial color="#7f1d1d" roughness={0.8} sheen={0.85} sheenColor="#f87171" />
        </mesh>
        <mesh position={[0, 0.44, 0]}>
          <cylinderGeometry args={[0.24, 0.18, 0.22, 18]} />
          <meshPhysicalMaterial color="#991b1b" roughness={0.8} />
        </mesh>
        <mesh position={[0, 0.37, 0]}>
          <torusGeometry args={[0.2, 0.036, 12, 24]} />
          <meshStandardMaterial color="#fbbf24" metalness={0.85} roughness={0.22} />
        </mesh>
        <Html position={[0, 0.92, 0]} center distanceFactor={10} zIndexRange={[10, 0]}>
          <div className="pointer-events-none whitespace-nowrap rounded-full border border-amber-400/40 bg-slate-900/90 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200 shadow-lg">
            🎅 Santa&apos;s Bag ({giftCount} gifts)
          </div>
        </Html>
      </group>
    </group>
  );
}

// Background 3D Winter World: Mountains, Pine Forest, Cozy Cabin, and Warm Lanterns
function WinterWorldBackground() {
  const snowTex = useMemo(() => createSnowTexture(), []);

  const terrainGeo = useMemo(() => {
    const geo = new THREE.PlaneGeometry(80, 80, 72, 72);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const dist = Math.sqrt(x * x + z * z);
      // Keep central clearing flat for tree, Santa & gifts; add gentle rolling snow hills outside
      if (dist > 6.2) {
        const hill =
          Math.sin(x * 0.18) * Math.cos(z * 0.18) * 0.85 +
          Math.sin(dist * 0.22) * 0.35 +
          Math.min((dist - 6.2) * 0.04, 1.4);
        pos.setY(i, hill);
      }
    }
    geo.computeVertexNormals();
    return geo;
  }, []);

  const forestTrees = useMemo(() => {
    const list = [];
    for (let i = 0; i < 34; i++) {
      const angle = (i / 34) * Math.PI * 2 + (i % 3) * 0.15;
      const dist = 8.5 + (i % 4) * 3.8 + Math.random() * 2.2;
      const scale = 0.75 + (i % 5) * 0.25;
      list.push({
        pos: [Math.cos(angle) * dist, 0, Math.sin(angle) * dist],
        scale,
      });
    }
    return list;
  }, []);

  const mountains = useMemo(() => {
    const list = [];
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2;
      const dist = 31 + (i % 2) * 4;
      const height = 8 + (i % 4) * 2.8;
      const radius = 5.5 + (i % 3) * 1.8;
      list.push({
        pos: [Math.cos(angle) * dist, height * 0.42, Math.sin(angle) * dist],
        height,
        radius,
      });
    }
    return list;
  }, []);

  const lanterns = useMemo(() => {
    return [
      [-4.2, 0, 2.4],
      [4.5, 0, -2.1],
      [-3.6, 0, -3.8],
    ];
  }, []);

  return (
    <group>
      {/* Rolling Snowy Ground */}
      <mesh geometry={terrainGeo} receiveShadow>
        <meshStandardMaterial map={snowTex} color="#e2e8f0" roughness={0.92} metalness={0.04} />
      </mesh>

      {/* Distant Snow-Capped Mountains */}
      {mountains.map((m, i) => (
        <group key={i} position={m.pos}>
          <mesh>
            <coneGeometry args={[m.radius, m.height, 7]} />
            <meshStandardMaterial color="#1e293b" roughness={0.95} />
          </mesh>
          <mesh position={[0, m.height * 0.28, 0]}>
            <coneGeometry args={[m.radius * 0.45, m.height * 0.45, 7]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.85} />
          </mesh>
        </group>
      ))}

      {/* Surrounding Snow-Dusted Pine Forest */}
      {forestTrees.map((t, i) => (
        <group key={i} position={t.pos} scale={t.scale}>
          <mesh position={[0, 0.5, 0]}>
            <cylinderGeometry args={[0.14, 0.2, 1.0, 8]} />
            <meshStandardMaterial color="#3b2314" roughness={0.95} />
          </mesh>
          <mesh position={[0, 1.4, 0]} castShadow>
            <coneGeometry args={[1.1, 1.7, 10]} />
            <meshStandardMaterial color="#0f3d24" roughness={0.9} />
          </mesh>
          <mesh position={[0, 2.3, 0]} castShadow>
            <coneGeometry args={[0.85, 1.4, 10]} />
            <meshStandardMaterial color="#14532d" roughness={0.9} />
          </mesh>
          <mesh position={[0, 2.9, 0]}>
            <coneGeometry args={[0.52, 0.8, 10]} />
            <meshStandardMaterial color="#dbeafe" roughness={0.85} />
          </mesh>
        </group>
      ))}

      {/* Cozy North Pole Log Cabin in Background */}
      <group position={[-7.8, 0.15, -7.2]} rotation={[0, 0.58, 0]}>
        {/* Cabin Walls */}
        <mesh position={[0, 1.0, 0]} castShadow receiveShadow>
          <boxGeometry args={[3.4, 2.0, 2.6]} />
          <meshStandardMaterial color="#5c3a21" roughness={0.9} />
        </mesh>
        {/* Snow-Covered Pitched Roof */}
        <mesh position={[0, 2.55, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
          <coneGeometry args={[2.7, 1.4, 4]} />
          <meshStandardMaterial color="#f1f5f9" roughness={0.88} />
        </mesh>
        {/* Stone Chimney */}
        <mesh position={[0.9, 2.9, -0.5]}>
          <boxGeometry args={[0.45, 1.2, 0.45]} />
          <meshStandardMaterial color="#475569" roughness={0.95} />
        </mesh>
        {/* Warm Glowing Windows */}
        <mesh position={[-0.75, 1.1, 1.31]}>
          <planeGeometry args={[0.65, 0.65]} />
          <meshStandardMaterial color="#fde68a" emissive="#f59e0b" emissiveIntensity={2.2} />
        </mesh>
        <mesh position={[0.75, 1.1, 1.31]}>
          <planeGeometry args={[0.65, 0.65]} />
          <meshStandardMaterial color="#fde68a" emissive="#f59e0b" emissiveIntensity={2.2} />
        </mesh>
        <pointLight position={[0, 1.3, 2.2]} color="#fb923c" intensity={4} distance={10} decay={2} />
      </group>

      {/* Warm Vintage Lamp Posts Around the Clearing */}
      {lanterns.map((pos, i) => (
        <group key={i} position={pos}>
          <mesh position={[0, 1.1, 0]} castShadow>
            <cylinderGeometry args={[0.05, 0.08, 2.2, 10]} />
            <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.35} />
          </mesh>
          <mesh position={[0, 2.3, 0]}>
            <boxGeometry args={[0.24, 0.32, 0.24]} />
            <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={2.4} />
          </mesh>
          <mesh position={[0, 2.52, 0]}>
            <coneGeometry args={[0.22, 0.16, 4]} />
            <meshStandardMaterial color="#0f172a" metalness={0.7} roughness={0.3} />
          </mesh>
          <pointLight position={[0, 2.25, 0]} color="#fbbf24" intensity={2.4} distance={7.5} decay={2} />
        </group>
      ))}
    </group>
  );
}

function LetterOrGift3D({ item, position, onSelect }) {
  const [hovered, setHovered] = useState(false);
  const isGift = item.type === 'gift';

  return (
    <Float speed={1.6} rotationIntensity={0.08} floatIntensity={0.16}>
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
        scale={hovered ? 1.14 : 1}
      >
        {isGift ? (
          <group>
            <mesh castShadow>
              <boxGeometry args={[0.54, 0.44, 0.54]} />
              <meshPhysicalMaterial
                color={hovered ? '#e11d48' : '#9f1239'}
                roughness={0.28}
                metalness={0.15}
                clearcoat={0.6}
              />
            </mesh>
            <mesh position={[0, 0.23, 0]} castShadow>
              <boxGeometry args={[0.58, 0.08, 0.58]} />
              <meshPhysicalMaterial color="#be123c" roughness={0.28} clearcoat={0.6} />
            </mesh>
            <mesh>
              <boxGeometry args={[0.59, 0.48, 0.1]} />
              <meshStandardMaterial color="#fbbf24" metalness={0.85} roughness={0.18} />
            </mesh>
            <mesh>
              <boxGeometry args={[0.1, 0.48, 0.59]} />
              <meshStandardMaterial color="#fbbf24" metalness={0.85} roughness={0.18} />
            </mesh>
            <mesh position={[0, 0.31, 0]}>
              <torusKnotGeometry args={[0.095, 0.03, 40, 8]} />
              <meshStandardMaterial color="#fde047" metalness={0.9} roughness={0.16} />
            </mesh>
          </group>
        ) : (
          <group rotation={[-0.25, 0, 0]}>
            <mesh castShadow>
              <boxGeometry args={[0.58, 0.38, 0.06]} />
              <meshStandardMaterial color={hovered ? '#fef3c7' : '#f5e6c8'} roughness={0.75} />
            </mesh>
            <mesh position={[0, 0, 0.04]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.072, 0.072, 0.025, 18]} />
              <meshPhysicalMaterial color="#b91c1c" roughness={0.25} clearcoat={0.8} />
            </mesh>
          </group>
        )}

        <Html position={[0, 0.56, 0]} center distanceFactor={10} zIndexRange={[10, 0]}>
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
      <Canvas
        shadows
        dpr={[1, 2]}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
        camera={{ position: [0, 3.8, 9.2], fov: 45 }}
      >
        <color attach="background" args={['#040a18']} />
        <fogExp2 attach="fog" args={['#071226', 0.026]} />

        {/* Offline Procedural HDR Lighting for Realistic Metallic & Glass Reflections */}
        <Environment resolution={256}>
          <Lightformer form="ring" intensity={1.5} color="#fde68a" scale={8} position={[0, 8, 0]} rotation={[Math.PI / 2, 0, 0]} />
          <Lightformer form="rect" intensity={0.9} color="#38bdf8" scale={[12, 4, 1]} position={[-10, 4, -6]} />
          <Lightformer form="rect" intensity={1.1} color="#fb923c" scale={[10, 4, 1]} position={[8, 3, 6]} />
        </Environment>

        {/* Moonlight & Ambient Winter Glow */}
        <ambientLight intensity={0.28} color="#93c5fd" />
        <hemisphereLight args={['#38bdf8', '#0f172a', 0.4]} />
        <directionalLight
          position={[10, 14, 8]}
          intensity={1.5}
          color="#e0f2fe"
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-camera-near={1}
          shadow-camera-far={40}
          shadow-camera-left={-12}
          shadow-camera-right={12}
          shadow-camera-top={12}
          shadow-camera-bottom={-12}
          shadow-bias={-0.0005}
        />

        <Stars radius={50} depth={35} count={2000} factor={3.5} saturation={0.3} fade />
        <Snowfall />

        <WinterWorldBackground />
        <RealisticChristmasTree />
        <SantaClaus giftCount={giftCount} />

        {ringItems.map(({ item, position }) => (
          <LetterOrGift3D key={item.id} item={item} position={position} onSelect={onSelectItem} />
        ))}

        <OrbitControls
          enablePan={false}
          minDistance={4.2}
          maxDistance={15}
          maxPolarAngle={Math.PI / 2 - 0.05}
          target={[0, 2.0, 0]}
        />
      </Canvas>
    </div>
  );
}
