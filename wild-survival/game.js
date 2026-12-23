(() => {
  const canvas=document.getElementById('game'),ctx=canvas.getContext('2d');
  const W=960,H=600,MAP_W=3200,MAP_H=2400;
  canvas.width=W;canvas.height=H;
  const $=id=>document.getElementById(id),keys=new Set();
  const rand=(a,b)=>a+Math.random()*(b-a);
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const state={x:1500,y:1200,hp:100,hunger:100,water:100,wood:0,stone:0,berries:0,metal:0,day:1,minutes:480,shelter:false,fire:false,last:0,facing:'down',moving:false,walk:0,attack:0,hitFlash:0};
  const camera={x:state.x-W/2,y:state.y-H/2};
  const resources=[],zombies=[],decor=[];
  let seed=87341;
  function random(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;}
  function seeded(a,b){return a+random()*(b-a);}
  function say(t){$('toast').textContent=t;}
  function addResource(type,x,y){resources.push({type,x,y,taken:false,phase:random()*6});}
  // Procedural open world: forest, road, abandoned roadside stop and a lake.
  for(let i=0;i<210;i++){
    const x=seeded(80,MAP_W-80),y=seeded(80,MAP_H-80);
    if(Math.hypot(x-1500,y-1200)<210)continue;
    addResource(random()<.63?'tree':'rock',x,y);
  }
  for(let i=0;i<72;i++)addResource('berry',seeded(100,MAP_W-100),seeded(100,MAP_H-100));
  for(let i=0;i<18;i++)addResource('crate',seeded(220,MAP_W-220),seeded(220,MAP_H-220));
  for(let i=0;i<520;i++)decor.push({x:seeded(0,MAP_W),y:seeded(0,MAP_H),r:seeded(1,4),kind:random(),rot:seeded(0,6.28)});
  for(let i=0;i<13;i++)zombies.push({x:seeded(300,MAP_W-300),y:seeded(300,MAP_H-300),hp:2,phase:seeded(0,6),speed:seeded(14,24),alert:false});
  const lake={x:2320,y:690,rx:205,ry:118};
  function onRoad(x,y){const roadY=1370+Math.sin(x/370)*115;return Math.abs(y-roadY)<47;}
  function updateUI(){
    [['health',state.hp],['hunger',state.hunger],['water',state.water]].forEach(([n,v])=>{if($(n+'Val'))$(n+'Val').textContent=Math.ceil(v);if($(n+'Bar'))$(n+'Bar').style.width=Math.max(0,v)+'%';});
    ['wood','stone','berries'].forEach(k=>$(k).textContent=state[k]);
    $('dayLabel').textContent='Jour '+state.day;
    const hh=Math.floor(state.minutes/60)%24,mm=Math.floor(state.minutes%60);
    $('timeLabel').textContent=String(hh).padStart(2,'0')+':'+String(mm).padStart(2,'0');
    $('shelterBtn').disabled=state.shelter||state.wood<5||state.stone<3;
    $('campBtn').disabled=state.fire||state.wood<4||state.stone<2;
    $('eatBtn').disabled=state.berries<1||state.hunger>95;
    $('missionTitle').textContent=!state.shelter?'Construis un abri':!state.fire?'Installe un feu de camp':'Explore et reste en vie';
    $('missionText').textContent=!state.shelter?'Trouve 5 bois et 3 pierres dans la forêt.':!state.fire?'Récupère 4 bois et 2 pierres supplémentaires.':'Fouille les caisses, bois au lac et évite les rôdeurs.';
  }
  function pathRoad(){
    const left=Math.max(-100,camera.x-100),right=Math.min(MAP_W+100,camera.x+W+100);
    ctx.lineCap='round';ctx.strokeStyle='#514a3c';ctx.lineWidth=106;ctx.beginPath();
    for(let x=left;x<=right;x+=18){const sx=x-camera.x,sy=1370+Math.sin(x/370)*115-camera.y;if(x===left)ctx.moveTo(sx,sy);else ctx.lineTo(sx,sy);}ctx.stroke();
    ctx.strokeStyle='#9b896b';ctx.lineWidth=91;ctx.beginPath();
    for(let x=left;x<=right;x+=18){const sx=x-camera.x,sy=1370+Math.sin(x/370)*115-camera.y;if(x===left)ctx.moveTo(sx,sy);else ctx.lineTo(sx,sy);}ctx.stroke();
    ctx.strokeStyle='#c2ad87';ctx.globalAlpha=.6;ctx.lineWidth=2;ctx.setLineDash([12,24]);ctx.beginPath();
    for(let x=left;x<=right;x+=18){const sx=x-camera.x,sy=1370+Math.sin(x/370)*115-camera.y;if(x===left)ctx.moveTo(sx,sy);else ctx.lineTo(sx,sy);}ctx.stroke();ctx.setLineDash([]);ctx.globalAlpha=1;
  }
  function drawGround(){
    const g=ctx.createLinearGradient(0,0,W,H);g.addColorStop(0,'#667b4c');g.addColorStop(.45,'#718552');g.addColorStop(1,'#536b45');
    ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
    decor.forEach((d,i)=>{
      const sx=d.x-camera.x,sy=d.y-camera.y;if(sx<-12||sy<-12||sx>W+12||sy>H+12)return;
      ctx.save();ctx.translate(sx,sy);ctx.rotate(d.rot);
      ctx.fillStyle=d.kind>.52?'#344d32':'#a0a16c';ctx.globalAlpha=.12+d.kind*.13;
      ctx.beginPath();ctx.ellipse(0,0,d.r*3,d.r*1.5,0,0,Math.PI*2);ctx.fill();
      if(d.kind<.35){ctx.strokeStyle='#c0b27a';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(-2,2);ctx.lineTo(1,-3);ctx.moveTo(2,2);ctx.lineTo(4,-2);ctx.stroke();}
      ctx.restore();
    });ctx.globalAlpha=1;
    pathRoad();
    // Lake and muddy shoreline.
    const lx=lake.x-camera.x,ly=lake.y-camera.y;
    ctx.fillStyle='#625d43';ctx.beginPath();ctx.ellipse(lx,ly,lake.rx+18,lake.ry+15,-.2,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#9a8b63';ctx.beginPath();ctx.ellipse(lx,ly,lake.rx+9,lake.ry+7,-.2,0,Math.PI*2);ctx.fill();
    const water=ctx.createRadialGradient(lx-55,ly-42,8,lx,ly,240);water.addColorStop(0,'#91b6aa');water.addColorStop(.55,'#477f83');water.addColorStop(1,'#28545e');
    ctx.fillStyle=water;ctx.beginPath();ctx.ellipse(lx,ly,lake.rx,lake.ry,-.2,0,Math.PI*2);ctx.fill();
    ctx.save();ctx.beginPath();ctx.ellipse(lx,ly,lake.rx-5,lake.ry-4,-.2,0,Math.PI*2);ctx.clip();
    for(let i=0;i<34;i++){const x=lx-175+(i*61)%350,y=ly-85+(i*37)%170;ctx.strokeStyle=i%2?'#c4d6c3':'#dce4cb';ctx.globalAlpha=.16;ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(x,y,10+(i%6)*5,1.5,-.2,0,Math.PI*2);ctx.stroke();}
    ctx.restore();ctx.globalAlpha=1;
    // Small abandoned concrete pad beside the road.
    const bx=1810-camera.x,by=1450-camera.y;
    ctx.fillStyle='#4b4b42';ctx.fillRect(bx-82,by-45,164,92);ctx.fillStyle='#8c8a78';ctx.fillRect(bx-77,by-40,154,82);
    ctx.fillStyle='#6b6c60';ctx.fillRect(bx-61,by-28,55,43);ctx.fillStyle='#b0a58a';ctx.fillRect(bx+8,by-28,48,43);
    ctx.fillStyle='#393d38';ctx.fillRect(bx-57,by-24,47,35);ctx.fillRect(bx+12,by-24,40,35);
    ctx.strokeStyle='#c7b99b';ctx.lineWidth=3;ctx.strokeRect(bx-77,by-40,154,82);
  }
  function drawTree(o){
    const x=o.x-camera.x,y=o.y-camera.y;
    ctx.fillStyle='#17251b66';ctx.beginPath();ctx.ellipse(x+7,y+16,31,13,.1,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#604632';ctx.fillRect(x-7,y-9,14,32);
    ctx.strokeStyle='#a27b53';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x-3,y+1);ctx.lineTo(x-3,y+18);ctx.moveTo(x+3,y-1);ctx.lineTo(x+3,y+14);ctx.stroke();
    const canopy=ctx.createRadialGradient(x-12,y-27,3,x,y-11,39);canopy.addColorStop(0,'#9ab46a');canopy.addColorStop(.4,'#567849');canopy.addColorStop(1,'#263f2b');
    ctx.fillStyle=canopy;ctx.beginPath();ctx.arc(x,y-14,31,0,Math.PI*2);ctx.fill();
    [[-17,-17,14],[7,-31,15],[20,-9,13],[-4,-3,15]].forEach(([dx,dy,r],i)=>{ctx.fillStyle=['#718e51','#68834b','#46683e','#849b5c'][i];ctx.beginPath();ctx.arc(x+dx,y+dy,r,0,Math.PI*2);ctx.fill();});
    ctx.globalAlpha=.45;ctx.fillStyle='#b7c58a';ctx.beginPath();ctx.arc(x-12,y-25,7,0,Math.PI*2);ctx.fill();ctx.globalAlpha=1;
  }
  function drawResource(o){
    if(o.taken)return;const x=o.x-camera.x,y=o.y-camera.y;
    if(x<-60||y<-60||x>W+60||y>H+60)return;
    if(o.type==='tree'){drawTree(o);return;}
    if(o.type==='rock'){
      ctx.fillStyle='#222e2b66';ctx.beginPath();ctx.ellipse(x+2,y+9,22,8,0,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#68716b';ctx.beginPath();ctx.moveTo(x-19,y+6);ctx.lineTo(x-14,y-10);ctx.lineTo(x+1,y-17);ctx.lineTo(x+17,y-8);ctx.lineTo(x+20,y+7);ctx.lineTo(x+3,y+14);ctx.closePath();ctx.fill();
      ctx.fillStyle='#aeb8a9';ctx.beginPath();ctx.moveTo(x-14,y-9);ctx.lineTo(x+1,y-17);ctx.lineTo(x+8,y-5);ctx.lineTo(x-5,y+1);ctx.closePath();ctx.fill();return;
    }
    if(o.type==='berry'){
      ctx.fillStyle='#304d31';ctx.beginPath();ctx.arc(x,y+1,13,0,Math.PI*2);ctx.fill();
      [[-6,-3],[4,-6],[6,4],[-3,6]].forEach(([dx,dy],i)=>{ctx.fillStyle=i%2?'#a84449':'#d65d5e';ctx.beginPath();ctx.arc(x+dx,y+dy,4,0,Math.PI*2);ctx.fill();});return;
    }
    if(o.type==='crate'){
      ctx.fillStyle='#292d29aa';ctx.fillRect(x-14,y-11,30,25);ctx.fillStyle='#80603e';ctx.fillRect(x-16,y-14,30,25);
      ctx.strokeStyle='#c39a62';ctx.lineWidth=3;ctx.strokeRect(x-13,y-11,24,19);ctx.beginPath();ctx.moveTo(x-13,y-2);ctx.lineTo(x+11,y-2);ctx.moveTo(x-1,y-11);ctx.lineTo(x-1,y+8);ctx.stroke();
    }
  }
  function drawPlayer(){
    const x=state.x-camera.x,y=state.y-camera.y,step=state.moving?Math.sin(state.walk*12)*3:0;
    ctx.fillStyle='#10181177';ctx.beginPath();ctx.ellipse(x+2,y+16,16,7,0,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#b78d69';ctx.lineWidth=6;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x-6,y+9);ctx.lineTo(x-7-step,y+20);ctx.moveTo(x+6,y+9);ctx.lineTo(x+7+step,y+20);ctx.stroke();
    ctx.fillStyle='#394b4b';ctx.beginPath();ctx.roundRect(x-12,y-5,24,24,7);ctx.fill();
    ctx.fillStyle='#71806b';ctx.fillRect(x-9,y-2,18,8);ctx.fillStyle='#ad886b';ctx.beginPath();ctx.arc(x,y-12,9,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#42372e';ctx.beginPath();ctx.arc(x,y-16,9,Math.PI,Math.PI*2);ctx.fill();
    ctx.fillStyle='#242621';if(state.facing!=='up'){const ex=state.facing==='left'?-4:state.facing==='right'?4:-3;ctx.fillRect(x+ex,y-13,2,2);if(state.facing==='down'){ctx.fillRect(x+3,y-13,2,2);}}
    if(state.attack>0){ctx.strokeStyle='#e7d8b7';ctx.lineWidth=4;ctx.beginPath();ctx.arc(x,y,34,-1.2,1.2);ctx.stroke();}
  }
  function drawZombie(z){
    const x=z.x-camera.x,y=z.y-camera.y;if(x<-35||y<-35||x>W+35||y>H+35)return;
    ctx.fillStyle='#141b1766';ctx.beginPath();ctx.ellipse(x,y+13,14,6,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#526653';ctx.beginPath();ctx.roundRect(x-10,y-4,20,20,6);ctx.fill();
    ctx.fillStyle='#87977c';ctx.beginPath();ctx.arc(x,y-10,8,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#4a342e';ctx.fillRect(x-4,y-12,2,2);ctx.fillRect(x+3,y-12,2,2);
    if(z.hp<2){ctx.strokeStyle='#d2c2a1';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x-9,y-18);ctx.lineTo(x+9,y-18);ctx.stroke();}
  }
  function drawWorld(){
    drawGround();
    resources.slice().sort((a,b)=>a.y-b.y).forEach(drawResource);
    zombies.forEach(drawZombie);
    if(state.shelter){
      const x=1500-camera.x+70,y=1200-camera.y+25;
      ctx.fillStyle='#493a2e';ctx.beginPath();ctx.moveTo(x-44,y+25);ctx.lineTo(x,y-30);ctx.lineTo(x+48,y+25);ctx.closePath();ctx.fill();
      ctx.fillStyle='#98734e';ctx.fillRect(x-35,y+18,70,12);ctx.fillStyle='#332c25';ctx.fillRect(x-10,y+3,20,27);
    }
    if(state.fire){const x=1500-camera.x-70,y=1200-camera.y+30;ctx.fillStyle='#4c4a40';ctx.beginPath();ctx.arc(x,y,14,0,Math.PI*2);ctx.fill();ctx.fillStyle='#f0a34d';ctx.beginPath();ctx.moveTo(x,y+8);ctx.quadraticCurveTo(x-17,y-10,x,y-24);ctx.quadraticCurveTo(x+17,y-8,x,y+8);ctx.fill();}
    drawPlayer();
    const near=resources.find(o=>!o.taken&&dist(o,state)<53);
    const nearLake=Math.hypot((state.x-lake.x)/1.08,state.y-lake.y)<lake.ry+24;
    if(near||nearLake){ctx.fillStyle='#fff';ctx.font='bold 14px Nunito';ctx.textAlign='center';ctx.shadowColor='#17251b';ctx.shadowBlur=4;ctx.fillText(near?({tree:'RÉCOLTER · BOIS',rock:'RAMASSER · PIERRE',berry:'CUEILLIR · BAIES',crate:'FOUILLER · CAISSE'}[near.type]):'BOIRE · E',W/2,H/2-48);ctx.shadowBlur=0;}
    const night=state.minutes<360||state.minutes>1120;
    if(night){const shade=ctx.createLinearGradient(0,0,0,H);shade.addColorStop(0,'#101d3970');shade.addColorStop(1,'#15243842');ctx.fillStyle=shade;ctx.fillRect(0,0,W,H);}
    if(state.hitFlash>0){ctx.fillStyle='#a53b3155';ctx.fillRect(0,0,W,H);}
  }
  function interact(){
    const pond=Math.hypot((state.x-lake.x)/1.08,state.y-lake.y);
    if(pond<lake.ry+30&&state.water<100){state.water=Math.min(100,state.water+48);say('Tu as bu au bord du lac. Hydratation restaurée.');updateUI();return;}
    const o=resources.find(r=>!r.taken&&dist(r,state)<54);
    if(!o){say('Rien à récupérer ici. Explore les environs.');return;}
    o.taken=true;
    if(o.type==='tree'){state.wood+=2;say('+2 bois récupérés.');}
    if(o.type==='rock'){state.stone+=2;say('+2 pierres récupérées.');}
    if(o.type==='berry'){state.berries+=2;say('+2 baies cueillies.');}
    if(o.type==='crate'){state.wood+=Math.floor(rand(1,4));state.stone+=Math.floor(rand(0,3));state.metal+=1;say('Caisse fouillée : matériaux récupérés !');}
    updateUI();
  }
  function attack(){
    if(state.attack>0)return;state.attack=.24;
    const target=zombies.find(z=>z.hp>0&&dist(z,state)<62);
    if(target){target.hp--;say(target.hp===0?'Rôdeur neutralisé.':'Tu as repoussé le rôdeur !');}
    else say('Aucun rôdeur à portée.');
  }
  function move(dx,dy,dt){
    const speed=190, nx=Math.max(25,Math.min(MAP_W-25,state.x+dx*speed*dt)),ny=Math.max(25,Math.min(MAP_H-25,state.y+dy*speed*dt));
    // The lake is impassable; keep the player on its shoreline.
    const ellipse=Math.pow((nx-lake.x)/(lake.rx+14),2)+Math.pow((ny-lake.y)/(lake.ry+14),2);
    const blocked=resources.some(o=>!o.taken&&(o.type==='tree'||o.type==='rock')&&Math.hypot(nx-o.x,ny-o.y)<(o.type==='tree'?34:27));
    if(ellipse>1&&!blocked){state.x=nx;state.y=ny;}
  }
  function tick(now){
    if(!state.last)state.last=now;const dt=Math.min((now-state.last)/1000,.05);state.last=now;
    state.minutes+=dt*2.1;if(state.minutes>=1440){state.minutes-=1440;state.day++;say('Le jour se lève.');}
    state.hunger=Math.max(0,state.hunger-dt*.17);state.water=Math.max(0,state.water-dt*.23);
    if(state.hunger===0||state.water===0)state.hp=Math.max(0,state.hp-dt*1.1);
    state.attack=Math.max(0,state.attack-dt);state.hitFlash=Math.max(0,state.hitFlash-dt);
    let dx=0,dy=0;if(keys.has('z')||keys.has('w')||keys.has('arrowup'))dy--;if(keys.has('s')||keys.has('arrowdown'))dy++;if(keys.has('q')||keys.has('a')||keys.has('arrowleft'))dx--;if(keys.has('d')||keys.has('arrowright'))dx++;
    if(dx&&dy){dx*=.707;dy*=.707;}state.moving=!!(dx||dy);
    if(state.moving){state.walk+=dt;if(Math.abs(dx)>Math.abs(dy))state.facing=dx<0?'left':'right';else state.facing=dy<0?'up':'down';}
    if(state.hp>0)move(dx,dy,dt);
    zombies.forEach(z=>{
      if(z.hp<=0)return;const d=dist(z,state);
      if(d<260){z.alert=true;const vx=(state.x-z.x)/(d||1),vy=(state.y-z.y)/(d||1);if(d>27){z.x+=vx*z.speed*dt;z.y+=vy*z.speed*dt;}else if(Math.random()<dt*.8){state.hp=Math.max(0,state.hp-4);state.hitFlash=.12;say('Un rôdeur t’a touché ! Éloigne-toi ou repousse-le.');}}
      else {z.phase+=dt;z.x+=Math.cos(z.phase)*z.speed*.18*dt;z.y+=Math.sin(z.phase*.8)*z.speed*.18*dt;}
    });
    camera.x=Math.max(0,Math.min(MAP_W-W,state.x-W/2));camera.y=Math.max(0,Math.min(MAP_H-H,state.y-H/2));
    drawWorld();updateUI();requestAnimationFrame(tick);
  }
  window.addEventListener('keydown',e=>{const k=e.key.toLowerCase();if([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(k))e.preventDefault();keys.add(k);if(k==='e')interact();if(k===' ')attack();});
  window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
  const dirs={up:[0,-1,'z'],down:[0,1,'s'],left:[-1,0,'q'],right:[1,0,'d']};
  document.querySelectorAll('[data-dir]').forEach(btn=>{
    const start=e=>{e.preventDefault();btn.setPointerCapture?.(e.pointerId);keys.add(dirs[btn.dataset.dir][2]);};
    const stop=()=>keys.delete(dirs[btn.dataset.dir][2]);
    btn.addEventListener('pointerdown',start);btn.addEventListener('pointerup',stop);btn.addEventListener('pointerleave',stop);btn.addEventListener('pointercancel',stop);
  });
  $('touchInteract').addEventListener('click',interact);
  const attackBtn=$('attackBtn');if(attackBtn)attackBtn.addEventListener('click',attack);
  $('eatBtn').addEventListener('click',()=>{if(state.berries<1)return;state.berries--;state.hunger=Math.min(100,state.hunger+30);say('Tu as mangé des baies.');updateUI();});
  $('shelterBtn').addEventListener('click',()=>{if(state.shelter||state.wood<5||state.stone<3)return;state.wood-=5;state.stone-=3;state.shelter=true;say('Abri construit près de ton camp de départ.');updateUI();});
  $('campBtn').addEventListener('click',()=>{if(state.fire||state.wood<4||state.stone<2)return;state.wood-=4;state.stone-=2;state.fire=true;say('Feu de camp installé.');updateUI();});
  updateUI();requestAnimationFrame(tick);
})();