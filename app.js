{
'use strict';
const API='https://api.chess.com/pub/player/';
const DEFAULT_GROUP=['theosdw','Mattis_15','schachtonnn','Heenryxx'];
const NAMES={r:'Rapid',z:'Blitz',b:'Bullet',all:'Alle'};
const KEY={r:'rapid',z:'blitz',b:'bullet'};
const DRAW=new Set(['repetition','stalemate','agreed','insufficient','timevsinsufficient','50move']);
const ENDW={checkmated:'Schachmatt',resigned:'Aufgabe',timeout:'Zeit',abandoned:'Verlassen'};
const ENDL={checkmated:'Schachmatt',resigned:'Aufgegeben',timeout:'Zeit',abandoned:'Verlassen'};
const ENDD={repetition:'Wiederholung',stalemate:'Patt',agreed:'Vereinbart',insufficient:'Kein Matt möglich',timevsinsufficient:'Zeit, kein Matt möglich','50move':'50-Züge-Regel'};
const PIECE={q:'Dame',r:'Turm',b:'Läufer',n:'Springer',p:'Bauer',k:'König'};
const GLYPH={k:'♚',q:'♛',r:'♜',b:'♝',n:'♞',p:'♟︎'};
const VIEWS=[['home','Übersicht','<path d="M3 13h4v8H3zM10 8h4v13h-4zM17 3h4v18h-4z" fill="currentColor"/>'],['coach','Coach','<path d="M12 2a5 5 0 0 1 5 5c0 2-1 3.2-2 4l-1 1v2h-4v-2l-1-1c-1-.8-2-2-2-4a5 5 0 0 1 5-5zm-2 14h4v2h-4zm0 3h4v2h-4z" fill="currentColor"/>'],['train','Training','<path d="M3 3h8v8H3zm10 0h8v8h-8zM3 13h8v8H3zm10 0h8v8h-8z" fill="currentColor" opacity=".9"/>'],['group','Gruppe','<circle cx="8" cy="8" r="3.5" fill="currentColor"/><circle cx="17" cy="9" r="3" fill="currentColor"/><path d="M1.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6zM14 20c.2-2.3-.6-4-2-5.3 1.2-.5 2.7-.7 4-.7 3.1 0 6 2 6 6z" fill="currentColor"/>']];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nice=s=>String(s).replace(/\b(King|Queen|Bishop|Petrov|Bird|Alekhine|Owen)s\b/g,"$1's");
const $=id=>document.getElementById(id);
const ls={get(k,d){try{const v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const buzz=(ms=8)=>{try{navigator.vibrate&&navigator.vibrate(ms)}catch(e){}};
const fmtD=ts=>new Date(ts).toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit'});
const mmss=s=>{s=Math.max(0,Math.round(s));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')};
const pct=(a,n)=>n?Math.round(100*a/n):0;
function cnt(L){const c={W:0,D:0,L:0};L.forEach(g=>c[g.o]++);return c}
function bar(c){const n=c.W+c.D+c.L||1;return `<i style="width:${100*c.W/n}%;background:var(--win)"></i><i style="width:${100*c.D/n}%;background:var(--draw)"></i><i style="width:${100*c.L/n}%;background:var(--loss)"></i>`}
function icon(m){return {r:'<svg width="18" height="18" viewBox="0 0 24 24"><circle cx="12" cy="13" r="8" fill="none" stroke="#81b64c" stroke-width="2.5"/><path d="M12 9v4l3 2" stroke="#81b64c" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>',z:'<svg width="18" height="18" viewBox="0 0 24 24"><path d="M13 2 5 14h6l-1 8 8-12h-6z" fill="#f2c94c"/></svg>',b:'<svg width="18" height="18" viewBox="0 0 24 24"><path d="M4 14c0-5 4-9 9-9h3l4 4v3c0 5-4 9-9 9H8z" fill="#c9a26b"/></svg>'}[m]||''}
const PAWN='<svg width="26" height="26" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="11" r="6.5" fill="#fff"/><path d="M13 19h14l-2.5 9h-9z" fill="#fff"/><rect x="10" y="29" width="20" height="6" rx="2" fill="#fff"/></svg>';
function avatar(el,url){el.innerHTML=PAWN;if(url){const im=new Image();im.alt='';im.onload=()=>{el.innerHTML='';el.appendChild(im)};im.src=url}}

let S={user:'',P:null,G:[],mode:ls.get('mode','r'),view:'home',shown:10};
if(!NAMES[S.mode])S.mode='r';

/* ---------- Laden ---------- */
async function j(u){const r=await fetch(u);if(r.status===404)throw new Error('404');if(!r.ok)throw new Error('http '+r.status);return r.json()}
function parsePgn(pgn){
  const parts=(pgn||'').split(/\n\n/);const mt=parts.slice(1).join(' ');
  const clk=[...mt.matchAll(/%clk ([\d:.]+)/g)].map(x=>{const [h,m,s]=x[1].split(':');return +h*3600+ +m*60+ +s});
  const sans=mt.replace(/\{[^}]*\}/g,' ').replace(/\d+\.(\.\.)?/g,' ').replace(/(1-0|0-1|1\/2-1\/2|\*)\s*$/,' ').split(/\s+/).filter(Boolean);
  return {sans,clk};
}
function toGame(g,u){
  const w=g.white.username.toLowerCase()===u;const me=w?g.white:g.black,op=w?g.black:g.white;
  const tc={rapid:'r',blitz:'z',bullet:'b'}[g.time_class];if(!tc||g.rules!=='chess'||me.result==='aborted')return null;
  const eco=((g.pgn||'').match(/\[ECOUrl "[^"]*\/openings\/([^"]*)"\]/)||[])[1]||'';
  const {sans,clk}=parsePgn(g.pgn);const my=clk.filter((_,i)=>w?i%2===0:i%2===1);
  const [base,inc]=(g.time_control||'0').split('+').map(Number);
  const res=me.result;const o=res==='win'?'W':DRAW.has(res)?'D':'L';
  return {t:g.end_time*1000,m:tc,col:w?'w':'b',res,ores:op.result,my:me.rating,op:op.username,opr:op.rating,eco:eco.split('-').slice(0,4).join(' ')||'Unbekannt',
    mv:Math.ceil(sans.length/2),id:(g.url.match(/(\d+)$/)||[])[1]||'',url:g.url,o,pgn:g.pgn,base:base||0,inc:inc||0,clkEnd:my.length?my.at(-1):null,myMoves:my.length,
    used:my.length?(base+(inc||0)*my.length-my.at(-1)):null};
}
async function loadPlayer(user,months=3,onStep){
  const prof=await j(API+encodeURIComponent(user));
  const st=await j(API+encodeURIComponent(user)+'/stats');
  const arch=(await j(API+encodeURIComponent(user)+'/games/archives')).archives||[];
  let gs=[];const take=arch.slice(-months);
  for(let i=0;i<take.length;i++){onStep&&onStep(i+1,take.length);gs=gs.concat((await j(take[i])).games||[])}
  const u=(prof.username||user).toLowerCase();
  const G=gs.sort((a,b)=>a.end_time-b.end_time).map(g=>toGame(g,u)).filter(Boolean);
  const last={};G.forEach(g=>{const p=last[g.m];g.chg=p==null?null:g.my-p;last[g.m]=g.my});
  const ST={};for(const k of ['rapid','blitz','bullet']){const v=st['chess_'+k];if(v)ST[k]={last:v.last?.rating,best:v.best?.rating,w:v.record?.win,l:v.record?.loss,d:v.record?.draw}}
  const name=(prof.url||'').split('/').pop()||prof.username||user;
  return {user:name,uname:u,avatar:prof.avatar||'',stats:ST,G,at:Date.now()};
}
function msg(t,err){const m=$('msg');m.hidden=!t;m.textContent=t||'';m.className='msg'+(err?' err':'')}
let loadTok=0;
async function load(user){
  user=(user||'').trim();if(!user)return;
  const tok=++loadTok;$('sinput').value=user;S.user=user;updateUrl();ls.set('user',user);
  msg('Lade '+user+' …');
  try{const P=await loadPlayer(user,3,(i,n)=>{if(tok===loadTok)msg(`Lade Partien von ${user} … Monat ${i} von ${n}`)});
    if(tok!==loadTok)return;S.P=P;S.G=P.G;S.shown=10;msg('');coachReset();render();
  }catch(e){if(tok!==loadTok)return;S.P=null;S.G=[];
    msg(e.message==='404'?`Spieler "${user}" wurde auf chess.com nicht gefunden.`:'Daten konnten nicht geladen werden. Prüfe die Verbindung und versuche es noch einmal.',true);
    $('v-home').hidden=true}
}
function updateUrl(){try{const url=new URL(location.href);if(S.user)url.searchParams.set('u',S.user);else url.searchParams.delete('u');if(S.view!=='home')url.searchParams.set('v',S.view);else url.searchParams.delete('v');
  if(S.view==='group'&&grp.names.length)url.searchParams.set('g',grp.names.join(','));else url.searchParams.delete('g');history.replaceState(null,'',url)}catch(e){}}

/* ---------- Navigation ---------- */
function navHtml(){return VIEWS.map(([k,l,p])=>`<button class="view" data-v="${k}" ${S.view===k?'aria-current="page"':''}><svg width="20" height="20" viewBox="0 0 24 24">${p}</svg>${l}</button>`).join('')}
function drawNav(){$('viewsTop').innerHTML=navHtml();$('viewsBottom').innerHTML=navHtml();document.querySelectorAll('.view').forEach(b=>b.onclick=()=>{buzz();setView(b.dataset.v)})}
function setView(v){S.view=v;drawNav();updateUrl();
  for(const k of ['home','coach','train','group'])$('v-'+k).hidden=!(k===v&&(k==='group'||S.P));
  const sec=$('v-'+v);sec.classList.remove('enter');void sec.offsetWidth;sec.classList.add('enter');
  if(v==='home')render();if(v==='coach')coachView();if(v==='train')trainView();if(v==='group')groupView();
  window.scrollTo({top:0,behavior:'instant'in window?'instant':'auto'});
}
function setMode(m){S.mode=m;S.shown=10;ls.set('mode',m);document.querySelectorAll('.mode').forEach(b=>b.setAttribute('aria-pressed',b.dataset.m===m));
  if(S.view==='home')render();if(S.view==='coach')coachView();if(S.view==='group')groupRender()}
document.querySelectorAll('.mode').forEach(b=>b.onclick=()=>{buzz();setMode(b.dataset.m)});
const sel=()=>S.mode==='all'?S.G:S.G.filter(g=>g.m===S.mode);

/* ---------- Uebersicht ---------- */
function render(){
  if(!S.P||S.view!=='home')return;$('v-home').hidden=false;
  const P=S.P;$('uname').textContent=P.user;$('plink').href='https://www.chess.com/member/'+encodeURIComponent(P.uname);avatar($('ava'),P.avatar);
  $('upd').textContent=`${S.G.length} Partien der letzten 3 Monate · geladen ${new Date(P.at).toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'})} Uhr`;
  cards();rchart();hints();games();stats();achart();
}
function cards(){
  $('cards').innerHTML=['r','z','b'].map(m=>{
    const s=S.P.stats[KEY[m]]||{};const L=S.G.filter(g=>g.m===m);
    const wk=Date.now()-7*864e5;const before=L.filter(g=>g.t<wk).at(-1);const cur=s.last??L.at(-1)?.my;
    const ch=before&&cur!=null?cur-before.my:null;const c={W:s.w||0,D:s.d||0,L:s.l||0};const n=c.W+c.D+c.L;
    return `<button class="card press" data-m="${m}" aria-pressed="${S.mode===m}"><div class="lab">${icon(m)}${NAMES[m]}</div>
      <div class="big num">${cur??'–'}</div><span class="chg ${ch>0?'up':ch<0?'dn':'mute'}">${ch!=null?(ch>0?'+':'')+ch+' in 7 Tagen':'Bestwert '+(s.best??'–')}</span>
      <div class="wdl">${bar(c)}</div><div class="small mute rec">${c.W} S · ${c.D} R · ${c.L} N · ${pct(c.W,n)} %</div></button>`}).join('');
  document.querySelectorAll('.card').forEach(b=>b.onclick=()=>{buzz();setMode(b.dataset.m)});
}
const rsvg=$('rsvg'),tip=$('tip');let pts=[];
function rchart(){
  if(!S.P||$('v-home').hidden)return;
  const L=S.mode==='all'?S.G.filter(g=>g.m==='r'):sel();$('ctitle').textContent='Wertung '+(S.mode==='all'?'Rapid':NAMES[S.mode]);
  const W=rsvg.clientWidth,H=rsvg.clientHeight;if(!W)return;
  if(!L.length){rsvg.innerHTML=`<text x="${W/2}" y="${H/2}" fill="#a8a6a1" text-anchor="middle">Keine Partien in diesem Modus</text>`;$('csub').textContent='';pts=[];return}
  const sm=W<520,pad={l:sm?34:42,r:10,t:14,b:24};
  const ys=L.map(g=>g.my),lo=Math.floor((Math.min(...ys)-20)/50)*50,hi=Math.ceil((Math.max(...ys)+20)/50)*50;
  const x=i=>pad.l+(L.length<2?(W-pad.l-pad.r)/2:i*(W-pad.l-pad.r)/(L.length-1)),y=v=>pad.t+(hi-v)*(H-pad.t-pad.b)/(hi-lo||1);
  pts=L.map((g,i)=>({x:x(i),y:y(g.my),g}));const best=Math.max(...ys);
  let grid='';const step=(hi-lo)>(sm?300:400)?100:50;
  for(let v=lo;v<=hi;v+=step)grid+=`<line x1="${pad.l}" x2="${W-pad.r}" y1="${y(v)}" y2="${y(v)}" stroke="#413e3a"/><text x="${pad.l-6}" y="${y(v)+4}" fill="#a8a6a1" font-size="11" text-anchor="end">${v}</text>`;
  let lx=-1e9,xl='',ld='';L.forEach((g,i)=>{const d=fmtD(g.t);if(d===ld)return;ld=d;const X=x(i);if(X-lx>=(sm?64:56)&&X>pad.l+12&&X<W-pad.r-12){xl+=`<text x="${X}" y="${H-6}" fill="#a8a6a1" font-size="11" text-anchor="middle">${d}</text>`;lx=X}});
  const line=pts.map((p,i)=>(i?'L':'M')+p.x.toFixed(1)+','+p.y.toFixed(1)).join('');
  const area=line+`L${pts.at(-1).x},${H-pad.b}L${pts[0].x},${H-pad.b}Z`;const lp=pts.at(-1);
  rsvg.innerHTML=`<defs><linearGradient id="ga" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#81b64c" stop-opacity=".42"/><stop offset="1" stop-color="#81b64c" stop-opacity="0"/></linearGradient></defs>${grid}
   <line x1="${pad.l}" x2="${W-pad.r}" y1="${y(best)}" y2="${y(best)}" stroke="#f2c94c" stroke-dasharray="5 5" opacity=".6"/>
   <text x="${W-pad.r}" y="${y(best)-6}" fill="#f2c94c" font-size="11" text-anchor="end">Bestwert ${best}</text>
   <path d="${area}" fill="url(#ga)"/><path class="draw" d="${line}" fill="none" stroke="#81b64c" stroke-width="2.5" stroke-linejoin="round"/>
   ${xl}<circle cx="${lp.x}" cy="${lp.y}" r="5" fill="#fff" stroke="#81b64c" stroke-width="3"/><g id="hov"></g>`;
  $('csub').textContent=`${L.length} Partien · jetzt ${lp.g.my}`;
}
function hover(e){
  if(!pts.length)return;const r=rsvg.getBoundingClientRect(),mx=e.clientX-r.left;
  let p=pts[0];for(const q of pts)if(Math.abs(q.x-mx)<Math.abs(p.x-mx))p=q;
  const h=$('hov');if(h)h.innerHTML=`<line x1="${p.x}" x2="${p.x}" y1="0" y2="${r.height}" stroke="#fff" opacity=".18"/><circle cx="${p.x}" cy="${p.y}" r="5" fill="#81b64c"/>`;
  const g=p.g;tip.style.display='block';
  tip.textContent=`${fmtD(g.t)} · ${g.my}${g.chg!=null?` (${g.chg>=0?'+':''}${g.chg})`:''} · ${g.o==='W'?'Sieg':g.o==='D'?'Remis':'Niederlage'} gegen ${g.op}`;
  const tw=tip.offsetWidth;tip.style.left=Math.min(Math.max(0,p.x-tw/2),r.width-tw)+'px';tip.style.top=Math.max(0,p.y-42)+'px';
}
rsvg.addEventListener('pointermove',hover);rsvg.addEventListener('pointerdown',hover);
rsvg.addEventListener('pointerleave',()=>{tip.style.display='none';const h=$('hov');if(h)h.innerHTML=''});
const ro=new ResizeObserver(()=>{rchart();achart()});ro.observe(rsvg);ro.observe($('asvg'));

function hints(){
  const L=sel(),out=[];
  /* Tilt */
  const sorted=S.G.slice();let streak=0,prevT=0;const after={0:[],1:[],2:[]};
  for(const g of sorted){if(g.t-prevT>45*60e3)streak=0;if(S.mode==='all'||g.m===S.mode)after[Math.min(streak,2)].push(g);streak=g.o==='L'?streak+1:0;prevT=g.t}
  if(after[2].length>=4){const a=pct(cnt(after[2]).W,after[2].length),b=pct(cnt(after[0]).W,after[0].length);
    out.push(['Tilt',a<b-8?`Nach 2 Niederlagen am Stück gewinnst du nur ${a} % (sonst ${b} %). Dann lieber Pause machen.`:`Nach 2 Niederlagen am Stück gewinnst du ${a} % (sonst ${b} %). Du bleibst ruhig, gut so.`,'<path d="M12 3 2 21h20zM11 10h2v5h-2zm0 6h2v2h-2z" fill="#e05252"/>'])}
  /* Zeit */
  const tl=L.filter(g=>g.o==='L'&&g.clkEnd!=null&&g.base>=120);
  if(tl.length>=3){const left=tl.reduce((a,g)=>a+g.clkEnd,0)/tl.length,base=tl.reduce((a,g)=>a+g.base,0)/tl.length,share=left/base;
    const toL=L.filter(g=>g.o==='L'&&g.res==='timeout').length;
    out.push(['Zeit',share>.3?`In Niederlagen hattest du am Ende noch ${mmss(left)} von ${mmss(base)} übrig. Du ziehst zu schnell, nimm dir mehr Zeit.`:share<.08?`Du verlierst oft in Zeitnot (${toL}× auf Zeit). Spiel die Eröffnung schneller.`:`Zeiteinteilung passt: im Schnitt ${mmss(left)} Rest bei Niederlagen, ${toL}× auf Zeit verloren.`,'<circle cx="12" cy="13" r="8" fill="none" stroke="#f2c94c" stroke-width="2.5"/><path d="M12 9v4l3 2" stroke="#f2c94c" stroke-width="2.5" fill="none" stroke-linecap="round"/>'])}
  /* Eroeffnung */
  const om={};L.forEach(g=>{const k=g.eco.replace(/ \d.*$/,'').replace(/^(\S+ \S+ \S+).*/,'$1');(om[k]=om[k]||[]).push(g)});
  const avg=L.length?(cnt(L).W+cnt(L).D/2)/L.length:0;
  const ol=Object.entries(om).filter(([k,a])=>a.length>=4&&k!=='Unbekannt').map(([k,a])=>{const c=cnt(a);return [k,a.length,(c.W+c.D/2)/a.length]}).sort((a,b)=>a[2]-b[2]);
  if(ol.length){const [k,n,s]=ol[0];out.push(['Eröffnung',s<avg-.08?`${nice(k)} kostet dich Punkte: nur ${Math.round(s*100)} % in ${n} Partien (Schnitt ${Math.round(avg*100)} %).`:`Keine Eröffnung fällt negativ auf. Am schwächsten: ${nice(k)} mit ${Math.round(s*100)} %.`,'<path d="M4 4h7v7H4zm9 0h7v7h-7zM4 13h7v7H4z" fill="#81b64c"/><path d="M13 13h7v7h-7z" fill="#e05252"/>'])}
  /* Tageszeit */
  const slots=[['morgens',6,12],['mittags',12,17],['abends',17,22],['nachts',22,30]];
  const sc=slots.map(([n,a,b])=>{const a2=L.filter(g=>{let h=new Date(g.t).getHours();if(h<6)h+=24;return h>=a&&h<b});const c=cnt(a2);return [n,a2.length,a2.length?(c.W+c.D/2)/a2.length:0]}).filter(x=>x[1]>=5).sort((a,b)=>b[2]-a[2]);
  if(sc.length>=2){const b=sc[0],w=sc.at(-1);out.push(['Tageszeit',`Am besten spielst du ${b[0]} (${Math.round(b[2]*100)} %), am schlechtesten ${w[0]} (${Math.round(w[2]*100)} %).`,'<path d="M12 3a9 9 0 1 0 9 9A7 7 0 0 1 12 3z" fill="#9db7e8"/>'])}
  $('hints').innerHTML=out.map(([t,s,p])=>`<div class="hint"><div class="ic"><svg width="18" height="18" viewBox="0 0 24 24">${p}</svg></div><div><b>${t}</b>${esc(s)}</div></div>`).join('');
}
function stats(){
  const L=sel(),c=cnt(L),n=L.length;
  let cur=0,curT='',best=0,run=0;L.forEach(g=>{if(g.o==='W'){run++;best=Math.max(best,run)}else run=0});
  for(let i=L.length-1;i>=0;i--){if(i===L.length-1){curT=L[i].o;cur=1}else if(L[i].o===curT)cur++;else break}
  const tn={W:'Siege',D:'Remis',L:'Niederlagen'}[curT]||'';
  const avgMv=n?Math.round(L.reduce((a,g)=>a+g.mv,0)/n):0,avgOp=n?Math.round(L.reduce((a,g)=>a+g.opr,0)/n):0;
  const k=[[n,'Partien'],[pct(c.W,n)+' %','Siege'],[pct(c.W+c.D/2,n)+' %','Punkte'],[cur?cur+'×':'–',cur?tn+' in Folge':'Serie'],[best,'längste Siegesserie'],[avgMv,'Züge pro Partie'],[avgOp,'Gegner im Schnitt'],[c.D,'Remis']];
  $('kpis').innerHTML=k.map(([v,l])=>`<div class="kpi"><div class="num">${esc(v)}</div><div class="mute small">${l}</div></div>`).join('');
  $('s-kpi').textContent=`${pct(c.W,n)} % Siege`;
  const row=(lab,L2)=>{const c2=cnt(L2),n2=L2.length;return `<div class="row"><span>${lab} <span class="mute">(${n2})</span></span><div class="bar">${bar(c2)}</div><b>${pct(c2.W+c2.D/2,n2)} %</b></div>`};
  const wh=L.filter(g=>g.col==='w'),bl=L.filter(g=>g.col==='b');
  $('color').innerHTML=row('Weiß',wh)+row('Schwarz',bl);
  $('opp').innerHTML=row('stärker',L.filter(g=>g.opr-g.my>50))+row('ähnlich',L.filter(g=>Math.abs(g.opr-g.my)<=50))+row('schwächer',L.filter(g=>g.my-g.opr>50));
  const cw=cnt(wh),cb=cnt(bl);$('s-col').textContent=`Weiß ${pct(cw.W+cw.D/2,wh.length)} % · Schwarz ${pct(cb.W+cb.D/2,bl.length)} %`;
  const grp=(arr,map)=>{const m={};arr.forEach(g=>{const k2=map[g.o==='W'?g.ores:g.res]||'Sonstiges';m[k2]=(m[k2]||0)+1});return Object.entries(m).sort((a,b)=>b[1]-a[1])};
  const list=(title,col,arr,tot)=>`<div><div class="small" style="margin:4px 0;font-weight:600">${title} (${tot})</div>`+arr.map(([k2,v])=>`<div class="row"><span>${esc(k2)}</span><div class="bar"><i style="width:${100*v/(tot||1)}%;background:${col}"></i></div><b>${v}</b></div>`).join('')+'</div>';
  const Wl=L.filter(g=>g.o==='W'),Ll=L.filter(g=>g.o==='L'),Dl=L.filter(g=>g.o==='D');
  $('ends').innerHTML=list('Siege durch','var(--win)',grp(Wl,ENDW),Wl.length)+list('Niederlagen durch','var(--loss)',grp(Ll,ENDL),Ll.length)+(Dl.length?list('Remis durch','var(--draw)',grp(Dl,ENDD),Dl.length):'');
  const om={};L.forEach(g=>{const k2=g.eco.replace(/ \d.*$/,'').replace(/^(\S+ \S+ \S+).*/,'$1');(om[k2]=om[k2]||[]).push(g)});
  $('opens').innerHTML=Object.entries(om).sort((a,b)=>b[1].length-a[1].length).slice(0,8).map(([k2,arr])=>{const c2=cnt(arr);return `<div class="row" style="grid-template-columns:minmax(0,1fr) 5em 3.2em"><span>${esc(nice(k2))} <span class="mute">(${arr.length})</span></span><div class="bar">${bar(c2)}</div><b>${pct(c2.W+c2.D/2,arr.length)} %</b></div>`}).join('')||'<p class="mute">Noch keine Partien</p>';
}
function achart(){
  const s=$('asvg'),W=s.clientWidth,H=s.clientHeight;if(!W||!S.P)return;
  const L=sel(),days=[];const today=new Date();today.setHours(0,0,0,0);
  for(let i=27;i>=0;i--){const d=new Date(today);d.setDate(d.getDate()-i);days.push({d,c:{W:0,D:0,L:0}})}
  L.forEach(g=>{const d=new Date(g.t);d.setHours(0,0,0,0);const k=Math.round((d-days[0].d)/864e5);if(k>=0&&k<28)days[k].c[g.o]++});
  const mx=Math.max(1,...days.map(x=>x.c.W+x.c.D+x.c.L)),pad={l:26,r:6,t:8,b:20},bw=(W-pad.l-pad.r)/28,hh=H-pad.t-pad.b;
  let out=`<text x="${pad.l-6}" y="${pad.t+9}" fill="#a8a6a1" font-size="11" text-anchor="end">${mx}</text><line x1="${pad.l}" x2="${W-pad.r}" y1="${H-pad.b}" y2="${H-pad.b}" stroke="#413e3a"/>`;
  days.forEach((x,i)=>{let y0=H-pad.b;const X=pad.l+i*bw+bw*.15,w=bw*.7;
    [['W','#81b64c'],['D','#a8a6a1'],['L','#e05252']].forEach(([k,c])=>{const h=hh*x.c[k]/mx;if(h>0){y0-=h;out+=`<rect x="${X}" y="${y0}" width="${w}" height="${h}" fill="${c}" rx="1.5"/>`}});
    if(i%(W<520?7:4)===0||i===27)out+=`<text x="${X+w/2}" y="${H-5}" fill="#a8a6a1" font-size="10" text-anchor="middle">${i===27?'heute':fmtD(x.d)}</text>`});
  s.innerHTML=out;
}
function games(){
  const L=sel().slice().reverse(),show=L.slice(0,S.shown);
  $('gbody').innerHTML=show.map(g=>`<tr><td class="g-res"><span class="res ${g.o}">${g.o==='W'?'S':g.o==='D'?'R':'N'}</span></td>
    <td class="g-opp"><span class="pc ${g.col}"></span><a href="${esc(g.url)}">${esc(g.op)}</a> <span class="mute">(${esc(g.opr)})</span>${S.mode==='all'?` <span class="mute small">${NAMES[g.m]}</span>`:''}</td>
    <td class="mute hide-md g-eco">${esc(nice(g.eco))}</td><td class="n g-mv">${g.mv}</td>
    <td class="n g-rat">${g.my} ${g.chg!=null?`<span class="${g.chg>=0?'up':'dn'}">${g.chg>=0?'+':''}${g.chg}</span>`:''}</td>
    <td class="n mute g-date">${fmtD(g.t)}</td></tr>`).join('')||'<tr><td class="mute">Keine Partien in diesem Modus</td></tr>';
  $('more').hidden=L.length<=S.shown;
}
$('more').onclick=()=>{buzz();S.shown+=15;games()};

/* ---------- Engine ---------- */
const Engine={w:null,q:Promise.resolve(),cur:null,
  start(){if(this.w)return;this.w=new Worker('engine/stockfish.wasm.js');this.w.onmessage=e=>{this.cur&&this.cur(String(e.data))};
    ['uci','setoption name Hash value 16','ucinewgame','isready'].forEach(c=>this.w.postMessage(c))},
  eval(fen,depth=9,ms=250){this.start();
    const job=()=>new Promise(res=>{const r={cp:0,mate:null,best:null};
      const to=setTimeout(()=>{this.w.postMessage('stop')},ms+1500);
      this.cur=line=>{if(line.startsWith('info')&&line.includes(' score ')){const m=line.match(/score (cp|mate) (-?\d+)/);if(m){if(m[1]==='cp'){r.cp=+m[2];r.mate=null}else{r.mate=+m[2];r.cp=r.mate>0?10000-r.mate:-10000-r.mate}}}
        else if(line.startsWith('bestmove')){clearTimeout(to);const b=line.split(' ')[1];r.best=b&&b!=='(none)'?b:null;this.cur=null;res(r)}};
      this.w.postMessage('position fen '+fen);this.w.postMessage(`go depth ${depth} movetime ${ms}`)});
    const p=this.q.then(job);this.q=p.catch(()=>{});return p}};
const CL=x=>Math.max(-1000,Math.min(1000,x));
function sanOf(fen,uci){try{const c=new Chess(fen);const m=c.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]||'q'});return m?m.san:uci}catch(e){return uci}}

async function evalGame(g){
  const key='sfa2:'+g.id;let cached=ls.get(key,null);
  const {sans}=parsePgn(g.pgn);const c=new Chess();const fens=[c.fen()],moves=[];
  for(const s of sans){const m=c.move(s,{sloppy:true});if(!m)break;moves.push(m);fens.push(c.fen())}
  if(cached&&cached.length===fens.length)return {fens,moves,ev:cached.map(a=>({cp:a[0],mate:a[1],best:a[2]}))};
  const ev=[];
  for(let i=0;i<fens.length;i++){
    const t=new Chess(fens[i]);
    if(t.in_checkmate())ev.push({cp:-10000,mate:0,best:null});
    else if(t.game_over())ev.push({cp:0,mate:null,best:null});
    else ev.push(await Engine.eval(fens[i]));
    an.step&&an.step();
  }
  ls.set(key,ev.map(e=>[e.cp,e.mate,e.best]));
  return {fens,moves,ev};
}
function judge(g,E){
  const {fens,moves,ev}=E,me=g.col;const r={g,bl:[],mm:[],am:0,lost:{},thrown:false,scholar:false,first:null,acpl:0,oppBl:0,n:0};
  let sum=0,maxMine=-1e9;
  for(let i=0;i<moves.length;i++){
    const mover=fens[i].split(' ')[1];const before=ev[i].cp,after=-ev[i+1].cp;
    let loss=Math.max(0,CL(before)-CL(after));if(before>=700&&after>=700)loss=0;
    if(mover!==me){if(loss>=300)r.oppBl++;continue}
    r.n++;sum+=Math.min(loss,1000);maxMine=Math.max(maxMine,before);
    const no=Math.floor(i/2)+1,san=moves[i].san;
    const missed=ev[i].mate>0&&ev[i].mate<=3&&!(ev[i+1].cp<=-9000);
    const allowed=ev[i+1].mate>0&&ev[i+1].mate<=3&&!(ev[i].mate<0);
    if(allowed)r.am++;
    if(loss>=300||missed){
      let kind=missed?`Matt in ${ev[i].mate} übersehen`:allowed?`Matt in ${ev[i+1].mate} zugelassen`:'grober Fehler';
      const rep=ev[i+1].best;let piece=null;
      if(!missed&&rep){const t=new Chess(fens[i+1]);const p=t.get(rep.slice(2,4));if(p&&p.color===me&&p.type!=='p'){piece=p.type;if(!allowed)kind=PIECE[p.type]+' eingestellt'}}
      if(piece&&!allowed)r.lost[piece]=(r.lost[piece]||0)+1;
      if(missed)r.mm.push(no);
      const best=ev[i].best;const prev=i>0?[moves[i-1].from,moves[i-1].to]:null;
      r.bl.push({i,no,san,kind,loss,missed,fen:fens[i],best,bestSan:best?sanOf(fens[i],best):'',prev,val:ev[i].cp});
      if(r.first==null&&!missed)r.first=no;
    }
  }
  r.acpl=r.n?sum/r.n:0;r.thrown=g.o!=='W'&&maxMine>=500;
  const last=moves.at(-1);r.scholar=g.o==='L'&&g.res==='checkmated'&&moves.length<=30&&last&&last.piece==='q'&&/f[27]/.test(last.to);
  return r;
}

/* ---------- Coach ---------- */
const an={running:false,results:[],count:10,step:null};
function coachReset(){an.results=[];an.count=10;an.running=false}
function coachPool(){return sel().filter(g=>g.mv>=4).slice().reverse()}
function coachView(){
  if(!S.P)return;const pool=coachPool();
  $('anBtn').textContent=`Letzte ${Math.min(an.count,pool.length)} ${S.mode==='all'?'':NAMES[S.mode]+'-'}Partien analysieren`;
  $('anBtn').disabled=an.running||!pool.length;
  const done=an.results.filter(r=>S.mode==='all'||r.g.m===S.mode);
  if(done.length)coachOut(done);else $('coachOut').hidden=true;
  $('anMore').hidden=!done.length||an.running||done.length>=pool.length;
  if(!an.running&&!done.length){const cachedN=pool.slice(0,an.count).filter(g=>ls.get('sfa2:'+g.id,null)).length;if(cachedN===Math.min(an.count,pool.length)&&cachedN)runAnalysis()}
}
async function runAnalysis(){
  if(an.running)return;const pool=coachPool().slice(0,an.count);if(!pool.length)return;
  an.running=true;$('anBtn').disabled=true;$('anMore').hidden=true;$('anProg').hidden=false;
  const plies=pool.reduce((a,g)=>a+parsePgn(g.pgn).sans.length+1,0);let done=0;const t0=Date.now();
  an.step=()=>{done++;const p=done/plies;$('anBar').style.width=(p*100).toFixed(1)+'%';const el=(Date.now()-t0)/1000;
    $('anTxt').textContent=`Stockfish rechnet … ${Math.round(p*100)} %${p>.05?' · noch etwa '+Math.max(1,Math.round(el/p-el))+' s':''}`};
  const res=[];
  try{for(const g of pool){const E=await evalGame(g);res.push(judge(g,E))}}
  catch(e){$('anTxt').textContent='Die Analyse ist fehlgeschlagen. Lade die Seite neu und versuche es noch einmal.';an.running=false;return}
  an.step=null;an.running=false;$('anProg').hidden=true;
  const keep=an.results.filter(r=>!res.some(x=>x.g.id===r.g.id));an.results=keep.concat(res);
  buzz(20);coachView();
}
$('anBtn').onclick=()=>{buzz();runAnalysis()};
$('anMore').onclick=()=>{buzz();an.count+=10;runAnalysis()};
function coachOut(R){
  $('coachOut').hidden=false;const n=R.length;
  const bl=R.reduce((a,r)=>a+r.bl.filter(b=>!b.missed).length,0)/n,obl=R.reduce((a,r)=>a+r.oppBl,0)/n;
  const mmG=R.filter(r=>r.mm.length).length,mmN=R.reduce((a,r)=>a+r.mm.length,0);
  const qG=R.filter(r=>r.lost.q).length,pieceG=R.filter(r=>Object.keys(r.lost).length).length;
  const amG=R.filter(r=>r.am).length,thrG=R.filter(r=>r.thrown).length,schG=R.filter(r=>r.scholar).length;
  const early=R.filter(r=>r.first!=null&&r.first<=12).length;
  const losses=R.filter(r=>r.g.o==='L');
  $('cLead').textContent=bl>obl+.5?`Du machst mehr grobe Fehler als deine Gegner: ${bl.toFixed(1).replace('.',',')} pro Partie gegenüber ${obl.toFixed(1).replace('.',',')}.`
    :bl<obl-.5?`Du spielst sauberer als deine Gegner: ${bl.toFixed(1).replace('.',',')} grobe Fehler pro Partie, deine Gegner ${obl.toFixed(1).replace('.',',')}.`
    :`Du und deine Gegner macht ähnlich viele grobe Fehler: etwa ${bl.toFixed(1).replace('.',',')} pro Partie. Wer weniger patzt, gewinnt.`;
  $('cSub').textContent=`${n} Partien analysiert, davon ${R.filter(r=>r.g.o==='W').length} gewonnen und ${losses.length} verloren. Ein grober Fehler kostet mindestens 3 Bauern.`;
  const tiles=[[bl.toFixed(1).replace('.',','),'grobe Fehler pro Partie'],[(R.reduce((a,r)=>a+r.acpl,0)/n/100).toFixed(1).replace('.',','),'Bauern Verlust pro Zug'],[mmN,'Matts übersehen'],[R.reduce((a,r)=>a+r.bl.length,0),'Aufgaben im Training']];
  $('cTiles').innerHTML=tiles.map(([v,l])=>`<div class="kpi"><div class="num">${v}</div><div class="mute small">${l}</div></div>`).join('');
  const issues=[
    [qG,'Dame eingestellt','Bevor die Dame zieht: Greift eine gegnerische Figur dieses Feld an, vor allem ein Springer?',`in ${qG} von ${n} Partien`],
    [pieceG-qG,'Figuren ungedeckt stehen lassen','Vor jedem Zug fragen: Was kann mein Gegner danach schlagen?',qG?`in ${pieceG-qG} weiteren Partien`:`in ${pieceG} von ${n} Partien`],
    [mmG,'Matt übersehen','Bevor du schlägst: Prüf zuerst alle deine Schachs. Vielleicht ist es Matt.',`${mmN}× in ${mmG} Partien`],
    [amG,'Matt zugelassen','Vor jedem Zug alle Schachs des Gegners durchgehen, besonders auf deiner Grundreihe und auf f7 oder f2.',`in ${amG} Partien`],
    [thrG,'Gewinnstellung verschenkt','Wenn du klar vorne liegst: Figuren tauschen, nichts riskieren und auf Patt achten.',`in ${thrG} Partien`],
    [schG,'Schäfermatt kassiert','Gegen frühe Dame und Läufer auf c4: f7 sofort decken, zum Beispiel mit g6, Sf6 oder De7.',`${schG}×`],
    [early,'Früher grober Fehler','In den ersten 12 Zügen langsamer spielen und nur entwickeln: Springer, Läufer, rochieren.',`in ${early} Partien vor Zug 12`]
  ].filter(x=>x[0]>0).sort((a,b)=>b[0]-a[0]);
  $('cIssues').innerHTML=issues.slice(0,3).map(([c,t,_,d])=>`<div class="issue"><div class="cnt ${c>=n/2?'dn':''}">${c}</div><b>${t}</b><p class="mute">${d}</p></div>`).join('')||'<p class="mute">Keine auffälligen Muster gefunden. Stark!</p>';
  $('cTip').innerHTML=issues.length?`<b>Dein Fokus für die nächste Partie</b>${esc(issues[0][2])}`:'<b>Weiter so</b>Halte das Niveau und spiel längere Partien, um ruhiger zu rechnen.';
  $('s-gl').textContent=`${n} Partien`;
  $('cGames').innerHTML=R.slice().sort((a,b)=>b.g.t-a.g.t).map(r=>`<details><summary><span class="res ${r.g.o}">${r.g.o==='W'?'S':r.g.o==='D'?'R':'N'}</span><span>${esc(r.g.op)} <span class="mute small">${fmtD(r.g.t)}</span></span><span class="e ${r.bl.length?'dn':'up'}">${r.bl.length?r.bl.length+' Fehler':'sauber'}</span></summary>
    <ul>${r.bl.map(b=>`<li>Zug ${b.no}: <b>${esc(b.san)}</b>, ${esc(b.kind)}. Besser: <b>${esc(b.bestSan)}</b></li>`).join('')||'<li class="mute">Keine groben Fehler.</li>'}<li><a href="${esc(r.g.url)}">Partie ansehen</a></li></ul></details>`).join('');
}
$('toTrain').onclick=()=>{buzz();setView('train')};
$('goCoach').onclick=()=>{buzz();setView('coach')};

/* ---------- Training ---------- */
const pz={list:[],i:0,fen:'',sel:null,locked:false,solved:ls.get('pzSolved',{}),hint:false};
function trainView(){
  pz.list=an.results.slice().sort((a,b)=>b.g.t-a.g.t).flatMap(r=>r.bl.filter(b=>b.best).map(b=>({...b,g:r.g})));
  const has=pz.list.length>0;$('trainEmpty').hidden=has;$('trainBox').hidden=!has;if(!has)return;
  const open=pz.list.findIndex(p=>!pz.solved[p.g.id+':'+p.i]);pz.i=open<0?0:open;showPz();
}
function showPz(){
  const p=pz.list[pz.i];if(!p)return;pz.fen=p.fen;pz.sel=null;pz.locked=false;pz.hint=false;
  const side=p.fen.split(' ')[1]==='w'?'Weiß':'Schwarz';
  $('pzNo').textContent=`Aufgabe ${pz.i+1} von ${pz.list.length}`;
  $('pzTitle').textContent=p.missed?`${side} am Zug: Finde das Matt`:`${side} am Zug: Finde den besten Zug`;
  $('pzCtx').textContent=`Gegen ${p.g.op}, ${fmtD(p.g.t)}, Zug ${p.no}. In der Partie kam ${p.san} (${p.kind}).`;
  fb('Tippe die Figur an und dann das Zielfeld.');
  $('pzGame').href=p.g.url;$('pzNext').textContent=pz.i<pz.list.length-1?'Weiter':'Von vorn';
  const solved=Object.keys(pz.solved).filter(k=>pz.list.some(p=>p.g.id+':'+p.i===k)).length;
  $('pzOk').textContent=solved;$('pzLeft').textContent=pz.list.length-solved;
  drawBoard(p.prev?{last:p.prev}:{});
}
function fb(t,cls){const e=$('pzFb');e.textContent=t;e.className='fb'+(cls?' '+cls:'')}
function drawBoard(o={}){
  const c=new Chess(pz.fen),flip=pz.fen.split(' ')[1]==='b',files='abcdefgh';let h='';
  for(let r=0;r<8;r++)for(let f=0;f<8;f++){
    const rank=flip?r+1:8-r,file=flip?files[7-f]:files[f],sq=file+rank,pc=c.get(sq),light=(files.indexOf(file)+rank)%2===0;
    const cls=['sq',light?'l':'d'];if(o.last&&o.last.includes(sq))cls.push('last');if(pz.sel===sq)cls.push('sel');if(o.hint===sq)cls.push('hintsq');if(o.ok&&o.ok.includes(sq))cls.push('ok');if(o.bad&&o.bad.includes(sq))cls.push('bad');
    h+=`<button class="${cls.join(' ')}" data-sq="${sq}" aria-label="${sq}${pc?' '+PIECE[pc.type]:''}">${pc?`<span class="p ${pc.color}">${GLYPH[pc.type]}</span>`:''}${f===0?`<span class="co r">${rank}</span>`:''}${r===7?`<span class="co f">${file}</span>`:''}</button>`}
  const b=$('board');b.innerHTML=h;pz.opts=o;
  b.querySelectorAll('.sq').forEach(el=>el.onclick=()=>tapSq(el.dataset.sq));
}
async function tapSq(sq){
  if(pz.locked)return;const c=new Chess(pz.fen),pc=c.get(sq),turn=pz.fen.split(' ')[1];
  if(!pz.sel){if(pc&&pc.color===turn){pz.sel=sq;buzz(5);drawBoard(pz.opts)}return}
  if(pc&&pc.color===turn){pz.sel=sq===pz.sel?null:sq;drawBoard(pz.opts);return}
  const from=pz.sel;pz.sel=null;const mv=c.move({from,to:sq,promotion:'q'});
  if(!mv){drawBoard(pz.opts);return}
  const p=pz.list[pz.i],uci=from+sq+(mv.promotion&&mv.promotion!=='q'?mv.promotion:'');
  pz.locked=true;let ok=uci.slice(0,4)===p.best.slice(0,4);
  if(!ok){fb('Prüfe deinen Zug …');
    if(c.in_checkmate())ok=true;else{const e=await Engine.eval(c.fen(),9,300);const mine=-e.cp;ok=(CL(p.val)-CL(mine))<=60&&!(p.missed&&!(e.mate<0))}}
  const tmp=pz.fen;pz.fen=c.fen();
  if(ok){buzz([10,40,10]);pz.solved[p.g.id+':'+p.i]=1;ls.set('pzSolved',pz.solved);
    fb(uci.slice(0,4)===p.best.slice(0,4)?`Richtig! ${mv.san} ist der beste Zug.`:`Stark! ${mv.san} funktioniert auch. Stockfish wollte ${p.bestSan}.`,'ok');
    drawBoard({ok:[from,sq]});const solved=Object.keys(pz.solved).filter(k=>pz.list.some(q=>q.g.id+':'+q.i===k)).length;$('pzOk').textContent=solved;$('pzLeft').textContent=pz.list.length-solved}
  else{buzz(40);fb(`${mv.san} ist nicht der beste Zug. Versuch es noch einmal.`,'bad');drawBoard({bad:[from,sq]});
    setTimeout(()=>{pz.fen=tmp;pz.locked=false;drawBoard(p.prev?{last:p.prev}:{})},900)}
}
$('pzHint').onclick=()=>{const p=pz.list[pz.i];if(!p||pz.locked)return;buzz();pz.sel=null;drawBoard({...(p.prev?{last:p.prev}:{}),hint:p.best.slice(0,2)});fb(`Tipp: Zieh mit der markierten Figur (${PIECE[new Chess(p.fen).get(p.best.slice(0,2)).type]}).`)};
$('pzSol').onclick=()=>{const p=pz.list[pz.i];if(!p)return;buzz();pz.locked=true;const c=new Chess(p.fen);c.move({from:p.best.slice(0,2),to:p.best.slice(2,4),promotion:p.best[4]||'q'});pz.fen=c.fen();drawBoard({ok:[p.best.slice(0,2),p.best.slice(2,4)]});fb(`Lösung: ${p.bestSan}. In der Partie kam ${p.san}.`)};
$('pzNext').onclick=()=>{buzz();pz.i=(pz.i+1)%pz.list.length;showPz()};

/* ---------- Gruppe ---------- */
const grp={names:[],data:{},loading:false};
function groupView(){
  if(!grp.names.length)grp.names=ls.get('group',DEFAULT_GROUP.slice());
  $('ginput').value='';updateUrl();
  if(Object.keys(grp.data).length&&grp.names.every(n=>grp.data[n.toLowerCase()]))groupRender();else loadGroup();
}
async function loadGroup(){
  if(grp.loading)return;grp.loading=true;const names=grp.names.slice();
  for(let i=0;i<names.length;i++){const k=names[i].toLowerCase();if(grp.data[k])continue;
    $('gmsg').textContent=`Lade ${names[i]} (${i+1} von ${names.length}) …`;
    try{grp.data[k]=await loadPlayer(names[i],2)}catch(e){grp.data[k]={err:e.message==='404'?'nicht gefunden':'Fehler',user:names[i],uname:k,G:[],stats:{}}}
    groupRender()}
  grp.loading=false;$('gmsg').textContent=grp.names.length?'Zum Entfernen in der Rangliste nach links wischen oder auf × tippen.':'';groupRender();
}
function groupRender(){
  if(S.view!=='group')return;const m=S.mode==='all'?'r':S.mode,key=KEY[m];
  const P=grp.names.map(n=>grp.data[n.toLowerCase()]).filter(Boolean);$('gOut').hidden=!P.length;if(!P.length)return;
  const wk=Date.now()-7*864e5;
  const rows=P.map(p=>{const L=p.G.filter(g=>g.m===m),cur=p.stats[key]?.last??L.at(-1)?.my??null,before=L.filter(g=>g.t<wk).at(-1);
    const ch=cur!=null&&before?cur-before.my:(cur!=null&&L.length&&L[0].t>=wk&&L[0].chg==null?0:null);return {p,cur,ch,n:L.filter(g=>g.t>=wk).length}}).sort((a,b)=>(b.cur??-1)-(a.cur??-1));
  $('gTitle').textContent='Rangliste '+NAMES[m];
  $('gBody').innerHTML=rows.map((r,i)=>`<tr class="swipe" data-n="${esc(r.p.uname)}"><td>${i+1}</td><td><button class="nm" data-u="${esc(r.p.user)}"><span class="ava" data-av="${esc(r.p.avatar||'')}"></span>${esc(r.p.user)}${r.p.err?` <span class="dn small">${esc(r.p.err)}</span>`:''}</button></td>
    <td class="n num">${r.cur??'–'}</td><td class="n ${r.ch>0?'up':r.ch<0?'dn':'mute'}">${r.ch==null?'–':(r.ch>0?'+':'')+r.ch}</td><td class="n hide-sm mute">${r.n}</td><td class="n" style="width:44px"><button class="rm" aria-label="${esc(r.p.user)} entfernen">×</button></td></tr>`).join('');
  $('gBody').querySelectorAll('[data-av]').forEach(el=>avatar(el,el.dataset.av));
  $('gBody').querySelectorAll('.nm').forEach(b=>b.onclick=()=>{buzz();load(b.dataset.u).then(()=>setView('home'))});
  $('gBody').querySelectorAll('.rm').forEach(b=>b.onclick=()=>removeMember(b.closest('tr')));
  $('gBody').querySelectorAll('tr.swipe').forEach(swipe);
  const pw=rows.filter(r=>r.ch!=null&&r.n>=2).sort((a,b)=>b.ch-a.ch)[0];
  $('gPow').hidden=!pw||pw.ch<=0;if(pw&&pw.ch>0){$('gPow').innerHTML=`<span class="ava" id="powAv"></span><div><div class="small mute">Spieler der Woche · ${NAMES[m]}</div><b class="num" style="font-size:18px">${esc(pw.p.user)}</b> <span class="up">+${pw.ch} in 7 Tagen</span></div><svg width="28" height="28" viewBox="0 0 24 24" style="margin-left:auto"><path d="M5 4h14v3a5 5 0 0 1-4 4.9V14h2v3H7v-3h2v-2.1A5 5 0 0 1 5 7zM2 5h3v2a3 3 0 0 1-3-2zm17 0h3a3 3 0 0 1-3 2z" fill="#f2c94c"/><rect x="6" y="18" width="12" height="3" rx="1" fill="#f2c94c"/></svg>`;avatar($('powAv'),pw.p.avatar)}
  const seen=new Set(),duel={};const ids=new Set(P.map(p=>p.uname));
  P.forEach(p=>p.G.forEach(g=>{const o=g.op.toLowerCase();if(!ids.has(o)||seen.has(g.id))return;seen.add(g.id);
    const [a,b]=[p.uname,o].sort(),k=a+'|'+b;const d=duel[k]=duel[k]||{a,b,wa:0,wb:0,dr:0,n:0};d.n++;
    if(g.o==='D')d.dr++;else if((g.o==='W')===(p.uname===a))d.wa++;else d.wb++}));
  const nm=u=>(P.find(p=>p.uname===u)||{}).user||u;
  const D=Object.values(duel).sort((x,y)=>y.n-x.n);
  $('s-h2h').textContent=D.length?`${D.reduce((a,d)=>a+d.n,0)} Partien`:'';
  $('gH2h').innerHTML=D.map(d=>`<div class="duel"><span class="${d.wa>d.wb?'up':''}" style="font-weight:600">${esc(nm(d.a))}</span><span class="sc">${d.wa} : ${d.wb}</span><span class="r ${d.wb>d.wa?'up':''}" style="font-weight:600">${esc(nm(d.b))}</span><span class="small mute" style="grid-column:1/-1;text-align:center">${d.n} Partien${d.dr?`, ${d.dr} Remis`:''} in den letzten 2 Monaten</span></div>`).join('')||'<p class="mute small">Noch keine Partien untereinander in den letzten 2 Monaten.</p>';
}
function removeMember(tr){const n=tr.dataset.n;buzz(15);tr.classList.add('gone');
  setTimeout(()=>{grp.names=grp.names.filter(x=>x.toLowerCase()!==n);ls.set('group',grp.names);updateUrl();groupRender()},220)}
function swipe(tr){let x0=null,dx=0;
  tr.addEventListener('touchstart',e=>{x0=e.touches[0].clientX;dx=0;tr.style.transition='none'},{passive:true});
  tr.addEventListener('touchmove',e=>{if(x0==null)return;dx=Math.min(0,e.touches[0].clientX-x0);tr.style.transform=`translateX(${dx}px)`;tr.style.opacity=String(1+dx/300)},{passive:true});
  tr.addEventListener('touchend',()=>{tr.style.transition='';if(dx<-90)removeMember(tr);else{tr.style.transform='';tr.style.opacity=''}x0=null})}
$('gform').addEventListener('submit',e=>{e.preventDefault();buzz();
  const add=$('ginput').value.split(/[,\s]+/).map(s=>s.trim()).filter(Boolean);
  add.forEach(n=>{if(!grp.names.some(x=>x.toLowerCase()===n.toLowerCase()))grp.names.push(n)});
  ls.set('group',grp.names);$('ginput').value='';updateUrl();loadGroup()});

/* ---------- Start ---------- */
$('sform').addEventListener('submit',e=>{e.preventDefault();buzz();$('sinput').blur();load($('sinput').value).then(()=>{if(S.view==='group'||S.view==='train')setView('home');else setView(S.view)})});
const qs=new URLSearchParams(location.search);
const gq=qs.get('g');if(gq){grp.names=gq.split(',').map(s=>s.trim()).filter(Boolean);ls.set('group',grp.names)}
S.view=['home','coach','train','group'].includes(qs.get('v'))?qs.get('v'):'home';
document.querySelectorAll('.mode').forEach(b=>b.setAttribute('aria-pressed',b.dataset.m===S.mode));
drawNav();
const start=qs.get('u')||(location.hash.length>1?decodeURIComponent(location.hash.slice(1)):'')||ls.get('user','');
if(S.view==='group')setView('group');
if(start)load(start).then(()=>setView(S.view));else{msg('Gib oben deinen chess.com Namen ein, dann siehst du deine Statistiken.');setView(S.view)}
}
