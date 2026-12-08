import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const stage = document.getElementById('worldStage');
const canvas = document.getElementById('novaScene');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const WORLD_LENGTH = 58;
const STOPS = [
  { id: 'home', x: -1.85, z: -0.5, kind: 'core' },
  { id: 'vision', x: 1.9, z: -1.5, kind: 'gateway' },
  { id: 'systems', x: -1.9, z: -1.3, kind: 'constellation' },
  { id: 'factory', x: 2, z: -1.8, kind: 'forge' },
  { id: 'architecture', x: -1.9, z: -1.5, kind: 'lattice' },
  { id: 'platforms', x: 1.8, z: -1.7, kind: 'platforms' },
  { id: 'privacy', x: -1.8, z: -1.7, kind: 'shield' },
  { id: 'status', x: 1.8, z: -1.5, kind: 'signal' },
  { id: 'closing', x: 0, z: -1.3, kind: 'singularity' }
];

if (stage && canvas) {
  const showFallback = () => {
    stage.dataset.sceneState = reducedMotion.matches ? 'reduced' : 'fallback';
    canvas.hidden = true;
  };

  if (reducedMotion.matches) {
    showFallback();
  } else {
    const listeners = new AbortController();
    let renderer;
    let resizeObserver;
    let intersectionObserver;
    let worldVisible = true;
    let animationFrame = 0;
    let disposed = false;
    let currentY = 0;
    let targetY = 0;
    let currentX = STOPS[0].x;
    let targetX = STOPS[0].x;
    let pointerX = 0;
    let pointerY = 0;
    let targetPointerX = 0;
    let targetPointerY = 0;
    let scrollProgress = 0;
    let maxScroll = 1;
    let resizeFrame = 0;
    const groups = [];

    const stop = () => {
      if (animationFrame) cancelAnimationFrame(animationFrame);
      animationFrame = 0;
    };

    try {
      const compact = window.matchMedia('(max-width: 700px), (pointer: coarse)').matches;
      const pixelRatioCap = compact ? 1.15 : 1.5;
      const detail = compact ? 2 : 3;
      const particleCount = compact ? 360 : 1050;

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 150);
      camera.position.set(0, 0, 9.2);

      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: !compact,
        powerPreference: 'low-power',
        stencil: false,
        depth: true
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, pixelRatioCap));
      renderer.setClearColor(0x07060b, 0);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.12;

      scene.add(new THREE.AmbientLight(0x9b8cbf, 1.15));
      const violetLight = new THREE.PointLight(0x9b70ff, 65, 36);
      violetLight.position.set(-4, 3, 5);
      scene.add(violetLight);
      const cyanLight = new THREE.PointLight(0x57dce7, 42, 34);
      cyanLight.position.set(4, -10, -1);
      scene.add(cyanLight);
      const warmLight = new THREE.PointLight(0xb78d6a, 28, 28);
      warmLight.position.set(-3, -23, -2);
      scene.add(warmLight);

      const world = new THREE.Group();
      scene.add(world);

      const material = (color, options = {}) => new THREE.MeshPhysicalMaterial({
        color,
        metalness: options.metalness ?? 0.58,
        roughness: options.roughness ?? 0.24,
        clearcoat: options.clearcoat ?? 1,
        clearcoatRoughness: 0.18,
        emissive: options.emissive ?? color,
        emissiveIntensity: options.emissiveIntensity ?? 0.12,
        transparent: options.transparent ?? false,
        opacity: options.opacity ?? 1,
        wireframe: options.wireframe ?? false
      });

      const addMesh = (parent, geometry, mat, position = [0, 0, 0], scale = [1, 1, 1]) => {
        const object = new THREE.Mesh(geometry, mat);
        object.position.set(...position);
        object.scale.set(...scale);
        parent.add(object);
        return object;
      };

      const addRing = (parent, radius, tube, color, rotation, opacity = 0.7, segments = 170) => {
        const object = addMesh(
          parent,
          new THREE.TorusGeometry(radius, tube, 8, compact ? Math.max(72, Math.floor(segments * 0.65)) : segments),
          new THREE.MeshBasicMaterial({ color, transparent: true, opacity })
        );
        object.rotation.set(...rotation);
        return object;
      };

      const addStation = (definition) => {
        const group = new THREE.Group();
        group.userData = { id: definition.id, kind: definition.kind };
        world.add(group);
        groups.push({ group, definition });
        return group;
      };

      function buildCore(group, scale = 1, warm = false) {
        const primary = warm ? 0x9d7cba : 0x9878e4;
        const accent = warm ? 0xd5b28a : 0x7ce4ed;
        const bodyMat = material(primary, { metalness: 0.72, roughness: 0.19, emissiveIntensity: 0.24 });
        const shellMat = new THREE.MeshBasicMaterial({ color: accent, wireframe: true, transparent: true, opacity: 0.2 });
        const innerMat = material(0xe0d5ff, { metalness: 0.48, roughness: 0.16, emissive: 0x8c65c9, emissiveIntensity: 0.36 });
        const body = addMesh(group, new THREE.IcosahedronGeometry(1.38 * scale, detail), bodyMat);
        const shell = addMesh(group, new THREE.IcosahedronGeometry(1.52 * scale, compact ? 1 : 2), shellMat);
        const inner = addMesh(group, new THREE.OctahedronGeometry(0.7 * scale, 2), innerMat);
        const rings = [
          addRing(group, 2.02 * scale, 0.012 * scale, 0xb69aff, [1.1, 0.3, 0.22], 0.75),
          addRing(group, 2.25 * scale, 0.008 * scale, 0x75e3ed, [0.42, 1.16, -0.4], 0.48),
          addRing(group, 1.78 * scale, 0.006 * scale, 0xd8c6ff, [1.65, -0.25, 0.8], 0.34)
        ];
        for (let index = 0; index < 5; index += 1) {
          const orbit = index * Math.PI * 2 / 5;
          addMesh(group, new THREE.SphereGeometry(index % 2 ? 0.052 : 0.035, 12, 12),
            new THREE.MeshBasicMaterial({ color: index % 2 ? accent : 0xd7c6ff }),
            [Math.cos(orbit) * 2.07 * scale, Math.sin(orbit) * 2.07 * scale, Math.sin(orbit * 1.7) * 0.2 * scale]);
        }
        group.userData.animate = (time, delta) => {
          body.rotation.y = time * 0.12;
          body.rotation.x = Math.sin(time * 0.23) * 0.08;
          shell.rotation.y = -time * 0.045;
          inner.rotation.x = -time * 0.17;
          inner.rotation.y = time * 0.2;
          rings[0].rotation.z += delta * 0.09;
          rings[1].rotation.x += delta * 0.05;
          rings[2].rotation.y -= delta * 0.06;
        };
      }

      // 01 — the central intelligence core.
      buildCore(addStation(STOPS[0]), 1.02, false);

      // 02 — a monumental portal, layered like a passage into a new world.
      {
        const group = addStation(STOPS[1]);
        const portal = new THREE.Group();
        group.add(portal);
        addRing(portal, 2, 0.035, 0xb69aff, [0.12, 0.08, 0], 0.86, 220).scale.set(1, 1.28, 1);
        addRing(portal, 2.28, 0.012, 0x71e3eb, [0.12, 0.08, 0], 0.5, 220).scale.set(1, 1.28, 1);
        addRing(portal, 1.68, 0.009, 0xe4d7ff, [0.12, 0.08, 0], 0.34, 220).scale.set(1, 1.28, 1);
        addMesh(portal, new THREE.OctahedronGeometry(0.82, detail),
          material(0x9a83db, { metalness: 0.78, roughness: 0.17, emissiveIntensity: 0.28 }));
        const inner = addMesh(portal, new THREE.SphereGeometry(0.36, 24, 24),
          material(0x6fdce8, { metalness: 0.36, roughness: 0.16, emissive: 0x3c9ba9, emissiveIntensity: 0.42 }));
        group.userData.animate = (time) => {
          portal.rotation.y = Math.sin(time * 0.16) * 0.12;
          portal.rotation.z = Math.sin(time * 0.12) * 0.06;
          inner.scale.setScalar(1 + Math.sin(time * 1.1) * 0.045);
        };
      }

      // 03 — interconnected capability nodes orbiting a shared center.
      {
        const group = addStation(STOPS[2]);
        const constellation = new THREE.Group();
        group.add(constellation);
        const nodeMaterials = [
          material(0x9b7de2, { emissiveIntensity: 0.25 }),
          material(0x68dbe5, { emissiveIntensity: 0.2 }),
          material(0xc0a1ee, { emissiveIntensity: 0.18 })
        ];
        const nodeCount = 7;
        for (let index = 0; index < nodeCount; index += 1) {
          const angle = index * Math.PI * 2 / nodeCount;
          const radius = 2.12 + (index % 2) * 0.28;
          const position = new THREE.Vector3(Math.cos(angle) * radius, Math.sin(angle) * radius, Math.sin(angle * 2) * 0.42);
          addMesh(constellation, new THREE.IcosahedronGeometry(index % 2 ? 0.24 : 0.3, compact ? 1 : 2),
            nodeMaterials[index % nodeMaterials.length], position.toArray());
          const lineGeometry = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), position]);
          constellation.add(new THREE.Line(lineGeometry, new THREE.LineBasicMaterial({ color: 0xa88bdf, transparent: true, opacity: 0.32 })));
        }
        addRing(constellation, 1.35, 0.008, 0x72dfe8, [0.6, 0.2, 0], 0.4);
        const center = addMesh(constellation, new THREE.SphereGeometry(0.46, 28, 28),
          material(0xe0d1ff, { metalness: 0.38, roughness: 0.18, emissive: 0x8f6dd0, emissiveIntensity: 0.3 }));
        group.userData.animate = (time) => {
          constellation.rotation.y = time * 0.09;
          constellation.rotation.x = Math.sin(time * 0.19) * 0.1;
          center.scale.setScalar(1 + Math.sin(time * 1.3) * 0.035);
        };
      }

      // 04 — the model forge: warm metal, a sculptural knot and rotating halo.
      {
        const group = addStation(STOPS[3]);
        const forge = new THREE.Group();
        group.add(forge);
        addMesh(forge, new THREE.TorusKnotGeometry(0.92, 0.24, compact ? 92 : 150, 12, 2, 5),
          material(0xb58a75, { metalness: 0.84, roughness: 0.2, emissive: 0x563044, emissiveIntensity: 0.28 }));
        addRing(forge, 1.9, 0.018, 0xd6b18a, [1.04, 0.2, 0.4], 0.7);
        addRing(forge, 2.2, 0.008, 0x9f87e7, [0.28, 1.15, -0.2], 0.46);
        addRing(forge, 1.45, 0.006, 0x7adce5, [1.5, -0.35, 0.7], 0.34);
        group.userData.animate = (time, delta) => {
          forge.rotation.y = time * 0.12;
          forge.rotation.x = Math.sin(time * 0.18) * 0.07;
          forge.children.slice(1).forEach((ring, index) => { ring.rotation.z += delta * (index % 2 ? -0.05 : 0.07); });
        };
      }

      // 05 — a spatial lattice of stacked nodes and orbital connectors.
      {
        const group = addStation(STOPS[4]);
        const lattice = new THREE.Group();
        group.add(lattice);
        const central = addMesh(lattice, new THREE.IcosahedronGeometry(0.72, detail),
          material(0x8e78cf, { metalness: 0.7, roughness: 0.2, emissiveIntensity: 0.28 }));
        for (let index = 0; index < 4; index += 1) {
          const y = (index - 1.5) * 0.88;
          const ring = addRing(lattice, 1.28 + (index % 2) * 0.22, 0.009,
            index % 2 ? 0x78e4ed : 0xb59aff, [Math.PI / 2 + index * 0.18, index * 0.32, 0.12], 0.46);
          ring.position.y = y;
          addMesh(lattice, new THREE.SphereGeometry(0.11, 12, 12),
            new THREE.MeshBasicMaterial({ color: index % 2 ? 0x73e2eb : 0xbba0ff }),
            [Math.cos(index * Math.PI / 2) * 1.62, y, Math.sin(index * Math.PI / 2) * 1.62]);
        }
        group.userData.animate = (time) => {
          lattice.rotation.y = time * 0.075;
          central.rotation.x = time * 0.11;
          central.rotation.y = -time * 0.14;
        };
      }

      // 06 — three floating platforms, each with a separate orbit.
      {
        const group = addStation(STOPS[5]);
        const platforms = new THREE.Group();
        group.add(platforms);
        const orbs = [];
        const rings = [];
        for (let index = 0; index < 3; index += 1) {
          const x = (index - 1) * 1.55;
          const y = Math.sin(index * 2) * 0.22;
          const orb = addMesh(platforms, new THREE.SphereGeometry(0.38 + index * 0.05, 24, 24),
            material(index === 1 ? 0x9d83e4 : 0x648fbb, { emissiveIntensity: 0.25 }), [x, y, 0]);
          const ring = addRing(platforms, 0.82 + index * 0.08, 0.012,
            index === 1 ? 0xb99aff : 0x73dce6, [1.18 + index * 0.16, 0.25, 0], 0.6);
          ring.position.x = x;
          ring.position.y = y;
          orbs.push(orb);
          rings.push(ring);
        }
        group.userData.animate = (time) => {
          orbs.forEach((orb, index) => { orb.position.y = Math.sin(time * 0.8 + index * 1.8) * 0.22; });
          rings.forEach((ring, index) => { ring.rotation.z += (index % 2 ? -1 : 1) * 0.0007; });
          platforms.rotation.y = Math.sin(time * 0.15) * 0.11;
        };
      }

      // 07 — a protective crystalline shell.
      {
        const group = addStation(STOPS[6]);
        const shield = new THREE.Group();
        group.add(shield);
        const shell = addMesh(shield, new THREE.IcosahedronGeometry(1.45, 1),
          new THREE.MeshPhysicalMaterial({ color: 0x8b77c7, metalness: 0.42, roughness: 0.18, transmission: 0.16, transparent: true, opacity: 0.72, clearcoat: 1 }));
        const wire = addMesh(shield, new THREE.IcosahedronGeometry(1.58, 1),
          new THREE.MeshBasicMaterial({ color: 0x8ce3ed, wireframe: true, transparent: true, opacity: 0.48 }));
        addRing(shield, 2, 0.01, 0xb69aff, [1, 0.3, 0.2], 0.58);
        addRing(shield, 2.25, 0.007, 0x78e4ed, [0.3, 1.2, 0.1], 0.38);
        group.userData.animate = (time) => {
          shield.rotation.y = time * 0.08;
          shield.rotation.x = Math.sin(time * 0.2) * 0.1;
          shell.rotation.y = -time * 0.05;
          wire.rotation.x = time * 0.04;
        };
      }

      // 08 — status signals travel through a quiet constellation.
      {
        const group = addStation(STOPS[7]);
        const signals = new THREE.Group();
        group.add(signals);
        const signalSpheres = [];
        for (let index = 0; index < 5; index += 1) {
          const x = (index - 2) * 0.78;
          const y = Math.sin(index * 1.2) * 0.72;
          const sphere = addMesh(signals, new THREE.SphereGeometry(0.18 + (index % 2) * 0.06, 18, 18),
            material(index % 2 ? 0x74dce7 : 0xa78be3, { emissiveIntensity: 0.3 }), [x, y, 0]);
          const ring = addRing(signals, 0.48, 0.006, index % 2 ? 0x77deeb : 0xb69aff, [1.25, 0.25, 0], 0.5, 100);
          ring.position.set(x, y, 0);
          signalSpheres.push(sphere);
        }
        group.userData.animate = (time) => {
          signalSpheres.forEach((sphere, index) => sphere.scale.setScalar(1 + Math.sin(time * 1.2 + index * 0.8) * 0.05));
          signals.rotation.y = Math.sin(time * 0.17) * 0.12;
        };
      }

      // 09 — the singularity: a calm, luminous closing object.
      {
        const group = addStation(STOPS[8]);
        buildCore(group, 0.82, true);
        group.userData.animate = (time, delta) => {
          group.rotation.y = time * 0.035;
          group.children.forEach((object) => {
            if (object.geometry?.type === 'IcosahedronGeometry') object.rotation.y = time * 0.08;
            if (object.geometry?.type === 'TorusGeometry') object.rotation.z += delta * 0.04;
          });
        };
      }

      // A restrained star field gives the moving camera a visible sense of scale.
      const starPositions = new Float32Array(particleCount * 3);
      for (let index = 0; index < particleCount; index += 1) {
        const radius = 6 + Math.random() * 15;
        const angle = Math.random() * Math.PI * 2;
        starPositions[index * 3] = Math.cos(angle) * radius;
        starPositions[index * 3 + 1] = 4 - Math.random() * (WORLD_LENGTH + 9);
        starPositions[index * 3 + 2] = -12 + Math.random() * 17;
      }
      const starGeometry = new THREE.BufferGeometry();
      starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
      const starMaterial = new THREE.PointsMaterial({ color: 0xc3b4e8, size: compact ? 0.022 : 0.027, transparent: true, opacity: 0.62, sizeAttenuation: true });
      const stars = new THREE.Points(starGeometry, starMaterial);
      world.add(stars);

      const sectionElements = STOPS.map((definition) => ({
        definition,
        element: document.querySelector('[data-world-stop="' + definition.id + '"]')
      })).filter((item) => item.element);

      function refreshLayout() {
        maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        for (const { definition, element } of sectionElements) {
          const target = groups.find((entry) => entry.definition.id === definition.id);
          if (!target) continue;
          const top = element.getBoundingClientRect().top + window.scrollY;
          target.group.position.set(definition.x, -(top / maxScroll) * WORLD_LENGTH, definition.z);
        }
        updateScrollTarget();
      }

      function updateScrollTarget() {
        scrollProgress = Math.min(1, Math.max(0, window.scrollY / maxScroll));
        targetY = -scrollProgress * WORLD_LENGTH;
        const travel = -targetY;
        if (groups.length < 2 || travel <= -groups[0].group.position.y) {
          targetX = groups[0]?.group.position.x ?? STOPS[0].x;
          return;
        }
        const last = groups[groups.length - 1].group;
        if (travel >= -last.position.y) {
          targetX = last.position.x;
          return;
        }
        for (let index = 0; index < groups.length - 1; index += 1) {
          const left = groups[index].group;
          const right = groups[index + 1].group;
          const start = -left.position.y;
          const end = -right.position.y;
          if (travel >= start && travel <= end) {
            const amount = (travel - start) / Math.max(0.001, end - start);
            const eased = amount * amount * (3 - 2 * amount);
            targetX = THREE.MathUtils.lerp(left.position.x, right.position.x, eased);
            break;
          }
        }
      }

      function updatePointer(event) {
        if (compact) return;
        targetPointerX = (event.clientX / Math.max(1, window.innerWidth) - 0.5) * 0.55;
        targetPointerY = (event.clientY / Math.max(1, window.innerHeight) - 0.5) * 0.38;
      }

      const resize = () => {
        if (disposed) return;
        renderer.setSize(Math.max(1, window.innerWidth), Math.max(1, window.innerHeight), false);
        camera.aspect = Math.max(1, window.innerWidth) / Math.max(1, window.innerHeight);
        camera.updateProjectionMatrix();
        refreshLayout();
      };

      if ('ResizeObserver' in window) {
        resizeObserver = new ResizeObserver(() => {
          if (resizeFrame) cancelAnimationFrame(resizeFrame);
          resizeFrame = requestAnimationFrame(resize);
        });
        resizeObserver.observe(document.documentElement);
      } else {
        window.addEventListener('resize', resize, { passive: true, signal: listeners.signal });
      }
      window.addEventListener('scroll', updateScrollTarget, { passive: true, signal: listeners.signal });
      if (!compact) window.addEventListener('pointermove', updatePointer, { passive: true, signal: listeners.signal });
      resize();

      const clock = new THREE.Clock();
      function draw() {
        animationFrame = 0;
        if (disposed || document.hidden || !worldVisible) return;
        animationFrame = requestAnimationFrame(draw);
        const delta = Math.min(clock.getDelta(), 0.05);
        const time = clock.elapsedTime;
        currentY += (targetY - currentY) * (compact ? 0.052 : 0.038);
        currentX += (targetX - currentX) * (compact ? 0.045 : 0.032);
        pointerX += (targetPointerX - pointerX) * 0.035;
        pointerY += (targetPointerY - pointerY) * 0.035;

        camera.position.set(currentX + pointerX * 0.32, currentY + 0.12 + pointerY * 0.22, 9.2 - Math.sin(scrollProgress * Math.PI) * 0.55);
        camera.lookAt(currentX * 0.92 + pointerX * 0.16, currentY - 0.12, -0.6);
        camera.rotation.z = -pointerX * 0.018;

        for (const { group } of groups) {
          group.rotation.z = Math.sin(time * 0.12 + group.position.y) * 0.012;
          if (typeof group.userData.animate === 'function') group.userData.animate(time, delta);
          const distance = Math.abs(group.position.y - currentY);
          group.scale.setScalar(Math.max(0.68, 1 - distance * 0.018));
        }
        stars.rotation.y = time * 0.002;
        stars.rotation.x = Math.sin(time * 0.04) * 0.003;
        renderer.render(scene, camera);
      }

      const start = () => {
        if (!animationFrame && !document.hidden && !disposed && worldVisible) draw();
      };
      if ('IntersectionObserver' in window) {
        intersectionObserver = new IntersectionObserver((entries) => {
          worldVisible = entries.some((entry) => entry.isIntersecting);
          if (worldVisible) start();
          else stop();
        }, { threshold: 0 });
        intersectionObserver.observe(stage);
      }
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) stop();
        else start();
      }, { signal: listeners.signal });
      canvas.addEventListener('webglcontextlost', (event) => {
        event.preventDefault();
        stop();
        showFallback();
      }, { signal: listeners.signal });

      const cleanup = () => {
        if (disposed) return;
        disposed = true;
        stop();
        listeners.abort();
        resizeObserver?.disconnect();
        intersectionObserver?.disconnect();
        if (resizeFrame) cancelAnimationFrame(resizeFrame);
        renderer.dispose();
        scene.traverse((object) => {
          object.geometry?.dispose?.();
          if (Array.isArray(object.material)) object.material.forEach((item) => item.dispose?.());
          else object.material?.dispose?.();
        });
      };
      window.addEventListener('pageshow', () => {
        if (!disposed) { resize(); start(); }
      }, { signal: listeners.signal });
      window.addEventListener('pagehide', (event) => {
        stop();
        if (!event.persisted) cleanup();
      }, { signal: listeners.signal });

      canvas.hidden = false;
      stage.dataset.sceneState = 'ready';
      refreshLayout();
      start();
    } catch (error) {
      stop();
      showFallback();
      console.warn('NOVA immersive 3D fallback:', error);
    }
  }
}
