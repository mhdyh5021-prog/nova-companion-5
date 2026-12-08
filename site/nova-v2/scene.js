import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
const canvas=document.getElementById('novaScene');
const host=canvas?.parentElement;
if(canvas&&host&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches){
  try{
    const scene=new THREE.Scene();
    const camera=new THREE.PerspectiveCamera(36,1,.1,100);
    camera.position.set(0,0,8.5);
    const renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
    renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));
    renderer.setClearColor(0x000000,0);
    renderer.outputColorSpace=THREE.SRGBColorSpace;
    const root=new THREE.Group();scene.add(root);
    scene.add(new THREE.AmbientLight(0x96aaff,1.8));
    const key=new THREE.PointLight(0x9b7aff,48,20);key.position.set(2.5,2.4,4);scene.add(key);
    const cyan=new THREE.PointLight(0x55e6ef,32,18);cyan.position.set(-3,-2,2);scene.add(cyan);
    const coreGeo=new THREE.IcosahedronGeometry(1.38,4);
    const coreMat=new THREE.MeshPhysicalMaterial({color:0x9a80ff,metalness:.42,roughness:.22,transmission:.16,thickness:.8,clearcoat:1,clearcoatRoughness:.18,emissive:0x28124d,emissiveIntensity:.7});
    const core=new THREE.Mesh(coreGeo,coreMat);root.add(core);
    const wire=new THREE.Mesh(new THREE.IcosahedronGeometry(1.53,2),new THREE.MeshBasicMaterial({color:0x87eaf4,wireframe:true,transparent:true,opacity:.22}));root.add(wire);
    const inner=new THREE.Mesh(new THREE.OctahedronGeometry(.78,2),new THREE.MeshStandardMaterial({color:0xd9caff,metalness:.65,roughness:.22,emissive:0x4c2c82,emissiveIntensity:1.3,wireframe:false}));root.add(inner);
    const ringMat=new THREE.MeshBasicMaterial({color:0x9f87ff,transparent:true,opacity:.75});
    const ring1=new THREE.Mesh(new THREE.TorusGeometry(2.05,.012,8,180),ringMat);ring1.rotation.set(1.1,.35,.2);root.add(ring1);
    const ring2=new THREE.Mesh(new THREE.TorusGeometry(2.28,.007,8,180),new THREE.MeshBasicMaterial({color:0x66e5ee,transparent:true,opacity:.48}));ring2.rotation.set(.45,1.18,-.4);root.add(ring2);
    const ring3=new THREE.Mesh(new THREE.TorusGeometry(1.83,.006,8,180),new THREE.MeshBasicMaterial({color:0xd1b7ff,transparent:true,opacity:.34}));ring3.rotation.set(1.65,-.25,.8);root.add(ring3);
    const nodes=[];
    for(let i=0;i<5;i++){const node=new THREE.Mesh(new THREE.SphereGeometry(i%2?.055:.035,16,16),new THREE.MeshBasicMaterial({color:i%2?0x76e5ec:0xc2aaff}));root.add(node);nodes.push(node)}
    const count=750,positions=new Float32Array(count*3);for(let i=0;i<count;i++){const radius=2.7+Math.random()*1.7,theta=Math.random()*Math.PI*2,phi=Math.acos(2*Math.random()-1);positions[i*3]=radius*Math.sin(phi)*Math.cos(theta);positions[i*3+1]=radius*Math.sin(phi)*Math.sin(theta);positions[i*3+2]=radius*Math.cos(phi)}
    const pGeo=new THREE.BufferGeometry();pGeo.setAttribute('position',new THREE.BufferAttribute(positions,3));
    const pMat=new THREE.PointsMaterial({color:0x9dcff4,size:.014,transparent:true,opacity:.7,sizeAttenuation:true});const particles=new THREE.Points(pGeo,pMat);root.add(particles);
    let w=1,h=1,raf=0,visible=true,px=0,py=0,tx=0,ty=0;
    const resize=()=>{const r=host.getBoundingClientRect();w=Math.max(1,r.width);h=Math.max(1,r.height);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()};const ro=new ResizeObserver(resize);ro.observe(host);resize();
    host.addEventListener('pointermove',e=>{const r=host.getBoundingClientRect();tx=((e.clientX-r.left)/r.width-.5)*.45;ty=-((e.clientY-r.top)/r.height-.5)*.35},{passive:true});
    host.addEventListener('pointerleave',()=>{tx=0;ty=0},{passive:true});
    const io=new IntersectionObserver(entries=>{visible=entries.some(e=>e.isIntersecting);if(!visible&&raf){cancelAnimationFrame(raf);raf=0}else if(visible)start()},{threshold:.02});io.observe(host);
    document.addEventListener('visibilitychange',()=>{if(document.hidden&&raf){cancelAnimationFrame(raf);raf=0}else if(!document.hidden)start()});
    const clock=new THREE.Clock();
    function draw(){raf=0;if(!visible||document.hidden)return;raf=requestAnimationFrame(draw);const t=clock.getElapsedTime();px+=(tx-px)*.035;py+=(ty-py)*.035;root.rotation.y=t*.11+px;root.rotation.x=Math.sin(t*.2)*.08+py;core.rotation.y=t*.08;inner.rotation.x=-t*.17;inner.rotation.y=t*.21;wire.rotation.y=-t*.045;ring1.rotation.z+=.0015;ring2.rotation.x+=.0008;ring3.rotation.y-=.001;particles.rotation.y=t*.012;particles.rotation.x=Math.sin(t*.1)*.025;nodes.forEach((n,i)=>{const a=t*.22+i*Math.PI*2/nodes.length;n.position.set(Math.cos(a)*(2.06+(i%2)*.16),Math.sin(a)*(2.06+(i%2)*.16),Math.sin(a*1.7)*.23)});renderer.render(scene,camera)}
    function start(){if(!raf&&visible&&!document.hidden)draw()}start();
    addEventListener('pagehide',()=>{if(raf)cancelAnimationFrame(raf);ro.disconnect();io.disconnect();renderer.dispose();coreGeo.dispose();coreMat.dispose();pGeo.dispose();pMat.dispose();scene.traverse(o=>{if(o.geometry&&o.geometry!==coreGeo&&o.geometry!==pGeo)o.geometry.dispose?.();if(o.material&&o.material!==coreMat&&o.material!==pMat)o.material.dispose?.()})},{once:true});
    canvas.dataset.state='ready';
  }catch(error){canvas.dataset.state='fallback';console.warn('NOVA 3D fallback:',error)}
}else if(canvas){canvas.dataset.state='reduced'}
