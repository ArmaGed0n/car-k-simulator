(() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const W = 960, H = 600, TILE = 48;
  canvas.width = W; canvas.height = H;
  const ui = id => document.getElementById(id);
  const keys = new Set();
  const state = {x:W/2,y:H/2,health:100,hunger:100,water:100,wood:0,stone:0,berries:0,day:1,minutes:480,hasShelter:false,hasFire:false,lastTick:0,facing:'down',moving:false,walkTime:0};
  const obstacles = [];
  const resources = [];
  const rand = (a,b) => a + Math.random()*(b-a);
  const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
  const safeSpot = (x,y) => Math.hypot(x-W/2,y-H/2)>115;
  // Place useful resources close enough to the spawn for a playable opening.
  for(let i=0;i<34;i++){
    let x,y;
    if(i<10){const a=rand(0,Math.PI*2),r=rand(145,245);x=W/2+Math.cos(a)*r;y=H/2+Math.sin(a)*r;}
    else do{x=rand(35,W-35);y=rand(35,H-35)}while(!safeSpot(x,y));
    resources.push({x,y,type:Math.random()<.58?'tree':'rock',taken:false});
  }
  for(let i=0;i<20;i++){
    let x,y;
    if(i<7){const a=rand(0,Math.PI*2),r=rand(125,215);x=W/2+Math.cos(a)*r;y=H/2+Math.sin(a)*r;}
    else do{x=rand(30,W-30);y=rand(30,H-30)}while(!safeSpot(x,y));
    resources.push({x,y,type:'berry',taken:false});
  }
  const decor=Array.from({length:190},()=>({x:rand(0,W),y:rand(0,H),r:rand(1,3),tone:Math.random()}));
  function say(message){ui('toast').textContent=message;}
  function updateUI(){
    [['health',state.health],['hunger',state.hunger],['water',state.water]].forEach(([name,value])=>{ui(name+'Val').textContent=Math.ceil(value);ui(name+'Bar').style.width=value+'%';});
    ['wood','stone','berries'].forEach(k=>ui(k).textContent=state[k]);
    ui('dayLabel').textContent='Jour '+state.day;
    const h=Math.floor(state.minutes/60)%24,m=Math.floor(state.minutes%60);
    ui('timeLabel').textContent=String(h).padStart(2,'0')+':'+String(m).padStart(2,'0');
    ui('shelterBtn').disabled=state.hasShelter||state.wood<5||state.stone<3;
    ui('campBtn').disabled=state.hasFire||state.wood<4||state.stone<2;
    ui('eatBtn').disabled=state.berries<1||state.hunger>=98;
    const missionTitle=ui('missionTitle'),missionText=ui('missionText');
    if(!state.hasShelter){
      missionTitle.textContent='Construis ton premier abri';
      missionText.textContent='Récolte 5 bois et 3 pierres. Bois près des arbres, pierre près des rochers.';
    }else if(!state.hasFire){
      missionTitle.textContent='Prépare ton feu de camp';
      missionText.textContent='Récolte 4 bois et 2 pierres supplémentaires pour installer un feu.';
    }else{
      missionTitle.textContent='Survis dans la nature';
      missionText.textContent='Garde ta faim et ton hydratation au-dessus de zéro. Le prochain jour approche !';
    }
  }
  function drawGround(){
    // Textured meadow: layered greens, tiny blades and scattered leaf litter.
    const grass=ctx.createLinearGradient(0,0,W,H);
    grass.addColorStop(0,'#91bd70');grass.addColorStop(.48,'#83ad64');grass.addColorStop(1,'#729b5c');
    ctx.fillStyle=grass;ctx.fillRect(0,0,W,H);
    decor.forEach((d,i)=>{
      const r=5+d.r*5;
      ctx.fillStyle=d.tone>.5?'#a4c77c':'#628b54';ctx.globalAlpha=.12+d.tone*.08;
      ctx.beginPath();ctx.ellipse(d.x,d.y,r*1.7,r,(i%7)*.4,0,Math.PI*2);ctx.fill();
      ctx.globalAlpha=.55;ctx.strokeStyle=d.tone>.5?'#c3d995':'#456f49';ctx.lineWidth=1;
      for(let n=0;n<3;n++){const ox=(n-1)*4;ctx.beginPath();ctx.moveTo(d.x+ox,d.y+3);ctx.quadraticCurveTo(d.x+ox-3,d.y-3,d.x+ox+1,d.y-7);ctx.stroke();}
    });
    ctx.globalAlpha=1;
    // Curving dirt trail with uneven edges and small stones.
    ctx.lineCap='round';ctx.strokeStyle='#8c7654';ctx.lineWidth=39;
    ctx.beginPath();ctx.moveTo(-25,500);ctx.bezierCurveTo(180,420,220,560,420,445);ctx.bezierCurveTo(610,330,720,470,985,310);ctx.stroke();
    ctx.strokeStyle='#c9ad7b';ctx.lineWidth=32;ctx.beginPath();ctx.moveTo(-25,500);ctx.bezierCurveTo(180,420,220,560,420,445);ctx.bezierCurveTo(610,330,720,470,985,310);ctx.stroke();
    ctx.strokeStyle='#dfc99d';ctx.lineWidth=2;ctx.setLineDash([3,12]);ctx.beginPath();ctx.moveTo(-25,500);ctx.bezierCurveTo(180,420,220,560,420,445);ctx.bezierCurveTo(610,330,720,470,985,310);ctx.stroke();ctx.setLineDash([]);
    for(let i=0;i<45;i++){const x=(i*83+21)%W,y=(i*47+310)%600;ctx.fillStyle=i%2?'#a48c65':'#e0c99b';ctx.globalAlpha=.42;ctx.beginPath();ctx.ellipse(x,y,2.4,1.3,.5,0,Math.PI*2);ctx.fill();}
    ctx.globalAlpha=1;
    // Pond: layered muddy bank, deep water gradient and reflections.
    ctx.fillStyle='#817b58';ctx.beginPath();ctx.ellipse(790,115,132,82,-.18,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#c2ad7c';ctx.beginPath();ctx.ellipse(790,110,125,76,-.18,0,Math.PI*2);ctx.fill();
    const water=ctx.createRadialGradient(765,85,8,790,110,135);water.addColorStop(0,'#8bd0d0');water.addColorStop(.55,'#4e9eaa');water.addColorStop(1,'#326f83');
    ctx.fillStyle=water;ctx.beginPath();ctx.ellipse(790,108,113,64,-.18,0,Math.PI*2);ctx.fill();
    ctx.save();ctx.beginPath();ctx.ellipse(790,108,110,61,-.18,0,Math.PI*2);ctx.clip();
    for(let i=0;i<17;i++){const x=710+(i*37)%165,y=72+(i*23)%75;ctx.strokeStyle=i%2?'#b9e8dc':'#d0eee0';ctx.globalAlpha=.18+(i%3)*.07;ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(x,y,rand(8,24),rand(1,3),-.18,0,Math.PI*2);ctx.stroke();}
    ctx.restore();ctx.globalAlpha=1;
    // Central clearing, softly blended into the meadow.
    const clearing=ctx.createRadialGradient(W/2,H/2,30,W/2,H/2,160);clearing.addColorStop(0,'#c8dca0');clearing.addColorStop(1,'#a5c47c00');
    ctx.fillStyle=clearing;ctx.beginPath();ctx.ellipse(W/2,H/2,160,112,-.15,0,Math.PI*2);ctx.fill();
  }
  function drawTree(o){
    // Multi-layer canopy with highlights, bark grooves and a soft ground shadow.
    ctx.fillStyle='#385d3b55';ctx.beginPath();ctx.ellipse(o.x+3,o.y+15,27,11,.1,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#765039';ctx.fillRect(o.x-6,o.y-8,12,29);
    ctx.strokeStyle='#b18459';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(o.x-2,o.y+2);ctx.lineTo(o.x-2,o.y+17);ctx.moveTo(o.x+3,o.y);ctx.lineTo(o.x+3,o.y+12);ctx.stroke();
    const canopy=ctx.createRadialGradient(o.x-9,o.y-25,3,o.x,o.y-12,31);canopy.addColorStop(0,'#91c96e');canopy.addColorStop(.55,'#4e9954');canopy.addColorStop(1,'#286744');
    ctx.fillStyle=canopy;ctx.beginPath();ctx.arc(o.x,o.y-13,25,0,Math.PI*2);ctx.fill();
    [[-14,-16,11],[8,-27,12],[15,-8,10],[-5,-4,12]].forEach(([dx,dy,r],i)=>{ctx.fillStyle=['#70b967','#5baa5c','#3d8950','#81c574'][i];ctx.beginPath();ctx.arc(o.x+dx,o.y+dy,r,0,Math.PI*2);ctx.fill();});
    ctx.strokeStyle='#a5d58a';ctx.globalAlpha=.6;ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(o.x-8,o.y-22,7,3.7,5.6);ctx.stroke();ctx.globalAlpha=1;
  }
  function drawResource(o){
    if(o.taken)return;
    if(o.type==='tree')drawTree(o);
    if(o.type==='rock'){
      ctx.fillStyle='#53645d55';ctx.beginPath();ctx.ellipse(o.x+2,o.y+10,20,7,0,0,Math.PI*2);ctx.fill();
      ctx.fillStyle='#687a78';ctx.beginPath();ctx.moveTo(o.x-18,o.y+5);ctx.lineTo(o.x-12,o.y-8);ctx.lineTo(o.x+1,o.y-14);ctx.lineTo(o.x+16,o.y-5);ctx.lineTo(o.x+19,o.y+7);ctx.lineTo(o.x+4,o.y+13);ctx.closePath();ctx.fill();
      ctx.fillStyle='#b8c5bd';ctx.beginPath();ctx.moveTo(o.x-12,o.y-7);ctx.lineTo(o.x+1,o.y-14);ctx.lineTo(o.x+7,o.y-4);ctx.lineTo(o.x-4,o.y+1);ctx.closePath();ctx.fill();
      ctx.strokeStyle='#d5ddd3';ctx.globalAlpha=.65;ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(o.x-10,o.y-6);ctx.lineTo(o.x-3,o.y-10);ctx.stroke();ctx.globalAlpha=1;
    }
    if(o.type==='berry'){ctx.fillStyle='#438b55';ctx.beginPath();ctx.arc(o.x,o.y,11,0,Math.PI*2);ctx.fill();[[ -5,-3],[4,-5],[2,4]].forEach(([dx,dy])=>{ctx.fillStyle='#e65d70';ctx.beginPath();ctx.arc(o.x+dx,o.y+dy,3.5,0,Math.PI*2);ctx.fill();});}
  }
  function drawPlayer(){
    const x=state.x,y=state.y;
    const step=state.moving?Math.sin(state.walkTime*11)*3:0;
    ctx.fillStyle='#587a4b55';ctx.beginPath();ctx.ellipse(x,y+15,13,6,0,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#e8b88b';ctx.lineWidth=5;ctx.lineCap='round';
    ctx.beginPath();ctx.moveTo(x-5,y+14);ctx.lineTo(x-6-step,y+20);ctx.moveTo(x+5,y+14);ctx.lineTo(x+6+step,y+20);ctx.stroke();
    ctx.fillStyle='#4b7892';ctx.beginPath();ctx.roundRect(x-10,y+1,20,18,7);ctx.fill();
    ctx.fillStyle='#e8b88b';ctx.beginPath();ctx.arc(x,y-7,9,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#6b4935';ctx.beginPath();ctx.arc(x,y-11,9,Math.PI,Math.PI*2);ctx.fill();
    ctx.fillStyle='#f4d2a9';
    if(state.facing==='up'){ctx.fillRect(x-2,y-9,4,2);}
    else if(state.facing==='left'){ctx.beginPath();ctx.arc(x-5,y-8,1.3,0,Math.PI*2);ctx.fill();}
    else if(state.facing==='right'){ctx.beginPath();ctx.arc(x+5,y-8,1.3,0,Math.PI*2);ctx.fill();}
    else {ctx.beginPath();ctx.arc(x-3,y-8,1.3,0,Math.PI*2);ctx.arc(x+3,y-8,1.3,0,Math.PI*2);ctx.fill();}
  }
  function draw(){
    drawGround();
    resources.slice().sort((a,b)=>a.y-b.y).forEach(drawResource);
    if(state.hasShelter){ctx.fillStyle='#b77d4e';ctx.beginPath();ctx.moveTo(state.x+65,state.y+25);ctx.lineTo(state.x+95,state.y-20);ctx.lineTo(state.x+125,state.y+25);ctx.closePath();ctx.fill();ctx.fillStyle='#78513b';ctx.fillRect(state.x+87,state.y+5,16,20);}
    if(state.hasFire){ctx.fillStyle='#74756a';ctx.beginPath();ctx.arc(state.x-65,state.y+28,13,0,Math.PI*2);ctx.fill();ctx.fillStyle='#f3a34c';ctx.beginPath();ctx.moveTo(state.x-65,state.y+22);ctx.quadraticCurveTo(state.x-82,state.y+3,state.x-65,state.y-2);ctx.quadraticCurveTo(state.x-48,state.y+5,state.x-65,state.y+22);ctx.fill();}
    drawPlayer();
    const night=state.minutes<360||state.minutes>1120;
    if(night){ctx.fillStyle='#243a5a55';ctx.fillRect(0,0,W,H);}
    const near=resources.find(o=>!o.taken&&distance(o,state)<48);
    if(near){ctx.fillStyle='#fff';ctx.font='bold 14px Nunito';ctx.textAlign='center';ctx.fillText('E · '+(near.type==='tree'?'Récolter du bois':near.type==='rock'?'Ramasser la pierre':'Cueillir des baies'),state.x,state.y-34);}
  }
  function interact(){
    // Drink directly from the pond when standing on its muddy bank.
    const pondDistance=Math.hypot((state.x-790)/1.08,state.y-108);
    if(pondDistance<128 && state.water<100){
      state.water=Math.min(100,state.water+42);
      say('Tu as bu de l’eau fraîche. Hydratation restaurée ! 💧');
      updateUI();return;
    }
    const item=resources.find(o=>!o.taken&&distance(o,state)<49);
    if(!item){say('Rien à récolter ici. Approche-toi d’un arbre, rocher ou buisson !');return;}
    item.taken=true;
    if(item.type==='tree'){state.wood+=2;say('Bien joué ! +2 bois 🪵');}
    if(item.type==='rock'){state.stone+=2;say('Tu as trouvé +2 pierres 🪨');}
    if(item.type==='berry'){state.berries+=2;say('Miam ! +2 baies 🍓');}
    updateUI();
  }
  function move(dx,dy){
    const speed=3.8;
    const nx=Math.max(18,Math.min(W-18,state.x+dx*speed));
    const ny=Math.max(18,Math.min(H-18,state.y+dy*speed));
    state.x=nx;state.y=ny;
  }
  function tick(now){
    if(!state.lastTick)state.lastTick=now;
    const dt=Math.min((now-state.lastTick)/1000,.1);state.lastTick=now;
    state.minutes+=dt*2.2;
    if(state.minutes>=1440){state.minutes-=1440;state.day++;say('Un nouveau jour commence !');}
    state.hunger=Math.max(0,state.hunger-dt*.24);
    state.water=Math.max(0,state.water-dt*.32);
    if(state.hunger===0||state.water===0)state.health=Math.max(0,state.health-dt*.8);
    if(state.health===0){say('Tu es épuisé. Recharge la page pour recommencer.');}
    let dx=0,dy=0;
    if(keys.has('z')||keys.has('w')||keys.has('arrowup'))dy--;
    if(keys.has('s')||keys.has('arrowdown'))dy++;
    if(keys.has('q')||keys.has('a')||keys.has('arrowleft'))dx--;
    if(keys.has('d')||keys.has('arrowright'))dx++;
    if(dx&&dy){dx*=.707;dy*=.707;}
    state.moving=!!(dx||dy);
    if(state.moving){state.walkTime+=dt;if(Math.abs(dx)>Math.abs(dy))state.facing=dx<0?'left':'right';else state.facing=dy<0?'up':'down';}
    if(state.health>0)move(dx,dy);
    draw();updateUI();requestAnimationFrame(tick);
  }
  window.addEventListener('keydown',e=>{const k=e.key.toLowerCase();if([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(k))e.preventDefault();keys.add(k);if(k==='e')interact();});
  window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
  document.querySelectorAll('[data-dir]').forEach(btn=>{
    const map={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]};
    const start=e=>{e.preventDefault();btn.setPointerCapture?.(e.pointerId);const [dx,dy]=map[btn.dataset.dir];keys.add(dx===0?(dy<0?'z':'s'):(dx<0?'q':'d'));};
    const stop=()=>{const [dx,dy]=map[btn.dataset.dir];keys.delete(dx===0?(dy<0?'z':'s'):(dx<0?'q':'d'));};
    btn.addEventListener('pointerdown',start);btn.addEventListener('pointerup',stop);btn.addEventListener('pointerleave',stop);btn.addEventListener('pointercancel',stop);
  });
  ui('touchInteract').addEventListener('click',interact);
  ui('eatBtn').addEventListener('click',()=>{if(state.berries<1)return;state.berries--;state.hunger=Math.min(100,state.hunger+28);say('Tu as mangé des baies. Ça fait du bien !');updateUI();});
  ui('shelterBtn').addEventListener('click',()=>{if(state.hasShelter||state.wood<5||state.stone<3)return;state.wood-=5;state.stone-=3;state.hasShelter=true;say('Ton abri est prêt ! Beau travail 🏕️');updateUI();});
  ui('campBtn').addEventListener('click',()=>{if(state.hasFire||state.wood<4||state.stone<2)return;state.wood-=4;state.stone-=2;state.hasFire=true;say('Feu de camp installé ! 🔥');updateUI();});
  updateUI();requestAnimationFrame(tick);
})();