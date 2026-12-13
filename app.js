import {Chessground} from './cg/chessground.min.js';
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
const VIEWS=[['home','Übersicht','<path d="M3 13h4v8H3zM10 8h4v13h-4zM17 3h4v18h-4z" fill="currentColor"/>'],['coach','Analyse','<path d="M12 2a5 5 0 0 1 5 5c0 2-1 3.2-2 4l-1 1v2h-4v-2l-1-1c-1-.8-2-2-2-4a5 5 0 0 1 5-5zm-2 14h4v2h-4zm0 3h4v2h-4z" fill="currentColor"/>'],['train','Training','<path d="M3 3h8v8H3zm10 0h8v8h-8zM3 13h8v8H3zm10 0h8v8h-8z" fill="currentColor" opacity=".9"/>'],['group','Gruppe','<circle cx="8" cy="8" r="3.5" fill="currentColor"/><circle cx="17" cy="9" r="3" fill="currentColor"/><path d="M1.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6zM14 20c.2-2.3-.6-4-2-5.3 1.2-.5 2.7-.7 4-.7 3.1 0 6 2 6 6z" fill="currentColor"/>']];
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
    used:my.length?(base+(inc||0)*my.length-my.at(-1)):null,cc:g.accuracies?{w:g.accuracies.white,b:g.accuracies.black}:null};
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
function setView(v){S.view=v;if(v!=='coach')stopPlay();drawNav();updateUrl();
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
  start(){if(this.w)return;this.w=new Worker('engine/stockfish-17.1-lite-single-03e3232.js');this.w.onmessage=e=>{this.cur&&this.cur(String(e.data))};
    ['uci','setoption name Hash value 32','setoption name MultiPV value 2','ucinewgame','isready'].forEach(c=>this.w.postMessage(c))},
  eval(fen,depth=14,ms=400){this.start();
    const job=()=>new Promise(res=>{const r={cp:0,mate:null,best:null,cp2:null};
      const to=setTimeout(()=>{this.w.postMessage('stop')},ms+2000);
      this.cur=line=>{
        if(line.startsWith('info')&&line.includes(' score ')&&line.includes(' pv ')){
          const k=+((line.match(/ multipv (\d+)/)||[])[1]||1),m=line.match(/score (cp|mate) (-?\d+)/);if(!m)return;
          const v=m[1]==='cp'?+m[2]:(+m[2]>0?10000-+m[2]:-10000-+m[2]);
          if(k===1){r.cp=v;r.mate=m[1]==='mate'?+m[2]:null;r.best=(line.match(/ pv (\S+)/)||[])[1]||r.best}else if(k===2)r.cp2=v}
        else if(line.startsWith('bestmove')){clearTimeout(to);const b=line.split(' ')[1];if(b&&b!=='(none)')r.best=b;this.cur=null;res(r)}};
      this.w.postMessage('position fen '+fen);this.w.postMessage(`go depth ${depth} movetime ${ms}`)});
    const p=this.q.then(job);this.q=p.catch(()=>{});return p}};

/* ---------- Bewertungsmodell ---------- */
const CLS={
  brilliant:['Brillant','!!','#1fb5a0','ist brillant'],great:['Großartig','!','#5b8bd0','ist großartig'],best:['Am besten','★','#81b64c','ist der beste Zug'],
  excellent:['Exzellent','✓','#96bc4b','ist exzellent'],good:['Gut','✓','#6f8f50','ist gut'],book:['Theorie','≡','#a88865','ist ein Theoriezug'],forced:['Erzwungen','→','#8a8884','ist erzwungen'],
  inaccuracy:['Ungenau','?!','#e8b931','ist ungenau'],mistake:['Fehler','?','#e58a2b','ist ein Fehler'],miss:['Verpasst','✕','#e8604c','ist eine verpasste Chance'],blunder:['Patzer','??','#ca3431','ist ein Patzer']};
const ORDER=['brilliant','great','best','excellent','good','book','forced','inaccuracy','mistake','miss','blunder'];
const BAD=new Set(['inaccuracy','mistake','miss','blunder']);
const VAL={p:1,n:3,b:3,r:5,q:9,k:0};
const ART={q:'die Dame',r:'der Turm',b:'der Läufer',n:'der Springer',p:'ein Bauer'};
/* Steigung aus dem Abgleich mit chess.com-Analysen (Wertung um 450) */
const kOf=r=>Math.max(.004,Math.min(.0075,.004+.000001*(r||800)));
function EP(cp,rating){if(cp>=9000)return 1;if(cp<=-9000)return 0;const c=Math.max(-2000,Math.min(2000,cp));return 1/(1+Math.exp(-kOf(rating)*c))}
const SV=d=>`<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const SYM={best:'<svg viewBox="0 0 24 24"><path fill="#fff" d="M12 1.8l3.1 6.6 7.1.8-5.3 4.9 1.5 7.1L12 17.6l-6.4 3.6 1.5-7.1L1.8 9.2l7.1-.8z"/></svg>',
  excellent:SV('<path d="M5 12.5l4.5 4.5L19 7"/>'),good:SV('<path d="M5 12.5l4.5 4.5L19 7"/>'),
  book:SV('<path stroke-width="2.6" d="M3 5.5c3-1.3 6-1.3 9 .8 3-2.1 6-2.1 9-.8V19c-3-1.3-6-1.3-9 .8-3-2.1-6-2.1-9-.8zM12 6.3v13.5"/>'),
  forced:SV('<path d="M4 12h15M13 6l6 6-6 6"/>'),miss:SV('<path d="M6 6l12 12M18 6L6 18"/>')};
const symOf=c=>SYM[c]||CLS[c][1];
const icoHtml=(c,extra='')=>`<span class="ic ${extra}" style="background:${CLS[c][2]}">${symOf(c)}</span>`;
const de=s=>String(s||'').replace(/[KQRBN]/g,c=>({K:'K',Q:'D',R:'T',B:'L',N:'S'}[c]));
const evTxt=cp=>cp>=9000?'M'+(10000-cp):cp<=-9000?'-M'+(10000+cp):(cp>0?'+':'')+(cp/100).toFixed(1);
function sanOf(fen,uci){try{const c=new Chess(fen);const m=c.move({from:uci.slice(0,2),to:uci.slice(2,4),promotion:uci[4]||'q'});return m?m.san:uci}catch(e){return uci}}
/* Opfer: Nach dem Zug kann der Gegner eine eigene Figur (kein Bauer) mit Gewinn schlagen, egal ob die gezogene
   Figur oder eine, die durch den Zug ungeschützt wurde. Was vorher schon hing und was der Zug selbst geschlagen hat,
   zählt nicht mit. Königszüge sind nie Opfer. */
function hangGain(fen){let c;try{c=new Chess(fen)}catch(e){return 0}let most=0;
  for(const x of c.moves({verbose:true})){if(!x.captured||x.captured==='p'||x.captured==='k')continue;
    c.move(x);const back=c.moves({verbose:true}).some(y=>y.to===x.to&&y.captured);c.undo();
    most=Math.max(most,back?VAL[x.captured]-VAL[x.piece]:VAL[x.captured])}
  return most}
const flipTurn=fen=>{const p=fen.split(' ');p[1]=p[1]==='w'?'b':'w';p[3]='-';return p.join(' ')};
function sacrifice(fenBefore,fenAfter,m){
  if(m.promotion||m.piece==='k')return false;
  const after=hangGain(fenAfter)-(m.captured?VAL[m.captured]:0);if(after<2)return false;
  return after-hangGain(flipTurn(fenBefore))>=2;
}
async function evalGame(g,onStep){
  const key='sfa3:'+g.id;const cached=ls.get(key,null);
  const {sans}=parsePgn(g.pgn);const c=new Chess();const fens=[c.fen()],moves=[],legal=[];
  for(const s of sans){legal.push(c.moves().length);const m=c.move(s,{sloppy:true});if(!m)break;moves.push(m);fens.push(c.fen())}
  let ev;
  if(cached&&cached.length===fens.length)ev=cached.map(a=>({cp:a[0],mate:a[1],best:a[2],cp2:a[3]}));
  else{ev=[];for(let i=0;i<fens.length;i++){const t=new Chess(fens[i]);
      if(t.in_checkmate())ev.push({cp:-10000,mate:0,best:null,cp2:null});else if(t.game_over())ev.push({cp:0,mate:null,best:null,cp2:null});else ev.push(await Engine.eval(fens[i]));
      onStep&&onStep(i+1,fens.length)}
    ls.set(key,ev.map(e=>[e.cp,e.mate,e.best,e.cp2]))}
  return classify(g,fens,moves,legal,ev);
}
function classify(g,fens,moves,legal,ev){
  const rW=g.col==='w'?g.my:g.opr,rB=g.col==='w'?g.opr:g.my;const P=[];let bookRun=true;
  for(let i=0;i<moves.length;i++){
    const m=moves[i],col=m.color,r=col==='w'?rW:rB,eB=ev[i],eA=ev[i+1];
    const uci=m.from+m.to+(m.promotion||''),best=eB.best;
    const isBest=!!best&&best.slice(0,4)===uci.slice(0,4);
    const epB=EP(eB.cp,r),epA=EP(-eA.cp,r);let loss=isBest?0:Math.max(0,epB-epA);
    let cls=loss<=0?'best':loss<=.02?'excellent':loss<=.05?'good':loss<=.10?'inaccuracy':loss<=.20?'mistake':'blunder';
    if(isBest)cls='best';
    const prev=P[i-1];
    if(bookRun&&i<6&&loss<=.03)cls='book';else bookRun=false;
    if(legal[i]===1)cls='forced';
    else if(prev&&prev.loss>=.10&&loss>=.10&&epA>=(1-prev.epB)-.03)cls='miss';
    const recap=prev&&prev.m.captured&&prev.m.to===m.to;
    if(cls==='best'||cls==='excellent'){
      const gap=eB.cp2==null?0:epB-EP(eB.cp2,r);
      /* Brillant: ein Figurenopfer, das als einziger Zug ein erzwungenes Matt bringt, oder ein Opfer,
         nach dem man gut steht, das nicht schon in klarer Gewinnstellung kommt und besser ist als der zweitbeste Zug */
      const sac=sacrifice(fens[i],fens[i+1],m);
      const mateSac=sac&&isBest&&eA.mate!=null&&eA.mate<0&&!(eB.cp2!=null&&eB.cp2>=9000);
      if(sac&&(mateSac||(epA>=.5&&epB<.90&&(eB.cp2==null||gap>=.03))))cls='brilliant';
      else if(isBest&&!recap&&epB<.97&&(gap>=.30||(gap>=.15&&prev&&prev.loss>=.08)))cls='great';
    }
    /* Begruendung */
    let why='';const bestSan=best?sanOf(fens[i],best):'';
    if(BAD.has(cls)){
      if(eB.mate>0&&!(eA.cp<=-9000))why=`Hier gab es Matt in ${eB.mate}.`;
      else if(eA.mate>0&&eA.mate<=5)why=`Danach gibt es Matt in ${eA.mate} für den Gegner.`;
      else{const rep=eA.best;if(rep){const t=new Chess(fens[i+1]);const p=t.get(rep.slice(2,4));if(p&&p.color===col&&p.type!=='p'&&VAL[p.type]>=3){
          const ex=t.move({from:rep.slice(0,2),to:rep.slice(2,4),promotion:'q'});const back=ex&&t.moves({verbose:true}).some(x=>x.to===rep.slice(2,4)&&x.captured&&VAL[ex.piece]>=VAL[p.type]);
          if(!back)why=`Danach geht ${ART[p.type]} verloren.`}}
        if(!why&&best){const t=new Chess(fens[i]);const p=t.get(best.slice(2,4));if(p&&p.color!==col&&VAL[p.type]>=3)why=`Mit ${de(bestSan)} hättest du ${ART[p.type].replace('der ','den ')} geschlagen.`}}
      if(cls==='miss'&&!why)why='Der Gegner hatte gerade einen Fehler gemacht, das wurde nicht ausgenutzt.';
      if(!why&&(cls==='mistake'||cls==='blunder')){const w0=(fens[i].split(' ')[1]==='w'?1:-1)*eB.cp,w1=(fens[i+1].split(' ')[1]==='w'?1:-1)*eA.cp;why=`Die Bewertung kippt von ${evTxt(w0)} auf ${evTxt(w1)}.`}
    }else if(cls==='brilliant')why=eA.mate!=null&&eA.mate<0?`Ein Figurenopfer, das Matt erzwingt!`:'Ein starkes Figurenopfer!';
    else if(cls==='great')why=prev&&prev.loss>=.08?'Der einzige Zug, der den Fehler des Gegners bestraft.':'Der einzige gute Zug in dieser Stellung.';
    else if(cls==='forced')why='Es gab nur diesen einen Zug.';
    else if(cls==='book')why='Ein bekannter Eröffnungszug.';
    else if(cls==='best')why='Genau der Zug, den Stockfish auch spielt.';
    else why=`Stockfish bevorzugt ${de(bestSan)}, der Unterschied ist klein.`;
    const acc=Math.max(0,Math.min(100,103.1668*Math.exp(-.04354*(loss*220))-3.1669));
    P.push({i,m,san:m.san,uci,col,cls,loss,epB,epA,best,bestSan,why,acc,fenB:fens[i],fenA:fens[i+1],no:Math.floor(i/2)+1,mine:col===g.col,evW:(fens[i+1].split(' ')[1]==='w'?1:-1)*eA.cp,mateBefore:eB.mate,mateAfter:eA.mate,cpB:eB.cp,cpA:-eA.cp,cp2:eB.cp2,isBest,legal:legal[i],r});
  }
  const acc=col=>{const a=P.filter(p=>p.col===col).map(p=>p.acc);if(!a.length)return null;const mean=a.reduce((x,y)=>x+y,0)/a.length;const hm=a.length/a.reduce((x,y)=>x+1/Math.max(y,5),0);return (mean+hm)/2};
  const counts={w:{},b:{}};P.forEach(p=>counts[p.col][p.cls]=(counts[p.col][p.cls]||0)+1);
  return {g,P,fens,accW:acc('w'),accB:acc('b'),counts,startW:(ev[0].cp)};
}
const AN={};/* id -> Analyse */
function cachedAn(g){if(AN[g.id])return AN[g.id];const c=ls.get('sfa3:'+g.id,null);if(!c)return null;
  const {sans}=parsePgn(g.pgn);const ch=new Chess();const fens=[ch.fen()],moves=[],legal=[];for(const s of sans){legal.push(ch.moves().length);const m=ch.move(s,{sloppy:true});if(!m)break;moves.push(m);fens.push(ch.fen())}
  if(c.length!==fens.length)return null;return AN[g.id]=classify(g,fens,moves,legal,c.map(a=>({cp:a[0],mate:a[1],best:a[2],cp2:a[3]})))}
const myAcc=a=>a.g.col==='w'?a.accW:a.accB;

function coachReset(){rv.g=null;rv.A=null;listN=12}
/* ---------- Analyse: Liste ---------- */
let listN=12;
function coachView(){
  if(!S.P)return;$('alist').hidden=!!rv.g;$('review').hidden=!rv.g;if(rv.g)return;
  const L=sel().filter(g=>g.mv>=3).slice().reverse();
  $('glist').innerHTML=L.slice(0,listN).map(g=>{const a=cachedAn(g);return `<button class="gi press" data-id="${esc(g.id)}"><span class="res ${g.o}">${g.o==='W'?'S':g.o==='D'?'R':'N'}</span>
    <span><span class="o">${esc(g.op)} <span class="mute">(${esc(g.opr)})</span></span><br><span class="small mute">${fmtD(g.t)} · ${NAMES[g.m]} · ${g.mv} Züge · ${esc(nice(g.eco).slice(0,38))}</span></span>
    <span class="acc">${a?`${myAcc(a).toFixed(1).replace('.',',')}<small>Genauigkeit</small>`:'<span class="up" style="font-size:14px">Analysieren ›</span>'}</span></button>`}).join('')||'<p class="mute">Keine Partien in diesem Modus.</p>';
  $('gmore').hidden=L.length<=listN;
  $('glist').querySelectorAll('.gi').forEach(b=>b.onclick=()=>{buzz();openReview(S.G.find(g=>g.id===b.dataset.id))});
  patterns();
}
$('gmore').onclick=()=>{buzz();listN+=12;coachView()};

/* ---------- Muster ---------- */
let patRunning=false;
function patterns(){
  const L=sel().filter(g=>g.mv>=3).slice().reverse().slice(0,30);const A=L.map(cachedAn).filter(Boolean);
  $('patRun').disabled=patRunning;$('patRun').textContent=A.length?'10 weitere analysieren':'Letzte 10 Partien analysieren';
  if(!A.length){$('s-pat').textContent='noch keine Analyse';$('patSub').textContent='Analysiere ein paar Partien, dann zeige ich dir, welche Fehler sich wiederholen.';$('patIssues').innerHTML='';$('patTip').hidden=true;return}
  const n=A.length,mine=a=>a.P.filter(p=>p.mine);
  const per=c=>A.reduce((s,a)=>s+mine(a).filter(p=>p.cls===c).length,0)/n;
  const has=f=>A.filter(a=>mine(a).some(f)).length;
  const qG=has(p=>p.cls==='blunder'&&/die Dame/.test(p.why)),pG=has(p=>(p.cls==='blunder'||p.cls==='mistake')&&/verloren/.test(p.why));
  const mmG=has(p=>BAD.has(p.cls)&&/Hier gab es Matt/.test(p.why)),amG=has(p=>BAD.has(p.cls)&&/Matt in \d+ für den Gegner/.test(p.why));
  const missG=has(p=>p.cls==='miss'),thrG=A.filter(a=>a.g.o!=='W'&&mine(a).some(p=>p.epB>=.85)).length;
  const early=A.filter(a=>{const f=mine(a).find(p=>p.cls==='blunder'||p.cls==='mistake');return f&&f.no<=12}).length;
  const sch=A.filter(a=>{const l=a.P.at(-1);return a.g.o==='L'&&a.g.res==='checkmated'&&a.P.length<=30&&l&&l.m.piece==='q'&&/f[27]/.test(l.m.to)}).length;
  const accAvg=A.reduce((s,a)=>s+myAcc(a),0)/n;
  $('s-pat').textContent=`${n} Partien · Ø ${accAvg.toFixed(1).replace('.',',')} Genauigkeit`;
  $('patSub').textContent=`Im Schnitt pro Partie: ${per('blunder').toFixed(1).replace('.',',')} Patzer, ${per('mistake').toFixed(1).replace('.',',')} Fehler, ${per('miss').toFixed(1).replace('.',',')} verpasste Chancen.`;
  const issues=[[qG,'Dame verloren','Bevor die Dame zieht: Greift eine gegnerische Figur dieses Feld an, vor allem ein Springer?'],
    [pG-qG,'Figuren hängen lassen','Vor jedem Zug fragen: Was kann mein Gegner danach schlagen?'],
    [missG,'Fehler des Gegners nicht bestraft','Wenn der Gegner zieht, zuerst fragen: Was steht jetzt ungedeckt? Kann ich etwas schlagen?'],
    [mmG,'Matt übersehen','Bevor du schlägst, prüf alle deine Schachs. Vielleicht ist es Matt.'],
    [amG,'Matt zugelassen','Vor jedem Zug die Schachs des Gegners prüfen, besonders auf der Grundreihe und auf f7 oder f2.'],
    [thrG,'Gewinnstellung verschenkt','Wenn du klar vorne liegst: tauschen, nichts riskieren, auf Patt achten.'],
    [sch,'Schäfermatt kassiert','Gegen frühe Dame und Läufer auf c4: f7 sofort decken, zum Beispiel mit g6, Sf6 oder De7.'],
    [early,'Früher Fehler in der Eröffnung','In den ersten 12 Zügen nur entwickeln: Springer, Läufer, rochieren.']].filter(x=>x[0]>0).sort((a,b)=>b[0]-a[0]);
  $('patIssues').innerHTML=issues.slice(0,3).map(([c,t])=>`<div class="issue"><div class="cnt ${c>=n/2?'dn':''}">${c}</div><b>${t}</b><p class="mute">in ${c} von ${n} Partien</p></div>`).join('')||'<p class="mute">Keine auffälligen Muster. Stark!</p>';
  $('patTip').hidden=false;$('patTip').innerHTML=issues.length?`<b>Dein Fokus für die nächste Partie</b>${esc(issues[0][2])}`:'<b>Weiter so</b>Spiel längere Partien, um ruhiger zu rechnen.';
}
$('patRun').onclick=async()=>{if(patRunning)return;buzz();patRunning=true;$('patRun').disabled=true;$('patProg').hidden=false;
  const todo=sel().filter(g=>g.mv>=3).slice().reverse().filter(g=>!cachedAn(g)).slice(0,10);
  for(let k=0;k<todo.length;k++){const g=todo[k];
    try{AN[g.id]=await evalGame(g,(i,n)=>{const p=(k+i/n)/todo.length;$('patBar').style.width=(p*100).toFixed(1)+'%';$('patTxt').textContent=`Partie ${k+1} von ${todo.length} · ${Math.round(p*100)} %`})}catch(e){}}
  patRunning=false;$('patProg').hidden=true;buzz(20);coachView()};

/* ---------- Analyse: Partie ---------- */
const rv={g:null,A:null,i:0,cg:null,best:false,play:null,mode:'sum'};
/* Töne: selbst erzeugt, keine fremden Dateien */
const Snd={ctx:null,on:ls.get('snd',true),out:null,rev:null,
  ac(){if(!this.ctx){const C=window.AudioContext||window.webkitAudioContext;if(!C)return null;const c=this.ctx=new C();
      /* Ausgang mit leichtem Kompressor und kleinem Hall für Glocken */
      const comp=c.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=3;comp.connect(c.destination);this.out=comp;
      const len=Math.floor(c.sampleRate*1.6),ir=c.createBuffer(2,len,c.sampleRate);
      for(let ch=0;ch<2;ch++){const d=ir.getChannelData(ch);for(let i=0;i<len;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/len,3.2)}
      const cv=c.createConvolver();cv.buffer=ir;const wet=c.createGain();wet.gain.value=.35;cv.connect(wet).connect(comp);this.rev=cv}
    if(this.ctx.state==='suspended')this.ctx.resume();return this.ctx},
  noise(dur){const c=this.ctx,n=Math.floor(c.sampleRate*dur),b=c.createBuffer(1,n,c.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=Math.random()*2-1;const s=c.createBufferSource();s.buffer=b;return s},
  env(t0,vol,att,dec){const g=this.ctx.createGain();g.gain.setValueAtTime(0,t0);g.gain.linearRampToValueAtTime(vol,t0+att);g.gain.exponentialRampToValueAtTime(.0008,t0+att+dec);return g},
  /* Holzklang: kurzer Anschlag, Körper und Resonanz des Bretts */
  wood(t0,vol=1,pitch=1){const c=this.ctx;
    const n=this.noise(.08),bp=c.createBiquadFilter();bp.type='bandpass';bp.frequency.value=2400*pitch;bp.Q.value=.9;n.connect(bp).connect(this.env(t0,.55*vol,.001,.025)).connect(this.out);n.start(t0);
    const n2=this.noise(.12),lp=c.createBiquadFilter();lp.type='lowpass';lp.frequency.value=900*pitch;n2.connect(lp).connect(this.env(t0,.9*vol,.002,.06)).connect(this.out);n2.start(t0);
    [[185,.55,.09],[420,.22,.05],[760,.1,.035]].forEach(([f,v,d])=>{const o=c.createOscillator();o.type='sine';o.frequency.setValueAtTime(f*pitch*1.15,t0);o.frequency.exponentialRampToValueAtTime(f*pitch,t0+.03);o.connect(this.env(t0,v*vol,.002,d)).connect(this.out);o.start(t0);o.stop(t0+d+.05)})},
  bell(t0,f,vol=.16,dur=1.1,rev=true){const c=this.ctx;
    [[1,1],[2.76,.35],[5.4,.12]].forEach(([m,v])=>{const o=c.createOscillator();o.type='sine';o.frequency.value=f*m;const g=this.env(t0,vol*v,.004,dur/m);o.connect(g);g.connect(this.out);if(rev)g.connect(this.rev);o.start(t0);o.stop(t0+dur+.1)})},
  sparkle(t0,dur=.7){const c=this.ctx,n=this.noise(dur),hp=c.createBiquadFilter();hp.type='highpass';hp.frequency.value=7000;const g=this.env(t0,.06,.05,dur);n.connect(hp).connect(g);g.connect(this.out);g.connect(this.rev);n.start(t0)},
  play(kind){if(!this.on)return;const c=this.ac();if(!c)return;const t=c.currentTime+.01;
    if(kind==='move')this.wood(t,.9,1);
    else if(kind==='capture'){this.wood(t,1.15,1.25);this.wood(t+.035,.6,.85)}
    else if(kind==='castle'){this.wood(t,.85,1);this.wood(t+.12,.8,.92)}
    else if(kind==='check'){this.wood(t,1,1.05);this.bell(t+.02,1319,.07,.45)}
    else if(kind==='promote'){this.wood(t,.9,1);this.bell(t+.05,784,.09,.5);this.bell(t+.15,1175,.09,.6)}
    else if(kind==='end'){this.wood(t,1,1);[523,659,784,1047].forEach((f,k)=>this.bell(t+.12+k*.07,f,.08,1.6))}
    /* Auszeichnungen: kommen nach dem Zugklang */
    else if(kind==='brilliant'){const s=t+.22;[1319,1568,1976,2637].forEach((f,k)=>this.bell(s+k*.075,f,.09,1.4));this.bell(s+.32,659,.07,1.8);this.bell(s+.32,988,.05,1.8);this.sparkle(s+.05,.9)}
    else if(kind==='great'){const s=t+.2;this.bell(s,1175,.1,1.1);this.bell(s+.11,1760,.09,1.3)}}};
function sndIco(){$('sndIco').innerHTML=Snd.on?'<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>':'<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 6M22 9l-5 6"/>'}
$('sndBtn').onclick=()=>{Snd.on=!Snd.on;ls.set('snd',Snd.on);sndIco();if(Snd.on)Snd.play('move')};sndIco();
function moveSound(p,last){const f=p.m.flags||'';if(last&&/#/.test(p.san))return'end';if(/\+|#/.test(p.san))return'check';if(/k|q/.test(f))return'castle';if(/p/.test(f)||p.m.promotion)return'promote';if(/c|e/.test(f))return'capture';return'move'}
function playIco(){$('playIco').innerHTML=rv.play?'<path d="M8 5v14M16 5v14"/>':'<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>';$('nPlay').classList.toggle('on',!!rv.play)}
function stopPlay(){if(rv.play){clearInterval(rv.play);rv.play=null;playIco()}}
function startPlay(){if(!rv.A)return;rvMode('rev');if(rv.i>=rv.A.P.length)goPly(0);rv.play=setInterval(()=>{if(!rv.A||rv.i>=rv.A.P.length){stopPlay();return}goPly(rv.i+1)},1400);playIco();goPly(rv.i+1)}
$('nPlay').onclick=()=>{buzz(4);rv.play?stopPlay():startPlay()};
/* Navigation sitzt auf dem Handy direkt unter dem Brett */
const mqM=window.matchMedia('(max-width:900px)');
function placeNav(){const n=$('navb');(mqM.matches?$('navSlotM'):$('navSlotD')).prepend(n)}
mqM.addEventListener?mqM.addEventListener('change',placeNav):mqM.addListener(placeNav);placeNav();
function rvMode(m){rv.mode=m;$('rvSum').hidden=m!=='sum';$('rvRev').hidden=m!=='rev';$('sumBtn').classList.toggle('on',m==='sum');if(rv.A){drawGraph();drawGraphCursor()}}
function figSan(san,col){const pc=/^[KQRBN]/.test(san)?san[0].toLowerCase():'';return pc?`<span class="fg ${pc}${col}"></span>${esc(de(san.slice(1)))}`:esc(de(san))}
const QUIET=new Set(['best','excellent','good']);
async function openReview(g){
  if(!g)return;stopPlay();rv.g=g;rv.A=null;rv.i=0;$('alist').hidden=true;$('review').hidden=false;window.scrollTo({top:0});
  $('rvTitle').textContent=`${g.col==='w'?S.P.user:g.op} gegen ${g.col==='w'?g.op:S.P.user} · ${fmtD(g.t)} · ${NAMES[g.m]}`;
  $('rvMain').hidden=true;
  let A=cachedAn(g);
  if(!A){$('rvLoad').hidden=false;const t0=Date.now();
    try{A=await evalGame(g,(i,n)=>{if(rv.g!==g)return;$('rvBar').style.width=(i/n*100).toFixed(1)+'%';const el=(Date.now()-t0)/1000,p=i/n;$('rvTxt').textContent=`Zug ${Math.ceil(i/2)} von ${Math.ceil(n/2)}${p>.08?' · noch etwa '+Math.max(1,Math.round(el/p-el))+' s':''}`});AN[g.id]=A}
    catch(e){$('rvTxt').textContent='Die Analyse ist fehlgeschlagen. Lade die Seite neu und versuche es noch einmal.';return}}
  if(rv.g!==g)return;rv.A=A;$('rvLoad').hidden=true;$('rvMain').hidden=false;buzz(15);
  const ori=g.col==='w'?'white':'black';
  if(!rv.cg)rv.cg=Chessground($('rvBoard'),{viewOnly:true,coordinates:true,animation:{enabled:true,duration:200},highlight:{lastMove:true,check:true},drawable:{enabled:false,visible:true}});
  rv.cg.set({orientation:ori});
  const nm=c=>c===g.col?S.P.user:g.op,rt=c=>c===g.col?g.my:g.opr;
  const top=g.col==='w'?'b':'w',bot=g.col;
  const pn=c=>`<span class="av ${c==='w'?'w':'k'}">${c==='w'?'♔':'♚'}</span><span>${esc(nm(c))}</span><span class="r">(${rt(c)})</span>`;
  $('rvTop').innerHTML=pn(top);$('rvBot').innerHTML=pn(bot);
  const accBox=(c,v)=>`<div class="pl"><b>${esc(nm(c))}</b><span class="accb ${c==='w'?'w':'k'}">${v==null?'–':v.toFixed(1).replace('.',',')}</span></div>`;
  $('rvPlayers').innerHTML=accBox('w',A.accW)+`<div class="small mute">Genauigkeit${g.cc?`<br><span style="font-size:11px">chess.com: ${g.cc.w.toFixed(1).replace('.',',')} / ${g.cc.b.toFixed(1).replace('.',',')}</span>`:''}</div>`+accBox('b',A.accB);
  $('ctab').innerHTML=ORDER.map(c=>`<tr><td>${CLS[c][0]}</td><td class="n" style="color:${CLS[c][2]}">${A.counts.w[c]||0}</td><td class="ico">${icoHtml(c)}</td><td class="n" style="color:${CLS[c][2]}">${A.counts.b[c]||0}</td></tr>`).join('');
  $('mlist').innerHTML=A.P.reduce((h,p,k)=>h+(p.col==='w'?`<span class="no">${p.no}.</span>`:'')+(k===0&&p.col==='b'?'<span class="no">1.</span><span></span>':'')+`<button class="mv" data-k="${k+1}">${QUIET.has(p.cls)?'':icoHtml(p.cls)}<span class="san" style="${QUIET.has(p.cls)?'':'color:'+CLS[p.cls][2]}">${figSan(p.san,p.col)}</span></button>`,'');
  $('mlist').querySelectorAll('.mv').forEach(b=>b.onclick=()=>{buzz(4);stopPlay();rvMode('rev');goPly(+b.dataset.k)});
  rvMode('sum');goPly(0,true);
}
$('rvStart').onclick=()=>{buzz();rvMode('rev');goPly(Math.max(1,rv.i))};
$('sumBtn').onclick=()=>{buzz(4);stopPlay();rvMode(rv.mode==='sum'?'rev':'sum')};
$('bestBtn').onclick=()=>{buzz(4);rv.best=!rv.best;$('bestBtn').classList.toggle('on',rv.best);if(rv.mode==='sum')rvMode('rev');goPly(rv.i,true)};
$('rvNextBig').onclick=()=>{buzz(4);stopPlay();goPly(rv.i+1)};
/* Hervorhebung für brillante und großartige Züge: Feld eingefärbt, großes Symbol, Schriftzug */
function sqPos(sq){const f='abcdefgh'.indexOf(sq[0]),r=+sq[1]-1,w=rv.g.col==='w';return {x:(w?f:7-f)*12.5,y:(w?7-r:r)*12.5}}
function showFx(p,animate){const fx=$('rvFx');
  const special=p&&(p.cls==='brilliant'||p.cls==='great');
  rv.cg.set({highlight:{lastMove:true,check:true,custom:special?new Map([[p.m.to,'mk-'+p.cls],[p.m.from,'mk-'+p.cls+' mk-from']]):new Map()}});
  if(!special||!animate){fx.hidden=true;return}
  const {x,y}=sqPos(p.m.to),col=CLS[p.cls][2];
  fx.hidden=false;fx.style.left=x+'%';fx.style.top=y+'%';fx.style.setProperty('--c',col);fx.className='fx '+p.cls;
  fx.querySelector('.fxbig').innerHTML=`<span style="background:${col}">${symOf(p.cls)}</span>`;
  const pill=fx.querySelector('.fxpill');pill.textContent=CLS[p.cls][0];pill.classList.toggle('below',y<12.5);pill.classList.toggle('left',x>=75);pill.classList.toggle('right',x<12.5);
  fx.querySelector('.fxsp').innerHTML=p.cls==='brilliant'?Array.from({length:10},(_,k)=>`<i style="--a:${k*36}deg;--d:${(k%3)*40}ms"></i>`).join(''):'';
  fx.classList.remove('run');void fx.offsetWidth;fx.classList.add('run');
  clearTimeout(showFx.t);showFx.t=setTimeout(()=>{fx.hidden=true},2400)}
function goPly(i,quiet){
  const A=rv.A;if(!A)return;i=Math.max(0,Math.min(A.P.length,i));const prev=rv.i;rv.i=i;
  const p=i>0?A.P[i-1]:null,fen=i>0?p.fenA:A.fens[0];const turn=fen.split(' ')[1]==='w'?'white':'black';
  const nx=i<A.P.length?A.P[i]:null;
  const ch=new Chess(fen);const shapes=[];
  if(p&&BAD.has(p.cls)&&p.best)shapes.push({orig:p.best.slice(0,2),dest:p.best.slice(2,4),brush:'green'});
  if(rv.best&&nx&&nx.best)shapes.push({orig:nx.best.slice(0,2),dest:nx.best.slice(2,4),brush:'blue'});
  rv.cg.set({fen,turnColor:turn,lastMove:p?[p.m.from,p.m.to]:undefined,check:ch.in_check(),drawable:{autoShapes:shapes}});
  const step=Math.abs(i-prev)===1,special=p&&(p.cls==='brilliant'||p.cls==='great');
  if(!quiet&&p&&step&&i>prev)Snd.play(moveSound(p,i===A.P.length));
  else if(!quiet&&p&&step)Snd.play('move');
  if(!quiet&&special&&i>=prev)Snd.play(p.cls);
  showFx(p,!quiet&&special);
  /* Abzeichen */
  const bd=$('rvBadge');if(p){const f='abcdefgh'.indexOf(p.m.to[0]),r=+p.m.to[1]-1,w=rv.g.col==='w';
    const x=(w?f:7-f)+1,y=w?7-r:r;bd.hidden=false;bd.style.left=Math.min(x*12.5,94)+'%';bd.style.top=Math.max(y*12.5,5)+'%';bd.style.background=CLS[p.cls][2];bd.innerHTML=symOf(p.cls);bd.classList.remove('pop','late');void bd.offsetWidth;bd.classList.add('pop');if(special&&!quiet)bd.classList.add('late')}else bd.hidden=true;
  /* Balken */
  const cpW=p?p.evW:A.startW;const e=EP(cpW,1500);$('ebW').style.height=(e*100)+'%';
  const t=evTxt(cpW);$('ebT').textContent=cpW<0?t.replace('-',''):'';$('ebB').textContent=cpW>=0?t.replace('+',''):'';
  const flip=rv.g.col==='b';$('ebar').style.transform=flip?'rotate(180deg)':'';$('ebT').style.transform=$('ebB').style.transform=flip?'rotate(180deg)':'';
  /* Text */
  $('bestRow').hidden=!rv.best;$('bestRow').innerHTML=nx&&nx.bestSan?`Bester Zug für ${nx.col==='w'?'Weiß':'Schwarz'}: <b>${figSan(nx.bestSan,nx.col)}</b> <span class="mute">(blauer Pfeil, ${evTxt(p?p.evW:A.startW)})</span>`:'Die Partie ist hier zu Ende.';const bestL='';
  if(!p)$('fbx').innerHTML=`<span class="ic" style="background:#5a5752">▶</span><div><h3>Startstellung</h3></div><p>Drück auf Nächste, tippe auf einen Zug oder lass die Partie mit Play ablaufen. Pfeiltasten gehen auch.</p>${bestL}`;
  else{const who=p.mine?'':`<span class="mute small">${esc(rv.g.op)}</span> `;
    $('fbx').innerHTML=`${icoHtml(p.cls)}<div><h3>${who}${figSan(p.san,p.col)} <span style="color:${CLS[p.cls][2]}">${CLS[p.cls][3]}</span><span class="ev">${evTxt(p.evW)}</span></h3></div>
      <p>${esc(p.why)}${BAD.has(p.cls)&&p.bestSan?` Besser war <b>${esc(de(p.bestSan))}</b> (grüner Pfeil).`:''}</p>
      ${BAD.has(p.cls)&&p.mine&&p.best?'<div class="acts"><button class="btn" id="rvTry">Selbst probieren</button></div>':''}${bestL}`;
    const tb=$('rvTry');if(tb)tb.onclick=()=>{buzz();stopPlay();pz.forced={...p,g:rv.g};setView('train')}}
  $('rvNextBig').disabled=i>=A.P.length;
  document.querySelectorAll('#mlist .mv').forEach(b=>b.classList.toggle('cur',+b.dataset.k===i));
  const cur=document.querySelector('#mlist .mv.cur');if(cur&&!$('rvRev').hidden){const L=$('mlist');const top=cur.offsetTop-L.offsetTop;if(top<L.scrollTop||top>L.scrollTop+L.clientHeight-40)L.scrollTop=top-L.clientHeight/2}
  drawGraphCursor();
}
function drawGraphIn(svgId){
  const s=$(svgId),W=s.clientWidth,H=s.clientHeight,A=rv.A;if(!A||!W)return;const n=A.P.length;
  const x=k=>k*W/Math.max(1,n),y=cp=>H-EP(cp,1500)*H;
  let d=`M0,${y(A.startW)}`;A.P.forEach((p,k)=>d+=`L${x(k+1).toFixed(1)},${y(p.evW).toFixed(1)}`);
  const dots=A.P.map((p,k)=>['blunder','mistake','miss','brilliant','great','inaccuracy'].includes(p.cls)?`<circle cx="${x(k+1)}" cy="${y(p.evW)}" r="3.5" fill="${CLS[p.cls][2]}" stroke="#222" stroke-width="1"/>`:'').join('');
  s.innerHTML=`<path d="${d}L${W},${H}L0,${H}Z" fill="#f4f4f2"/><line x1="0" x2="${W}" y1="${H/2}" y2="${H/2}" stroke="#888" stroke-dasharray="3 3" opacity=".6"/>${dots}<line class="egc" x1="0" x2="0" y1="0" y2="${H}" stroke="#81b64c" stroke-width="2"/>`;
}
function drawGraph(){drawGraphIn('egsvg');drawGraphIn('egsvg1')}
function drawGraphCursor(){if(!rv.A)return;['egsvg','egsvg1'].forEach(id=>{const s=$(id),l=s.querySelector('.egc');if(!l)return;const xx=rv.i*(s.clientWidth||300)/Math.max(1,rv.A.P.length);l.setAttribute('x1',xx);l.setAttribute('x2',xx)})}
['egraph','egraph1'].forEach(id=>{$(id).addEventListener('click',e=>{if(!rv.A)return;stopPlay();const r=$(id).getBoundingClientRect();rvMode('rev');goPly(Math.round((e.clientX-r.left)/r.width*rv.A.P.length))});
  new ResizeObserver(()=>{if(rv.A){drawGraph();drawGraphCursor()}}).observe($(id))});
const navGo=i=>{buzz(4);stopPlay();if(rv.mode==='sum')rvMode('rev');goPly(i)};
$('nFirst').onclick=()=>navGo(0);$('nPrev').onclick=()=>navGo(rv.i-1);$('nNext').onclick=()=>navGo(rv.i+1);$('nLast').onclick=()=>navGo(1e9);
document.addEventListener('keydown',e=>{if(S.view!=='coach'||!rv.A||$('review').hidden||/INPUT|TEXTAREA/.test(document.activeElement?.tagName))return;
  if(e.key==='ArrowRight'){navGo(rv.i+1);e.preventDefault()}else if(e.key==='ArrowLeft'){navGo(rv.i-1);e.preventDefault()}else if(e.key==='Home')navGo(0);else if(e.key==='End')navGo(1e9);else if(e.key===' '){$('nPlay').click();e.preventDefault()}});
const backList=()=>{buzz();stopPlay();rv.g=null;rv.A=null;coachView()};
$('rvBack').onclick=backList;$('rvBack0').onclick=backList;
playIco();

/* ---------- Training ---------- */
const pz={list:[],i:0,fen:'',locked:false,solved:ls.get('pzSolved',{}),cg:null,forced:null};
function trainView(){
  const As=S.G.map(cachedAn).filter(Boolean).sort((a,b)=>b.g.t-a.g.t);
  pz.list=As.flatMap(a=>a.P.filter(p=>p.mine&&['mistake','blunder','miss'].includes(p.cls)&&p.best).map(p=>({...p,g:a.g})));
  if(pz.forced){const f=pz.forced;pz.forced=null;let k=pz.list.findIndex(p=>p.g.id===f.g.id&&p.i===f.i);if(k<0){pz.list.unshift(f);k=0}pz.i=k}
  else{const open=pz.list.findIndex(p=>!pz.solved[p.g.id+':'+p.i]);pz.i=open<0?0:open}
  const has=pz.list.length>0;$('trainEmpty').hidden=has;$('trainBox').hidden=!has;if(!has)return;
  if(!pz.cg)pz.cg=Chessground($('tBoard'),{coordinates:true,animation:{enabled:true,duration:220},highlight:{lastMove:true,check:true},movable:{free:false,showDests:true,events:{after:onPzMove}},premovable:{enabled:false},drawable:{enabled:false,visible:true}});
  showPz();
}
function dests(fen){const c=new Chess(fen),d=new Map();c.moves({verbose:true}).forEach(m=>{if(!d.has(m.from))d.set(m.from,[]);d.get(m.from).push(m.to)});return d}
function solvedCount(){return Object.keys(pz.solved).filter(k=>pz.list.some(p=>p.g.id+':'+p.i===k)).length}
function showPz(){
  const p=pz.list[pz.i];if(!p)return;pz.fen=p.fenB;pz.locked=false;
  const turn=p.fenB.split(' ')[1]==='w'?'white':'black',side=turn==='white'?'Weiß':'Schwarz';
  $('pzNo').textContent=`Aufgabe ${pz.i+1} von ${pz.list.length}`;
  $('pzTitle').textContent=p.mateBefore>0?`${side} am Zug: Finde das Matt`:`${side} am Zug: Finde den besten Zug`;
  $('pzCtx').textContent=`Gegen ${p.g.op}, ${fmtD(p.g.t)}, Zug ${p.no}. In der Partie kam ${de(p.san)} (${CLS[p.cls][0]}).`;
  fb('Zieh die Figur oder tippe sie an und dann das Zielfeld.');
  $('pzGame').href=p.g.url;$('pzNext').textContent=pz.i<pz.list.length-1?'Weiter':'Von vorn';
  const s=solvedCount();$('pzOk').textContent=s;$('pzLeft').textContent=pz.list.length-s;
  pz.cg.set({fen:p.fenB,orientation:turn,turnColor:turn,lastMove:undefined,check:new Chess(p.fenB).in_check(),movable:{color:turn,dests:dests(p.fenB)},drawable:{autoShapes:[]}});
}
function fb(t,cls){const e=$('pzFb');e.textContent=t;e.className='fb'+(cls?' '+cls:'')}
async function onPzMove(orig,dest){
  const p=pz.list[pz.i];if(!p||pz.locked)return;const c=new Chess(pz.fen);const mv=c.move({from:orig,to:dest,promotion:'q'});if(!mv)return;
  pz.locked=true;pz.cg.set({movable:{color:undefined},check:c.in_check()});
  let ok=(orig+dest)===p.best.slice(0,4);
  if(!ok){fb('Prüfe deinen Zug …');if(c.in_checkmate())ok=true;else{const e=await Engine.eval(c.fen(),10,300);const r=p.g.my;ok=(p.epB-EP(-e.cp,r))<=.04&&!(p.mateBefore>0&&!(e.cp<=-9000))}}
  if(ok){buzz([10,40,10]);pz.solved[p.g.id+':'+p.i]=1;ls.set('pzSolved',pz.solved);
    fb((orig+dest)===p.best.slice(0,4)?`Richtig! ${de(mv.san)} ist der beste Zug.`:`Stark! ${de(mv.san)} funktioniert auch. Stockfish wollte ${de(p.bestSan)}.`,'ok');
    pz.cg.set({drawable:{autoShapes:[{orig,dest,brush:'green'}]}});const s=solvedCount();$('pzOk').textContent=s;$('pzLeft').textContent=pz.list.length-s}
  else{buzz(40);fb(`${de(mv.san)} ist nicht der beste Zug. Versuch es noch einmal.`,'bad');pz.cg.set({drawable:{autoShapes:[{orig,dest,brush:'red'}]}});
    setTimeout(()=>{const turn=p.fenB.split(' ')[1]==='w'?'white':'black';pz.locked=false;pz.cg.set({fen:p.fenB,turnColor:turn,lastMove:undefined,check:new Chess(p.fenB).in_check(),movable:{color:turn,dests:dests(p.fenB)},drawable:{autoShapes:[]}})},1000)}
}
$('pzHint').onclick=()=>{const p=pz.list[pz.i];if(!p||pz.locked)return;buzz();const pc=new Chess(p.fenB).get(p.best.slice(0,2));const DAT={q:'der Dame',r:'dem Turm',b:'dem Läufer',n:'dem Springer',p:'einem Bauern',k:'dem König'};pz.cg.set({drawable:{autoShapes:[{orig:p.best.slice(0,2),brush:'blue'}]}});fb(`Tipp: Zieh mit ${DAT[pc.type]} auf dem markierten Feld.`)};
$('pzSol').onclick=()=>{const p=pz.list[pz.i];if(!p)return;buzz();pz.locked=true;const c=new Chess(p.fenB);const m=c.move({from:p.best.slice(0,2),to:p.best.slice(2,4),promotion:p.best[4]||'q'});
  pz.cg.set({fen:c.fen(),lastMove:[m.from,m.to],check:c.in_check(),movable:{color:undefined},drawable:{autoShapes:[{orig:m.from,dest:m.to,brush:'green'}]}});fb(`Lösung: ${de(p.bestSan)}. In der Partie kam ${de(p.san)}.`)};
$('pzNext').onclick=()=>{buzz();pz.i=(pz.i+1)%pz.list.length;showPz()};
$('goCoach').onclick=()=>{buzz();setView('coach')};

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
