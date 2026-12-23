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
  }
  function drawGround(){
    ctx.fillStyle='#8fc477';ctx.fillRect(0,0,W,H);
    // Soft grass patches break up the flat green field.
    for(let i=0;i<28;i++){
      const x=(i*173+37)%W,y=(i*97+53)%H;
      ctx.fillStyle=i%2?'#9dce7e':'#83b96f';ctx.globalAlpha=.38;
      ctx.beginPath();ctx.ellipse(x,y,62,34,(i%5)*.12,0,Math.PI*2);ctx.fill();
    }
    ctx.globalAlpha=1;
    // A winding sandy trail.
    ctx.lineCap='round';ctx.strokeStyle='#c8ad78';ctx.lineWidth=34;
    ctx.beginPath();ctx.moveTo(-25,500);ctx.bezierCurveTo(180,420,220,560,420,445);ctx.bezierCurveTo(610,330,720,470,985,310);ctx.stroke();
    ctx.strokeStyle='#ead9ad';ctx.lineWidth=23;ctx.beginPath();ctx.moveTo(-25,500);ctx.bezierCurveTo(180,420,220,560,420,445);ctx.bezierCurveTo(610,330,720,470,985,310);ctx.stroke();
    // A pond with visible banks.
    ctx.fillStyle='#b9aa79';ctx.beginPath();ctx.ellipse(790,115,128,78,-.18,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#5eafc0';ctx.beginPath();ctx.ellipse(790,108,116,66,-.18,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#a5d9d7';ctx.lineWidth=4;ctx.beginPath();ctx.ellipse(790,108,96,51,-.18,0,Math.PI*2);ctx.stroke();
    // Bright central clearing.
    ctx.fillStyle='#d5e7b8';ctx.beginPath();ctx.ellipse(W/2,H/2,145,98,-.15,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#c1d99f';ctx.lineWidth=4;ctx.setLineDash([8,10]);ctx.beginPath();ctx.ellipse(W/2,H/2,149,102,-.15,0,Math.PI*2);ctx.stroke();ctx.setLineDash([]);
    decor.forEach(d=>{ctx.fillStyle=d.tone>.5?'#e1edb0':'#527f4a';ctx.globalAlpha=.35;ctx.beginPath();ctx.arc(d.x,d.y,d.r+1,0,Math.PI*2);ctx.fill();});
    ctx.globalAlpha=1;
  }
  function drawTree(o){
    ctx.fillStyle='#5e9d59';ctx.beginPath();ctx.ellipse(o.x,o.y+12,22,10,0,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#936a45';ctx.fillRect(o.x-5,o.y-2,10,22);
    ctx.fillStyle='#3d8952';ctx.beginPath();ctx.arc(o.x,o.y-12,22,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#65ad63';ctx.beginPath();ctx.arc(o.x-9,o.y-18,12,0,Math.PI*2);ctx.fill();
    ctx.fillStyle='#8bc879';ctx.beginPath();ctx.arc(o.x+8,o.y-23,7,0,Math.PI*2);ctx.fill();
  }
  function drawResource(o){
    if(o.taken)return;
    if(o.type==='tree')drawTree(o);
    if(o.type==='rock'){ctx.fillStyle='#8c9a91';ctx.beginPath();ctx.ellipse(o.x,o.y+4,17,13,-.2,0,Math.PI*2);ctx.fill();ctx.fillStyle='#b7c1b8';ctx.beginPath();ctx.ellipse(o.x-5,o.y,7,5,-.4,0,Math.PI*2);ctx.fill();}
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