const http=require('http'),fs=require('fs'),path=require('path'),{WebSocketServer}=require('ws');
const ROOT=path.join(__dirname,'public');
const MIME={'.html':'text/html; charset=utf-8','.js':'text/javascript','.jpg':'image/jpeg','.png':'image/png','.fbx':'application/octet-stream','.glb':'model/gltf-binary'};
const server=http.createServer((q,r)=>{let u=decodeURIComponent(q.url.split('?')[0]);if(u==='/')u='/index.html';const f=path.join(ROOT,path.normalize(u));
 if(!f.startsWith(ROOT+path.sep))return r.writeHead(403).end();
 fs.readFile(f,(e,d)=>{if(e)return r.writeHead(404).end();
  r.setHeader('Content-Type',MIME[path.extname(f)]||'application/octet-stream');if(!/\.(html|js)$/.test(f))r.setHeader('Cache-Control','public,max-age=86400');r.end(d)})});

// ===== Карта «Порт-17» (80x80, вращательная симметрия). [x, z, ширина, глубина, высота]
// Север (z<0) — спавн CT, юг (z>0) — спавн T. Точка A на западе, точка B на востоке.
const half=[[0,0,8,3,4],[-9,7,1,8,4],[-14,-6,6,1,4],[-28,-12,8,1,4],[-32,12,6,1,4],[-28,0,3,3,2.4],[-24,4,2,2,1.2],[-33,-4,2,4,2.4],
 [-22,-16,1,10,4],[-20,16,1,8,4],[-4,12,2,2,1.2],[5,10,2,2,2.4],[-36,-30,4,4,2.4],[-36,30,4,4,2.4],[-34,-26,2,2,1.2],[-18,-26,6,1,4],[-18,26,6,1,4],
 [-12,-30,1,14,4],[0,-22,6,1.5,1.2],[-6,-16,2,2,2.4]];
const BOXES=[[0,-40.5,82,1,5],[0,40.5,82,1,5],[-40.5,0,1,82,5],[40.5,0,1,82,5]];
for(const[x,z,w,d,h]of half){BOXES.push([x,z,w,d,h]);if(x||z)BOXES.push([-x,-z,w,d,h])}
const SPAWN=[[-8,8,-35,-31],[-8,8,31,35]]; // team0=CT север, team1=T юг
const blocked=(x,z,y=0,r=.4)=>BOXES.some(([bx,bz,w,d,h])=>h>y+.05&&Math.abs(x-bx)<w/2+r&&Math.abs(z-bz)<d/2+r);
const free=(x,z)=>Math.abs(x)<39.4&&Math.abs(z)<39.4&&!blocked(x,z);
const see=(a,b)=>{for(let i=1;i<48;i++){const x=a.x+(b.x-a.x)*i/48,z=a.z+(b.z-a.z)*i/48;if(BOXES.some(([bx,bz,w,d,h])=>h>1.2&&Math.abs(x-bx)<w/2&&Math.abs(z-bz)<d/2))return false}return true};
// сетка 1x1 для поиска пути ботов
const N=80,cell=v=>Math.min(N-1,Math.max(0,Math.floor(v+40))),OK=new Uint8Array(N*N);
for(let i=0;i<N;i++)for(let j=0;j<N;j++)OK[j*N+i]=free(i-39.5,j-39.5)?1:0;
function flow(tx,tz){const d=new Int16Array(N*N).fill(-1),q=[cell(tz)*N+cell(tx)];d[q[0]]=0;
 for(let h=0;h<q.length;h++){const c=q[h],x=c%N,z=(c/N)|0;for(const[dx,dz]of[[1,0],[-1,0],[0,1],[0,-1]]){const nx=x+dx,nz=z+dz;if(nx<0||nz<0||nx>=N||nz>=N)continue;const n=nz*N+nx;if(d[n]<0&&OK[n]){d[n]=d[c]+1;q.push(n)}}}return d}
function nextStep(d,x,z){const cx=cell(x),cz=cell(z);let best=d[cz*N+cx],bx=cx,bz=cz;
 if(best<0)return null;for(const[dx,dz]of[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const nx=cx+dx,nz=cz+dz;if(nx<0||nz<0||nx>=N||nz>=N)continue;const v=d[nz*N+nx];
  if(v>=0&&v<best&&(!dx||!dz||(OK[cz*N+nx]&&OK[nz*N+cx]))){best=v;bx=nx;bz=nz}}return[bx-39.5,bz-39.5]}

// Оружие: 0 AK-47, 1 AWM, 2 Desert Eagle, 3 нож. cool — перезарядка между выстрелами (с)
const WS=[{dmg:30,head:100,cool:.1},{dmg:100,head:100,cool:1.45},{dmg:50,head:100,cool:.27},{dmg:35,stab:65,back:100,cool:.5}];
const BOTW=[0,0,0,1,2],BOTD=[20,90,40],BOTC=[[.18,.25],[1.9,1.0],[.4,.35]];
const DIFF={easy:{acc:.25,react:.8,spd:3.96},normal:{acc:.42,react:.45,spd:4.84},hard:{acc:.65,react:.2,spd:5.5}};
const rooms=new Map();let seq=1;
const send=(ws,m)=>ws.readyState===1&&ws.send(JSON.stringify(m));
const CAP=5; // мест на каждую сторону (в режиме «все против всех» — 2×CAP игроков)
const rid=()=>{for(let i=0;i<300;i++){const n=1000+Math.random()*9000|0;if(!rooms.has(n))return n}return 0}; // короткий ID комнаты из 4 цифр
const humans=r=>[...r.clients.values()];
const teamN=(r,t)=>[...r.all.values()].filter(a=>a.team===t).length;
const hostName=r=>{const h=humans(r).find(a=>a.id===r.host);return h?h.name:''};
const list=()=>[...rooms.values()].filter(r=>!r.solo).map(r=>({id:r.id,name:r.name,mode:r.mode,locked:!!r.pass,state:r.state,host:hostName(r),n:r.clients.size,t0:teamN(r,0),t1:teamN(r,1)}));
// на какую сторону посадить нового игрока (-1 — мест нет). Сторона с меньшим числом игроков, ничья — спецназ.
function pickTeam(room){const c=[teamN(room,0),teamN(room,1)];
 if(room.mode==='dm')return !room.solo&&room.clients.size>=2*CAP?-1:(c[0]<=c[1]?0:1);
 const ok=[0,1].filter(t=>room.solo||c[t]<CAP);if(!ok.length)return -1;return ok.reduce((a,b)=>c[b]<c[a]?b:a)}
const joinMsg=(room,a)=>({t:'joined',id:a.id,x:a.x,z:a.z,yaw:a.yaw,team:a.team,mode:room.mode,lim:room.lim,boxes:BOXES,room:room.name,rid:room.id,state:room.state});
const sendLobby=room=>{const m=JSON.stringify({t:'lobby',id:room.id,name:room.name,mode:room.mode,locked:!!room.pass,state:room.state,host:room.host,cap:CAP,players:humans(room).map(a=>({id:a.id,name:a.name,team:a.team}))});
 for(const ws of room.clients.keys())ws.readyState===1&&ws.send(m)};
function spawn(room,a){for(let i=0;i<60;i++){let x,z;if(room.mode==='tdm'){const[x0,x1,z0,z1]=SPAWN[a.team];x=x0+Math.random()*(x1-x0);z=z0+Math.random()*(z1-z0)}else{x=Math.random()*76-38;z=Math.random()*76-38}
 if(free(x,z)&&![...room.all.values()].some(o=>o!==a&&o.hp>0&&Math.hypot(o.x-x,o.z-z)<3)){a.x=x;a.z=z;break}}
 a.yaw=a.team===0?0:Math.PI;a.hp=100;a.y=0;a.cr=0;a.f=a.r=0;a.fl=null}
const actor=(room,name,bot,team)=>{const a={id:seq++,name,bot,team,x:0,z:0,y:0,yaw:0,f:0,r:0,sp:1,cr:0,hp:100,k:0,d:0,dk:0,sh:0,cool:1,rt:0,sx:0,st:0,rp:0,w:bot?BOTW[Math.random()*BOTW.length|0]:0,nextShot:0,tok:0,mk:1};spawn(room,a);return a};
function damage(room,from,to,dmg,head){if(room.state!=='playing'||room.over||!to||to.hp<=0||from.hp<=0||from===to)return;if(room.mode==='tdm'&&from.team===to.team)return;
 to.hp-=dmg;for(const[ws,a]of room.clients)if(a===to)send(ws,{t:'hurt',from:from.id});if(to.hp>0)return;
 to.hp=0;to.d++;{const l=Math.hypot(to.x-from.x,to.z-from.z)||1;to.kx=+((to.x-from.x)/l).toFixed(2);to.kz=+((to.z-from.z)/l).toFixed(2);to.hs=head?1:0}from.k++;to.f=to.r=0;const front=(from.x-to.x)*Math.sin(to.yaw)+(from.z-to.z)*Math.cos(to.yaw)>0;
 to.dk=head?(to.cr&&front?4:(front?2:3)):(front?0:1);
 if(room.mode==='tdm')room.sc[from.team]++;
 for(const ws of room.clients.keys())send(ws,{t:'kill',a:from.name,v:to.name,head:!!head,ta:from.team,tv:to.team});
 const win=room.mode==='tdm'?(room.sc[from.team]>=room.lim?from.team:-1):(from.k>=room.lim?from.id:-1);
 if(win>=0){room.over={win:room.mode==='tdm'?(win?'Команда T':'Команда CT'):from.name};setTimeout(()=>room.solo?reset(room):toLobby(room),8000);return}
 setTimeout(()=>{if(room.over||room.state!=='playing'||!rooms.has(room.id))return;spawn(room,to);for(const[ws,a]of room.clients)if(a===to)send(ws,{t:'spawn',x:to.x,z:to.z,yaw:to.yaw})},3000)}
function reset(room){if(!rooms.has(room.id))return;room.over=null;room.sc=[0,0];for(const a of room.all.values()){a.k=a.d=0;spawn(room,a)}
 for(const[ws,a]of room.clients)send(ws,{t:'spawn',x:a.x,z:a.z,yaw:a.yaw})}
// GO от создателя: все возрождаются, каждому уходит «joined» со state:'playing' (клиент входит в игру)
function start(room){if(!rooms.has(room.id))return;room.state='playing';room.over=null;room.sc=[0,0];for(const a of room.all.values()){a.k=a.d=0;a.dk=0;spawn(room,a)}for(const[ws,a]of room.clients)send(ws,joinMsg(room,a))}
// после матча (кроме тренировки с ботами) все возвращаются в лобби: можно сменить сторону и нажать GO снова
function toLobby(room){if(!rooms.has(room.id))return;room.state='lobby';room.over=null;room.sc=[0,0];for(const a of room.all.values()){a.k=a.d=0;a.hp=100}sendLobby(room)}


new WebSocketServer({server,maxPayload:4096}).on('connection',ws=>{let room,me;
const leave=()=>{if(!room)return;const r=room;r.clients.delete(ws);r.all.delete(me.id);
  if(!r.clients.size)rooms.delete(r.id);
  else{if(r.host===me.id)r.host=humans(r)[0].id; // создатель вышел — GO получает следующий игрок
   if(r.state==='lobby')sendLobby(r)}
  room=me=null};
 ws.on('close',leave);
 ws.on('message',raw=>{let m;try{m=JSON.parse(raw)}catch{return}if(!m)return;
  if(m.t==='list')return send(ws,{t:'rooms',rooms:list()});
  if(m.t==='create'||m.t==='join'){leave();
   if(m.t==='create'){const solo=!!m.solo,mode=m.mode==='dm'?'dm':'tdm',id=rid();if(!id)return send(ws,{t:'error',text:'Не удалось создать комнату'});
    room={id,name:String(m.name||'Комната').replace(/[<>]/g,'').trim().slice(0,24)||'Комната',pass:solo?'':String(m.pass||'').slice(0,16),solo,mode,diff:DIFF[m.diff]||DIFF.normal,
     lim:mode==='tdm'?40:20,sc:[0,0],over:null,state:solo?'playing':'lobby',host:0,clients:new Map(),all:new Map()};rooms.set(id,room);
    if(solo)for(let i=0;i<Math.min(10,Math.max(0,m.bots|0));i++){const b=actor(room,'Бот '+(i+1),true,i%2);room.all.set(b.id,b)}} // боты — только в тренировке
   else{room=rooms.get(Number(m.id)|0);
    if(!room||room.solo){room=null;return send(ws,{t:'error',text:'Комната не найдена'})}
    if(room.pass&&String(m.pass||'')!==room.pass){room=null;return send(ws,{t:'error',text:'Неверный пароль'})}}
   const team=pickTeam(room);
   if(team<0){room=null;return send(ws,{t:'error',text:'Комната заполнена'})}
   me=actor(room,String(m.nick||'Игрок').replace(/[<>]/g,'').slice(0,16)||'Игрок',false,team);
   if(!room.host)room.host=me.id;
   room.clients.set(ws,me);room.all.set(me.id,me);
   send(ws,joinMsg(room,me));if(room.state==='lobby')sendLobby(room);return}
  if(!room)return;
  if(m.t==='leave')return leave();
  // --- лобби ---
  if(m.t==='team'&&room.state==='lobby'&&room.mode==='tdm'){const t=m.team===1?1:0;if(me.team===t)return;
   if(teamN(room,t)>=CAP)return send(ws,{t:'error',text:'Эта сторона заполнена'});me.team=t;return sendLobby(room)}
  if(m.t==='go'){if(room.state==='lobby'&&room.host===me.id)start(room);return}
  if(room.state!=='playing')return;
  if(m.t==='shot'&&me.hp>0){const w=m.w|0;if(w<0||w>3)return;const now=Date.now();if(now<me.nextShot)return;me.w=w;me.mk=m.k===2?2:1;
   me.nextShot=now+(w===3?(me.mk===2?700:420):WS[w].cool*900);me.tok=1;me.sh++}
  if(m.t==='state'&&me.hp>0&&[m.x,m.z,m.yaw,m.y].every(Number.isFinite)){
   if(Math.hypot(m.x-me.x,m.z-me.z)>2.5||!free(m.x,m.z))return send(ws,{t:'fix',x:me.x,z:me.z});
   Object.assign(me,{x:m.x,z:m.z,y:Math.max(0,Math.min(2,m.y)),yaw:m.yaw,f:Math.sign(m.f)||0,r:Math.sign(m.r)||0,sp:m.sp?1:0,cr:m.cr?1:0});if(Number.isInteger(m.w)&&m.w>=0&&m.w<4)me.w=m.w}
  if(m.t==='hit'&&me.hp>0&&me.tok){me.tok=0;const v=room.all.get(m.id),c=WS[me.w];
   if(v&&see({x:me.x,z:me.z},v)){let dmg=m.head?c.head:c.dmg,head=!!m.head&&me.w!==3;
    if(me.w===3){if(Math.hypot(v.x-me.x,v.z-me.z)>3.4)return;const front=(me.x-v.x)*Math.sin(v.yaw)+(me.z-v.z)*Math.cos(v.yaw)>0;dmg=me.mk===2?(front?c.stab:c.back):c.dmg;head=false}
    damage(room,me,v,dmg,head)}}})});

setInterval(()=>{const dt=.05;for(const room of rooms.values()){if(room.state!=='playing')continue;const all=[...room.all.values()];
 for(const b of all){if(!b.bot||b.hp<=0||room.over){if(b.bot)b.f=b.r=0;continue}
  const D=room.diff;b.cool-=dt;b.st-=dt;b.rp-=dt;
  const foes=all.filter(a=>a!==b&&a.hp>0&&(room.mode==='dm'||a.team!==b.team)).sort((p,q)=>Math.hypot(p.x-b.x,p.z-b.z)-Math.hypot(q.x-b.x,q.z-b.z));
  const f=foes[0];let mx=0,mz=0,face=null;
  if(f){const dist=Math.hypot(f.x-b.x,f.z-b.z),vis=dist<40&&see(b,f);
   if(vis){if(!b.seen)b.rt=D.react;b.seen=1;face=Math.atan2(f.x-b.x,f.z-b.z);
    if(b.st<=0){b.st=.6+Math.random()*1.2;b.sx=[-1,0,1][Math.random()*3|0]}
    const toX=Math.sin(face),toZ=Math.cos(face);
    if(dist>16){mx=toX;mz=toZ}else if(dist<6){mx=-toX;mz=-toZ}else{mx=-toZ*b.sx;mz=toX*b.sx}
    b.rt-=dt;if(b.rt<=0&&b.cool<=0){const bc=BOTC[b.w]||BOTC[0];b.cool=bc[0]+Math.random()*bc[1];b.sh++;const p=D.acc*Math.max(.25,1-dist/45)*(mx||mz?.8:1);
     if(Math.random()<p*(b.w===1?.8:1))damage(room,b,f,BOTD[b.w]||20,Math.random()<.1)}}
   else{b.seen=0;if(b.rp<=0||!b.fl){b.rp=.5;b.fl=flow(f.x,f.z)}const s=b.fl&&nextStep(b.fl,b.x,b.z);if(s){mx=s[0]-b.x;mz=s[1]-b.z;const l=Math.hypot(mx,mz)||1;mx/=l;mz/=l;face=Math.atan2(mx,mz)}}}
  if(face!==null){let d=face-b.yaw;d=Math.atan2(Math.sin(d),Math.cos(d));b.yaw+=Math.max(-8*dt,Math.min(8*dt,d))}
  const sp=(b.seen?D.spd*.8:D.spd)*dt,nx=b.x+mx*sp,nz=b.z+mz*sp;let moved=0;
  if(mx||mz){if(free(nx,nz)){b.x=nx;b.z=nz;moved=1}else if(free(nx,b.z)){b.x=nx;moved=1}else if(free(b.x,nz)){b.z=nz;moved=1}}
  const a=b.yaw;b.f=moved?+(mx*Math.sin(a)+mz*Math.cos(a)).toFixed(2):0;b.r=moved?+(-mx*Math.cos(a)+mz*Math.sin(a)).toFixed(2):0;b.sp=1}
 const snap=JSON.stringify({t:'snap',sc:room.sc,over:room.over,all:all.map(a=>({id:a.id,name:a.name,bot:a.bot,team:a.team,x:+a.x.toFixed(2),z:+a.z.toFixed(2),y:+a.y.toFixed(2),yaw:+a.yaw.toFixed(3),f:a.f,r:a.r,sp:a.sp,cr:a.cr,hp:a.hp,k:a.k,d:a.d,dk:a.dk,sh:a.sh,w:a.w,kx:a.kx,kz:a.kz,hs:a.hs}))});
 for(const ws of room.clients.keys())ws.readyState===1&&ws.send(snap)}},50);
server.listen(process.env.PORT||3000,()=>console.log('Открой http://localhost:'+(process.env.PORT||3000)));
