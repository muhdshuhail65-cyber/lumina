import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ASSETS } from '../data/seedData';
import { SafeImage } from './LiquidGlass';

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererName = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '') : '';
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererName);
  } catch {
    return true;
  }
}

export function SpatialGlassScene({
  reducedMotion = false,
  className = '',
}: {
  reducedMotion?: boolean;
  className?: string;
}) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [fallbackActive, setFallbackActive] = useState(false);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let rafId = 0;
    let frameTimerId = 0;
    let disposed = false;

    const isSoftwareGl = detectSoftwareGl();

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: isSoftwareGl ? 'low-power' : 'high-performance',
      });
    } catch {
      setFallbackActive(true);
      return;
    }

    const width = Math.max(240, host.clientWidth || 360);
    const height = Math.max(240, host.clientHeight || 320);

    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = false;
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x050814, 0.065);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 60);
    camera.position.set(0, 0.25, 5.4);

    // Environment reflection for optical liquid glass
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;

    // Warm key light + cool fill hemisphere + cyan accent rim
    const hemiLight = new THREE.HemisphereLight(0x7dd3fc, 0x1e1b4b, 1.35);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1e6, 2.4);
    keyLight.position.set(4.5, 5.5, 4.2);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(0x38bdf8, 6.5, 18);
    rimLight.position.set(-3.4, 2.1, 2.6);
    scene.add(rimLight);

    const violetLight = new THREE.PointLight(0x8b5cf6, 5.0, 16);
    violetLight.position.set(3.2, -2.2, 2.4);
    scene.add(violetLight);

    // Multi-part spatial glass prism assembly
    const assembly = new THREE.Group();
    scene.add(assembly);

    const glassMaterial = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#93c5fd'),
      metalness: 0.06,
      roughness: 0.08,
      ior: 1.52,
      reflectivity: 0.92,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      transmission: isSoftwareGl ? 0 : 0.92,
      thickness: isSoftwareGl ? 0 : 1.4,
      transparent: true,
      opacity: isSoftwareGl ? 0.56 : 1.0,
    });

    const coreMaterial = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#1d4ed8'),
      emissive: new THREE.Color('#38bdf8'),
      emissiveIntensity: 0.55,
      metalness: 0.45,
      roughness: 0.2,
    });

    const ringMaterial = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#c4b5fd'),
      emissive: new THREE.Color('#6366f1'),
      emissiveIntensity: 0.35,
      metalness: 0.8,
      roughness: 0.18,
    });

    const outerPrismGeo = new THREE.OctahedronGeometry(1.18, 0);
    const outerPrism = new THREE.Mesh(outerPrismGeo, glassMaterial);
    assembly.add(outerPrism);

    const innerCoreGeo = new THREE.IcosahedronGeometry(0.54, 1);
    const innerCore = new THREE.Mesh(innerCoreGeo, coreMaterial);
    assembly.add(innerCore);

    const torusGeo1 = new THREE.TorusGeometry(1.62, 0.032, 16, 72);
    const ring1 = new THREE.Mesh(torusGeo1, ringMaterial);
    ring1.rotation.set(Math.PI / 3, 0.2, 0);
    assembly.add(ring1);

    const torusGeo2 = new THREE.TorusGeometry(1.94, 0.022, 14, 72);
    const ring2 = new THREE.Mesh(torusGeo2, ringMaterial);
    ring2.rotation.set(-Math.PI / 4, 0.6, 0.4);
    assembly.add(ring2);

    const shardGeo = new THREE.OctahedronGeometry(0.16, 0);
    const shards: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const shard = new THREE.Mesh(shardGeo, glassMaterial);
      const angle = (i / 4) * Math.PI * 2;
      shard.position.set(Math.cos(angle) * 2.1, Math.sin(angle * 2) * 0.55, Math.sin(angle) * 1.1);
      shards.push(shard);
      assembly.add(shard);
    }

    const pointerTarget = new THREE.Vector2(0, 0);
    const pointerSmooth = new THREE.Vector2(0, 0);

    const onPointerMove = (e: PointerEvent) => {
      const rect = host.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      pointerTarget.set(nx * 0.35, -ny * 0.28);
    };

    const onPointerLeave = () => {
      pointerTarget.set(0, 0);
    };

    host.addEventListener('pointermove', onPointerMove);
    host.addEventListener('pointerleave', onPointerLeave);

    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry || !renderer) return;
      const nextW = Math.max(200, Math.round(entry.contentRect.width));
      const nextH = Math.max(200, Math.round(entry.contentRect.height));
      camera.aspect = nextW / nextH;
      camera.updateProjectionMatrix();
      renderer.setSize(nextW, nextH);
    });
    resizeObserver.observe(host);

    let t = 0;

    const afterDraw = (cb: () => void) => {
      if (isSoftwareGl) {
        frameTimerId = window.setTimeout(() => {
          if (!disposed) rafId = requestAnimationFrame(cb);
        }, 45);
      } else {
        rafId = requestAnimationFrame(cb);
      }
    };

    const renderFrame = () => {
      if (disposed || !renderer) return;
      if (!reducedMotion) {
        t += isSoftwareGl ? 0.025 : 0.014;
      }

      pointerSmooth.lerp(pointerTarget, 0.08);

      assembly.rotation.y = t * 0.45 + pointerSmooth.x;
      assembly.rotation.x = Math.sin(t * 0.5) * 0.14 + pointerSmooth.y;

      innerCore.rotation.y = -t * 0.8;
      innerCore.rotation.z = t * 0.35;

      ring1.rotation.z = t * 0.22;
      ring2.rotation.z = -t * 0.18;

      for (let i = 0; i < shards.length; i++) {
        const angle = t * 0.55 + (i / shards.length) * Math.PI * 2;
        shards[i].position.set(
          Math.cos(angle) * 2.15,
          Math.sin(t * 1.1 + i * 1.4) * 0.58,
          Math.sin(angle) * 1.15
        );
        shards[i].rotation.x = t + i;
        shards[i].rotation.y = t * 0.7;
      }

      renderer.render(scene, camera);

      if (!reducedMotion) {
        afterDraw(renderFrame);
      }
    };

    renderFrame();

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      clearTimeout(frameTimerId);
      resizeObserver.disconnect();
      host.removeEventListener('pointermove', onPointerMove);
      host.removeEventListener('pointerleave', onPointerLeave);

      outerPrismGeo.dispose();
      innerCoreGeo.dispose();
      torusGeo1.dispose();
      torusGeo2.dispose();
      shardGeo.dispose();
      glassMaterial.dispose();
      coreMaterial.dispose();
      ringMaterial.dispose();
      envTarget.dispose();
      pmrem.dispose();

      if (renderer) {
        renderer.dispose();
        if (renderer.domElement.parentNode === host) {
          host.removeChild(renderer.domElement);
        }
      }
    };
  }, [reducedMotion]);

  if (fallbackActive) {
    return (
      <div className={`relative h-full w-full overflow-hidden rounded-2xl ${className}`}>
        <SafeImage
          src={ASSETS.heroPrism}
          alt="LUMINA FOCUS Obsidian Spatial Prism"
          className="h-full w-full object-cover"
          fallbackTitle="LUMINA FOCUS"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative h-full w-full overflow-hidden rounded-2xl bg-[#050814] ${className}`}
      aria-label="Interactive 3D Liquid Glass spatial prism"
    >
      <SafeImage
        src={ASSETS.heroPrism}
        alt="Obsidian prism ambient backdrop"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35"
        fallbackTitle="LUMINA FOCUS"
      />
      <div ref={hostRef} className="relative z-10 h-full w-full" />
    </div>
  );
}
