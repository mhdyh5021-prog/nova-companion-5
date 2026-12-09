import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const stage = document.getElementById('worldStage');
const canvas = document.getElementById('novaScene');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

if (stage && canvas) {
  const showFallback = () => {
    stage.dataset.sceneState = reducedMotion.matches ? 'reduced' : 'fallback';
    canvas.hidden = true;
  };

  if (reducedMotion.matches) showFallback();
  else {
    const abort = new AbortController();
    let renderer, raf = 0, observer, disposed = false, visible = true;
    let scroll = 0, pointerX = 0, pointerY = 0, aimX = 0, aimY = 0;
    const clock = new THREE.Clock();

    try {
      const compact = matchMedia('(max-width: 700px), (pointer: coarse)').matches;
      const scene = new THREE.Scene();
      scene.background = new THREE.Color(0x03040a);
      scene.fog = new THREE.FogExp2(0x050611, 0.009);
      const camera = new THREE.PerspectiveCamera(39, innerWidth / innerHeight, 0.1, 260);
      camera.position.set(0, 0, 14);

      renderer = new THREE.WebGLRenderer({ canvas, alpha: false, antialias: !compact, powerPreference: 'high-performance', stencil: false });
      renderer.setPixelRatio(Math.min(devicePixelRatio || 1, compact ? 1.15 : 1.65));
      renderer.setSize(innerWidth, innerHeight, false);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.18;

      const world = new THREE.Group();
      scene.add(world);
      const ambient = new THREE.HemisphereLight(0xb9b8ef, 0x080612, 1.05);
      scene.add(ambient);
      const key = new THREE.PointLight(0x9b70ff, 210, 70, 1.45);
      key.position.set(-7, 3, 5); scene.add(key);
      const cyan = new THREE.PointLight(0x48dff0, 150, 65, 1.55);
      cyan.position.set(4, -7, -7); scene.add(cyan);
      const rim = new THREE.PointLight(0xe4d8ff, 110, 50, 1.7);
      rim.position.set(0, 2, 8); scene.add(rim);

      const metal = (color, roughness = .24, metalness = .88) =>
        new THREE.MeshStandardMaterial({ color, roughness, metalness });
      const dark = metal(0x111526, .25, .92);
      const silver = metal(0x7d83a4, .2, .95);
      const glass = new THREE.MeshPhysicalMaterial({
        color: 0xb9a4ff, metalness: .12, roughness: .075, transmission: .42,
        thickness: 1.4, ior: 1.42, clearcoat: 1, clearcoatRoughness: .055,
        iridescence: 1, iridescenceIOR: 1.3, iridescenceThicknessRange: [180, 520],
        emissive: 0x29184e, emissiveIntensity: .38
      });
      const cyanGlass = new THREE.MeshPhysicalMaterial({
        color: 0x9befff, metalness: .18, roughness: .1, transmission: .28,
        thickness: .8, clearcoat: 1, emissive: 0x10394b, emissiveIntensity: .3
      });
      const glow = (color, opacity = .72) => new THREE.MeshBasicMaterial({
        color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false
      });

      // The signature object: a glass neural nucleus held inside precision-machined orbital rings.
      const core = new THREE.Group();
      core.position.set(-2.55, 0, 0);
      world.add(core);
      const nucleus = new THREE.Group(); core.add(nucleus);
      const outerShell = new THREE.Mesh(new THREE.IcosahedronGeometry(2.05, 2), glass);
      nucleus.add(outerShell);
      const inner = new THREE.Mesh(new THREE.IcosahedronGeometry(1.17, 3), new THREE.MeshPhysicalMaterial({
        color: 0x8c6bdf, metalness: .18, roughness: .14, transmission: .18,
        emissive: 0x5835a2, emissiveIntensity: .72, clearcoat: 1
      }));
      nucleus.add(inner);
      const innerWire = new THREE.Mesh(new THREE.IcosahedronGeometry(2.22, 1), new THREE.MeshBasicMaterial({
        color: 0xd4c4ff, wireframe: true, transparent: true, opacity: .16
      }));
      nucleus.add(innerWire);

      const rings = [];
      const ringSpecs = [
        [2.78, .022, 0x9e7cff, [1.12, .18, .24]],
        [3.18, .012, 0x65e3ef, [.28, 1.22, -.35]],
        [3.62, .009, 0xbba5ff, [.8, -.38, .95]],
        [2.38, .012, 0xe2d6ff, [-.62, .72, .12]]
      ];
      ringSpecs.forEach(([radius, tube, color, rotation], i) => {
        const g = new THREE.Group();
        const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 8, 180), i === 1 ? glow(color, .85) : silver);
        const halo = new THREE.Mesh(new THREE.TorusGeometry(radius + .055, .006, 6, 180), glow(color, .48));
        g.add(ring, halo); g.rotation.set(...rotation); core.add(g);
        rings.push({ group: g, speed: (i % 2 ? -1 : 1) * (.035 + i * .009) });
      });

      // Faceted satellites echo the morphing geometric language of the reference sites.
      const satellites = [];
      for (let i = 0; i < 7; i++) {
        const angle = i / 7 * Math.PI * 2;
        const holder = new THREE.Group();
        holder.position.set(Math.cos(angle) * (3.45 + (i % 2) * .34), Math.sin(angle) * (2.65 + (i % 3) * .18), Math.sin(angle * 2) * .65);
        core.add(holder);
        const shape = i % 2
          ? new THREE.Mesh(new THREE.OctahedronGeometry(.22 + (i % 3) * .045, 1), cyanGlass)
          : new THREE.Mesh(new THREE.BoxGeometry(.27, .27, .27), dark);
        shape.rotation.set(angle, angle * .7, angle * .4);
        holder.add(shape);
        const pin = new THREE.Mesh(new THREE.SphereGeometry(.035, 12, 10), glow(i % 2 ? 0x73e7f1 : 0xb79aff, .95));
        pin.position.copy(holder.position).multiplyScalar(.16);
        core.add(pin);
        satellites.push({ holder, shape, angle, speed: .12 + i * .018 });
      }

      // A sequence of architectural gates gives the page a traversable 3D world, not a flat backdrop.
      const corridor = new THREE.Group(); world.add(corridor);
      const stationNames = ['NOVA CORE', 'MEMORY FIELD', 'MODEL ROUTER', 'CREATION ENGINE', 'NEURAL ARCHITECTURE', 'MULTI-PLATFORM', 'PRIVACY SHIELD', 'SIGNAL ARRAY', 'SINGULARITY'];
      for (let i = 0; i < 19; i++) {
        const y = 8 - i * 6.4;
        const gate = new THREE.Group();
        gate.name = stationNames[i % stationNames.length];
        gate.position.set(-2.55 + Math.sin(i * .42) * .28, y, -18 - i * .22);
        const frame = new THREE.Mesh(new THREE.TorusGeometry(7.4 - i * .08, .025, 8, 120), metal(i % 3 ? 0x30314e : 0x4c3b70, .3));
        frame.scale.set(1, 1.14, 1);
        const line = new THREE.Mesh(new THREE.TorusGeometry(7.32 - i * .08, .008, 6, 120), glow(i % 2 ? 0x6a68c8 : 0x4bd4e4, .3));
        line.scale.set(1, 1.14, 1);
        gate.add(frame, line); corridor.add(gate);
      }

      // Fine floor coordinates and distant light rails establish scale and perspective.
      const architecture = new THREE.Group();
      for (let i = -10; i <= 10; i++) {
        const vertical = new THREE.Mesh(new THREE.BoxGeometry(.009, 125, .009), glow(0x8d80b8, .09));
        vertical.position.set(-2.55 + i * 1.12, -48, -22); architecture.add(vertical);
        const horizontal = new THREE.Mesh(new THREE.BoxGeometry(22, .009, .009), glow(0x6b91b6, .1));
        horizontal.position.set(-2.55, -48 + i * 5.8, -22); architecture.add(horizontal);
      }
      world.add(architecture);
      const lightBeams = new THREE.Group();
      for (let i = 0; i < 7; i++) {
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(.018, .16, 28, 10, 1, true), new THREE.MeshBasicMaterial({ color: i % 2 ? 0x6c65d8 : 0x52d5e8, transparent: true, opacity: .035, side: THREE.DoubleSide, depthWrite: false }));
        beam.position.set(-2.55 + (i - 3) * 1.65, -42, -18);
        beam.rotation.z = (i - 3) * .025;
        lightBeams.add(beam);
      }
      world.add(lightBeams);

      const moteCount = compact ? 420 : 1050;
      const positions = new Float32Array(moteCount * 3);
      const speeds = new Float32Array(moteCount);
      for (let i = 0; i < moteCount; i++) {
        positions[i * 3] = (Math.random() - .5) * 34 - 2;
        positions[i * 3 + 1] = Math.random() * 124 - 112;
        positions[i * 3 + 2] = -30 + Math.random() * 38;
        speeds[i] = .06 + Math.random() * .22;
      }
      const dustGeometry = new THREE.BufferGeometry();
      dustGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      const dust = new THREE.Points(dustGeometry, new THREE.PointsMaterial({
        color: 0xcbbaff, size: compact ? .022 : .03, transparent: true, opacity: .68,
        sizeAttenuation: true, blending: THREE.AdditiveBlending, depthWrite: false
      }));
      world.add(dust);

      // A distant singularity closes the journey as the visitor scrolls through the ecosystem.
      const singularity = new THREE.Group();
      singularity.position.set(-2.55, -112, -25); world.add(singularity);
      for (let i = 0; i < 6; i++) {
        const r = new THREE.Mesh(new THREE.TorusGeometry(3.1 + i * .48, .018, 8, 150), glow(i % 2 ? 0x72dce9 : 0x9a77f4, .38));
        r.rotation.set(i * .19, i * .11, i * .27); singularity.add(r);
      }
      const singularCore = new THREE.Mesh(new THREE.SphereGeometry(1.5, 48, 36), glass);
      singularity.add(singularCore);

      let maxScroll = 1;
      const updateScroll = () => {
        maxScroll = Math.max(1, document.documentElement.scrollHeight - innerHeight);
        scroll = Math.min(1, Math.max(0, scrollY / maxScroll));
      };
      const resize = () => {
        renderer.setSize(innerWidth, innerHeight, false);
        camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); updateScroll();
      };
      window.addEventListener('resize', resize, { passive: true, signal: abort.signal });
      const resizeObserver = 'ResizeObserver' in window ? new ResizeObserver(resize) : null;
      resizeObserver?.observe(document.documentElement);
      window.addEventListener('scroll', updateScroll, { passive: true, signal: abort.signal });
      if (!compact) window.addEventListener('pointermove', e => {
        aimX = (e.clientX / innerWidth - .5) * .72;
        aimY = (e.clientY / innerHeight - .5) * .42;
      }, { passive: true, signal: abort.signal });
      updateScroll();

      function render() {
        raf = 0;
        if (disposed || document.hidden || !visible) return;
        raf = requestAnimationFrame(render);
        const t = clock.getElapsedTime();
        pointerX += (aimX - pointerX) * .026;
        pointerY += (aimY - pointerY) * .026;
        const travel = scroll * 112;
        camera.position.x += (-pointerX * .65 - camera.position.x) * .025;
        camera.position.y += (-travel - camera.position.y) * .04;
        camera.position.z += (14 + Math.sin(t * .16) * .12 - camera.position.z) * .025;
        camera.lookAt(-2.55 + pointerX * .2, -travel - 1.2 + pointerY * .22, -15);

        nucleus.rotation.y = t * .12 + pointerX * .12;
        nucleus.rotation.x = Math.sin(t * .17) * .08 + pointerY * .08;
        outerShell.scale.setScalar(1 + Math.sin(t * .48) * .012);
        inner.rotation.y = -t * .18;
        innerWire.rotation.set(t * .035, -t * .08, t * .025);
        rings.forEach(({ group, speed }, i) => {
          group.rotation.z += speed * .006;
          group.rotation.x += Math.sin(t * .12 + i) * .0008;
        });
        satellites.forEach(({ holder, shape, angle, speed }) => {
          holder.position.x = Math.cos(angle + t * speed * .18) * (3.45 + (Math.round(angle * 7) % 2) * .34);
          holder.position.y = Math.sin(angle + t * speed * .18) * 2.7;
          shape.rotation.x += .003; shape.rotation.y += .004;
        });
        singularity.rotation.y = t * .025;
        singularCore.scale.setScalar(1 + Math.sin(t * .42) * .025);
        dust.rotation.y = Math.sin(t * .025) * .025;
        const attr = dustGeometry.attributes.position;
        for (let i = 0; i < moteCount; i++) {
          const y = i * 3 + 1;
          attr.array[y] += speeds[i] * .012;
          if (attr.array[y] > 14) attr.array[y] = -112;
        }
        attr.needsUpdate = true;
        key.intensity = 205 + Math.sin(t * .22) * 14;
        cyan.intensity = 145 + Math.cos(t * .19) * 12;
        renderer.render(scene, camera);
      }
      const start = () => { if (!raf && !document.hidden && !disposed && visible) render(); };
      const stop = () => { if (raf) cancelAnimationFrame(raf); raf = 0; };
      const cleanup = () => {
        if (disposed) return;
        disposed = true; stop(); abort.abort(); observer?.disconnect(); resizeObserver?.disconnect();
        scene.traverse(o => {
          o.geometry?.dispose?.();
          if (Array.isArray(o.material)) o.material.forEach(m => m.dispose?.());
          else o.material?.dispose?.();
        });
        renderer.dispose();
      };
      observer = new IntersectionObserver(entries => {
        visible = entries.some(e => e.isIntersecting);
        if (visible) start(); else stop();
      }, { threshold: 0 });
      observer.observe(stage);
      document.addEventListener('visibilitychange', () => document.hidden ? stop() : start(), { signal: abort.signal });
      canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); stop(); showFallback(); }, { signal: abort.signal });
      canvas.addEventListener('webglcontextrestored', () => {
        if (disposed) return;
        canvas.hidden = false;
        stage.dataset.sceneState = 'ready';
        resize();
        start();
      }, { signal: abort.signal });
      window.addEventListener('pagehide', e => e.persisted ? stop() : cleanup(), { signal: abort.signal });
      window.addEventListener('pageshow', () => { if (!disposed) { resize(); start(); } }, { signal: abort.signal });

      canvas.hidden = false;
      stage.dataset.sceneState = 'ready';
      resize(); start();
    } catch (error) {
      if (raf) cancelAnimationFrame(raf);
      showFallback();
      console.warn('NOVA 3D environment fallback:', error);
    }
  }
}
