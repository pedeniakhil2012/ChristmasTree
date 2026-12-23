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

// High-resolution procedural textures for crisp 4K-style surface detail
function createSnowTextures() {
  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  colorCanvas.width = bumpCanvas.width = 512;
  colorCanvas.height = bumpCanvas.height = 512;

  const cCtx = colorCanvas.getContext('2d');
  const bCtx = bumpCanvas.getContext('2d');

  cCtx.fillStyle = '#eef4fb';
  cCtx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 18000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 220 + Math.floor(Math.random() * 35);
    cCtx.fillStyle = `rgb(${v},${v + 2},255)`;
    cCtx.fillRect(x, y, 2, 2);

    const bv = 100 + Math.floor(Math.random() * 140);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, y, 2, 2);
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  [map, bumpMap].forEach((t) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(18, 18);
    t.anisotropy = 8;
  });
  return { map, bumpMap };
}

function createBarkTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#382010';
  ctx.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 500; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#241308' : '#4f301a';
    ctx.fillRect(Math.random() * 256, Math.random() * 512, 3 + Math.random() * 6, 20 + Math.random() * 45);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function createPineTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#09331c';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const g = 48 + Math.floor(Math.random() * 82);
    ctx.strokeStyle = `rgb(${8 + Math.floor(Math.random() * 14)}, ${g}, ${22 + Math.floor(Math.random() * 28)})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (Math.random() - 0.5) * 14, y + 8 + Math.random() * 12);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 3);
  tex.anisotropy = 8;
  return tex;
}

// Soft radial glow texture for 4K-style light halos
function createGlowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255, 250, 220, 1)');
  grad.addColorStop(0.25, 'rgba(255, 210, 100, 0.65)');
  grad.addColorStop(0.6, 'rgba(251, 146, 60, 0.18)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

// Animated Northern Lights (Aurora Borealis) in the background sky
function AuroraSky() {
  const matRef = useRef();
  const uniforms = useMemo(() => ({ uTime: { value: 0 } }), []);

  useFrame(({ clock }) => {
    if (matRef.current) {
      matRef.current.uniforms.uTime.value = clock.getElapsedTime();
    }
  });

  return (
    <mesh position={[0, 14, -26]} rotation={[0.25, 0, 0]}>
      <planeGeometry args={[68, 18, 48, 12]} />
      <shaderMaterial
        ref={matRef}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        side={THREE.DoubleSide}
        uniforms={uniforms}
        vertexShader={`
          varying vec2 vUv;
          uniform float uTime;
          void main() {
            vUv = uv;
            vec3 pos = position;
            pos.z += sin(pos.x * 0.18 + uTime * 0.6) * 1.8;
            pos.y += cos(pos.x * 0.12 + uTime * 0.4) * 0.7;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
          }
        `}
        fragmentShader={`
          varying vec2 vUv;
          uniform float uTime;
          void main() {
            float wave = sin(vUv.x * 10.0 + uTime * 0.7) * 0.5 + 0.5;
            float wave2 = cos(vUv.x * 6.0 - uTime * 0.45) * 0.5 + 0.5;
            float edge = smoothstep(0.0, 0.25, vUv.x) * (1.0 - smoothstep(0.75, 1.0, vUv.x));
            float vert = smoothstep(0.0, 0.4, vUv.y) * (1.0 - smoothstep(0.55, 1.0, vUv.y));
            vec3 col = mix(vec3(0.05, 0.85, 0.55), vec3(0.15, 0.55, 0.95), wave2);
            float alpha = vert * edge * (0.22 + 0.28 * wave);
            gl_FragColor = vec4(col, alpha);
          }
        `}
      />
    </mesh>
  );
}

function Snowfall({ count = 1100 }) {
  const pointsRef = useRef();
  const { positions, speeds, drifts } = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const spd = new Float32Array(count);
    const drf = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 46;
      pos[i * 3 + 1] = Math.random() * 22;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 46;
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
      arr[i * 3] += Math.sin(t * 0.7 + drifts[i]) * 0.004;
      if (arr[i * 3 + 1] < -0.2) {
        arr[i * 3 + 1] = 21.5;
        arr[i * 3] = (Math.random() - 0.5) * 46;
        arr[i * 3 + 2] = (Math.random() - 0.5) * 46;
      }
    }
    pointsRef.current.geometry.attributes.position.needsUpdate = true;
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" count={count} array={positions} itemSize={3} />
      </bufferGeometry>
      <pointsMaterial color="#f8fafc" size={0.08} transparent opacity={0.85} depthWrite={false} />
    </points>
  );
}

function createStarGeometry() {
  const shape = new THREE.Shape();
  const outer = 0.38;
  const inner = 0.16;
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
    depth: 0.09,
    bevelEnabled: true,
    bevelSegments: 4,
    steps: 1,
    bevelSize: 0.025,
    bevelThickness: 0.025,
  });
}

function RealisticChristmasTree({ glowTex }) {
  const starRef = useRef();
  const lightsRef = useRef([]);

  const barkTex = useMemo(() => createBarkTexture(), []);
  const pineTex = useMemo(() => createPineTexture(), []);
  const starGeo = useMemo(() => createStarGeometry(), []);

  const boughLayers = useMemo(() => {
    const layers = [];
    const total = 10;
    for (let i = 0; i < total; i++) {
      const t = i / (total - 1);
      const y = 1.15 + t * 3.7;
      const radius = 2.05 * (1 - t * 0.74);
      const height = 1.25 - t * 0.35;
      const subBranches = Math.max(6, Math.round(12 - t * 6));
      layers.push({ y, radius, height, subBranches, rot: i * 0.55 });
    }
    return layers;
  }, []);

  const garlandGeo = useMemo(() => {
    const pts = [];
    const turns = 6;
    const steps = 140;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const angle = t * Math.PI * 2 * turns;
      const r = 1.96 * (1 - t * 0.79) + 0.07;
      const y = 1.1 + t * 3.85;
      pts.push(new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    return new THREE.TubeGeometry(curve, 140, 0.032, 10, false);
  }, []);

  const { ornaments, fairyLights } = useMemo(() => {
    const palette = ['#dc2626', '#fbbf24', '#0284c7', '#e11d48', '#f59e0b', '#f8fafc'];
    const orns = [];
    const lights = [];
    for (let i = 0; i < 48; i++) {
      const t = (i + 0.5) / 48;
      const angle = i * 2.39996;
      const r = 1.9 * (1 - t * 0.77);
      const y = 1.2 + t * 3.65;
      orns.push({
        pos: [Math.cos(angle) * r, y, Math.sin(angle) * r],
        color: palette[i % palette.length],
        size: 0.085 + (i % 3) * 0.018,
      });
    }
    for (let i = 0; i < 78; i++) {
      const t = i / 78;
      const angle = t * Math.PI * 2 * 7 + 0.35;
      const r = 1.95 * (1 - t * 0.79);
      const y = 1.12 + t * 3.8;
      lights.push({
        pos: [Math.cos(angle) * r, y, Math.sin(angle) * r],
        phase: i * 0.65,
        color: i % 3 === 0 ? '#fef08a' : i % 3 === 1 ? '#fb923c' : '#fde68a',
      });
    }
    return { ornaments: orns, fairyLights: lights };
  }, []);

  useFrame(({ clock }, delta) => {
    if (starRef.current) starRef.current.rotation.y += delta * 0.65;
    const t = clock.getElapsedTime();
    lightsRef.current.forEach((mesh, idx) => {
      if (!mesh) return;
      const pulse = 1.0 + 0.85 * Math.sin(t * 2.8 + fairyLights[idx].phase);
      mesh.material.emissiveIntensity = pulse;
    });
  });

  return (
    <group position={[0, 0, 0]}>
      {/* Red Velvet Tree Skirt */}
      <mesh position={[0, 0.025, 0]} receiveShadow>
        <cylinderGeometry args={[2.25, 2.35, 0.05, 48]} />
        <meshPhysicalMaterial color="#7f1d1d" roughness={0.82} sheen={0.8} sheenColor="#fca5a5" />
      </mesh>
      <mesh position={[0, 0.052, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[2.18, 2.32, 48]} />
        <meshStandardMaterial color="#fbbf24" metalness={0.85} roughness={0.2} />
      </mesh>

      {/* Textured Bark Trunk */}
      <mesh position={[0, 0.65, 0]} castShadow receiveShadow>
        <cylinderGeometry args={[0.26, 0.45, 1.4, 24]} />
        <meshStandardMaterial map={barkTex} roughness={0.95} />
      </mesh>

      {/* Organic Multi-Branch Pine Layers */}
      {boughLayers.map((layer, idx) => (
        <group key={idx} position={[0, layer.y, 0]} rotation={[0, layer.rot, 0]}>
          <mesh castShadow receiveShadow>
            <coneGeometry args={[layer.radius, layer.height, 28]} />
            <meshStandardMaterial map={pineTex} color="#14532d" roughness={0.82} metalness={0.05} />
          </mesh>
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
                <coneGeometry args={[layer.radius * 0.38, layer.height * 0.64, 12]} />
                <meshStandardMaterial map={pineTex} color="#166534" roughness={0.85} />
              </mesh>
            );
          })}
        </group>
      ))}

      {/* Golden Garland */}
      <mesh geometry={garlandGeo} castShadow>
        <meshStandardMaterial color="#fbbf24" metalness={0.9} roughness={0.18} />
      </mesh>

      {/* Metallic Glass Ornaments */}
      {ornaments.map((o, i) => (
        <group key={i} position={o.pos}>
          <mesh castShadow>
            <sphereGeometry args={[o.size, 24, 24]} />
            <meshPhysicalMaterial
              color={o.color}
              metalness={0.85}
              roughness={0.1}
              clearcoat={1}
              clearcoatRoughness={0.06}
            />
          </mesh>
          <mesh position={[0, o.size + 0.015, 0]}>
            <cylinderGeometry args={[0.02, 0.02, 0.03, 8]} />
            <meshStandardMaterial color="#fbbf24" metalness={0.92} roughness={0.18} />
          </mesh>
        </group>
      ))}

      {/* Twinkling Fairy Lights + Soft Halo Glow */}
      {fairyLights.map((l, i) => (
        <group key={i} position={l.pos}>
          <mesh
            ref={(el) => {
              lightsRef.current[i] = el;
            }}
          >
            <sphereGeometry args={[0.038, 10, 10]} />
            <meshStandardMaterial color={l.color} emissive={l.color} emissiveIntensity={1.6} />
          </mesh>
          {i % 2 === 0 && (
            <sprite scale={[0.32, 0.32, 1]}>
              <spriteMaterial map={glowTex} blending={THREE.AdditiveBlending} transparent opacity={0.65} depthWrite={false} />
            </sprite>
          )}
        </group>
      ))}

      {/* 3D Beveled Golden Star Topper + Halo */}
      <Float speed={1.5} rotationIntensity={0.12} floatIntensity={0.15}>
        <group position={[0, 5.42, 0]} ref={starRef}>
          <mesh geometry={starGeo} position={[0, 0, -0.045]} castShadow>
            <meshStandardMaterial
              color="#fef08a"
              emissive="#f59e0b"
              emissiveIntensity={1.9}
              metalness={0.92}
              roughness={0.12}
            />
          </mesh>
          <sprite scale={[1.8, 1.8, 1]}>
            <spriteMaterial map={glowTex} blending={THREE.AdditiveBlending} transparent opacity={0.8} depthWrite={false} />
          </sprite>
          <pointLight color="#fbbf24" intensity={6} distance={12} decay={2} />
        </group>
      </Float>

      {/* Warm Tree Illumination */}
      <pointLight position={[0, 2.5, 2.4]} color="#fde68a" intensity={3.2} distance={8} decay={2} />
      <pointLight position={[0, 2.5, -2.4]} color="#fde68a" intensity={2.4} distance={8} decay={2} />

      <Sparkles count={75} scale={[4.2, 5.0, 4.2]} position={[0, 2.9, 0]} size={2.4} speed={0.35} color="#fef3c7" />
    </group>
  );
}

function SantaClaus({ giftCount }) {
  const armRef = useRef();

  useFrame(({ clock }) => {
    if (armRef.current) {
      armRef.current.rotation.z = Math.sin(clock.getElapsedTime() * 2.5) * 0.25 + 0.45;
    }
  });

  return (
    <group position={[3.0, 0, 1.35]} rotation={[0, -0.58, 0]}>
      {/* Leather Boots with Gold Buckles */}
      <mesh position={[-0.2, 0.16, 0.05]} castShadow>
        <boxGeometry args={[0.22, 0.32, 0.36]} />
        <meshStandardMaterial color="#18181b" roughness={0.28} metalness={0.3} />
      </mesh>
      <mesh position={[-0.2, 0.34, 0.02]} castShadow>
        <cylinderGeometry args={[0.12, 0.12, 0.24, 16]} />
        <meshStandardMaterial color="#18181b" roughness={0.3} />
      </mesh>
      <mesh position={[-0.2, 0.24, 0.235]}>
        <boxGeometry args={[0.12, 0.08, 0.02]} />
        <meshStandardMaterial color="#fbbf24" metalness={0.9} roughness={0.18} />
      </mesh>

      <mesh position={[0.2, 0.16, 0.05]} castShadow>
        <boxGeometry args={[0.22, 0.32, 0.36]} />
        <meshStandardMaterial color="#18181b" roughness={0.28} metalness={0.3} />
      </mesh>
      <mesh position={[0.2, 0.34, 0.02]} castShadow>
        <cylinderGeometry args={[0.12, 0.12, 0.24, 16]} />
        <meshStandardMaterial color="#18181b" roughness={0.3} />
      </mesh>
      <mesh position={[0.2, 0.24, 0.235]}>
        <boxGeometry args={[0.12, 0.08, 0.02]} />
        <meshStandardMaterial color="#fbbf24" metalness={0.9} roughness={0.18} />
      </mesh>

      {/* Velvet Red Coat & Trousers */}
      <mesh position={[0, 0.88, 0]} castShadow>
        <cylinderGeometry args={[0.41, 0.58, 1.06, 28]} />
        <meshPhysicalMaterial color="#b91c1c" roughness={0.68} sheen={0.85} sheenColor="#fca5a5" />
      </mesh>
      {/* Center White Fur Placket */}
      <mesh position={[0, 0.88, 0.46]}>
        <boxGeometry args={[0.12, 0.96, 0.08]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.95} />
      </mesh>
      {/* Plush White Fur Hem & Collar */}
      <mesh position={[0, 0.37, 0]} castShadow>
        <cylinderGeometry args={[0.59, 0.61, 0.14, 28]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.95} />
      </mesh>
      <mesh position={[0, 1.38, 0]} castShadow>
        <torusGeometry args={[0.32, 0.08, 12, 24]} rotation={[Math.PI / 2, 0, 0]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.95} />
      </mesh>

      {/* Leather Belt & Gold Buckle */}
      <mesh position={[0, 0.8, 0]}>
        <cylinderGeometry args={[0.5, 0.51, 0.13, 28]} />
        <meshStandardMaterial color="#09090b" roughness={0.25} metalness={0.35} />
      </mesh>
      <mesh position={[0, 0.8, 0.49]}>
        <boxGeometry args={[0.22, 0.17, 0.06]} />
        <meshStandardMaterial color="#fbbf24" metalness={0.92} roughness={0.15} />
      </mesh>

      {/* Head */}
      <mesh position={[0, 1.62, 0]} castShadow>
        <sphereGeometry args={[0.3, 28, 28]} />
        <meshStandardMaterial color="#fdba74" roughness={0.52} />
      </mesh>
      {/* Rosy Cheeks & Nose */}
      <mesh position={[-0.15, 1.56, 0.24]}>
        <sphereGeometry args={[0.055, 12, 12]} />
        <meshStandardMaterial color="#fb7185" roughness={0.6} transparent opacity={0.6} />
      </mesh>
      <mesh position={[0.15, 1.56, 0.24]}>
        <sphereGeometry args={[0.055, 12, 12]} />
        <meshStandardMaterial color="#fb7185" roughness={0.6} transparent opacity={0.6} />
      </mesh>
      <mesh position={[0, 1.59, 0.3]}>
        <sphereGeometry args={[0.052, 14, 14]} />
        <meshStandardMaterial color="#f43f5e" roughness={0.4} />
      </mesh>

      {/* Layered Beard & Mustache */}
      <mesh position={[0, 1.42, 0.2]} castShadow>
        <sphereGeometry args={[0.25, 22, 22]} />
        <meshStandardMaterial color="#ffffff" roughness={0.95} />
      </mesh>
      <mesh position={[0, 1.3, 0.18]} castShadow>
        <coneGeometry args={[0.2, 0.26, 16]} rotation={[Math.PI, 0, 0]} />
        <meshStandardMaterial color="#ffffff" roughness={0.95} />
      </mesh>
      <mesh position={[-0.08, 1.51, 0.27]} rotation={[0, 0, 0.22]}>
        <sphereGeometry args={[0.085, 14, 14]} />
        <meshStandardMaterial color="#ffffff" roughness={0.95} />
      </mesh>
      <mesh position={[0.08, 1.51, 0.27]} rotation={[0, 0, -0.22]}>
        <sphereGeometry args={[0.085, 14, 14]} />
        <meshStandardMaterial color="#ffffff" roughness={0.95} />
      </mesh>

      {/* Eyes, Eyebrows & Golden Round Spectacles */}
      <mesh position={[-0.1, 1.67, 0.26]}>
        <sphereGeometry args={[0.03, 12, 12]} />
        <meshStandardMaterial color="#0f172a" roughness={0.2} />
      </mesh>
      <mesh position={[0.1, 1.67, 0.26]}>
        <sphereGeometry args={[0.03, 12, 12]} />
        <meshStandardMaterial color="#0f172a" roughness={0.2} />
      </mesh>
      <mesh position={[-0.1, 1.73, 0.26]} rotation={[0, 0, 0.12]}>
        <boxGeometry args={[0.09, 0.025, 0.03]} />
        <meshStandardMaterial color="#ffffff" roughness={0.9} />
      </mesh>
      <mesh position={[0.1, 1.73, 0.26]} rotation={[0, 0, -0.12]}>
        <boxGeometry args={[0.09, 0.025, 0.03]} />
        <meshStandardMaterial color="#ffffff" roughness={0.9} />
      </mesh>
      <mesh position={[-0.1, 1.67, 0.285]}>
        <torusGeometry args={[0.055, 0.008, 8, 20]} />
        <meshStandardMaterial color="#fbbf24" metalness={0.92} roughness={0.15} />
      </mesh>
      <mesh position={[0.1, 1.67, 0.285]}>
        <torusGeometry args={[0.055, 0.008, 8, 20]} />
        <meshStandardMaterial color="#fbbf24" metalness={0.92} roughness={0.15} />
      </mesh>
      <mesh position={[0, 1.67, 0.29]}>
        <boxGeometry args={[0.09, 0.01, 0.01]} />
        <meshStandardMaterial color="#fbbf24" metalness={0.92} roughness={0.15} />
      </mesh>

      {/* Santa Hat with Drooping Tip */}
      <mesh position={[0, 1.86, 0]}>
        <cylinderGeometry args={[0.32, 0.33, 0.11, 24]} />
        <meshStandardMaterial color="#ffffff" roughness={0.95} />
      </mesh>
      <mesh position={[0, 2.13, -0.05]} rotation={[-0.22, 0, 0]} castShadow>
        <coneGeometry args={[0.29, 0.6, 24]} />
        <meshPhysicalMaterial color="#b91c1c" roughness={0.68} sheen={0.7} />
      </mesh>
      <mesh position={[0, 2.38, -0.14]}>
        <sphereGeometry args={[0.095, 14, 14]} />
        <meshStandardMaterial color="#ffffff" roughness={0.95} />
      </mesh>

      {/* Left Arm with White Fur Cuff & Glove */}
      <group position={[-0.48, 1.04, 0]} rotation={[0, 0, 0.32]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.11, 0.11, 0.52, 14]} />
          <meshPhysicalMaterial color="#b91c1c" roughness={0.68} />
        </mesh>
        <mesh position={[0, -0.25, 0]}>
          <cylinderGeometry args={[0.13, 0.13, 0.09, 14]} />
          <meshStandardMaterial color="#ffffff" roughness={0.95} />
        </mesh>
        <mesh position={[0, -0.34, 0]}>
          <sphereGeometry args={[0.1, 14, 14]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.85} />
        </mesh>
      </group>

      {/* Waving Right Arm with Fur Cuff & Glove */}
      <group position={[0.45, 1.2, 0]} ref={armRef}>
        <mesh position={[0.18, 0.15, 0]} rotation={[0, 0, -0.6]} castShadow>
          <cylinderGeometry args={[0.11, 0.11, 0.52, 14]} />
          <meshPhysicalMaterial color="#b91c1c" roughness={0.68} />
        </mesh>
        <mesh position={[0.32, 0.27, 0]} rotation={[0, 0, -0.6]}>
          <cylinderGeometry args={[0.13, 0.13, 0.09, 14]} />
          <meshStandardMaterial color="#ffffff" roughness={0.95} />
        </mesh>
        <mesh position={[0.4, 0.35, 0]}>
          <sphereGeometry args={[0.105, 14, 14]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.85} />
        </mesh>
      </group>

      {/* Velvet Santa's Bag */}
      <group position={[-0.95, 0.45, 0.35]}>
        <mesh castShadow receiveShadow>
          <sphereGeometry args={[0.5, 24, 24]} />
          <meshPhysicalMaterial color="#7f1d1d" roughness={0.8} sheen={0.85} sheenColor="#f87171" />
        </mesh>
        <mesh position={[0, 0.45, 0]}>
          <cylinderGeometry args={[0.25, 0.19, 0.22, 18]} />
          <meshPhysicalMaterial color="#991b1b" roughness={0.8} />
        </mesh>
        <mesh position={[0, 0.38, 0]}>
          <torusGeometry args={[0.21, 0.036, 12, 24]} />
          <meshStandardMaterial color="#fbbf24" metalness={0.88} roughness={0.2} />
        </mesh>
        <Html position={[0, 0.96, 0]} center distanceFactor={10} zIndexRange={[10, 0]}>
          <div className="pointer-events-none whitespace-nowrap rounded-full border border-amber-400/40 bg-slate-900/90 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200 shadow-lg">
            🎅 Santa&apos;s Bag ({giftCount} gifts)
          </div>
        </Html>
      </group>
    </group>
  );
}

function WinterWorldBackground({ glowTex }) {
  const { map: snowMap, bumpMap: snowBump } = useMemo(() => createSnowTextures(), []);

  const terrainGeo = useMemo(() => {
    const geo = new THREE.PlaneGeometry(88, 88, 90, 90);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const dist = Math.sqrt(x * x + z * z);
      if (dist > 6.4) {
        const hill =
          Math.sin(x * 0.16) * Math.cos(z * 0.16) * 0.9 +
          Math.sin(dist * 0.22) * 0.35 +
          Math.min((dist - 6.4) * 0.045, 1.6);
        pos.setY(i, hill);
      }
    }
    geo.computeVertexNormals();
    return geo;
  }, []);

  const forestTrees = useMemo(() => {
    const list = [];
    for (let i = 0; i < 38; i++) {
      const angle = (i / 38) * Math.PI * 2 + (i % 3) * 0.12;
      const dist = 8.8 + (i % 4) * 4.2 + (i % 5) * 0.5;
      const scale = 0.8 + (i % 5) * 0.26;
      list.push({ pos: [Math.cos(angle) * dist, 0, Math.sin(angle) * dist], scale });
    }
    return list;
  }, []);

  const mountains = useMemo(() => {
    const list = [];
    for (let i = 0; i < 18; i++) {
      const angle = (i / 18) * Math.PI * 2;
      const dist = 33 + (i % 2) * 4.5;
      const height = 9 + (i % 4) * 3.0;
      const radius = 6.0 + (i % 3) * 1.9;
      list.push({
        pos: [Math.cos(angle) * dist, height * 0.4, Math.sin(angle) * dist],
        height,
        radius,
      });
    }
    return list;
  }, []);

  const lanterns = useMemo(
    () => [
      [-4.5, 0, 2.5],
      [4.7, 0, -2.3],
      [-3.8, 0, -4.1],
    ],
    []
  );

  return (
    <group>
      <mesh geometry={terrainGeo} receiveShadow>
        <meshStandardMaterial
          map={snowMap}
          bumpMap={snowBump}
          bumpScale={0.04}
          color="#e2e8f0"
          roughness={0.88}
          metalness={0.05}
        />
      </mesh>

      {mountains.map((m, i) => (
        <group key={i} position={m.pos}>
          <mesh>
            <coneGeometry args={[m.radius, m.height, 7]} />
            <meshStandardMaterial color="#1e293b" roughness={0.95} />
          </mesh>
          <mesh position={[0, m.height * 0.28, 0]}>
            <coneGeometry args={[m.radius * 0.46, m.height * 0.46, 7]} />
            <meshStandardMaterial color="#f1f5f9" roughness={0.85} />
          </mesh>
        </group>
      ))}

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
            <meshStandardMaterial color="#e0f2fe" roughness={0.85} />
          </mesh>
        </group>
      ))}

      {/* Cozy North Pole Log Cabin */}
      <group position={[-8.2, 0.15, -7.5]} rotation={[0, 0.58, 0]}>
        <mesh position={[0, 1.0, 0]} castShadow receiveShadow>
          <boxGeometry args={[3.5, 2.0, 2.7]} />
          <meshStandardMaterial color="#5c3a21" roughness={0.9} />
        </mesh>
        <mesh position={[0, 2.55, 0]} rotation={[0, Math.PI / 4, 0]} castShadow>
          <coneGeometry args={[2.8, 1.45, 4]} />
          <meshStandardMaterial color="#f1f5f9" roughness={0.86} />
        </mesh>
        <mesh position={[0.9, 2.9, -0.5]}>
          <boxGeometry args={[0.45, 1.25, 0.45]} />
          <meshStandardMaterial color="#475569" roughness={0.95} />
        </mesh>
        <mesh position={[-0.78, 1.1, 1.36]}>
          <planeGeometry args={[0.68, 0.68]} />
          <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={2.6} />
        </mesh>
        <mesh position={[0.78, 1.1, 1.36]}>
          <planeGeometry args={[0.68, 0.68]} />
          <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={2.6} />
        </mesh>
        <pointLight position={[0, 1.3, 2.4]} color="#fb923c" intensity={5} distance={12} decay={2} />
      </group>

      {/* Vintage Lamp Posts with Halo Glow */}
      {lanterns.map((pos, i) => (
        <group key={i} position={pos}>
          <mesh position={[0, 1.1, 0]} castShadow>
            <cylinderGeometry args={[0.05, 0.08, 2.2, 12]} />
            <meshStandardMaterial color="#1e293b" metalness={0.75} roughness={0.3} />
          </mesh>
          <mesh position={[0, 2.3, 0]}>
            <boxGeometry args={[0.24, 0.32, 0.24]} />
            <meshStandardMaterial color="#fef08a" emissive="#f59e0b" emissiveIntensity={2.6} />
          </mesh>
          <sprite position={[0, 2.3, 0]} scale={[1.1, 1.1, 1]}>
            <spriteMaterial map={glowTex} blending={THREE.AdditiveBlending} transparent opacity={0.75} depthWrite={false} />
          </sprite>
          <mesh position={[0, 2.52, 0]}>
            <coneGeometry args={[0.22, 0.16, 4]} />
            <meshStandardMaterial color="#0f172a" metalness={0.75} roughness={0.28} />
          </mesh>
          <pointLight position={[0, 2.25, 0]} color="#fbbf24" intensity={3.2} distance={9} decay={2} />
        </group>
      ))}
    </group>
  );
}

// Letters hang directly ON the Christmas tree branches with a golden hook & glowing light!
function HangingTreeLetter({ item, index, position, angle, glowTex, onSelect }) {
  const [hovered, setHovered] = useState(false);
  const swayRef = useRef();

  useFrame(({ clock }) => {
    if (swayRef.current) {
      swayRef.current.rotation.z = Math.sin(clock.getElapsedTime() * 1.8 + angle) * 0.08;
    }
  });

  return (
    <group position={position} rotation={[0, -angle + Math.PI / 2, 0]}>
      <group
        ref={swayRef}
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
        scale={hovered ? 1.18 : 1}
      >
        {/* Golden Ornament Hook & Ribbon */}
        <mesh position={[0, 0.25, 0]}>
          <cylinderGeometry args={[0.01, 0.01, 0.22, 8]} />
          <meshStandardMaterial color="#fbbf24" metalness={0.9} roughness={0.18} />
        </mesh>

        {/* Glowing Fairy Bulb Above Letter */}
        <mesh position={[0, 0.17, 0.03]}>
          <sphereGeometry args={[0.045, 12, 12]} />
          <meshStandardMaterial color="#fef08a" emissive="#fbbf24" emissiveIntensity={2.8} />
        </mesh>
        <sprite position={[0, 0.17, 0.03]} scale={[0.55, 0.55, 1]}>
          <spriteMaterial map={glowTex} blending={THREE.AdditiveBlending} transparent opacity={0.85} depthWrite={false} />
        </sprite>

        {/* Wax-Sealed Envelope Attached to Tree */}
        <mesh position={[0, -0.02, 0]} castShadow>
          <boxGeometry args={[0.42, 0.28, 0.05]} />
          <meshStandardMaterial
            color={hovered ? '#fef3c7' : '#f5e6c8'}
            emissive="#fbbf24"
            emissiveIntensity={hovered ? 0.35 : 0.12}
            roughness={0.65}
          />
        </mesh>
        <mesh position={[0, -0.02, 0.03]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.055, 0.055, 0.02, 16]} />
          <meshPhysicalMaterial color="#b91c1c" roughness={0.22} clearcoat={0.9} />
        </mesh>

        <Html position={[0, 0.36, 0]} center distanceFactor={9} zIndexRange={[10, 0]}>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelect(item);
            }}
            className="whitespace-nowrap rounded-full border border-sky-300/60 bg-slate-900/90 px-2.5 py-0.5 text-[11px] font-semibold text-sky-100 shadow-md transition hover:bg-slate-800"
          >
            {item.locked ? `✉️ Wish #${index + 1} 🔒` : `✉️ ${item.creator_name} ✨`}
          </button>
        </Html>
      </group>
    </group>
  );
}

// ₹10 Special Wrapped Gift Boxes rest near Santa with a warm glow
function TreeGiftBox({ item, index, position, glowTex, onSelect }) {
  const [hovered, setHovered] = useState(false);

  return (
    <Float speed={1.4} rotationIntensity={0.05} floatIntensity={0.08}>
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
        <mesh castShadow>
          <boxGeometry args={[0.56, 0.46, 0.56]} />
          <meshPhysicalMaterial
            color={hovered ? '#e11d48' : '#9f1239'}
            roughness={0.24}
            metalness={0.18}
            clearcoat={0.75}
          />
        </mesh>
        <mesh position={[0, 0.24, 0]} castShadow>
          <boxGeometry args={[0.6, 0.08, 0.6]} />
          <meshPhysicalMaterial color="#be123c" roughness={0.24} clearcoat={0.75} />
        </mesh>
        <mesh>
          <boxGeometry args={[0.61, 0.5, 0.1]} />
          <meshStandardMaterial color="#fbbf24" metalness={0.88} roughness={0.16} />
        </mesh>
        <mesh>
          <boxGeometry args={[0.1, 0.5, 0.61]} />
          <meshStandardMaterial color="#fbbf24" metalness={0.88} roughness={0.16} />
        </mesh>
        <mesh position={[0, 0.32, 0]}>
          <torusKnotGeometry args={[0.095, 0.03, 40, 8]} />
          <meshStandardMaterial color="#fde047" metalness={0.92} roughness={0.14} />
        </mesh>
        <sprite position={[0, 0.35, 0]} scale={[0.75, 0.75, 1]}>
          <spriteMaterial map={glowTex} blending={THREE.AdditiveBlending} transparent opacity={0.65} depthWrite={false} />
        </sprite>

        <Html position={[0, 0.6, 0]} center distanceFactor={9.5} zIndexRange={[10, 0]}>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelect(item);
            }}
            className="whitespace-nowrap rounded-full border border-amber-300/60 bg-rose-950/90 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200 shadow-md transition hover:bg-rose-900"
          >
            {item.locked ? `🎁 Gift #${index + 1} 🔒` : `🎁 ${item.creator_name} ✨`}
          </button>
        </Html>
      </group>
    </Float>
  );
}

export default function ChristmasScene({ items, bgTheme = 'aurora', onSelectItem }) {
  const [autoRotate, setAutoRotate] = useState(true);
  const glowTex = useMemo(() => createGlowTexture(), []);

  const themeColors = {
    aurora: { bg: '#051510', fog: '#082018', showAurora: true, showVillage: true },
    village: { bg: '#081b15', fog: '#0c261d', showAurora: false, showVillage: true },
    starlight: { bg: '#040a18', fog: '#071224', showAurora: false, showVillage: false },
    classic: { bg: '#0b261d', fog: '#0f3326', showAurora: false, showVillage: false },
  };
  const activeTheme = themeColors[bgTheme] || themeColors.aurora;

  const { attachedLetters, underTreeGifts } = useMemo(() => {
    const letters = items.filter((i) => i.type !== 'gift');
    const gifts = items.filter((i) => i.type === 'gift');

    // Attach letters directly on the tree pine boughs (y = 1.65 to 4.15)
    const mappedLetters = letters.map((item, idx) => {
      const t = (idx + 0.5) / Math.max(letters.length, 1);
      const y = 1.65 + t * 2.4;
      const coneProgress = (y - 1.15) / 3.7;
      const treeRadius = 2.05 * (1 - coneProgress * 0.74) + 0.14;
      const angle = idx * 2.15 + 0.5;
      return {
        item,
        angle,
        position: [Math.cos(angle) * treeRadius, y, Math.sin(angle) * treeRadius],
      };
    });

    // Place ₹10 Special Gift Boxes near Santa & Santa's Bag
    const mappedGifts = gifts.map((item, idx) => {
      const angle = (idx / Math.max(gifts.length, 1)) * Math.PI * 1.4 + 1.9;
      const radius = 1.15 + (idx % 2) * 0.45;
      return {
        item,
        position: [3.0 + Math.cos(angle) * radius, 0.26, 1.35 + Math.sin(angle) * radius],
      };
    });

    return { attachedLetters: mappedLetters, underTreeGifts: mappedGifts };
  }, [items]);

  const giftCount = underTreeGifts.length;

  return (
    <div className="relative h-full w-full">
      <Canvas
        shadows
        dpr={[1, 2.5]}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.12 }}
        camera={{ position: [0, 3.8, 9.2], fov: 44 }}
      >
        <color attach="background" args={[activeTheme.bg]} />
        <fogExp2 attach="fog" args={[activeTheme.fog, 0.022]} />

        {/* High-Contrast Studio/Night Reflections for 4K Metallic & Glass Sheen */}
        <Environment resolution={256}>
          <Lightformer form="ring" intensity={2.0} color="#fde68a" scale={9} position={[0, 9, 0]} rotation={[Math.PI / 2, 0, 0]} />
          <Lightformer form="rect" intensity={1.1} color="#38bdf8" scale={[14, 5, 1]} position={[-10, 4, -6]} />
          <Lightformer form="rect" intensity={1.4} color="#fb923c" scale={[10, 5, 1]} position={[8, 3, 6]} />
        </Environment>

        <ambientLight intensity={0.34} color="#d1fae5" />
        <hemisphereLight args={['#6ee7b7', '#062016', 0.45]} />
        <directionalLight
          position={[10, 15, 8]}
          intensity={1.7}
          color="#e0f2fe"
          castShadow
          shadow-mapSize={[4096, 4096]}
          shadow-camera-near={1}
          shadow-camera-far={42}
          shadow-camera-left={-12}
          shadow-camera-right={12}
          shadow-camera-top={12}
          shadow-camera-bottom={-12}
          shadow-bias={-0.0004}
        />

        {activeTheme.showAurora && <AuroraSky />}
        <Stars radius={55} depth={38} count={2400} factor={3.8} saturation={0.35} fade />
        <Snowfall />

        <WinterWorldBackground glowTex={glowTex} />
        <RealisticChristmasTree glowTex={glowTex} />
        <SantaClaus giftCount={giftCount} />

        {attachedLetters.map(({ item, position, angle }, idx) => (
          <HangingTreeLetter
            key={item.id}
            item={item}
            index={idx}
            position={position}
            angle={angle}
            glowTex={glowTex}
            onSelect={onSelectItem}
          />
        ))}

        {underTreeGifts.map(({ item, position }, idx) => (
          <TreeGiftBox
            key={item.id}
            item={item}
            index={idx}
            position={position}
            glowTex={glowTex}
            onSelect={onSelectItem}
          />
        ))}

        <OrbitControls
          enablePan={false}
          autoRotate={autoRotate}
          autoRotateSpeed={0.55}
          minDistance={4.0}
          maxDistance={15}
          maxPolarAngle={Math.PI / 2 - 0.05}
          target={[0, 2.2, 0]}
        />
      </Canvas>

      {/* Auto-Rotate 360° Toggle */}
      <button
        type="button"
        onClick={() => setAutoRotate((v) => !v)}
        className="absolute bottom-20 right-3 z-20 rounded-full border border-amber-200/20 bg-[#0d2d22]/85 px-3 py-1.5 text-[11px] font-semibold text-amber-100 backdrop-blur-md transition hover:bg-[#144031] sm:bottom-6 sm:right-6 sm:text-xs"
      >
        {autoRotate ? '🔄 360°: ON' : '⏸️ 360°: OFF'}
      </button>
    </div>
  );
}
