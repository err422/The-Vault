/**
 * @fileoverview Lazy-loaded Three.js 3D Worlds base engine for VaultOS Wallpaper Studio.
 * Only downloaded when a user selects the 3D Worlds engine.
 * Scenes: cyber-terrain, neon-tunnel, glass-knot, floating-geo, warp-galaxy.
 * @module os/ui/wallpapers/studio/engines/threeEngine
 */

import * as THREE from 'three';

export function createThreeEngine(hostEl, initialRecipe) {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'low-power',
    preserveDrawingBuffer: true,
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio || 1));
  renderer.domElement.className = 'w-full h-full block';
  hostEl.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 200);
  camera.position.set(0, 2.5, 9);

  let activeSceneId = null;
  let sceneGroup = null;
  let sceneUpdater = null;
  let t = 0;
  let px = 0.5;
  let py = 0.5;
  let sx = 0.5;
  let sy = 0.5;
  let pulseBoost = 0;
  const _tmpC1 = new THREE.Color();
  const _tmpC2 = new THREE.Color();
  const _tmpC3 = new THREE.Color();

  const disposeGroup = () => {
    if (!sceneGroup) return;
    const disposedGeos = new Set();
    const disposedMats = new Set();
    sceneGroup.traverse((obj) => {
      if (obj.geometry && !disposedGeos.has(obj.geometry)) {
        disposedGeos.add(obj.geometry);
        obj.geometry.dispose();
      }
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m && !disposedMats.has(m)) {
            disposedMats.add(m);
            m.dispose();
          }
        }
      }
    });
    scene.remove(sceneGroup);
    sceneGroup = null;
    sceneUpdater = null;
  };

  const buildScene = (recipe) => {
    disposeGroup();
    activeSceneId = recipe.threeScene || 'cyber-terrain';
    sceneGroup = new THREE.Group();
    scene.add(sceneGroup);

    const bgColor = new THREE.Color(recipe.colors.bg);
    scene.background = bgColor;
    scene.fog = new THREE.FogExp2(bgColor, 0.045);

    const c1 = new THREE.Color(recipe.colors.c1);
    const c2 = new THREE.Color(recipe.colors.c2);
    const c3 = new THREE.Color(recipe.colors.c3);

    if (activeSceneId === 'cyber-terrain') {
      camera.position.set(0, 3.2, 10);
      camera.lookAt(0, 0.4, -10);

      const geo = new THREE.PlaneGeometry(54, 54, 42, 42);
      geo.rotateX(-Math.PI / 2);
      const basePos = new Float32Array(geo.attributes.position.array);
      const mat = new THREE.MeshBasicMaterial({ color: c1, wireframe: true, transparent: true, opacity: 0.72 });
      const mesh = new THREE.Mesh(geo, mat);
      sceneGroup.add(mesh);

      const sunGeo = new THREE.CircleGeometry(4.2, 40);
      const sunMat = new THREE.MeshBasicMaterial({ color: c2, transparent: true, opacity: 0.85, fog: false });
      const sun = new THREE.Mesh(sunGeo, sunMat);
      sun.position.set(0, 4.4, -24);
      sceneGroup.add(sun);

      sceneUpdater = (time, r, bass) => {
        mat.color.set(r.colors.c1);
        sunMat.color.set(r.colors.c2);
        const pos = geo.attributes.position;
        const amp = (1.6 + bass * 2.2) * r.motion.intensity;
        const scroll = time * 2.4;
        for (let i = 0; i < pos.count; i++) {
          const x = basePos[i * 3];
          const z = basePos[i * 3 + 2];
          const valley = Math.min(1, Math.abs(x) / 6.5);
          const y = (Math.sin(x * 0.35 + scroll * 0.4) * Math.cos((z - scroll) * 0.32) + Math.sin((z - scroll) * 0.18)) * amp * valley;
          pos.setY(i, y);
        }
        pos.needsUpdate = true;
        sun.scale.setScalar(r.motion.scale * (1 + bass * 0.25 + pulseBoost * 0.2));
        camera.position.x = (sx - 0.5) * 4.2;
        camera.position.y = 3.2 + (0.5 - sy) * 1.8;
        camera.lookAt(0, 0.6, -12);
      };
    } else if (activeSceneId === 'neon-tunnel') {
      camera.position.set(0, 0, 4);
      camera.lookAt(0, 0, -20);
      scene.fog = new THREE.FogExp2(bgColor, 0.032);

      const sharedRingGeo = new THREE.TorusGeometry(3.6, 0.035, 6, 6);
      const rings = [];
      for (let i = 0; i < 24; i++) {
        const m = new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? c1 : c2, transparent: true, opacity: 0.8 });
        const ring = new THREE.Mesh(sharedRingGeo, m);
        ring.position.z = -i * 2.1;
        ring.rotation.z = i * 0.18;
        sceneGroup.add(ring);
        rings.push({ mesh: ring, mat: m, idx: i });
      }

      sceneUpdater = (time, r, bass) => {
        const sc = r.motion.scale * (1 + bass * 0.22 + pulseBoost * 0.15);
        for (const item of rings) {
          item.mat.color.set(item.idx % 3 === 0 ? r.colors.c1 : item.idx % 3 === 1 ? r.colors.c2 : r.colors.c3);
          const z = ((-item.idx * 2.1 + time * 7.5) % 50.4 + 50.4) % 50.4 - 46;
          item.mesh.position.z = z;
          item.mesh.position.x = Math.sin(z * 0.12 + time * 0.7) * 1.4;
          item.mesh.position.y = Math.cos(z * 0.1 + time * 0.5) * 1.1;
          item.mesh.rotation.z = time * 0.45 + item.idx * 0.2;
          item.mesh.scale.setScalar(sc);
        }
        camera.position.x = (sx - 0.5) * 2.2;
        camera.position.y = (0.5 - sy) * 1.8;
        camera.lookAt(0, 0, -18);
      };
    } else if (activeSceneId === 'glass-knot') {
      camera.position.set(0, 0, 7.2);
      camera.lookAt(0, 0, 0);
      scene.fog = new THREE.FogExp2(bgColor, 0.025);

      const knotGeo = new THREE.TorusKnotGeometry(1.75, 0.48, 128, 22);
      const knotMat = new THREE.MeshStandardMaterial({
        color: c1,
        metalness: 0.75,
        roughness: 0.18,
        emissive: c1,
        emissiveIntensity: 0.22,
      });
      const knot = new THREE.Mesh(knotGeo, knotMat);
      sceneGroup.add(knot);

      const wireGeo = new THREE.IcosahedronGeometry(3.3, 1);
      const wireMat = new THREE.MeshBasicMaterial({ color: c2, wireframe: true, transparent: true, opacity: 0.26 });
      const cage = new THREE.Mesh(wireGeo, wireMat);
      sceneGroup.add(cage);

      const l1 = new THREE.PointLight(c1, 65, 30);
      l1.position.set(5, 4, 5);
      const l2 = new THREE.PointLight(c2, 65, 30);
      l2.position.set(-5, -3, 5);
      const l3 = new THREE.PointLight(c3, 45, 30);
      l3.position.set(0, 5, -4);
      const amb = new THREE.AmbientLight(0xffffff, 0.5);
      sceneGroup.add(l1, l2, l3, amb);

      sceneUpdater = (time, r, bass) => {
        knotMat.color.set(r.colors.c1);
        knotMat.emissive.set(r.colors.c1);
        wireMat.color.set(r.colors.c2);
        l1.color.set(r.colors.c1);
        l2.color.set(r.colors.c2);
        l3.color.set(r.colors.c3);

        knot.rotation.x = time * 0.42 + (sy - 0.5) * 1.4;
        knot.rotation.y = time * 0.55 + (sx - 0.5) * 1.8;
        knot.scale.setScalar(r.motion.scale * (1 + bass * 0.22 + pulseBoost * 0.18));

        cage.rotation.x = -time * 0.18;
        cage.rotation.y = -time * 0.24;
        cage.scale.setScalar(r.motion.scale * (1 + bass * 0.12));
      };
    } else if (activeSceneId === 'floating-geo') {
      camera.position.set(0, 0, 12);
      camera.lookAt(0, 0, 0);
      scene.fog = new THREE.FogExp2(bgColor, 0.025);

      const shapes = [];
      const geos = [
        new THREE.OctahedronGeometry(0.65, 0),
        new THREE.IcosahedronGeometry(0.55, 0),
        new THREE.TetrahedronGeometry(0.65, 0),
      ];
      for (let i = 0; i < 42; i++) {
        const g = geos[i % geos.length];
        const m = new THREE.MeshBasicMaterial({
          color: i % 3 === 0 ? c1 : i % 3 === 1 ? c2 : c3,
          wireframe: i % 2 === 0,
          transparent: true,
          opacity: i % 2 === 0 ? 0.72 : 0.32,
        });
        const mesh = new THREE.Mesh(g, m);
        const bx = (Math.random() - 0.5) * 20;
        const by = (Math.random() - 0.5) * 13;
        const bz = (Math.random() - 0.5) * 14 - 2;
        mesh.position.set(bx, by, bz);
        sceneGroup.add(mesh);
        shapes.push({
          mesh,
          mat: m,
          bx,
          by,
          bz,
          idx: i,
          phase: Math.random() * Math.PI * 2,
          rx: (Math.random() - 0.5) * 1.4,
          ry: (Math.random() - 0.5) * 1.4,
        });
      }

      sceneUpdater = (time, r, bass) => {
        const sc = r.motion.scale * (1 + bass * 0.25 + pulseBoost * 0.18);
        for (const s of shapes) {
          s.mat.color.set(s.idx % 3 === 0 ? r.colors.c1 : s.idx % 3 === 1 ? r.colors.c2 : r.colors.c3);
          s.mesh.position.y = s.by + Math.sin(time * 0.9 + s.phase) * 0.75 * r.motion.intensity;
          s.mesh.rotation.x = time * s.rx;
          s.mesh.rotation.y = time * s.ry;
          s.mesh.scale.setScalar(sc);
        }
        camera.position.x = (sx - 0.5) * 4.5;
        camera.position.y = (0.5 - sy) * 3.0;
        camera.lookAt(0, 0, -2);
      };
    } else {
      // warp-galaxy
      camera.position.set(0, 0, 6);
      camera.lookAt(0, 0, -10);
      scene.fog = new THREE.FogExp2(bgColor, 0.018);

      const count = 2200;
      const positions = new Float32Array(count * 3);
      const colors = new Float32Array(count * 3);
      const pal = [c1, c2, c3];
      for (let i = 0; i < count; i++) {
        const radius = 0.6 + Math.random() * 14;
        const angle = Math.random() * Math.PI * 2;
        positions[i * 3] = Math.cos(angle) * radius;
        positions[i * 3 + 1] = Math.sin(angle) * radius;
        positions[i * 3 + 2] = -Math.random() * 65;
        const col = pal[i % 3];
        colors[i * 3] = col.r;
        colors[i * 3 + 1] = col.g;
        colors[i * 3 + 2] = col.b;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
      const mat = new THREE.PointsMaterial({
        size: 0.14,
        vertexColors: true,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
      });
      const points = new THREE.Points(geo, mat);
      sceneGroup.add(points);

      let lastPaletteKey = `${recipe.colors.c1}|${recipe.colors.c2}|${recipe.colors.c3}`;
      const colorAttr = geo.attributes.color;

      sceneUpdater = (time, r, bass, dt) => {
        const palKey = `${r.colors.c1}|${r.colors.c2}|${r.colors.c3}`;
        if (palKey !== lastPaletteKey) {
          lastPaletteKey = palKey;
          _tmpC1.set(r.colors.c1);
          _tmpC2.set(r.colors.c2);
          _tmpC3.set(r.colors.c3);
          const nextPal = [_tmpC1, _tmpC2, _tmpC3];
          for (let i = 0; i < count; i++) {
            const col = nextPal[i % 3];
            colorAttr.setXYZ(i, col.r, col.g, col.b);
          }
          colorAttr.needsUpdate = true;
        }
        const pos = geo.attributes.position;
        const spd = (10 + bass * 22 + pulseBoost * 16) * r.motion.speed * dt;
        for (let i = 0; i < count; i++) {
          let z = pos.getZ(i) + spd;
          if (z > 6) z = -60;
          pos.setZ(i, z);
        }
        pos.needsUpdate = true;
        points.rotation.z = time * 0.09;
        mat.size = 0.13 * r.motion.scale * (1 + bass * 0.35);
        camera.position.x = (sx - 0.5) * 2.5;
        camera.position.y = (0.5 - sy) * 2.0;
        camera.lookAt(0, 0, -15);
      };
    }
  };

  buildScene(initialRecipe);

  return {
    resize(width, height, dpr) {
      renderer.setPixelRatio(Math.min(1.5, dpr));
      renderer.setSize(width, height, false);
      camera.aspect = width / Math.max(1, height);
      camera.updateProjectionMatrix();
    },

    updateRecipe(recipe) {
      if (recipe.threeScene !== activeSceneId) {
        buildScene(recipe);
      }
    },

    onPointerMove(nx, ny) {
      px = nx;
      py = ny;
    },

    onPointerDown() {
      pulseBoost = 1.0;
    },

    step(dt, recipe, audio) {
      if (recipe.threeScene !== activeSceneId) {
        buildScene(recipe);
      }
      const bass = recipe.audio.enabled && audio?.active ? audio.bass * recipe.audio.sensitivity : 0;
      t += dt * recipe.motion.speed;
      pulseBoost = Math.max(0, pulseBoost - dt * 2.4);
      sx += (px - sx) * Math.min(1, dt * 4);
      sy += (py - sy) * Math.min(1, dt * 4);

      if (scene.background) scene.background.set(recipe.colors.bg);
      if (scene.fog) scene.fog.color.set(recipe.colors.bg);
      sceneUpdater?.(t, recipe, bass, dt);
      renderer.render(scene, camera);
    },

    destroy() {
      disposeGroup();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
