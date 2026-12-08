/* NOVA 5.0 — focused spatial scene.
 * One hero object, deliberate motion, no decorative particle overload.
 * Uses the shared Three.js loader exposed by avatar3d.js.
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

  function init(THREE) {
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

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 60);
    camera.position.set(0, 0, 8.4);

    scene.add(new THREE.HemisphereLight(0xc9d9ff, 0x08050e, 1.25));

    const keyLight = new THREE.PointLight(0x9b7aff, 42, 18);
    keyLight.position.set(-2.8, 2.8, 4.5);
    scene.add(keyLight);

    const edgeLight = new THREE.PointLight(0x62e4ed, 25, 16);
    edgeLight.position.set(2.8, -1.6, 3.2);
    scene.add(edgeLight);

    const world = new THREE.Group();
    scene.add(world);

    const coreMaterial = new THREE.MeshPhysicalMaterial({
      color: 0x55417a,
      metalness: 0.2,
      roughness: 0.14,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
      emissive: 0x1b1030,
      emissiveIntensity: 0.3,
      transparent: true,
      opacity: 0.5,
      depthWrite: false
    });
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(0.92, 96, 96),
      coreMaterial
    );
    world.add(core);

    const innerMaterial = new THREE.MeshPhysicalMaterial({
      color: 0xa88dff,
      metalness: 0.68,
      roughness: 0.23,
      clearcoat: 1,
      emissive: 0x38205f,
      emissiveIntensity: 0.46
    });
    const innerForm = new THREE.Mesh(
      new THREE.TorusKnotGeometry(0.48, 0.038, 180, 14, 2, 3),
      innerMaterial
    );
    innerForm.rotation.set(0.52, 0.22, 0.14);
    innerForm.scale.setScalar(1.28);
    world.add(innerForm);

    const shell = new THREE.Mesh(
      new THREE.SphereGeometry(1.02, 64, 64),
      new THREE.MeshBasicMaterial({
        color: 0xc3b3ff,
        wireframe: true,
        transparent: true,
        opacity: 0.075
      })
    );
    world.add(shell);

    const orbitalMaterials = [
      new THREE.MeshBasicMaterial({ color: 0x9d8aff, transparent: true, opacity: 0.74 }),
      new THREE.MeshBasicMaterial({ color: 0x71e6ef, transparent: true, opacity: 0.62 }),
      new THREE.MeshBasicMaterial({ color: 0xd8cdff, transparent: true, opacity: 0.2 })
    ];
    const orbitA = new THREE.Mesh(
      new THREE.TorusGeometry(1.36, 0.012, 10, 180),
      orbitalMaterials[0]
    );
    orbitA.rotation.set(1.02, 0.18, 0.3);
    world.add(orbitA);

    const orbitB = new THREE.Mesh(
      new THREE.TorusGeometry(1.58, 0.008, 10, 180),
      orbitalMaterials[1]
    );
    orbitB.rotation.set(0.48, 0.88, -0.46);
    world.add(orbitB);

    const orbitC = new THREE.Mesh(
      new THREE.TorusGeometry(1.78, 0.004, 8, 180),
      orbitalMaterials[2]
    );
    orbitC.rotation.set(1.32, -0.52, 0.16);
    world.add(orbitC);

    const satelliteMaterial = new THREE.MeshStandardMaterial({
      color: 0xc2b2ff,
      metalness: 0.62,
      roughness: 0.22,
      emissive: 0x6046a0,
      emissiveIntensity: 0.65
    });
    const satellitePositions = [
      [1.73, 0.52, 0.18],
      [-1.42, -0.78, -0.12],
      [0.42, -1.55, 0.28]
    ];
    const satellites = satellitePositions.map((position, index) => {
      const satellite = new THREE.Mesh(
        new THREE.SphereGeometry(index === 0 ? 0.065 : 0.045, 24, 24),
        satelliteMaterial
      );
      satellite.position.set(position[0], position[1], position[2]);
      world.add(satellite);
      return satellite;
    });

    const particleCount = window.matchMedia &&
      window.matchMedia('(max-width: 620px)').matches ? 45 : 105;
    const particlePositions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i += 1) {
      particlePositions[i * 3] = (Math.random() - 0.5) * 9.5;
      particlePositions[i * 3 + 1] = (Math.random() - 0.5) * 5.8;
      particlePositions[i * 3 + 2] = -1.8 - Math.random() * 3.2;
    }
    const particleGeometry = new THREE.BufferGeometry();
    particleGeometry.setAttribute(
      'position',
      new THREE.BufferAttribute(particlePositions, 3)
    );
    const particles = new THREE.Points(
      particleGeometry,
      new THREE.PointsMaterial({
        color: 0xb9b0ff,
        size: 0.012,
        transparent: true,
        opacity: 0.38,
        sizeAttenuation: true
      })
    );
    scene.add(particles);

    let raf = 0;
    let active = true;
    let pointerX = 0;
    let pointerY = 0;
    let targetX = 0;
    let targetY = 0;
    let scrollValue = 0;
    let targetScroll = 0;
    const clock = new THREE.Clock();

    function layout() {
      const width = Math.max(1, host.clientWidth);
      const height = Math.max(1, host.clientHeight);
      const compact = width <= 760;

      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();

      world.position.set(compact ? 0 : -2.05, compact ? -1.02 : 0.04, -0.45);
      world.scale.setScalar(compact ? 0.94 : 1.48);

      if (reducedMotion) renderer.render(scene, camera);
    }

    function onPointerMove(event) {
      const rect = host.getBoundingClientRect();
      targetX = ((event.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 1.6;
      targetY = ((event.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 1.2;
    }

    function onPointerLeave() {
      targetX = 0;
      targetY = 0;
    }

    function onScroll() {
      const rect = host.getBoundingClientRect();
      targetScroll = Math.max(0, Math.min(1, -rect.top / Math.max(1, rect.height)));
      if (reducedMotion) renderer.render(scene, camera);
    }

    function render() {
      if (!active || document.hidden) {
        raf = 0;
        return;
      }

      raf = window.requestAnimationFrame(render);
      const elapsed = clock.getElapsedTime();
      pointerX += (targetX - pointerX) * 0.035;
      pointerY += (targetY - pointerY) * 0.035;
      scrollValue += (targetScroll - scrollValue) * 0.035;

      world.rotation.y = elapsed * 0.065 + pointerX * 0.1;
      world.rotation.x = Math.sin(elapsed * 0.19) * 0.035 + pointerY * 0.055;
      world.position.y += (Math.sin(elapsed * 0.42) * 0.045 - (window.innerWidth <= 760 ? 1.02 : 0.04) - world.position.y) * 0.025;
      world.scale.setScalar((window.innerWidth <= 760 ? 0.94 : 1.48) + scrollValue * 0.06);
      core.rotation.y = elapsed * 0.035;
      innerForm.rotation.y = elapsed * -0.12;
      innerForm.rotation.z = 0.14 + Math.sin(elapsed * 0.28) * 0.08;
      shell.rotation.y = elapsed * -0.025;
      orbitA.rotation.z += 0.0007;
      orbitB.rotation.x -= 0.00045;
      orbitC.rotation.y += 0.0003;
      satellites.forEach((satellite, index) => {
        satellite.position.y += Math.sin(elapsed * 0.45 + index * 2.1) * 0.0009;
      });
      particles.rotation.y = elapsed * 0.0025;

      renderer.render(scene, camera);
    }

    function start() {
      if (active && !reducedMotion && !raf && !document.hidden) {
        raf = window.requestAnimationFrame(render);
      }
    }

    function stop() {
      active = false;
      if (raf) window.cancelAnimationFrame(raf);
      raf = 0;
    }

    function onVisibilityChange() {
      if (document.hidden) {
        if (raf) window.cancelAnimationFrame(raf);
        raf = 0;
      } else {
        start();
      }
    }

    host.addEventListener('pointermove', onPointerMove, { passive: true });
    host.addEventListener('pointerleave', onPointerLeave, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);

    const resizeObserver = window.ResizeObserver
      ? new ResizeObserver(layout)
      : null;
    if (resizeObserver) resizeObserver.observe(host);
    else window.addEventListener('resize', layout, { passive: true });

    let intersectionObserver = null;
    if ('IntersectionObserver' in window) {
      intersectionObserver = new IntersectionObserver((entries) => {
        active = entries.some((entry) => entry.isIntersecting);
        if (active) start();
        else if (raf) {
          window.cancelAnimationFrame(raf);
          raf = 0;
        }
      }, { threshold: 0.02 });
      intersectionObserver.observe(host);
    }

    layout();
    onScroll();
    host.dataset.world = 'ready';

    if (reducedMotion) renderer.render(scene, camera);
    else start();

    window.addEventListener('pagehide', () => {
      stop();
      host.removeEventListener('pointermove', onPointerMove);
      host.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('scroll', onScroll);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (resizeObserver) resizeObserver.disconnect();
      if (intersectionObserver) intersectionObserver.disconnect();
      renderer.dispose();
      particleGeometry.dispose();
      scene.traverse((object) => {
        if (object.geometry && object.geometry.dispose) object.geometry.dispose();
        if (object.material) {
          const materials = Array.isArray(object.material)
            ? object.material
            : [object.material];
          materials.forEach((material) => {
            if (material.dispose) material.dispose();
          });
        }
      });
    }, { once: true });
  }

  const loader = window.NovaThreeReady ||
    (window.THREE ? Promise.resolve(window.THREE) : Promise.reject(new Error('Three.js loader unavailable')));

  loader.then(init).catch(() => {
    canvas.remove();
    host.dataset.world = 'fallback';
  });
})();
