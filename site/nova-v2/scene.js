import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const stage = document.getElementById('worldStage');
const canvas = document.getElementById('novaScene');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

if (stage && canvas) {
  const showFallback = () => {
    stage.dataset.sceneState = reducedMotion.matches ? 'reduced' : 'fallback';
    canvas.hidden = true;
  };

  if (reducedMotion.matches) {
    showFallback();
  } else {
    const abort = new AbortController();
    let renderer, raf = 0, resizeObserver, intersectionObserver;
    let disposed = false, visible = true, scroll = 0;
    let pointerX = 0, pointerY = 0, aimX = 0, aimY = 0;
    const clock = new THREE.Clock();

    const stop = () => { if (raf) cancelAnimationFrame(raf); raf = 0; };

    try {
      const compact = matchMedia('(max-width: 700px), (pointer: coarse)').matches;
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x03040a);
      scene.fog = new THREE.FogExp2(0x050611, 0.012);
      const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 260);
      camera.position.set(0, 0, 13);

      renderer = new THREE.WebGLRenderer({
        canvas, alpha: false, antialias: !compact,
        powerPreference: 'high-performance', stencil: false, depth: true
      });
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, compact ? 1.15 : 1.65));
      renderer.setSize(innerWidth, innerHeight, false);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.2;

      const world = new THREE.Group();
      scene.add(world);

      const ambient = new THREE.HemisphereLight(0x9ca8d9, 0x080713, 1.15);
      scene.add(ambient);
      const violet = new THREE.PointLight(0x8c65ff, 170, 72, 1.5);
      violet.position.set(-7, 3, 3);
      scene.add(violet);
      const cyan = new THREE.PointLight(0x55dff2, 125, 64, 1.6);
      cyan.position.set(7, -8, -8);
      scene.add(cyan);
      const pearl = new THREE.PointLight(0xe4d9ff, 95, 55, 1.8);
      pearl.position.set(0, 0, 2);
      scene.add(pearl);

      const mat = (color, metalness = 0.7, roughness = 0.28, emissive = 0x000000, intensity = 0) =>
        new THREE.MeshStandardMaterial({ color, metalness, roughness, emissive, emissiveIntensity: intensity });

      const darkMetal = mat(0x111526, 0.88, 0.3, 0x17102b, 0.35);
      const edgeMetal = mat(0x59617e, 0.92, 0.22, 0x24204b, 0.55);
      const violetGlass = new THREE.MeshPhysicalMaterial({
        color: 0xc5b6ff, metalness: 0.12, roughness: 0.08, transmission: 0.48,
        thickness: 1.8, ior: 1.38, iridescence: 1, iridescenceIOR: 1.32,
        iridescenceThicknessRange: [150, 620], clearcoat: 1, clearcoatRoughness: 0.06,
        emissive: 0x30205c, emissiveIntensity: 0.32
      });
      const cyanGlass = new THREE.MeshPhysicalMaterial({
        color: 0x9befff, metalness: 0.16, roughness: 0.12, transmission: 0.3,
        thickness: 1.1, clearcoat: 1, emissive: 0x123a58, emissiveIntensity: 0.25
      });
      const glowLine = (color, opacity = 0.85) => new THREE.MeshBasicMaterial({
        color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false
      });

      // The chamber is a real 3D corridor: repeating structural ribs, suspended rails and a luminous vanishing point.
      const corridor = new THREE.Group();
      world.add(corridor);
      for (let i = 0; i < 22; i++) {
        const y = 8 - i * 5.4;
        const rib = new THREE.Mesh(new THREE.TorusGeometry(8.7, 0.035, 8, 120), i % 2 ? edgeMetal : darkMetal);
        rib.position.set(0, y, -15);
        rib.scale.set(1, 1.08, 1);
        corridor.add(rib);
        const inner = new THREE.Mesh(new THREE.TorusGeometry(8.48, 0.012, 6, 120), glowLine(i % 3 ? 0x8061db : 0x51d9eb, 0.24));
        inner.position.set(0, y, -14.88);
        corridor.add(inner);
        for (const side of [-1, 1]) {
          const rail = new THREE.Mesh(new THREE.BoxGeometry(0.13, 5.2, 0.16), darkMetal);
          rail.position.set(side * 7.7, y - 2.7, -13.6);
          corridor.add(rail);
          const lightRail = new THREE.Mesh(new THREE.BoxGeometry(0.025, 4.7, 0.035), glowLine(side < 0 ? 0x9a6cff : 0x51d9eb, 0.55));
          lightRail.position.set(side * 7.58, y - 2.7, -13.48);
          corridor.add(lightRail);
        }
      }

      // Thin coordinate grid and distant light lanes anchor the scene in a believable space.
      const grid = new THREE.Group();
      for (let i = -10; i <= 10; i++) {
        const vertical = new THREE.Mesh(new THREE.BoxGeometry(0.012, 120, 0.012), glowLine(0x7d70ad, 0.11));
        vertical.position.set(i * 1.1, -48, -22);
        grid.add(vertical);
        const horizontal = new THREE.Mesh(new THREE.BoxGeometry(22, 0.012, 0.012), glowLine(0x5c8cae, 0.12));
        horizontal.position.set(0, -48 + i * 5.5, -22);
        grid.add(horizontal);
      }
      world.add(grid);

      const stations = [];
      const stationNames = ['NOVA CORE', 'MEMORY FIELD', 'MODEL ROUTER', 'CREATION ENGINE', 'NEURAL ARCHITECTURE', 'MULTI-PLATFORM', 'PRIVACY SHIELD', 'SIGNAL ARRAY', 'SINGULARITY'];
      for (let i = 0; i < 9; i++) {
        const group = new THREE.Group();
        group.position.set((i % 2 ? 0.75 : -0.5), -i * 13.2, -7.5);
        world.add(group);
        const size = i === 0 ? 1.65 : 1.1 + (i % 3) * 0.16;

        const outer = new THREE.Mesh(new THREE.TorusGeometry(size * 1.95, 0.025, 8, 140), edgeMetal);
        outer.rotation.set(0.28 + i * 0.08, 0.2, -0.22);
        group.add(outer);
        const halo = new THREE.Mesh(new THREE.TorusGeometry(size * 2.08, 0.009, 6, 140), glowLine(i % 2 ? 0x6bdff1 : 0xa78aff, 0.8));
        halo.rotation.copy(outer.rotation);
        group.add(halo);

        const sphere = new THREE.Mesh(new THREE.SphereGeometry(size, compact ? 40 : 64, compact ? 32 : 48), i % 3 === 1 ? cyanGlass : violetGlass);
        sphere.position.z = 0.1;
        group.add(sphere);

        const inner = new THREE.Mesh(new THREE.SphereGeometry(size * 0.62, 32, 24), new THREE.MeshBasicMaterial({
          color: i % 2 ? 0x63dcf2 : 0xb69aff, transparent: true, opacity: 0.12,
          blending: THREE.AdditiveBlending
        }));
        group.add(inner);

        for (let j = 0; j < 3; j++) {
          const orbit = new THREE.Mesh(new THREE.TorusGeometry(size * (1.25 + j * 0.22), 0.008 + j * 0.002, 6, 100),
            glowLine(j === 1 ? 0x66e4ee : 0xb49aff, 0.44));
          orbit.rotation.set(Math.PI * (0.25 + j * 0.18), j * 0.72, j * 0.9);
          group.add(orbit);
        }

        // Floating precision-machined shards create scale and parallax around each intelligence node.
        for (let j = 0; j < 8; j++) {
          const angle = j / 8 * Math.PI * 2;
          const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.12 + (j % 3) * 0.035, 0), j % 2 ? edgeMetal : darkMetal);
          shard.position.set(Math.cos(angle) * size * 2.65, Math.sin(angle) * size * 2.1, Math.sin(angle * 2) * 0.7);
          shard.rotation.set(angle, angle * 0.7, angle * 0.4);
          group.add(shard);
        }

        const light = new THREE.PointLight(i % 2 ? 0x57d8ef : 0x9b70ff, 24, 11, 2);
        light.position.set(0, 0, 1);
        group.add(light);
        stations.push({ group, sphere, outer, halo, light, index: i });
      }

      // A distant monumental aperture gives the corridor a visible destination.
      const portal = new THREE.Group();
      portal.position.set(0, -108, -24);
      world.add(portal);
      for (let i = 0; i < 5; i++) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(4.2 + i * 0.55, 0.028 - i * 0.003, 8, 160),
          i % 2 ? edgeMetal : glowLine(0x9474ee, 0.35));
        ring.position.z = -i * 0.18;
        ring.rotation.z = i * 0.16;
        portal.add(ring);
      }
      const portalCore = new THREE.Mesh(new THREE.SphereGeometry(2.2, 64, 48), violetGlass);
      portalCore.position.z = -1;
      portal.add(portalCore);

      // Layered dust and energy motes, kept deliberately sparse.
      const moteCount = compact ? 520 : 1250;
      const positions = new Float32Array(moteCount * 3);
      const speeds = new Float32Array(moteCount);
      for (let i = 0; i < moteCount; i++) {
        positions[i * 3] = (Math.random() - 0.5) * 32;
        positions[i * 3 + 1] = -Math.random() * 122 + 10;
        positions[i * 3 + 2] = -28 + Math.random() * 32;
        speeds[i] = 0.08 + Math.random() * 0.28;
      }
      const dustGeometry = new THREE.BufferGeometry();
      dustGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const dust = new THREE.Points(dustGeometry, new THREE.PointsMaterial({
        color: 0xc4b7f4, size: compact ? 0.022 : 0.028, transparent: true, opacity: 0.62,
        sizeAttenuation: true, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      world.add(dust);

      const beams = [];
      for (let i = 0; i < 8; i++) {
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.18, 30, 12, 1, true),
          new THREE.MeshBasicMaterial({ color: i % 2 ? 0x6c65d8 : 0x52d5e8, transparent: true, opacity: 0.035, side: THREE.DoubleSide, depthWrite: false }));
        beam.position.set((i - 3.5) * 1.7, -42, -18);
        beam.rotation.z = (i - 3.5) * 0.025;
        world.add(beam);
        beams.push(beam);
      }

      let maxScroll = Math.max(1, document.documentElement.scrollHeight - innerHeight);
      const updateScroll = () => {
        maxScroll = Math.max(1, document.documentElement.scrollHeight - innerHeight);
        scroll = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      };
      const resize = () => {
        if (disposed) return;
        renderer.setSize(innerWidth, innerHeight, false);
        camera.aspect = innerWidth / innerHeight;
        camera.updateProjectionMatrix();
        updateScroll();
      };
      if ('ResizeObserver' in window) {
        resizeObserver = new ResizeObserver(resize);
        resizeObserver.observe(document.documentElement);
      }
      window.addEventListener('resize', resize, { passive: true, signal: abort.signal });
      window.addEventListener('scroll', updateScroll, { passive: true, signal: abort.signal });
      if (!compact) window.addEventListener('pointermove', event => {
        aimX = (event.clientX / innerWidth - 0.5) * 0.7;
        aimY = (event.clientY / innerHeight - 0.5) * 0.38;
      }, { passive: true, signal: abort.signal });
      updateScroll();

      function render() {
        raf = 0;
        if (disposed || document.hidden || !visible) return;
        raf = requestAnimationFrame(render);
        const t = clock.getElapsedTime();
        pointerX += (aimX - pointerX) * 0.025;
        pointerY += (aimY - pointerY) * 0.025;

        const route = scroll * 105;
        camera.position.x += (pointerX * 0.72 - camera.position.x) * 0.025;
        camera.position.y += (-route - camera.position.y) * 0.045;
        camera.position.z += (13 + Math.sin(t * 0.18) * 0.12 - camera.position.z) * 0.025;
        camera.lookAt(pointerX * 0.25, -route - 2.8 + pointerY * 0.25, -15);

        stations.forEach(({ group, sphere, outer, halo, light, index }) => {
          const phase = t * (0.12 + index * 0.006);
          group.rotation.y = Math.sin(phase) * 0.12 + pointerX * 0.08;
          group.rotation.x = Math.cos(phase * 0.8) * 0.055;
          sphere.scale.setScalar(1 + Math.sin(t * 0.65 + index) * 0.018);
          outer.rotation.z += 0.0007 * (index % 2 ? -1 : 1);
          halo.rotation.z -= 0.0005;
          light.intensity = 22 + Math.sin(t * 0.8 + index) * 3;
        });
        portal.rotation.z = Math.sin(t * 0.08) * 0.06;
        portalCore.scale.setScalar(1 + Math.sin(t * 0.5) * 0.018);
        dust.rotation.y = Math.sin(t * 0.035) * 0.035;
        const attr = dustGeometry.attributes.position;
        for (let i = 0; i < moteCount; i++) {
          const idx = i * 3 + 1;
          attr.array[idx] += speeds[i] * 0.012;
          if (attr.array[idx] > 12) attr.array[idx] = -112;
        }
        attr.needsUpdate = true;
        beams.forEach((beam, i) => { beam.material.opacity = 0.022 + (Math.sin(t * 0.32 + i) + 1) * 0.012; });
        violet.intensity = 165 + Math.sin(t * 0.24) * 12;
        cyan.intensity = 120 + Math.cos(t * 0.2) * 10;
        renderer.render(scene, camera);
      }
      const start = () => { if (!raf && !document.hidden && !disposed && visible) render(); };
      const cleanup = () => {
        if (disposed) return;
        disposed = true; stop(); abort.abort();
        resizeObserver?.disconnect(); intersectionObserver?.disconnect();
        scene.traverse(object => {
          object.geometry?.dispose?.();
          if (Array.isArray(object.material)) object.material.forEach(material => material.dispose?.());
          else object.material?.dispose?.();
        });
        renderer.dispose();
      };

      intersectionObserver = new IntersectionObserver(entries => {
        visible = entries.some(entry => entry.isIntersecting);
        if (visible) start(); else stop();
      }, { threshold: 0 });
      intersectionObserver.observe(stage);
      document.addEventListener('visibilitychange', () => document.hidden ? stop() : start(), { signal: abort.signal });
      canvas.addEventListener('webglcontextlost', event => {
        event.preventDefault(); stop(); showFallback();
      }, { signal: abort.signal });
      window.addEventListener('pagehide', event => event.persisted ? stop() : cleanup(), { signal: abort.signal });
      window.addEventListener('pageshow', () => { if (!disposed) { resize(); start(); } }, { signal: abort.signal });

      canvas.hidden = false;
      stage.dataset.sceneState = 'ready';
      resize();
      start();
    } catch (error) {
      stop();
      showFallback();
      console.warn('NOVA spatial environment fallback:', error);
    }
  }
}
