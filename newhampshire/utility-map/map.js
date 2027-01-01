const D=window.UMAP,$=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const slug=s=>s.toLowerCase().replace(/&/g,'and').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const NE=['ME','NH','VT','MA','RI','CT','NY','NJ','PA'],SN={};D.geo.us.s.forEach(s=>SN[s.id]=s.n);
const LN={storm_tree:'Storm tree crews',routine_tree:'Regular tree trimming',line:'Line crews'};
const BU={};D.u.forEach(u=>BU[u.name]=u);
let view='ne',st='',kind='tree',co='',pl=null,cur='';
const inSt=s=>D.u.filter(u=>u.states.includes(s)),yr=l=>+(l.y.match(/\d{4}/)||[0])[0];
const ALL=Object.keys(SN).filter(s=>inSt(s).length).sort((a,b)=>SN[a]<SN[b]?-1:1);
/* rows and sources */
function grp(ls){const m=new Map;ls.forEach(l=>{if(!m.has(l.c))m.set(l.c,[]);m.get(l.c).push(l)});return [...m].map(([c,a])=>{a=[...a].sort((x,y)=>x.p-y.p||yr(y)-yr(x));return [c,a]}).sort((x,y)=>x[1][0].p-y[1][0].p||yr(y[1][0])-yr(x[1][0])||0)}
const ph=c=>D.c[c]||['','','','','',''];
const tel=c=>{const p=ph(c);return p[0]?`<a class="tel" href="tel:${p[1]}" aria-label="Call ${esc(c)}, ${p[0]}">${p[0]}</a>`:'<span class="nt">No number found</span>'};
const how=c=>{const p=ph(c),o=[];if(p[0])o.push(`<a href="${esc(p[3])}" target="_blank" rel="noopener">${esc(p[2])}</a>`);if(p[4])o.push(`<a href="${esc(p[4])}" target="_blank" rel="noopener">${esc(p[5])}</a>`);return o.join('<br>')};
const cr=(c,why)=>`<div class="cr"><div><b>${esc(c)}</b><small>${why}${how(c)?'<br>'+how(c):''}</small></div>${tel(c)}</div>`;
const srcs=(a,c)=>`<div class="src">${a.map(l=>`<p><a href="${esc(D.s[l.s][1])}" target="_blank" rel="noopener">${esc(D.s[l.s][0])}</a>, ${esc(l.dt)}</p><p>It says: <q>${esc(l.q)}</q></p>${l.n?`<p>${esc(l.n)}</p>`:''}`).join('')}${c&&ph(c)[0]?`<p>${tel(c)}</p>`:''}</div>`;
const row=([c,a])=>`<details class="c"><summary><span class="dot d${a[0].p}"></span><span class="nm">${esc(c)}</span><span class="yr">${esc(a[0].y)}</span></summary>${srcs(a,c)}</details>`;
function lane(u,w){const g=grp(u.links.filter(l=>l.w==w));const n=8;let b;if(!g.length)b='<p class="none">Not found</p>';else if(w=='line')b=`<details class="more"><summary>${g.length} ${g.length==1?'company':'companies'}, tap to see</summary>${g.map(row).join('')}</details>`;else b=g.slice(0,n).map(row).join('')+(g.length>n?`<details class="more"><summary>${g.length-n} more</summary>${g.slice(n).map(row).join('')}</details>`:'');return `<div class="lane"><h4>${LN[w]}</h4>${b}</div>`}
function card(u){return `<article class="u"><header><h3>${esc(u.name)}</h3>${u.area?`<p>${esc(u.area)}</p>`:''}</header>${u.links.length?['storm_tree','routine_tree','line'].map(w=>lane(u,w)).join(''):'<div class="lane"><h4>Contractors</h4><p class="none">Not found</p></div>'}${u.note?`<p class="un">${esc(u.note)}</p>`:''}</article>`}
/* who to call: ls is [[utility,link,place?]] */
function callBox(title,ls,intro){const pack=tree=>{const m=new Map;ls.forEach(([u,l,p])=>{if((l.w!='line')!=tree)return;if(!m.has(l.c))m.set(l.c,[]);m.get(l.c).push([u,l,p])});
return [...m].map(([c,a])=>{a=[...a].sort((x,y)=>(y[2]?1:0)-(x[2]?1:0)||yr(y[1])-yr(x[1]));const us=[...new Set(a.map(x=>x[0]))],pls=[...new Set(a.filter(x=>x[2]).map(x=>x[2]))],ny=Math.max(...a.map(x=>yr(x[1])));const b=Math.min(...a.map(x=>x[1].p));
return {c,us,pls,ny,b,k:(D.cons.includes(c)?-1e4:0)+ny+(pls.length?3:0)+Math.min(us.length,6)*.5-(b==4?4:0)}}).sort((x,y)=>y.k-x.k||(x.c<y.c?-1:1))};
const why=x=>{const z=x.us.map(un),u=z.length>3?z.slice(0,2).join(', ')+` and ${z.length-2} more`:z.join(', ');return `${esc(u)}${x.ny?', '+x.ny:''}${x.pls.length?`. Named for ${esc(x.pls.slice(0,3).join(', '))}${x.pls.length>3?' and more':''}`:''}${x.b==4?'. Its own claim':''}`};
const T=pack(true),L=pack(false),li=a=>a.map(x=>cr(x.c,why(x))).join('');
if(!T.length&&!L.length)return `<div class="who"><h3>${esc(title)}</h3><p>No public page names a company here.</p></div>`;
return `<div class="who"><h3>${esc(title)}</h3>${intro?`<p>${intro}</p>`:''}${T.length?li(T.slice(0,6)):'<p>No tree company found on any public page.</p>'}${T.length>6?`<details class="more"><summary>${T.length-6} more tree companies</summary>${li(T.slice(6))}</details>`:''}${L.length?`<details class="more"><summary>${L.length} line ${L.length==1?'company':'companies'}</summary>${li(L)}</details>`:''}</div>`}
/* states */
function lvl(s){const us=inSt(s);if(!us.length)return -1;const L=us.flatMap(u=>u.links);if(L.some(l=>l.w=='storm_tree'&&l.p==1))return 3;if(L.some(l=>l.w=='storm_tree'))return 2;if(L.some(l=>l.w=='routine_tree'))return 1;return 0}
const COL={3:'#12402a',2:'#6da072',1:'#c9dcc4',0:'#e0e1da','-1':'#f0f0ec'},TXT={3:'#fff',2:'#10261a',1:'#10261a',0:'#4b544c','-1':'#9a9f99'};
const KEY=[[3,'Storm tree crews named, 2024 or later'],[2,'Storm tree crews named, older or claimed'],[1,'Only regular trimmers named'],[0,'No tree company found']];
const NUD={NJ:[10,14],MA:[-14,-3],RI:[22,22],CT:[0,6],NH:[2,24],VT:[-2,-20],MI:[24,40],FL:[32,0],LA:[-14,0],MD:[0,0],ID:[0,24],CA:[-8,0],KY:[8,2],HI:[0,0]};
const key=(e,f)=>{if(e.key=='Enter'||e.key==' '){e.preventDefault();f()}};
function drawMap(){const g=D.geo[view],us=view=='us';const small=us?['RI','DE','DC','CT','NJ','MD','MA','NH','VT']:[];
$('#svg').innerHTML=`<svg viewBox="0 0 ${g.w} ${g.h}" role="group" aria-label="Map of states">`+g.s.map(s=>{const l=lvl(s.id);return `<path class="st${s.id==st?' sel':''}" d="${s.d}" fill="${COL[l]}" data-s="${s.id}" ${l>=0?`tabindex="0" role="button" aria-label="${s.n}"`:''}><title>${s.n}</title></path>`}).join('')+g.s.filter(s=>!small.includes(s.id)).map(s=>{const n=us?(NUD[s.id]||[0,0]).map(v=>['FL','LA','MI','CA','ID','KY'].includes(s.id)?v*.6:0):(NUD[s.id]||[0,0]);const ri=!us&&s.id=='RI';return `<text class="lb" x="${s.c[0]+n[0]}" y="${s.c[1]+n[1]+(us?5:8)}" font-size="${us?16:26}" fill="${ri?'#1d2a20':TXT[lvl(s.id)]}">${s.id}</text>`}).join('')+'</svg>';
const sel=$('#svg .sel');if(sel)sel.parentNode.insertBefore(sel,sel.parentNode.querySelector('text'));
$$('#svg .st[role]').forEach(p=>{const f=()=>go(slug(SN[p.dataset.s]));p.onclick=f;p.onkeydown=e=>key(e,f)});
$('#key').innerHTML=KEY.map(k=>`<li><i style="background:${COL[k[0]]}"></i>${k[1]}</li>`).join('');
$$('[data-v]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v==view))}
function showState(){const sv=$('#sv');sv.hidden=!st;$('#sp').value=st;drawMap();if(!st)return;const us=inSt(st);$('#stn').textContent=`${SN[st]}: ${us.length} ${us.length==1?'utility':'utilities'}`;
$('#sc1').innerHTML=callBox(`Who to call in ${SN[st]}`,us.flatMap(u=>u.links.map(l=>[u.name,l])),'Newest and most used first. Most of these are main office lines.');$('#us').innerHTML=us.map(card).join('')}
/* near Peekskill */
const UC={CE:['#a9c8de','Con Edison'],NY:['#f1cf94','NYSEG'],OR:['#cdbbe0','Orange & Rockland'],CH:['#b5d6b4','Central Hudson'],EV:['#eab7a6','Eversource'],UI:['#c5cdd1','United Illuminating']};
const COS=['Westchester','Putnam','Rockland','Orange','Dutchess','Fairfield'],cs=c=>c=='Fairfield'?'fairfield-county-ct':slug(c)+'-county';
const dup=p=>D.pl.filter(q=>q.co==p.co&&q.n==p.n).length>1,nm=p=>dup(p)?`${p.n} ${p.k}`:p.n,ps=p=>slug(nm(p));
const SU={'NYSEG':'NYSEG','Con Edison':'Con Edison','Orange & Rockland Utilities':'Orange & Rockland','Central Hudson Gas & Electric':'Central Hudson','Eversource Connecticut':'Eversource','United Illuminating':'United Illuminating'};
const bbox=ds=>{let a=[1e9,1e9,-1e9,-1e9];ds.forEach(d=>{const n=d.match(/-?\d+/g);for(let i=0;i<n.length;i+=2){const x=+n[i],y=+n[i+1];a[0]=Math.min(a[0],x);a[1]=Math.min(a[1],y);a[2]=Math.max(a[2],x);a[3]=Math.max(a[3],y)}});return a};
function drawLocal(){const G=D.loc,ts=G.t.filter(t=>!co||t[0]==co);let [x0,y0,x1,y1]=bbox(ts.map(t=>t[3]));const pad=(x1-x0)*.03;x0-=pad;y0-=pad;x1+=pad;y1+=pad;const w=x1-x0,h=y1-y0,wide=Math.min(560,innerWidth-32),hh=Math.min(innerHeight*.7,wide*h/w),k=Math.max(w/wide,h/hh),fs=(co?12.5:15)*k;
const P=D.pl.find(p=>p.n=='Peekskill'),pt=G.t.find(t=>t[1]=='Peekskill');
let lb='';if(co){const put=[];ts.map(t=>[t,bbox([t[3]])]).sort((a,b)=>(b[0][1]=='Peekskill')-(a[0][1]=='Peekskill')||(b[1][2]-b[1][0])-(a[1][2]-a[1][0])).forEach(([t,b])=>{const tw=t[1].length*fs*.54;if(tw>(b[2]-b[0])*1.25&&t[1]!='Peekskill')return;const r=[t[4]-tw/2,t[5]-fs*.6,t[4]+tw/2,t[5]+fs*.6];if(put.some(q=>r[0]<q[2]&&r[2]>q[0]&&r[1]<q[3]&&r[3]>q[1]))return;put.push(r);lb+=`<text class="tl" x="${t[4]}" y="${t[5]+fs*.35}" font-size="${fs}" stroke-width="${fs*.22}">${esc(t[1])}</text>`})}
else COS.forEach(c=>{const b=bbox(G.t.filter(t=>t[0]==c).map(t=>t[3]));lb+=`<text class="tl" x="${(b[0]+b[2])/2}" y="${(b[1]+b[3])/2+(c=='Westchester'?fs*2.4:c=='Putnam'?-fs*.2:0)}" font-size="${fs}" stroke-width="${fs*.22}">${c}</text>`});
if(!co)lb+=`<circle cx="${pt[4]}" cy="${pt[5]}" r="${5*k}" fill="#e8590c" stroke="#fff" stroke-width="${1.5*k}"/><text class="tl" x="${pt[4]-9*k}" y="${pt[5]+fs*.1}" style="text-anchor:end" font-size="${fs*.88}" stroke-width="${fs*.22}">Peekskill</text>`;
const sel=t=>pl&&pl.co==t[0]&&(pl.n==t[1]&&pl.k!='village'||pl.k=='village'&&pl.t.split(', ').includes(t[1])&&t[2]=='town');
$('#lsvg').innerHTML=`<svg viewBox="${x0} ${y0} ${w} ${h}" role="group" aria-label="Map of ${co?co+' County':'the six counties'}">`+G.p.filter(p=>!co||p[0]==co).map(p=>`<path d="${p[4]}" fill="${UC[p[3]][0]}"/>`).join('')+[...ts].sort((a,b)=>sel(a)?1:sel(b)?-1:0).map((t,i)=>`<path class="tn${sel(t)?' sel':''}" d="${t[3]}" stroke-width="${(sel(t)?2.6:1.1)*k}" data-t="${esc(t.slice(0,3).join('|'))}" tabindex="${co?0:-1}" role="button" aria-label="${esc(co?t[1]:t[0]+' County')}"><title>${esc(t[1])}</title></path>`).join('')+lb+'</svg>';
$$('#lsvg .tn').forEach(e=>{const [c,n,kd]=e.dataset.t.split('|'),f=()=>{if(!co)return go(cs(c));const p=D.pl.find(p=>p.co==c&&p.n==n&&p.k==kd);go(cs(c)+'/'+ps(p))};e.onclick=f;e.onkeydown=v=>key(v,f)});
const used=[...new Set(G.p.filter(p=>!co||p[0]==co).map(p=>p[3]))];$('#lkey').innerHTML=Object.keys(UC).filter(u=>used.includes(u)).map(u=>`<li><i style="background:${UC[u][0]}"></i>${esc(UC[u][1])}</li>`).join('');
$('#cob').innerHTML=COS.map(c=>`<button data-c="${c}" aria-pressed="${c==co}">${c}${c=='Fairfield'?', CT':''}</button>`).join('');$$('#cob button').forEach(b=>b.onclick=()=>go(b.dataset.c==co&&!pl?'near-peekskill':cs(b.dataset.c)))}
const un=u=>u.replace(' Utilities','').replace(' Gas & Electric','').replace('Eversource Connecticut','Eversource');
const serve=p=>p.y?'Split three ways':p.s.length==1?un(p.s[0][0]):p.s[0][1]?p.s.map(x=>`${un(x[0])} ${x[1]}%`).join(', '):p.s.map(x=>un(x[0])).join(' and ');
const tbtn=(p,f)=>`<button data-go="${cs(p.co)}/${ps(p)}"${p.l.length&&!f?' class="has"':''}><b>${esc(nm(p))}</b><small>${esc(serve(p))}${f?', '+p.co+' County'+(p.co=='Fairfield'?', CT':''):''}${p.l.length&&!f?'<br>Company named':''}</small></button>`;
const wire=r=>$$(r+' [data-go]').forEach(b=>b.onclick=()=>{$('#tq').value='';$('#tr').innerHTML='';go(b.dataset.go)});
const lk=(u,i)=>BU[u].links[i];
function showLocal(){drawLocal();const V=$('#lv');if(!co){V.innerHTML='<p class="sub">The colors show which electric company serves each area. Tap a county.</p>';return}
const CN=co+' County'+(co=='Fairfield'?', CT':''),src=k=>`<a href="${D.lsrc[k][1]}" target="_blank" rel="noopener">${esc(D.lsrc[k][0])}</a>`;
if(pl){const p=pl,s0=p.y?['EV','NK','NT']:co=='Fairfield'?[...new Set(p.s.map(x=>x[0][0]=='U'?'UI':'EV'))]:['NY'];
const sv=p.y?esc(p.y):p.s.length==1?`<b>${esc(un(p.s[0][0]))}</b> serves ${esc(p.n)}.`:p.s[0][1]?`<b>Split.</b> By land, ${p.s.map(x=>`${esc(un(x[0]))} has about ${x[1]}%`).join(' and ')}.`:`<b>${p.s.map(x=>esc(un(x[0]))).join(' and ')}.</b>`;
const ls=p.l.map(([u,i])=>[u,lk(u,i),p.n]),parent=p.k=='village'?D.pl.filter(q=>q.co==p.co&&q.k=='town'&&p.t.split(', ').includes(q.n)&&q.l.length):[],kids=p.k=='town'?D.pl.filter(q=>q.co==p.co&&q.k=='village'&&q.t.split(', ').includes(p.n)):[];
const wide=p.s.flatMap(([u])=>BU[u].links.map(l=>[u,l])),named=new Map;p.l.forEach(([u,i])=>{const l=lk(u,i);const k=u+'|'+l.w;if(!named.has(k))named.set(k,[u,l.w,[]]);named.get(k)[2].push(l)});
V.innerHTML=`<button class="bk" data-go="${cs(co)}">‹ All of ${CN}</button><div class="vh" style="margin-top:0"><h2>${esc(nm(p))}${p.k!='village'&&p.k!='town'&&!dup(p)?'':''}</h2><button class="cp" data-cp>Copy link</button></div>
<div class="sv"><p>${sv}${p.x?' '+esc(p.x):''}</p>${p.h?`<p>Includes ${esc(p.h)}.</p>`:''}${p.k=='village'&&p.t?`<p>In the town of ${esc(p.t.replace(', ',' and '))}.</p>`:''}<p><small>Source: ${s0.map(src).join('; ')}</small></p></div>
<article class="u"><header><h3>Named for ${esc(p.n)}</h3><p>A public page names this company working here</p></header>${named.size?[...named.values()].map(([u,w,l])=>`<div class="lane"><h4>${LN[w]}, ${esc(un(u))}</h4>${grp(l).map(row).join('')}</div>`).join(''):`<div class="lane"><p class="none">Not found. No public page names a company working in ${esc(p.n)}.</p></div>`}${[...parent,...kids.filter(q=>q.l.length)].length?`<p class="un">Next to it: ${[...parent,...kids.filter(q=>q.l.length)].map(q=>`<a href="#${cs(co)}/${ps(q)}">${esc(nm(q))}</a>`).join(', ')} has a company named.</p>`:''}</article>
${callBox('Who to call',[...ls,...wide.filter(([u,l])=>!ls.some(z=>z[1]===l))],`${p.l.length?`Only the ones marked \u201cNamed for ${esc(p.n)}\u201d are on record here. The rest are`:'These are'} known for ${esc(p.s.map(x=>un(x[0])).join(' or '))} as a whole. That isn\u2019t proof of who works in ${esc(p.n)}.`)}
<h3 class="hd">${p.s.length>1?'The utilities':'The utility'} as a whole</h3><div class="two">${p.s.map(([u])=>card(BU[u])).join('')}</div>${kids.length?`<h3 class="hd">Villages in ${esc(p.n)}</h3><div class="tw">${kids.map(q=>tbtn(q)).join('')}</div>`:''}`}
else{const T=D.pl.filter(p=>p.co==co),us=[...new Set(T.flatMap(p=>p.s.map(x=>x[0])))],nl=T.flatMap(p=>p.l.map(([u,i])=>[u,lk(u,i),nm(p)])),cl=D.cty.filter(c=>c[0]==co).map(c=>[c[1],lk(c[1],c[2]),co+' County']);
const all=[...nl,...cl],rest=us.flatMap(u=>BU[u].links.map(l=>[u,l])).filter(([u,l])=>!all.some(z=>z[1]===l)),srt=a=>a.sort((x,y)=>nm(x)<nm(y)?-1:1),A=srt(T.filter(p=>p.k!='village')),B=srt(T.filter(p=>p.k=='village'));
V.innerHTML=`<div class="vh"><h2>${CN}</h2><button class="cp" data-cp>Copy link</button></div>${callBox('Who to call in '+CN,[...all,...rest],`Newest and most used first. If a company is on record in a town here, the town is shown. The rest are only known for ${esc(us.map(un).join(', ').replace(/, ([^,]*)$/,' and $1'))} as a whole.`)}
${cl.length?`<article class="u"><header><h3>Named for all of ${CN}</h3></header>${cl.map(([u,l])=>`<div class="lane"><h4>${LN[l.w]}, ${esc(un(u))}</h4>${row([l.c,[l]])}</div>`).join('')}</article>`:''}
<h3 class="hd">Towns and cities</h3><p class="sub">Tap one to see its electric company and who is named there.</p><div class="tw">${A.map(p=>tbtn(p)).join('')}</div>${B.length?`<h3 class="hd">Villages</h3><div class="tw">${B.map(p=>tbtn(p)).join('')}</div>`:''}
${D.out.filter(o=>o[0]==(co=='Rockland'?'Bergen':co=='Orange'?'Sullivan':'')).map(([c,n,u,i])=>`<article class="u"><header><h3>Just over the line: ${esc(n)}</h3><p>${c} County${c=='Bergen'?', NJ':''}, ${esc(un(u))}</p></header><div class="lane">${row([lk(u,i).c,[lk(u,i)]])}</div></article>`).join('')}`}
wire('#lv');cpw()}
$('#tq').oninput=e=>{const q=e.target.value.trim().toLowerCase();const r=q.length<2?[]:D.pl.filter(p=>(p.n+' '+p.h).toLowerCase().split(/[ ,]+/).some((w,i,a)=>a.slice(i).join(' ').startsWith(q))||p.n.toLowerCase().startsWith(q)).sort((a,b)=>b.n.toLowerCase().startsWith(q)-a.n.toLowerCase().startsWith(q)).slice(0,8);$('#tr').innerHTML=q.length<2?'':r.length?r.map(p=>tbtn(p,1)).join(''):'<p class="none">No town by that name in the six counties.</p>';wire('#tr')};
/* all companies */
const OWN={"Nelson Tree Service":"Owned by Asplundh","N.G. Gilbert":"Sister company of Townsend","Lewis Tree Service":"Employee-owned, based near Rochester, NY","Davey Tree":"Employee-owned, based in Ohio","Wright Tree Service":"Employee-owned, based in Iowa","Asplundh Tree Expert":"Based in Pennsylvania","Penn Line Service":"Employee-owned, based in Pennsylvania","Northern Tree Service":"Based in Palmer, Massachusetts","Optimal Recovery":"Based in Florida. All from its own list","Center Phase Energy":"Based in Oklahoma. Mostly from its own customer logos","Harlan Electric":"Owned by MYR Group","E.S. Boulos":"Owned by MYR Group","PAR Electrical Contractors":"Owned by Quanta","Riggs Distler":"Owned by Centuri","Utility Lines Construction Services (Asplundh)":"Owned by Asplundh"};
function cons(){const ne=$('#reg').value=='ne',q=$('#q').value.trim().toLowerCase();const m=new Map;D.u.filter(u=>!ne||u.states.some(s=>NE.includes(s))).forEach(u=>u.links.forEach(l=>{if((l.w=='line')!=(kind=='line'))return;if(!m.has(l.c))m.set(l.c,new Map);const x=m.get(l.c);if(!x.has(u.name))x.set(u.name,[]);x.get(u.name).push(l)}));
let a=[...m].sort((x,y)=>y[1].size-x[1].size||(x[0]<y[0]?-1:1));if(q)a=a.filter(x=>x[0].toLowerCase().includes(q));
$('#cl').innerHTML=a.length?'<div class="who">'+a.map(([c,x],i)=>cr(c,(OWN[c]?esc(OWN[c])+'. ':'')+`${x.size} ${x.size==1?'utility':'utilities'}`)+`<details class="more" data-i="${i}"><summary>Where it works</summary><div class="list" style="padding:0 14px"></div></details>`).join('')+'</div>':'<p class="none">No company by that name in this list. Try the other kind, or the whole country.</p>';
$$('#cl .more').forEach(d=>d.ontoggle=()=>{const b=d.querySelector('.list');if(d.open&&!b.innerHTML)b.innerHTML=[...a[d.dataset.i][1]].map(([u,ls])=>['storm_tree','routine_tree','line'].map(w=>grp(ls.filter(l=>l.w==w))).flat().map(([c,z])=>`<details class="c"><summary><span class="dot d${z[0].p}"></span><span class="nm">${esc(u)}<br><span class="yr">${LN[z[0].w]}</span></span><span class="yr">${esc(z[0].y)}</span></summary>${srcs(z)}</details>`).join('')).join('')});
$$('[data-k]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.k==kind))}
/* routes: every state, county and town has its own address */
const TABS={states:'','near':'near-peekskill',call:'who-to-call',how:'how-it-works'},base=document.title;
function tab(t){$$('.tabs button').forEach(b=>b.setAttribute('aria-selected',b.dataset.t==t));$$('.pane').forEach(s=>s.hidden=s.id!=t)}
const navH=()=>{const n=$('body>nav');return getComputedStyle(n).position=='sticky'?n.offsetHeight:0};
const toEl=(e,pre)=>scrollTo({top:Math.max(0,e.getBoundingClientRect().top+scrollY-navH()-(pre||14)),behavior:matchMedia('(prefers-reduced-motion:reduce)').matches||!started?'auto':'smooth'});
let started=false;
function route(){const h=decodeURIComponent(location.hash.slice(1)),[a,b]=h.split('/');const S=ALL.find(s=>slug(SN[s])==a),c=COS.find(c=>cs(c)==a);let title='';
if(S){st=S;if(!NE.includes(S))view='us';tab('states');showState();title=SN[S];toEl($('#sv'),0)}
else if(c||a=='near-peekskill'){co=c||'';pl=c&&b?D.pl.find(p=>p.co==c&&ps(p)==b)||null:null;tab('near');showLocal();title=pl?`${nm(pl)}, ${c} County`:c?c+' County':'Near Peekskill';if(c)toEl($('#lv'),pl?6:0);else if(started)toEl($('.tabs'),0)}
else{const t=Object.keys(TABS).find(k=>TABS[k]&&TABS[k]==a)||'states';if(t=='states'){st='';showState()}tab(t);title=t=='call'?'Who to call':t=='how'?'How it works':'';if(started){const y=$('.tabs').getBoundingClientRect().top+scrollY-navH();if(scrollY>y)scrollTo(0,y)}}
document.title=(title?title+' | ':'')+base;started=true}
function go(h){if(location.hash.slice(1)==h)return route();if(h)location.hash=h;else{history.pushState(null,'',location.pathname+location.search);route()}}
function cpw(){$$('[data-cp]').forEach(b=>b.onclick=async()=>{const u=location.origin+location.pathname+location.hash;try{await navigator.clipboard.writeText(u);b.textContent='Copied'}catch(e){prompt('Copy this link',u)}setTimeout(()=>b.textContent='Copy link',1800)})}
$('#sp').innerHTML='<option value="">Choose a state</option>'+ALL.map(s=>`<option value="${s}">${SN[s]}</option>`).join('');$('#sp').onchange=e=>go(e.target.value?slug(SN[e.target.value]):'');
$$('.tabs button').forEach(b=>b.onclick=()=>go(TABS[b.dataset.t]));$$('[data-v]').forEach(b=>b.onclick=()=>{view=b.dataset.v;drawMap()});$$('[data-k]').forEach(b=>b.onclick=()=>{kind=b.dataset.k;cons()});$('#reg').onchange=cons;$('#q').oninput=cons;
$('#lead').textContent=D.lead;$('#cn').textContent=`${D.np} of ${D.nc} companies publish a number we could read on their own site, and ${D.ns} have a sign-up page. Checked December 31, 2026.`;
$('#facts').innerHTML=D.facts.map(f=>`<div class="fact"><p>${esc(f[0])}</p><small><a href="${esc(f[2])}" target="_blank" rel="noopener">${esc(f[1])}</a></small></div>`).join('');
$('#mag').innerHTML=D.mag.map(f=>`<div class="fact"><p><b>${esc(f[0])}:</b> ${esc(f[1])}</p><small><a href="${esc(f[3])}" target="_blank" rel="noopener">${esc(f[2])}</a></small></div>`).join('');
const su=x=>`<div class="su"><h3>${esc(x[0])}</h3><p>${esc(x[1])}</p><a href="${esc(x[2])}" target="_blank" rel="noopener">${esc(x[3])}</a></div>`;
$('#sc').innerHTML='<div class="who">'+D.sc.map(x=>`<div class="cr big"><div><b>${esc(x[0])}</b><small>${esc(x[1])}<br>${how(x[0])||`<a href="${esc(x[2])}" target="_blank" rel="noopener">${esc(x[3])}</a>`}</small></div>${tel(x[0])}</div>`).join('')+'</div>';$('#su').innerHTML=D.su.map(su).join('');
addEventListener('hashchange',route);addEventListener('popstate',()=>{if(!location.hash)route()});let rw=innerWidth;addEventListener('resize',()=>{if(innerWidth!=rw){rw=innerWidth;if(!$('#near').hidden)drawLocal()}});
cons();cpw();route();
