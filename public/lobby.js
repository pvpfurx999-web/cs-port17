/* ===== Интерфейс онлайн-комнат: список, поиск, вход (с паролем), создание, лобби ===== */
(function(){
const $=id=>document.getElementById(id);
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const CAP=5,MODE={tdm:'Команды',dm:'Все против всех'},TN=['Спецназ','Террористы'],TC=['#4aa3ff','#ffa24a'];
const LB=window.LB={api:null,rooms:[],sel:0,lob:null,sig:'',
 toast(t){let d=$('toast');if(!d){d=el('div');d.id='toast';document.body.append(d)}d.textContent=t;d.style.display='block';clearTimeout(this._t);this._t=setTimeout(()=>d.style.display='none',3500)},
 // список приходит каждые 1.5 с — перерисовываем, только если он изменился (иначе клик по строке мог бы «потеряться»)
 setRooms(list){const s=JSON.stringify(list);if(s===this.sig)return;this.sig=s;this.rooms=list;this.renderRooms()},
 renderRooms(){const q=$('rq').value.trim().toLowerCase().replace(/^#/,''),box=$('rooms'),
   arr=this.rooms.filter(r=>!q||r.name.toLowerCase().includes(q)||String(r.id).includes(q));
  box.textContent='';
  if(!arr.length)box.append(el('div','sub',this.rooms.length?'Ничего не найдено':'Пока нет комнат — создай первую!'));
  for(const r of arr){const b=el('button','s room'+(r.id===this.sel?' sel':''));
   b.append(el('b',0,r.name+(r.locked?' 🔒':'')),el('div','sub',`#${r.id} · ${MODE[r.mode]} · ${r.state==='lobby'?'набор игроков':'идёт игра'} · `+(r.mode==='tdm'?`Спецназ ${r.t0}/${CAP} : ${r.t1}/${CAP} Террористы`:`игроков ${r.n}/${CAP*2}`)));
   b.onclick=()=>{if(this.sel!==r.id)$('rpw').value='';this.sel=r.id;this.renderRooms()};box.append(b)}
  this.renderSel()},
 // панель выбранной комнаты: кнопка «Вход» (и поле пароля для закрытых комнат) появляется после клика по комнате
 renderSel(){const r=this.rooms.find(x=>x.id===this.sel),p=$('rsel');if(!r){this.sel=0;p.style.display='none';return}
  p.style.display='block';$('rsT').textContent=`${r.name} · ID ${r.id}`;
  $('rsI').textContent=`${MODE[r.mode]} · ${r.state==='lobby'?'набор игроков':'идёт игра — можно зайти'}`+(r.host?` · создатель: ${r.host}`:'');
  $('rpw').style.display=r.locked?'block':'none';
  const full=r.mode==='tdm'?(r.t0>=CAP&&r.t1>=CAP):r.n>=CAP*2,b=$('rjoin');b.disabled=full;b.textContent=full?'Комната заполнена':'Вход'},
 join(){if(!this.sel)return;const r=this.rooms.find(x=>x.id===this.sel);if(r&&r.locked&&!$('rpw').value)return this.toast('Введи пароль комнаты');
  this.api.enter({t:'join',id:this.sel,pass:$('rpw').value})},
 create(){this.api.enter({t:'create',name:$('cname').value.trim()||'Комната',pass:$('cpass').value,mode:$('cmode').value})},
 setLobby(m){this.lob=m;this.renderLobby()},
 renderLobby(){const L=this.lob;if(!L)return;const my=this.api.myId(),amHost=L.host===my,hp=L.players.find(p=>p.id===L.host);
  $('lbN').textContent=L.name+(L.locked?' 🔒':'');
  $('lbI').textContent=`ID комнаты: ${L.id} · ${MODE[L.mode]}${L.locked?' · с паролем':''} · игроков: ${L.players.length}`;
  const T=$('lbT');T.textContent='';
  const slot=p=>el('div',p?'pl'+(p.id===my?' me':''):'pl e',p?(p.id===L.host?'👑 ':'')+p.name:'— свободно —');
  if(L.mode==='tdm')for(const t of[0,1]){const ps=L.players.filter(p=>p.team===t),col=el('div','tm'),h=el('h4');col.style.borderColor=h.style.color=TC[t];
   h.append(el('span',0,TN[t]),el('span',0,ps.length+'/'+CAP));col.append(h);for(let i=0;i<CAP;i++)col.append(slot(ps[i]));
   if(!ps.some(p=>p.id===my)){const full=ps.length>=CAP,b=el('button','s',full?'Сторона заполнена':'Перейти сюда');b.disabled=full;b.onclick=()=>this.api.send({t:'team',team:t});col.append(b)}
   T.append(col)}
  else{const col=el('div','tm'),h=el('h4');col.style.gridColumn='1/-1';h.append(el('span',0,'Игроки'),el('span',0,L.players.length+'/'+CAP*2));col.append(h);
   const g=el('div','pg');for(let i=0;i<CAP*2;i++)g.append(slot(L.players[i]));col.append(g);T.append(col)}
  const F=$('lbF');F.textContent='';
  if(amHost){const b=el('button',0,'▶ GO');b.id='go';b.onclick=()=>this.api.send({t:'go'});F.append(b,el('div','sub','Ты создатель комнаты: игра начнётся у всех после нажатия GO. Играть можно в любом составе: 1 на 1, 1 на 5 и т. д.'))}
  else F.append(el('div','sub',`Ждём, пока создатель${hp?' ('+hp.name+')':''} нажмёт GO…`))},
 init(){$('rq').oninput=()=>this.renderRooms();$('rjoin').onclick=()=>this.join();$('rpw').onkeydown=e=>{if(e.key==='Enter')this.join()};
  $('cnew').onclick=()=>{const f=$('cform');f.style.display=f.style.display==='block'?'none':'block'};$('cmake').onclick=()=>this.create();
  $('lbLeave').onclick=()=>this.api.quit()}};
})();
