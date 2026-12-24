import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

(() => {
  const host=document.getElementById('game');
  const $=id=>document.getElementById(id);
  const scene=new THREE.Scene();
  scene.background=new THREE.Color(0x9db9a0);
  scene.fog=new THREE.Fog(0x9db9a0,34,88);
  const camera=new THREE.PerspectiveCamera(43,1,.1,180);
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:false});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.15;
  host.appendChild(renderer.domElement);
  scene.add(new THREE.HemisphereLight(0xdce9d5,0x59604b,2.1));
  const sun=new THREE.DirectionalLight(0xffedcf,3.0);
  sun.position.set(-18,30,12);sun.castShadow=true;
  sun.shadow.mapSize.set(2048,2048);
  sun.shadow.camera.left=-42;sun.shadow.camera.right=42;sun.shadow.camera.top=42;sun.shadow.camera.bottom=-42;
  sun.shadow.bias=-.0003;scene.add(sun);scene.add(sun.target);
  const mat=(color,roughness=.9)=>new THREE.MeshStandardMaterial({color,roughness});
  const groundMat=mat(0x71865a);
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(110,90),groundMat);
  ground.rotation.x=-Math.PI/2;ground.position.y=-.12;ground.receiveShadow=true;scene.add(ground);
  // Sol détaillé : terre, herbes, petits cailloux et zones de mousse.
  const texCanvas=document.createElement('canvas');texCanvas.width=1024;texCanvas.height=1024;
  const tc=texCanvas.getContext('2d');tc.fillStyle='#777d50';tc.fillRect(0,0,1024,1024);
  for(let i=0;i<1900;i++){const x=Math.random()*1024,y=Math.random()*1024,r=8+Math.random()*38;const g=tc.createRadialGradient(x,y,1,x,y,r);g.addColorStop(0,['#9a9564','#566b43','#887b54','#6f8950'][i%4]);g.addColorStop(1,'#777d50');tc.globalAlpha=.12+Math.random()*.2;tc.fillStyle=g;tc.beginPath();tc.arc(x,y,r,0,Math.PI*2);tc.fill();}
  for(let i=0;i<18000;i++){const x=Math.random()*1024,y=Math.random()*1024;tc.globalAlpha=.12+Math.random()*.3;tc.strokeStyle=['#405b38','#b0a174','#d0b98a','#4e683b','#92966a'][i%5];tc.lineWidth=.5+Math.random()*1.3;tc.beginPath();tc.moveTo(x,y);tc.lineTo(x+(Math.random()-.5)*5,y-2-Math.random()*7);tc.stroke();}
  for(let i=0;i<900;i++){const x=Math.random()*1024,y=Math.random()*1024;tc.globalAlpha=.18;tc.fillStyle='#514d3c';tc.beginPath();tc.ellipse(x,y,1+Math.random()*2,.8+Math.random()*1.5,0,0,Math.PI*2);tc.fill();}
  tc.globalAlpha=1;
  const groundTexture=new THREE.CanvasTexture(texCanvas);groundTexture.wrapS=groundTexture.wrapT=THREE.RepeatWrapping;groundTexture.repeat.set(7,6);groundTexture.colorSpace=THREE.SRGBColorSpace;groundTexture.anisotropy=8;groundMat.map=groundTexture;groundMat.bumpMap=groundTexture;groundMat.bumpScale=.16;groundMat.roughness=1;groundMat.needsUpdate=true;
  const treeTrunk=mat(0x64452f),leafMats=[mat(0x365b36),mat(0x466b3d),mat(0x587a43),mat(0x71864b)];
  const rockMat=mat(0x788079),rockLight=mat(0xa4aaa0),woodMat=mat(0x795638),metalMat=mat(0x505b58);
  const worldObjects=[],resources=[],zombies=[];
  const player={x:0,z:0,hp:100,hunger:100,water:100,wood:0,stone:0,berries:0,day:1,time:480,shelter:false,fire:false,attack:0,walk:0,dead:false};
  const held=new Set();
  function addMesh(geo,material,x,y,z,parent=scene){const m=new THREE.Mesh(geo,material);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
  function addTree(x,z,scale=1){
    const group=new THREE.Group();group.position.set(x,0,z);group.scale.setScalar(scale);scene.add(group);
    addMesh(new THREE.CylinderGeometry(.22,.34,2.2,8),treeTrunk,0,1.1,0,group);
    const crown=addMesh(new THREE.SphereGeometry(1.35,12,10),leafMats[Math.floor(Math.random()*leafMats.length)],0,2.65,0,group);crown.scale.set(1,1.1,.95);
    for(let i=0;i<3;i++){const b=addMesh(new THREE.SphereGeometry(.83,10,8),leafMats[(i+1)%leafMats.length],(Math.random()-.5)*1.3,2.5+Math.random()*.8,(Math.random()-.5)*1.2,group);b.scale.set(1,.9,1);}
    worldObjects.push({x,z,r:1.05*scale,kind:'tree',group});
    resources.push({x,z,kind:'tree',mesh:group,taken:false});
  }
  function addRock(x,z){
    const geo=new THREE.DodecahedronGeometry(.8,0);const rock=addMesh(geo,rockMat,x,.55,z);rock.scale.set(1.25,.78,.9);rock.rotation.set(Math.random(),Math.random(),Math.random());
    const chip=addMesh(new THREE.DodecahedronGeometry(.3,0),rockLight,x-.35,.92,z-.2);chip.scale.set(1,.5,.7);
    worldObjects.push({x,z,r:.9,kind:'rock'});resources.push({x,z,kind:'rock',mesh:rock,taken:false});
  }
  function addBerry(x,z){
    const group=new THREE.Group();group.position.set(x,0,z);scene.add(group);
    addMesh(new THREE.SphereGeometry(.43,8,7),mat(0x315a35),0,.45,0,group);
    for(let i=0;i<5;i++){const a=i*Math.PI*2/5;addMesh(new THREE.SphereGeometry(.12,8,6),mat(i%2?0xa9444d:0xc95760),Math.cos(a)*.3,.5+Math.random()*.18,Math.sin(a)*.3,group);}
    resources.push({x,z,kind:'berry',mesh:group,taken:false});
  }
  function addCrate(x,z){
    const group=new THREE.Group();group.position.set(x,0,z);scene.add(group);
    addMesh(new THREE.BoxGeometry(1.2,.9,1),woodMat,0,.48,0,group);
    const strap=addMesh(new THREE.BoxGeometry(1.23,.09,1.03),metalMat,0,.52,0,group);
    resources.push({x,z,kind:'crate',mesh:group,taken:false});
  }
  // Curving dirt road.
  const roadPoints=[];for(let x=-55;x<=55;x+=5)roadPoints.push(new THREE.Vector3(x,.015,8+Math.sin(x/12)*3));
  const roadCurve=new THREE.CatmullRomCurve3(roadPoints);
  const road=addMesh(new THREE.TubeGeometry(roadCurve,140,2.7,8,false),mat(0x927c5d),0,0,0);
  road.scale.y=.035;road.receiveShadow=true;
  const roadEdge=addMesh(new THREE.TubeGeometry(roadCurve,140,3.05,8,false),mat(0x5c513e),0,-.035,0);roadEdge.scale.y=.02;
  // Pond, with visible banks.
  const bank=addMesh(new THREE.CylinderGeometry(8.7,8.7,.28,48),mat(0x9a8b65),23,.03,-17);bank.scale.z=.58;
  const pond=addMesh(new THREE.CircleGeometry(8.1,48),mat(0x397d83,.28),23,.2,-17);pond.rotation.x=-Math.PI/2;pond.scale.set(1,.58,1);
  // Scatter forest and harvestable nodes.
  for(let i=0;i<145;i++){let x=(Math.random()-.5)*94,z=(Math.random()-.5)*72;if(Math.hypot(x,z)<8||Math.hypot((x-23)/1,(z+17)/.6)<10)continue;if(Math.abs(z-(8+Math.sin(x/12)*3))<4)continue;Math.random()<.68?addTree(x,z,.75+Math.random()*.55):addRock(x,z);}
  for(let i=0;i<38;i++)addBerry((Math.random()-.5)*86,(Math.random()-.5)*66);
  for(let i=0;i<12;i++)addCrate((Math.random()-.5)*86,(Math.random()-.5)*66);
  // Abandoned building with roof, door, windows.
  const building=new THREE.Group();building.position.set(17,0,12);scene.add(building);
  addMesh(new THREE.BoxGeometry(9,3.6,7),mat(0x77766b),0,1.8,0,building);
  const roof=addMesh(new THREE.ConeGeometry(6.7,2.2,4),mat(0x514b43),0,4.6,0,building);roof.rotation.y=Math.PI/4;roof.scale.z=.72;
  addMesh(new THREE.BoxGeometry(1.35,2.3,.12),mat(0x382f28),0,1.15,3.56,building);
  for(const x of [-2.7,2.7]){const win=addMesh(new THREE.BoxGeometry(1.5,1.1,.12),mat(0x36494a),x,2.25,3.58,building);addMesh(new THREE.BoxGeometry(1.65,.12,.18),mat(0xb4a58a),x,2.25,3.67,building);}
  // Personnage plus travaillé : vêtements superposés, sac, ceinture, bras et bottes.
  const playerRoot=new THREE.Group();scene.add(playerRoot);
  const skin=mat(0xc99570),shirt=mat(0x596b50),shirtDark=mat(0x3f5140),pants=mat(0x45483d),leather=mat(0x60452f),bootMat=mat(0x302d28);
  addMesh(new THREE.CapsuleGeometry(.39,.78,6,12),shirt,0,1.13,0,playerRoot);
  addMesh(new THREE.SphereGeometry(.32,20,16),skin,0,1.91,.015,playerRoot);
  addMesh(new THREE.SphereGeometry(.335,18,12,0,Math.PI*2,0,Math.PI*.48),mat(0x342c25),0,2.04,-.015,playerRoot);
  addMesh(new THREE.BoxGeometry(.48,.12,.43),leather,0,.79,.015,playerRoot);
  addMesh(new THREE.BoxGeometry(.13,.14,.08),mat(0xb49a62),0,.8,.25,playerRoot);
  const backpack=addMesh(new THREE.BoxGeometry(.52,.68,.32),leather,0,1.2,-.43,playerRoot);
  addMesh(new THREE.BoxGeometry(.36,.18,.34),mat(0x806343),0,1.0,-.45,playerRoot);
  const legs=[],arms=[];
  for(const x of [-.22,.22]){
    const leg=addMesh(new THREE.CapsuleGeometry(.145,.53,5,8),pants,x,.43,0,playerRoot);legs.push(leg);
    addMesh(new THREE.BoxGeometry(.25,.2,.4),bootMat,x,.13,.06,playerRoot);
    const arm=addMesh(new THREE.CapsuleGeometry(.115,.48,5,8),shirtDark,x*1.95,1.16,0,playerRoot);arm.rotation.z=x<0?-.12:.12;arms.push(arm);
    addMesh(new THREE.SphereGeometry(.12,10,8),skin,x*1.95,.84,.02,playerRoot);
  }
  addMesh(new THREE.SphereGeometry(.045,8,8),mat(0x29251f),-.115,1.94,.294,playerRoot);
  addMesh(new THREE.SphereGeometry(.045,8,8),mat(0x29251f),.115,1.94,.294,playerRoot);
  addMesh(new THREE.BoxGeometry(.13,.035,.025),mat(0x6d4237),0,1.79,.31,playerRoot);
  const zombieMat=mat(0x65745b),zHeadMat=mat(0x98a18a);
  function addZombie(x,z){const g=new THREE.Group();g.position.set(x,0,z);scene.add(g);addMesh(new THREE.CapsuleGeometry(.38,.75,4,8),zombieMat,0,1,0,g);addMesh(new THREE.SphereGeometry(.3,12,10),zHeadMat,0,1.83,0,g);addMesh(new THREE.BoxGeometry(.12,.12,.1),mat(0x9d443e),-.12,1.86,.27,g);addMesh(new THREE.BoxGeometry(.12,.12,.1),mat(0x9d443e),.12,1.86,.27,g);zombies.push({x,z,hp:2,group:g,speed:1.1+Math.random()*.45,phase:Math.random()*6});}
  for(let i=0;i<9;i++)addZombie((Math.random()-.5)*82,(Math.random()-.5)*62);
  // Firepit and camp construction point.
  const campfire=new THREE.Group();campfire.position.set(-5,0,4);scene.add(campfire);
  addMesh(new THREE.CylinderGeometry(.7,.8,.2,12),mat(0x56564c),0,.1,0,campfire);
  for(let i=0;i<3;i++){const log=addMesh(new THREE.CylinderGeometry(.12,.12,1.4,8),woodMat,0,.25,0,campfire);log.rotation.z=Math.PI/2;log.rotation.y=i*Math.PI/3;}
  const flame=addMesh(new THREE.ConeGeometry(.3,.9,8),mat(0xffa33b),0,.75,0,campfire);flame.visible=false;
  const shelter=new THREE.Group();shelter.position.set(5,0,4);scene.add(shelter);
  const shelterRoof=addMesh(new THREE.ConeGeometry(2.4,2.4,4),woodMat,0,1.5,0,shelter);shelterRoof.rotation.y=Math.PI/4;shelterRoof.visible=false;
  const shelterBase=addMesh(new THREE.BoxGeometry(3,.25,2.6),mat(0x765437),0,.2,0,shelter);shelterBase.visible=false;
  const clock=new THREE.Clock();
  const fullscreenBtn=document.getElementById('fullscreenBtn');
  if(fullscreenBtn){
    fullscreenBtn.addEventListener('click',async()=>{
      try{
        if(!document.fullscreenElement&&document.documentElement.requestFullscreen){
          await document.documentElement.requestFullscreen();
        }else if(document.fullscreenElement&&document.exitFullscreen){
          await document.exitFullscreen();
        }else{
          message('Sur mobile, utilise le bouton plein écran du navigateur si disponible.');
        }
      }catch(error){message('Le plein écran n’est pas autorisé par ce navigateur.');}
    });
    document.addEventListener('fullscreenchange',()=>{
      fullscreenBtn.textContent=document.fullscreenElement?'⤢ Quitter':'⛶ Plein écran';
      setTimeout(()=>window.dispatchEvent(new Event('resize')),80);
    });
  }

  function message(t){$('toast').textContent=t;}
  function updateUI(){
    [['health',player.hp],['hunger',player.hunger],['water',player.water]].forEach(([n,v])=>{$(n+'Val').textContent=Math.ceil(v);$(n+'Bar').style.width=Math.max(0,v)+'%';});
    ['wood','stone','berries'].forEach(k=>$(k).textContent=player[k]);
    $('dayLabel').textContent='Jour '+player.day;
    const h=Math.floor(player.time/60)%24,m=Math.floor(player.time%60);$('timeLabel').textContent=String(h).padStart(2,'0')+':'+String(m).padStart(2,'0');
    $('shelterBtn').disabled=player.shelter||player.wood<5||player.stone<3;
    $('campBtn').disabled=player.fire||player.wood<4||player.stone<2;
    $('eatBtn').disabled=player.berries<1||player.hunger>95;
    $('missionTitle').textContent=!player.shelter?'Construis ton premier abri':!player.fire?'Installe un feu de camp':'Explore et reste en vie';
    $('missionText').textContent=!player.shelter?'Trouve 5 bois et 3 pierres dans la forêt.':!player.fire?'Récupère 4 bois et 2 pierres supplémentaires.':'Explore la zone, fouille les caisses et évite les rôdeurs.';
  }
  function interact(){
    const nearest=resources.filter(r=>!r.taken).sort((a,b)=>Math.hypot(a.x-player.x,a.z-player.z)-Math.hypot(b.x-player.x,b.z-player.z))[0];
    if(!nearest||Math.hypot(nearest.x-player.x,nearest.z-player.z)>3.3){message('Approche-toi d’un arbre, rocher ou caisse.');return;}
    nearest.taken=true;nearest.mesh.visible=false;
    if(nearest.kind==='tree'){player.wood+=2;message('+2 bois récupérés.');}
    if(nearest.kind==='rock'){player.stone+=2;message('+2 pierres récupérées.');}
    if(nearest.kind==='berry'){player.berries+=2;message('+2 baies cueillies.');}
    if(nearest.kind==='crate'){player.wood+=2;player.stone+=1;message('Caisse fouillée : matériaux récupérés !');}
    updateUI();
  }
  function attack(){
    if(player.attack>0)return;player.attack=.32;
    const z=zombies.find(v=>v.hp>0&&Math.hypot(v.x-player.x,v.z-player.z)<3.8);
    if(z){z.hp--;if(z.hp<=0){z.group.visible=false;message('Rôdeur neutralisé.');}else message('Tu as touché le rôdeur !');}
    else message('Aucun rôdeur à portée.');
  }
  function move(dx,dz,dt){
    const speed=6.2,nx=THREE.MathUtils.clamp(player.x+dx*speed*dt,-51,51),nz=THREE.MathUtils.clamp(player.z+dz*speed*dt,-41,41);
    const lakeD=Math.hypot((nx-23)/8.8,(nz+17)/5.5);
    if(lakeD<1)return;
    const blocked=worldObjects.some(o=>Math.hypot(nx-o.x,nz-o.z)<o.r+.55);
    if(!blocked){player.x=nx;player.z=nz;}
  }
  function resize(){const w=host.clientWidth,h=host.clientHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
  new ResizeObserver(resize).observe(host);resize();
  function frame(){
    requestAnimationFrame(frame);const dt=Math.min(clock.getDelta(),.05),now=clock.elapsedTime;
    player.time+=dt*2.1;if(player.time>=1440){player.time-=1440;player.day++;message('Un nouveau jour commence.');}
    player.hunger=Math.max(0,player.hunger-dt*.17);player.water=Math.max(0,player.water-dt*.23);
    if(player.hunger===0||player.water===0)player.hp=Math.max(0,player.hp-dt*1.1);
    player.attack=Math.max(0,player.attack-dt);
    let dx=0,dz=0;if(held.has('up'))dz--;if(held.has('down'))dz++;if(held.has('left'))dx--;if(held.has('right'))dx++;
    if(dx&&dz){dx*=.707;dz*=.707;}
    if(player.hp>0&&(dx||dz)){
      move(dx,dz,dt);player.walk+=dt*10;
      playerRoot.rotation.y=Math.atan2(dx,dz);
      legs[0].rotation.x=Math.sin(player.walk)*.55;legs[1].rotation.x=-Math.sin(player.walk)*.55;
    }else{legs.forEach(l=>l.rotation.x*=.8);}
    playerRoot.position.set(player.x,0,player.z);
    zombies.forEach(z=>{
      if(z.hp<=0)return;const d=Math.hypot(player.x-z.x,player.z-z.z);
      if(d<15){if(d>1.3){const vx=(player.x-z.x)/d,vz=(player.z-z.z)/d;z.x+=vx*z.speed*dt;z.z+=vz*z.speed*dt;z.group.position.set(z.x,0,z.z);z.group.rotation.y=Math.atan2(vx,vz);}else if(Math.random()<dt*.55){player.hp=Math.max(0,player.hp-4);message('Un rôdeur t’a frappé !');}}
      else{z.phase+=dt;z.x+=Math.cos(z.phase)*.15*dt;z.z+=Math.sin(z.phase*.7)*.15*dt;z.group.position.set(z.x,0,z.z);}
    });
    flame.visible=player.fire;flame.scale.y=1+Math.sin(now*9)*.18;
    const target=new THREE.Vector3(player.x,0,player.z);
    camera.position.lerp(new THREE.Vector3(player.x+11,19,player.z+19),1-Math.exp(-dt*3));
    camera.lookAt(target);
    sun.position.set(player.x-18,30,player.z+12);sun.target.position.copy(target);
    const night=player.time<360||player.time>1120;scene.fog.color.setHex(night?0x263344:0x9db9a0);scene.background.copy(scene.fog.color);
    renderer.render(scene,camera);updateUI();
  }
  window.addEventListener('keydown',e=>{const k=e.key.toLowerCase();if([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(k))e.preventDefault();if(k==='w'||k==='z'||k==='arrowup')held.add('up');if(k==='s'||k==='arrowdown')held.add('down');if(k==='a'||k==='q'||k==='arrowleft')held.add('left');if(k==='d'||k==='arrowright')held.add('right');if(k==='e')interact();if(k===' ')attack();});
  window.addEventListener('keyup',e=>{const k=e.key.toLowerCase();if(['w','z','arrowup'].includes(k))held.delete('up');if(['s','arrowdown'].includes(k))held.delete('down');if(['a','q','arrowleft'].includes(k))held.delete('left');if(['d','arrowright'].includes(k))held.delete('right');});
  document.querySelectorAll('[data-dir]').forEach(btn=>{
    const dir=btn.dataset.dir;const down=e=>{e.preventDefault();btn.setPointerCapture?.(e.pointerId);held.add(dir);};
    const up=()=>held.delete(dir);btn.addEventListener('pointerdown',down);btn.addEventListener('pointerup',up);btn.addEventListener('pointercancel',up);btn.addEventListener('lostpointercapture',up);
  });
  $('touchInteract').addEventListener('click',interact);$('attackBtn').addEventListener('click',attack);
  $('eatBtn').addEventListener('click',()=>{if(player.berries<1)return;player.berries--;player.hunger=Math.min(100,player.hunger+30);message('Tu as mangé des baies.');updateUI();});
  $('shelterBtn').addEventListener('click',()=>{if(player.shelter||player.wood<5||player.stone<3)return;player.wood-=5;player.stone-=3;player.shelter=true;shelterRoof.visible=true;shelterBase.visible=true;message('Abri construit !');updateUI();});
  $('campBtn').addEventListener('click',()=>{if(player.fire||player.wood<4||player.stone<2)return;player.wood-=4;player.stone-=2;player.fire=true;message('Feu de camp allumé !');updateUI();});
  updateUI();frame();
})();