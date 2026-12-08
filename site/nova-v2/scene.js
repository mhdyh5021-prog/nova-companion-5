import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const canvas = document.getElementById('novaScene');
const host = canvas?.parentElement;
const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');

if (canvas && host) {
  if (motionPreference.matches) {
    host.dataset.sceneState = 'reduced';
    canvas.hidden = true;
  } else {
    const listeners = new AbortController();
    let renderer;
    let resizeObserver;
    let intersectionObserver;
    let animationFrame = 0;
    let visible = true;
    let disposed = false;

    const stop = () => {
      if (animationFrame) cancelAnimationFrame(animationFrame);
      animationFrame = 0;
    };

    const showFallback = () => {
      stop();
      canvas.hidden = true;
      host.dataset.sceneState = 'fallback';
    };

    try {
      const compact = window.matchMedia('(max-width: 700px), (pointer: coarse)').matches;
      const pixelRatioCap = compact ? 1.15 : 1.4;
      const particleCount = compact ? 260 : 560;
      const detail = compact ? 3 : 4;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
      camera.position.set(0, 0, 8.5);

      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: !compact,
        powerPreference: 'low-power'
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, pixelRatioCap));
      renderer.setClearColor(0x000000, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;

      const root = new THREE.Group();
      scene.add(root);
      scene.add(new THREE.AmbientLight(0x96aaff, 1.8));

      const key = new THREE.PointLight(0x9b7aff, 48, 20);
      key.position.set(2.5, 2.4, 4);
      scene.add(key);

      const cyan = new THREE.PointLight(0x55e6ef, 32, 18);
      cyan.position.set(-3, -2, 2);
      scene.add(cyan);

      const coreGeo = new THREE.IcosahedronGeometry(1.38, detail);
      const coreMat = new THREE.MeshPhysicalMaterial({
        color: 0x9a80ff,
        metalness: 0.42,
        roughness: 0.22,
        transmission: 0.16,
        thickness: 0.8,
        clearcoat: 1,
        clearcoatRoughness: 0.18,
        emissive: 0x28124d,
        emissiveIntensity: 0.7
      });
      const core = new THREE.Mesh(coreGeo, coreMat);
      root.add(core);

      const wireGeo = new THREE.IcosahedronGeometry(1.53, compact ? 1 : 2);
      const wireMat = new THREE.MeshBasicMaterial({
        color: 0x87eaf4,
        wireframe: true,
        transparent: true,
        opacity: 0.22
      });
      const wire = new THREE.Mesh(wireGeo, wireMat);
      root.add(wire);

      const innerGeo = new THREE.OctahedronGeometry(0.78, compact ? 1 : 2);
      const innerMat = new THREE.MeshStandardMaterial({
        color: 0xd9caff,
        metalness: 0.65,
        roughness: 0.22,
        emissive: 0x4c2c82,
        emissiveIntensity: 1.3
      });
      const inner = new THREE.Mesh(innerGeo, innerMat);
      root.add(inner);

      const ring1 = new THREE.Mesh(
        new THREE.TorusGeometry(2.05, 0.012, 8, compact ? 110 : 160),
        new THREE.MeshBasicMaterial({ color: 0x9f87ff, transparent: true, opacity: 0.75 })
      );
      ring1.rotation.set(1.1, 0.35, 0.2);
      root.add(ring1);

      const ring2 = new THREE.Mesh(
        new THREE.TorusGeometry(2.28, 0.007, 8, compact ? 110 : 160),
        new THREE.MeshBasicMaterial({ color: 0x66e5ee, transparent: true, opacity: 0.48 })
      );
      ring2.rotation.set(0.45, 1.18, -0.4);
      root.add(ring2);

      const ring3 = new THREE.Mesh(
        new THREE.TorusGeometry(1.83, 0.006, 8, compact ? 110 : 160),
        new THREE.MeshBasicMaterial({ color: 0xd1b7ff, transparent: true, opacity: 0.34 })
      );
      ring3.rotation.set(1.65, -0.25, 0.8);
      root.add(ring3);

      const nodes = [];
      for (let i = 0; i < 5; i += 1) {
        const node = new THREE.Mesh(
          new THREE.SphereGeometry(i % 2 ? 0.055 : 0.035, 12, 12),
          new THREE.MeshBasicMaterial({ color: i % 2 ? 0x76e5ec : 0xc2aaff })
        );
        root.add(node);
        nodes.push(node);
      }

      const positions = new Float32Array(particleCount * 3);
      for (let i = 0; i < particleCount; i += 1) {
        const radius = 2.7 + Math.random() * 1.7;
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
        positions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
        positions[i * 3 + 2] = radius * Math.cos(phi);
      }

      const particleGeo = new THREE.BufferGeometry();
      particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const particleMat = new THREE.PointsMaterial({
        color: 0x9dcff4,
        size: 0.014,
        transparent: true,
        opacity: 0.7,
        sizeAttenuation: true
      });
      const particles = new THREE.Points(particleGeo, particleMat);
      root.add(particles);

      let width = 1;
      let height = 1;
      let pointerX = 0;
      let pointerY = 0;
      let targetX = 0;
      let targetY = 0;

      const resize = () => {
        if (disposed) return;
        const rect = host.getBoundingClientRect();
        const nextWidth = Math.max(1, Math.round(rect.width));
        const nextHeight = Math.max(1, Math.round(rect.height));
        if (nextWidth === width && nextHeight === height) return;
        width = nextWidth;
        height = nextHeight;
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
      };

      if ('ResizeObserver' in window) {
        resizeObserver = new ResizeObserver(resize);
        resizeObserver.observe(host);
      } else {
        window.addEventListener('resize', resize, { passive: true, signal: listeners.signal });
      }
      resize();

      if (!compact) {
        host.addEventListener('pointermove', (event) => {
          const rect = host.getBoundingClientRect();
          if (!rect.width || !rect.height) return;
          targetX = ((event.clientX - rect.left) / rect.width - 0.5) * 0.45;
          targetY = -((event.clientY - rect.top) / rect.height - 0.5) * 0.35;
        }, { passive: true, signal: listeners.signal });

        host.addEventListener('pointerleave', () => {
          targetX = 0;
          targetY = 0;
        }, { passive: true, signal: listeners.signal });
      }

      const clock = new THREE.Clock();

      function draw() {
        animationFrame = 0;
        if (disposed || !visible || document.hidden) return;

        const delta = Math.min(clock.getDelta(), 0.05);
        const time = clock.elapsedTime;
        animationFrame = requestAnimationFrame(draw);

        pointerX += (targetX - pointerX) * 0.035;
        pointerY += (targetY - pointerY) * 0.035;

        root.rotation.y = time * 0.11 + pointerX;
        root.rotation.x = Math.sin(time * 0.2) * 0.08 + pointerY;
        core.rotation.y = time * 0.08;
        inner.rotation.x = -time * 0.17;
        inner.rotation.y = time * 0.21;
        wire.rotation.y = -time * 0.045;

        ring1.rotation.z += delta * 0.09;
        ring2.rotation.x += delta * 0.048;
        ring3.rotation.y -= delta * 0.06;
        particles.rotation.y = time * 0.012;
        particles.rotation.x = Math.sin(time * 0.1) * 0.025;

        nodes.forEach((node, index) => {
          const angle = time * 0.22 + index * Math.PI * 2 / nodes.length;
          const radius = 2.06 + (index % 2) * 0.16;
          node.position.set(
            Math.cos(angle) * radius,
            Math.sin(angle) * radius,
            Math.sin(angle * 1.7) * 0.23
          );
        });

        renderer.render(scene, camera);
      }

      const start = () => {
        if (!animationFrame && visible && !document.hidden && !disposed) draw();
      };

      if ('IntersectionObserver' in window) {
        intersectionObserver = new IntersectionObserver((entries) => {
          visible = entries.some((entry) => entry.isIntersecting);
          if (!visible) stop();
          else start();
        }, { threshold: 0.02 });
        intersectionObserver.observe(host);
      }

      document.addEventListener('visibilitychange', () => {
        if (document.hidden) stop();
        else start();
      }, { signal: listeners.signal });

      canvas.addEventListener('webglcontextlost', (event) => {
        event.preventDefault();
        showFallback();
      }, { signal: listeners.signal });

      const cleanup = () => {
        if (disposed) return;
        disposed = true;
        stop();
        listeners.abort();
        resizeObserver?.disconnect();
        intersectionObserver?.disconnect();
        renderer.dispose();
        scene.traverse((object) => {
          object.geometry?.dispose?.();
          if (Array.isArray(object.material)) {
            object.material.forEach((material) => material.dispose?.());
          } else {
            object.material?.dispose?.();
          }
        });
      };
      window.addEventListener('pageshow', () => {
        if (!disposed) {
          resize();
          start();
        }
      }, { signal: listeners.signal });

      window.addEventListener('pagehide', (event) => {
        stop();
        if (!event.persisted) cleanup();
      }, { signal: listeners.signal });

      canvas.hidden = false;
      host.dataset.sceneState = 'ready';
      start();
    } catch (error) {
      showFallback();
      console.warn('NOVA 3D fallback:', error);
    }
  }
}
