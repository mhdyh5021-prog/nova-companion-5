/* Nova Companion 5.0 — procedural 3D avatar
 * Graceful fallback: the original SVG hologram remains visible if WebGL/CDN is unavailable.
 * No camera, microphone, biometric data, or external model is used.
 */
(function(){
  'use strict';
  const CDN='https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js';
  const reduced=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function loadThree(){
    if(window.THREE)return Promise.resolve(window.THREE);
    return new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src=CDN;script.async=true;
      script.onload=()=>window.THREE?resolve(window.THREE):reject(new Error('Three.js unavailable'));
      script.onerror=()=>reject(new Error('Three.js could not be loaded'));
      document.head.appendChild(script);
    });
  }
  function init(THREE){
    const root=document.getElementById('novaHologram');
    if(!root||!window.WebGLRenderingContext)return;
    const canvas=document.createElement('canvas');
    canvas.className='nova-avatar-canvas';
    canvas.setAttribute('aria-hidden','true');
    root.insertBefore(canvas,root.firstChild);
    let renderer;
    try{
      renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
    }catch(e){canvas.remove();return;}
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.35));
    renderer.setClearColor(0x000000,0);
    renderer.outputColorSpace=THREE.SRGBColorSpace;
    const scene=new THREE.Scene();
    const camera=new THREE.PerspectiveCamera(34,1,.1,40);
    camera.position.set(0,.05,6.6);
    const rig=new THREE.Group();scene.add(rig);
    const head=new THREE.Group();head.position.y=.42;rig.add(head);
    const cyan=0x67e8f9, violet=0xa78bfa, ice=0xc7fbff;
    const shell=new THREE.MeshPhysicalMaterial({color:0x243b66,metalness:.78,roughness:.23,clearcoat:1,clearcoatRoughness:.12,emissive:0x102e53,emissiveIntensity:.48});
    const face=new THREE.MeshPhysicalMaterial({color:0x8ddde9,metalness:.34,roughness:.28,clearcoat:1,emissive:0x174b70,emissiveIntensity:.3,transparent:true,opacity:.94});
    const glow=new THREE.MeshStandardMaterial({color:ice,emissive:cyan,emissiveIntensity:2.2,metalness:.25,roughness:.2});
    const dark=new THREE.MeshStandardMaterial({color:0x09162d,metalness:.7,roughness:.24});
    const purple=new THREE.MeshStandardMaterial({color:violet,emissive:0x5b3caa,emissiveIntensity:.8,metalness:.65,roughness:.25});
    scene.add(new THREE.HemisphereLight(0xaadfff,0x15102e,1.8));
    const key=new THREE.PointLight(0x67e8f9,42,12);key.position.set(-3,3,4);scene.add(key);
    const rim=new THREE.PointLight(0xa78bfa,38,10);rim.position.set(3,1,-2);scene.add(rim);
    const front=new THREE.PointLight(0xffffff,13,8);front.position.set(0,0,4);scene.add(front);
    function sphere(parent,material,pos,scale,segments=32){
      const mesh=new THREE.Mesh(new THREE.SphereGeometry(1,segments,Math.max(16,segments/2)),material);
      mesh.position.set(...pos);mesh.scale.set(...scale);parent.add(mesh);return mesh;
    }
    function torus(parent,r,t,material,pos,rot){
      const mesh=new THREE.Mesh(new THREE.TorusGeometry(r,t,10,100),material);
      mesh.position.set(...pos);mesh.rotation.set(...rot);parent.add(mesh);return mesh;
    }
    // Neck, shoulder armor and upper chest.
    sphere(rig,shell,[0,-.78,0],[.29,.55,.3]);
    sphere(rig,shell,[0,-1.27,-.02],[.86,.55,.43],40);
    sphere(rig,face,[0,-1.16,.34],[.57,.28,.16],32);
    torus(rig,.53,.025,glow,[0,-.92,.22],[0,0,0]);
    // Head shell and inset face plate.
    sphere(head,shell,[0,.05,0],[.78,.98,.62],48);
    sphere(head,face,[0,-.02,.39],[.65,.82,.28],48);
    // Side temple panels and ear modules.
    [-1,1].forEach(side=>{
      sphere(head,purple,[side*.73,.05,.02],[.13,.34,.22]);
      sphere(head,glow,[side*.78,.05,.12],[.045,.19,.06],20);
      torus(head,.19,.025,glow,[side*.68,.06,.02],[0,Math.PI/2,0]);
    });
    // Crown plates.
    const crown=sphere(head,dark,[0,.78,.04],[.54,.23,.57],32);
    crown.rotation.z=Math.PI;
    torus(head,.53,.035,glow,[0,.79,.05],[Math.PI/2,0,0]);
    sphere(head,purple,[0,.91,.42],[.13,.055,.055],20);
    // Eyes: dark sockets, luminous iris, pupils and brows.
    const eyes=[];
    [-1,1].forEach(side=>{
      sphere(head,dark,[side*.29,.14,.63],[.205,.145,.075]);
      sphere(head,glow,[side*.29,.14,.695],[.115,.082,.035]);
      const pupil=sphere(head,dark,[side*.29,.14,.727],[.045,.066,.022],20);
      eyes.push(pupil);
      const brow=sphere(head,purple,[side*.29,.36,.62],[.22,.035,.055],20);
      brow.rotation.z=side*.08;
      sphere(head,glow,[side*.29,.14,.75],[.018,.018,.012],12);
    });
    // Nose bridge and expressive mouth.
    sphere(head,glow,[0,-.08,.68],[.035,.13,.035],16);
    const mouthCurve=new THREE.QuadraticBezierCurve3(new THREE.Vector3(-.19,-.39,.64),new THREE.Vector3(0,-.48,.72),new THREE.Vector3(.19,-.39,.64));
    const mouth=new THREE.Mesh(new THREE.TubeGeometry(mouthCurve,24,.018,8,false),glow);head.add(mouth);
    // Floating orbital rings and small orbiting energy nodes.
    const orbitA=torus(rig,1.36,.012,glow,[0,.02,-.08],[.38,.12,.15]);
    const orbitB=torus(rig,1.48,.009,purple,[0,.02,-.12],[1.05,-.35,-.25]);
    const nodes=[];
    for(let i=0;i<9;i++){
      const a=i/9*Math.PI*2;
      const node=sphere(rig,i%2?glow:purple,[Math.cos(a)*1.42,Math.sin(a)*1.42,.03],[.025,.025,.025],12);
      nodes.push(node);
    }
    // Fine floating particles.
    const particleGeo=new THREE.BufferGeometry(), positions=[];
    for(let i=0;i<90;i++){
      positions.push((Math.random()-.5)*3.7,(Math.random()-.5)*4.3,(Math.random()-.5)*1.5-0.5);
    }
    particleGeo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    const particles=new THREE.Points(particleGeo,new THREE.PointsMaterial({color:cyan,size:.018,transparent:true,opacity:.68}));
    rig.add(particles);
    let targetX=0,targetY=0,lookX=0,lookY=0,state='idle',frame=0,raf=0;
    const onMove=e=>{
      const rect=root.getBoundingClientRect();
      targetY=((e.clientX-rect.left)/rect.width-.5)*.5;
      targetX=-((e.clientY-rect.top)/rect.height-.5)*.28;
    };
    root.addEventListener('pointermove',onMove,{passive:true});
    root.addEventListener('pointerleave',()=>{targetX=0;targetY=0});
    const resize=()=>{
      const w=Math.max(1,root.clientWidth),h=Math.max(1,root.clientHeight);
      renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();
    };
    const observer=window.ResizeObserver?new ResizeObserver(resize):null;
    if(observer)observer.observe(root);else window.addEventListener('resize',resize);
    resize();
    let pageVisible=!document.hidden;
    function animate(){
      if(!pageVisible||reduced)return;
      raf=requestAnimationFrame(animate);frame+=.012;
      lookX+=(targetX-lookX)*.045;lookY+=(targetY-lookY)*.045;
      head.rotation.x=lookX+Math.sin(frame*.7)*.018;
      head.rotation.y=lookY+Math.sin(frame*.42)*.035;
      rig.position.y=Math.sin(frame*.65)*.045;
      orbitA.rotation.z+=.0018;orbitB.rotation.z-=.0012;
      nodes.forEach((n,i)=>{const a=frame*.22+i/9*Math.PI*2;n.position.set(Math.cos(a)*1.42,Math.sin(a)*1.42,.03+Math.sin(a*2)*.08)});
      const speaking=state==='speaking';
      mouth.scale.y=speaking?(.75+Math.abs(Math.sin(frame*5))*.9):1;
      eyes.forEach((eye,i)=>{eye.position.x=(i===0?-.29:.29)+lookY*.12;eye.position.y=.14+lookX*.1});
      renderer.render(scene,camera);
    }
    root.classList.add('nova-3d-ready');
    root.dataset.avatar='3d';
    const onVisibility=()=>{
      pageVisible=!document.hidden;
      if(!pageVisible){if(raf)cancelAnimationFrame(raf);raf=0;}
      else if(!reduced&&!raf)animate();
    };
    document.addEventListener('visibilitychange',onVisibility);
    canvas.addEventListener('webglcontextlost',event=>{
      event.preventDefault();
      if(raf)cancelAnimationFrame(raf);raf=0;
      root.classList.remove('nova-3d-ready');
      root.dataset.avatar='fallback';
    },false);
    canvas.addEventListener('webglcontextrestored',()=>{
      root.classList.add('nova-3d-ready');
      root.dataset.avatar='3d';
      resize();
      if(!reduced&&pageVisible&&!raf)animate();
      else renderer.render(scene,camera);
    },false);
    if(!reduced&&pageVisible)animate();else renderer.render(scene,camera);
    window.addEventListener('nova:avatar-state',e=>{
      const next=e.detail&&e.detail.state;
      if(['idle','thinking','speaking','happy'].includes(next)){
        state=next;root.dataset.mood=next==='idle'?'calm':next;
      }
    });
    window.NovaAvatar3D={
      setState(next){window.dispatchEvent(new CustomEvent('nova:avatar-state',{detail:{state:next}}))},
      get status(){return 'ready'}
    };
  }
  loadThree().then(init).catch(()=>{
    const root=document.getElementById('novaHologram');
    if(root)root.dataset.avatar='fallback';
  });
})();
