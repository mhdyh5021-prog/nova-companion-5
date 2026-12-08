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
    const controller = new AbortController();
    let renderer;
    let animationFrame = 0;
    let resizeObserver;
    let intersectionObserver;
    let disposed = false;
    let visible = true;
    let scrollProgress = 0;
    let pointerX = 0;
    let pointerY = 0;
    let targetPointerX = 0;
    let targetPointerY = 0;

    const stop = () => {
      if (animationFrame) cancelAnimationFrame(animationFrame);
      animationFrame = 0;
    };

    try {
      const compact = window.matchMedia('(max-width: 700px), (pointer: coarse)').matches;
      const scene = new THREE.Scene();
      scene.fog = new THREE.FogExp2(0x050408, compact ? 0.032 : 0.026);
      const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
      camera.position.set(0, 0, 9.4);

      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: !compact,
        powerPreference: 'high-performance',
        stencil: false,
        depth: true
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, compact ? 1.2 : 1.7));
      renderer.setClearColor(0x040407, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.18;

      scene.add(new THREE.AmbientLight(0xaaa0c2, 0.9));
      const keyLight = new THREE.PointLight(0xd9c2ff, 88, 34, 1.8);
      keyLight.position.set(-4.5, 3.5, 5);
      scene.add(keyLight);
      const pinkLight = new THREE.PointLight(0xe4a6f5, 48, 24, 2);
      pinkLight.position.set(-1.6, 1.6, 1.5);
      scene.add(pinkLight);
      const coolRim = new THREE.PointLight(0x819de9, 82, 30, 1.9);
      coolRim.position.set(3.2, -1.8, -3);
      scene.add(coolRim);
      const floorLight = new THREE.SpotLight(0x9c83d8, 55, 24, Math.PI / 3.2, 0.55, 1.4);
      floorLight.position.set(-1.2, 6, 4);
      floorLight.target.position.set(-1.2, -2.6, -1);
      scene.add(floorLight, floorLight.target);

      const world = new THREE.Group();
      scene.add(world);
      const cave = new THREE.Group();
      world.add(cave);

      const rockMaterial = (tone) => new THREE.MeshStandardMaterial({
        color: tone,
        roughness: 0.88,
        metalness: 0.12,
        flatShading: true
      });

      function createRockGeometry(radius, seed) {
        const geometry = new THREE.IcosahedronGeometry(radius, 3);
        const positions = geometry.attributes.position;
        for (let index = 0; index < positions.count; index += 1) {
          const x = positions.getX(index);
          const y = positions.getY(index);
          const z = positions.getZ(index);
          const waveA = Math.sin(x * 3.7 + seed) * Math.cos(y * 4.3 - seed * 0.7);
          const waveB = Math.sin(z * 5.2 + y * 2.4 + seed * 1.3);
          const waveC = Math.cos(x * 7.1 - z * 3.2 + seed);
          const displacement = 1 + waveA * 0.12 + waveB * 0.075 + waveC * 0.04;
          positions.setXYZ(index, x * displacement, y * displacement, z * displacement);
        }
        geometry.computeVertexNormals();
        return geometry;
      }

      let seed = 0;
      function addRock(position, scale, tone, rotation = [0, 0, 0]) {
        seed += 1;
        const rock = new THREE.Mesh(createRockGeometry(1, seed * 1.73), rockMaterial(tone));
        rock.position.set(...position);
        rock.scale.set(...scale);
        rock.rotation.set(...rotation);
        cave.add(rock);
        return rock;
      }

      // Tall broken walls create the dark stone passage around the luminous center.
      const wallTones = [0x111117, 0x17171e, 0x0c0c11, 0x1b1a22, 0x101016];
      for (let side of [-1, 1]) {
        const sign = side;
        addRock([sign * 5.2, 0.8, -2.2], [2.35, 5.6, 2.35], wallTones[0], [0.05, 0.15 * sign, -0.08 * sign]);
        addRock([sign * 4.1, 2.8, -0.9], [1.75, 3.4, 1.8], wallTones[1], [0.2 * sign, 0.3, 0.16 * sign]);
        addRock([sign * 4.55, -2.0, -0.2], [2.0, 2.9, 2.1], wallTones[2], [0.1, -0.22 * sign, 0.12]);
        addRock([sign * 6.1, -3.4, -3.4], [2.6, 2.3, 2.4], wallTones[3], [0.1, 0.3, 0.2 * sign]);
        addRock([sign * 3.85, 4.7, -3.7], [2.7, 2.0, 2.6], wallTones[4], [0.15, 0.15 * sign, -0.16]);
        addRock([sign * 5.0, 5.5, -1.3], [2.0, 2.3, 2.0], wallTones[0], [0.25, 0.3 * sign, 0.08]);
      }

      // Foreground rubble gives the camera a strong sense of physical depth.
      const rubble = [
        [-4.5, -4.1, 1.3, 1.55, 0.62, 1.4],
        [-2.7, -4.2, 0.5, 1.05, 0.48, 0.95],
        [-0.5, -4.55, -0.2, 1.5, 0.55, 1.15],
        [2.2, -4.25, 0.9, 1.1, 0.48, 1.05],
        [4.1, -4.0, -0.3, 1.75, 0.68, 1.4]
      ];
      for (const [x, y, z, sx, sy, sz] of rubble) {
        addRock([x, y, z], [sx, sy, sz], 0x17161d, [0.18, x * 0.08, x * -0.035]);
      }

      // The orb is a smooth pearlescent glass body, not a mechanical wireframe core.
      const orbGroup = new THREE.Group();
      orbGroup.position.set(compact ? 0 : -1.05, 0.12, 0);
      world.add(orbGroup);

      const orbMaterial = new THREE.MeshPhysicalMaterial({
        color: 0xc3b3f1,
        roughness: 0.12,
        metalness: 0.08,
        transmission: 0.16,
        thickness: 1.1,
        ior: 1.34,
        iridescence: 1,
        iridescenceIOR: 1.3,
        iridescenceThicknessRange: [120, 560],
        clearcoat: 1,
        clearcoatRoughness: 0.06,
        emissive: 0x31224e,
        emissiveIntensity: 0.34
      });
      const orb = new THREE.Mesh(new THREE.SphereGeometry(1.22, compact ? 72 : 112, compact ? 56 : 88), orbMaterial);
      orbGroup.add(orb);

      const innerHalo = new THREE.Mesh(
        new THREE.SphereGeometry(1.27, compact ? 48 : 72, compact ? 36 : 56),
        new THREE.MeshBasicMaterial({ color: 0xb69bff, transparent: true, opacity: 0.055, side: THREE.BackSide })
      );
      orbGroup.add(innerHalo);

      // One delicate tilted orbital ring is the signature silhouette from the reference.
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.62, 0.012, 10, compact ? 120 : 220),
        new THREE.MeshBasicMaterial({ color: 0xe5d5ff, transparent: true, opacity: 0.94 })
      );
      ring.rotation.set(1.16, 0.12, -0.32);
      orbGroup.add(ring);

      const ringGlow = new THREE.Mesh(
        new THREE.TorusGeometry(1.64, 0.028, 8, compact ? 100 : 180),
        new THREE.MeshBasicMaterial({ color: 0x9c83e7, transparent: true, opacity: 0.12 })
      );
      ringGlow.rotation.copy(ring.rotation);
      orbGroup.add(ringGlow);

      const coreLight = new THREE.PointLight(0xbaa0ff, 16, 9, 2);
      coreLight.position.set(0, 0, 0);
      orbGroup.add(coreLight);

      // Sparse motes catch the cave light without turning the scene into a star field.
      const moteCount = compact ? 32 : 70;
      const motePositions = new Float32Array(moteCount * 3);
      for (let index = 0; index < moteCount; index += 1) {
        const angle = Math.random() * Math.PI * 2;
        const radius = 2.7 + Math.random() * 4.5;
        motePositions[index * 3] = Math.cos(angle) * radius;
        motePositions[index * 3 + 1] = (Math.random() - 0.5) * 9;
        motePositions[index * 3 + 2] = -4 + Math.random() * 8;
      }
      const moteGeometry = new THREE.BufferGeometry();
      moteGeometry.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
      const motes = new THREE.Points(
        moteGeometry,
        new THREE.PointsMaterial({ color: 0xcab9ef, size: compact ? 0.018 : 0.023, transparent: true, opacity: 0.3, sizeAttenuation: true })
      );
      world.add(motes);

      const clock = new THREE.Clock();
      let maxScroll = 1;

      const refreshSize = () => {
        if (disposed) return;
        const width = Math.max(1, window.innerWidth);
        const height = Math.max(1, window.innerHeight);
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
        maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      };

      if ('ResizeObserver' in window) {
        resizeObserver = new ResizeObserver(refreshSize);
        resizeObserver.observe(document.documentElement);
      } else {
        window.addEventListener('resize', refreshSize, { passive: true, signal: controller.signal });
      }
      window.addEventListener('resize', refreshSize, { passive: true, signal: controller.signal });
      window.addEventListener('scroll', () => {
        maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        scrollProgress = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      }, { passive: true, signal: controller.signal });
      if (!compact) {
        window.addEventListener('pointermove', (event) => {
          targetPointerX = (event.clientX / Math.max(1, window.innerWidth) - 0.5) * 0.24;
          targetPointerY = (event.clientY / Math.max(1, window.innerHeight) - 0.5) * 0.18;
        }, { passive: true, signal: controller.signal });
      }
      refreshSize();

      function draw() {
        animationFrame = 0;
        if (disposed || document.hidden || !visible) return;
        animationFrame = requestAnimationFrame(draw);
        const delta = Math.min(clock.getDelta(), 0.05);
        const time = clock.elapsedTime;
        pointerX += (targetPointerX - pointerX) * 0.032;
        pointerY += (targetPointerY - pointerY) * 0.032;

        orbGroup.rotation.y = Math.sin(time * 0.14) * 0.12 + pointerX * 0.24;
        orbGroup.rotation.x = Math.sin(time * 0.19) * 0.035 + pointerY * 0.2;
        orb.scale.setScalar(1 + Math.sin(time * 0.82) * 0.012);
        ring.rotation.z = -0.32 + time * 0.035;
        ringGlow.rotation.z = ring.rotation.z;
        motes.rotation.y = time * 0.006;

        const drift = Math.sin(scrollProgress * Math.PI);
        camera.position.set(pointerX * 0.34, pointerY * 0.24 + drift * 0.22, 9.4 - drift * 0.25);
        camera.lookAt(0, drift * -0.12, -0.25);
        orbGroup.position.x = compact ? 0 : -1.05 + scrollProgress * 0.44;
        orbGroup.position.y = 0.12 + Math.sin(time * 0.34) * 0.045 - scrollProgress * 0.35;

        keyLight.intensity = 88 + Math.sin(time * 0.42) * 5;
        pinkLight.intensity = 48 + Math.sin(time * 0.58 + 1.4) * 4;
        renderer.render(scene, camera);
      }

      const start = () => {
        if (!animationFrame && !document.hidden && !disposed && visible) draw();
      };
      const cleanup = () => {
        if (disposed) return;
        disposed = true;
        stop();
        controller.abort();
        resizeObserver?.disconnect();
        intersectionObserver?.disconnect();
        renderer.dispose();
        scene.traverse((object) => {
          object.geometry?.dispose?.();
          if (Array.isArray(object.material)) object.material.forEach((entry) => entry.dispose?.());
          else object.material?.dispose?.();
        });
      };

      intersectionObserver = new IntersectionObserver((entries) => {
        visible = entries.some((entry) => entry.isIntersecting);
        if (visible) start();
        else stop();
      }, { threshold: 0 });
      intersectionObserver.observe(stage);

      document.addEventListener('visibilitychange', () => {
        if (document.hidden) stop();
        else start();
      }, { signal: controller.signal });
      canvas.addEventListener('webglcontextlost', (event) => {
        event.preventDefault();
        stop();
        showFallback();
      }, { signal: controller.signal });
      window.addEventListener('pagehide', (event) => {
        if (event.persisted) stop();
        else cleanup();
      }, { signal: controller.signal });
      window.addEventListener('pageshow', () => {
        if (!disposed) { refreshSize(); start(); }
      }, { signal: controller.signal });

      canvas.hidden = false;
      stage.dataset.sceneState = 'ready';
      refreshSize();
      start();
    } catch (error) {
      stop();
      showFallback();
      console.warn('NOVA cavern scene fallback:', error);
    }
  }
}
