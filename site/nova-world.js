/* Nova Companion 5.0 — spatial core scene.
 * Decorative 3D layer only: all navigation and workspace controls remain ordinary HTML.
 * Reuses the Three.js loader exposed by avatar3d.js; no third-party model is downloaded.
 */
(function () {
  'use strict';

  const host = document.querySelector('.nova-world-hero');
  if (!host) return;
  if (!window.WebGLRenderingContext) {
    host.dataset.world = 'fallback';
    return;
  }

  const reducedMotion = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canvas = document.createElement('canvas');
  canvas.className = 'nova-world-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  host.prepend(canvas);

  function build(THREE) {
    if (!window.WebGLRenderingContext) {
      canvas.remove();
      host.dataset.world = 'fallback';
      return;
    }

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: 'low-power'
      });
    } catch (error) {
      canvas.remove();
      host.dataset.world = 'fallback';
      return;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 80);
    camera.position.set(0, 0, 8.8);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;

    scene.add(new THREE.HemisphereLight(0xc8d7ff, 0x100b1b, 1.6));
    const violetLight = new THREE.PointLight(0x9b6cff, 34, 18);
    violetLight.position.set(-3.2, 2.6, 4.2);
    scene.add(violetLight);
    const cyanLight = new THREE.PointLight(0x67e8f9, 22, 16);
    cyanLight.position.set(2.6, -1.2, 3.4);
    scene.add(cyanLight);

    const world = new THREE.Group();
    world.position.set(-1.55, 0.02, -0.75);
    scene.add(world);

    const coreMaterial = new THREE.MeshPhysicalMaterial({
      color: 0x33244f,
      metalness: 0.76,
      roughness: 0.2,
      clearcoat: 1,
      clearcoatRoughness: 0.12,
      emissive: 0x4f2c87,
      emissiveIntensity: 0.42
    });
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.82, 4), coreMaterial);
    world.add(core);

    const innerCore = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.53, 3),
      new THREE.MeshBasicMaterial({ color: 0x9c7aff, wireframe: true, transparent: true, opacity: 0.24 })
    );
    world.add(innerCore);

    const cage = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.04, 2),
      new THREE.MeshBasicMaterial({ color: 0x8beeff, wireframe: true, transparent: true, opacity: 0.13 })
    );
    cage.rotation.set(0.24, 0.32, 0.08);
    world.add(cage);

    const ringMaterials = [
      new THREE.MeshBasicMaterial({ color: 0x8eeeff, transparent: true, opacity: 0.67 }),
      new THREE.MeshBasicMaterial({ color: 0xa78bfa, transparent: true, opacity: 0.55 }),
      new THREE.MeshBasicMaterial({ color: 0xa6f07c, transparent: true, opacity: 0.26 })
    ];
    const rings = [
      new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.012, 8, 160), ringMaterials[0]),
      new THREE.Mesh(new THREE.TorusGeometry(1.78, 0.008, 8, 160), ringMaterials[1]),
      new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.006, 8, 160), ringMaterials[2])
    ];
    rings[0].rotation.set(0.92, 0.18, 0.22);
    rings[1].rotation.set(1.24, -0.54, -0.2);
    rings[2].rotation.set(0.42, 0.78, 0.48);
    rings.forEach((ring) => world.add(ring));

    const rockMaterials = [
      new THREE.MeshStandardMaterial({ color: 0x20182f, metalness: 0.82, roughness: 0.3, emissive: 0x170d28, emissiveIntensity: 0.28 }),
      new THREE.MeshStandardMaterial({ color: 0x263344, metalness: 0.78, roughness: 0.27, emissive: 0x0b2430, emissiveIntensity: 0.2 }),
      new THREE.MeshStandardMaterial({ color: 0x3a2850, metalness: 0.72, roughness: 0.34, emissive: 0x28113f, emissiveIntensity: 0.2 })
    ];
    const fragments = [];
    for (let i = 0; i < 10; i += 1) {
      const radius = 2.35 + (i % 3) * 0.34;
      const angle = (i / 10) * Math.PI * 2 + 0.24;
      const mesh = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.16 + (i % 4) * 0.055, 0),
        rockMaterials[i % rockMaterials.length]
      );
      mesh.position.set(Math.cos(angle) * radius, Math.sin(angle) * radius * 0.7, (i % 3 - 1) * 0.62);
      mesh.rotation.set(i * 0.41, i * 0.73, i * 0.29);
      mesh.userData.phase = i * 0.7;
      fragments.push(mesh);
      world.add(mesh);
    }

    const particleCount = window.matchMedia && window.matchMedia('(max-width: 620px)').matches ? 180 : 360;
    const particlePositions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i += 1) {
      particlePositions[i * 3] = (Math.random() - 0.5) * 10.5;
      particlePositions[i * 3 + 1] = (Math.random() - 0.5) * 5.7;
      particlePositions[i * 3 + 2] = (Math.random() - 0.5) * 4.5 - 1.4;
    }
    const particleGeometry = new THREE.BufferGeometry();
    particleGeometry.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
    const particles = new THREE.Points(
      particleGeometry,
      new THREE.PointsMaterial({ color: 0x9edfff, size: 0.018, transparent: true, opacity: 0.55, sizeAttenuation: true })
    );
    scene.add(particles);

    const clock = new THREE.Clock();
    let raf = 0;
    let active = true;
    let pointerX = 0;
    let pointerY = 0;
    let targetX = 0;
    let targetY = 0;
    let scrollTarget = 0;
    let scrollValue = 0;

    function resize() {
      const width = Math.max(1, host.clientWidth);
      const height = Math.max(1, host.clientHeight);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      if (reducedMotion) renderer.render(scene, camera);
    }

    function updateScroll() {
      const rect = host.getBoundingClientRect();
      scrollTarget = Math.max(0, Math.min(1, -rect.top / Math.max(1, rect.height)));
      if (reducedMotion) renderer.render(scene, camera);
    }

    function renderFrame() {
      if (!active || document.hidden) {
        raf = 0;
        return;
      }
      raf = window.requestAnimationFrame(renderFrame);
      const elapsed = clock.getElapsedTime();
      pointerX += (targetX - pointerX) * 0.035;
      pointerY += (targetY - pointerY) * 0.035;
      scrollValue += (scrollTarget - scrollValue) * 0.045;

      world.rotation.y = elapsed * 0.055 + pointerX * 0.12;
      world.rotation.x = Math.sin(elapsed * 0.18) * 0.035 + pointerY * 0.06;
      world.position.y = Math.sin(elapsed * 0.42) * 0.055;
      world.scale.setScalar(1 + scrollValue * 0.14);
      camera.position.z = 8.8 - scrollValue * 0.9;
      core.rotation.y += 0.0019;
      core.rotation.x += 0.0007;
      innerCore.rotation.y -= 0.0026;
      innerCore.rotation.x += 0.0012;
      cage.rotation.y += 0.00055;
      rings[0].rotation.z += 0.0018;
      rings[1].rotation.x -= 0.0011;
      rings[2].rotation.y += 0.0008;
      fragments.forEach((fragment) => {
        fragment.rotation.x += 0.001 + fragment.userData.phase * 0.00008;
        fragment.rotation.y -= 0.0014;
        fragment.position.y += Math.sin(elapsed * 0.42 + fragment.userData.phase) * 0.0008;
      });
      particles.rotation.y = elapsed * 0.006;
      renderer.render(scene, camera);
    }

    function start() {
      if (active && !reducedMotion && !raf && !document.hidden) {
        raf = window.requestAnimationFrame(renderFrame);
      }
    }

    function stop() {
      active = false;
      if (raf) window.cancelAnimationFrame(raf);
      raf = 0;
    }

    const onPointerMove = (event) => {
      const rect = host.getBoundingClientRect();
      targetX = ((event.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
      targetY = ((event.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
    };
    const onPointerLeave = () => { targetX = 0; targetY = 0; };
    const onScroll = () => updateScroll();
    const onVisibility = () => {
      if (document.hidden) {
        if (raf) window.cancelAnimationFrame(raf);
        raf = 0;
      } else {
        start();
      }
    };

    host.addEventListener('pointermove', onPointerMove, { passive: true });
    host.addEventListener('pointerleave', onPointerLeave, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);

    const resizeObserver = window.ResizeObserver ? new ResizeObserver(resize) : null;
    if (resizeObserver) resizeObserver.observe(host);
    else window.addEventListener('resize', resize, { passive: true });

    let visibilityObserver = null;
    if ('IntersectionObserver' in window) {
      visibilityObserver = new IntersectionObserver((entries) => {
        active = entries.some((entry) => entry.isIntersecting);
        if (active) start();
        else if (raf) {
          window.cancelAnimationFrame(raf);
          raf = 0;
        }
      }, { threshold: 0.02 });
      visibilityObserver.observe(host);
    }

    resize();
    updateScroll();
    host.dataset.world = 'ready';
    if (reducedMotion) renderer.render(scene, camera);
    else start();

    window.addEventListener('pagehide', () => {
      stop();
      host.removeEventListener('pointermove', onPointerMove);
      host.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVisibility);
      if (resizeObserver) resizeObserver.disconnect();
      if (visibilityObserver) visibilityObserver.disconnect();
      renderer.dispose();
      particleGeometry.dispose();
      scene.traverse((object) => {
        if (object.geometry && object.geometry.dispose) object.geometry.dispose();
        if (object.material) {
          const list = Array.isArray(object.material) ? object.material : [object.material];
          list.forEach((material) => { if (material.dispose) material.dispose(); });
        }
      });
    }, { once: true });
  }

  const ready = window.NovaThreeReady ||
    (window.THREE ? Promise.resolve(window.THREE) : Promise.reject(new Error('Three.js loader unavailable')));
  ready.then(build).catch(() => {
    canvas.remove();
    host.dataset.world = 'fallback';
  });
})();
