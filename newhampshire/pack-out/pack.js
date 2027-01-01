(function(){
// each item: text, storms (i ice, w wind, h hurricane, blank = all), b = starts on the shopping list
var G=[
["Papers and phone",[["Papers folder: insurance, registration, licenses"],["Contact name, number and check-in spot written down"],["Job sheet ready, pens and clipboard"],["Phone ready for before and after photos"]]],
["Safety gear, one set each",[["Hard hat (Class E), glasses, ear protection, face shield"],["Harness and lanyard for the bucket"],["Chaps"],["High-visibility vests, one spare each"],["Flame-resistant outer layer"],["Safety-toe boots rated EH"],["Work gloves, two or three pairs"],["Ice cleats for boots","i"],["Cones, road signs and caution tape"],["Wheel chocks and outrigger pads"],["First aid kit (Class B) and fire extinguisher"]]],
["Saws and rigging",[["Chainsaws: big saw, mid saw, bucket saw"],["Pole saw"],["Spare chains and bars for each saw"],["Files, bar wrench, spare plugs and filters"],["Mixed gas and bar oil"],["Ropes, blocks, slings and carabiners"],["Wedges and a maul"],["Rakes, brooms and a blower"],["Snow shovels and ice scraper","i"],["Winch or come-along, straps and chains"],["Big Milwaukee light, spare batteries","",1],["Two-way radios and charger","",1],["Headlamps, one each"]]],
["Truck",[["Full tank, and DEF if it takes it"],["Tires, lights, leaks and fluids checked"],["Bucket up and down from both controls"],["Hydraulic fluid, engine oil and coolant"],["Jumper pack, tow strap and basic tools"],["Tire chains","i"],["Road salt or sand","i"],["Anti-gel for the diesel","i"],["Windshield washer fluid rated for freezing","i"],["Extra fuel cans, filled","h"],["Tire plug kit and air compressor","wh"]]],
["Clothes and food",[["Warm base layers and wool socks","i"],["Insulated jacket, hat and warm gloves","i"],["Hand warmers","i"],["Two sets of rain gear","wh"],["Waterproof boots","wh"],["Light long sleeves, sunscreen and bug spray","h"],["Dry change of clothes for every day"],["Cooler, snacks and coffee"],["Drinking water, a gallon each per day"],["Several days of food that needs no store","h"],["Chargers and a power bank"],["Cash and a card for fuel"],["Any medications"],["Toothbrush, wipes and toilet paper"]]],
["Sleeping in the truck",[["Carbon monoxide alarm that runs on a battery","s",1],["Warm sleeping bags","s"],["Thick pads and pillows","s"],["Plywood and foam board for the floor","s"],["Shelter or tarp for the box","s"],["Heat that vents outside","s"],["Battery power station","s"],["Lantern","s"],["Camp stove, used outside only","s"],["Dry bin for wet gear","s"]]]
];
var K='sn-pack-1',S={storm:'ice',view:'pack',sleep:false,done:{},buy:{},got:{},own:[]};
var saved=null;try{saved=JSON.parse(localStorage.getItem(K))}catch(e){}
if(saved&&saved.done)for(var k in S)if(k in saved)S[k]=saved[k];
var P=window.PICKS||{};
var $=function(s){return document.querySelector(s)};
function save(){try{localStorage.setItem(K,JSON.stringify(S))}catch(e){$('#msg').textContent='This browser is not saving your ticks.'}}
function all(){var a=[];G.forEach(function(g){g[1].forEach(function(t){a.push({g:g[0],t:t[0],w:t[1]||'',b:!!t[2]})})});S.own.forEach(function(t){a.push({g:'Added by you',t:t,w:'',b:false,own:1})});return a}
function need(x){return x.t in S.buy?S.buy[x.t]:x.b}
function onTruck(x){return x.w==='s'?S.sleep:!x.w||x.w.indexOf(S.storm[0])>-1}
function shown(){return all().filter(function(x){return S.view==='buy'?need(x)&&(x.w!=='s'||S.sleep):onTruck(x)})}
function el(n,t){var e=document.createElement(n);if(t)e.textContent=t;return e}
function picks(x){var a=P[x.t];if(!a)return null;var u=el('ul');u.className='pk';
a.forEach(function(p){var i=el('li'),n=el('a',p[0]);n.href=p[3];n.target='_blank';n.rel='noopener noreferrer';var d=el('div');d.appendChild(n);if(p[1])d.appendChild(el('small',p[1]));i.appendChild(d);if(p[2])i.appendChild(el('b',p[2]));u.appendChild(i)});return u}
function counts(){var p=all().filter(onTruck),d=p.filter(function(x){return S.done[x.t]}).length;
$('#prog').textContent=d+' of '+p.length+' packed';
var n=all().filter(function(x){return need(x)&&!S.got[x.t]&&(x.w!=='s'||S.sleep)}).length;$('#nb').textContent=n?'('+n+')':''}
function draw(){
document.querySelectorAll('[data-view]').forEach(function(b){b.setAttribute('aria-pressed',b.dataset.view===S.view)});
document.querySelectorAll('[data-storm]').forEach(function(b){b.setAttribute('aria-pressed',b.dataset.storm===S.storm)});
$('#sleep').checked=S.sleep;$('#opts').hidden=S.view==='buy';
var L=$('#list'),cur='',ul;L.textContent='';L.className=S.view;var m=S.view==='buy'?S.got:S.done;
shown().forEach(function(x){
if(x.g!==cur){cur=x.g;var s=el('section');s.appendChild(el('h3',cur));ul=el('ul');s.appendChild(ul);L.appendChild(s)}
var li=el('li'),row=el('div'),pk=picks(x),la=el('label'),c=el('input');c.type='checkbox';c.checked=!!m[x.t];
row.className='row';if(pk)pk.hidden=c.checked;
c.onchange=function(){m[x.t]=c.checked;if(pk)pk.hidden=c.checked;save();counts()};
la.appendChild(c);la.appendChild(el('span',x.t));row.appendChild(la);
var b=el('button');b.type='button';
if(S.view==='buy'){b.textContent='Remove';b.setAttribute('aria-label','Remove '+x.t+' from the shopping list');b.onclick=function(){S.buy[x.t]=false;delete S.got[x.t];save();draw()}}
else{b.textContent=need(x)?'On shopping list':'Need to buy';b.setAttribute('aria-pressed',need(x));b.setAttribute('aria-label','Need to buy: '+x.t);b.onclick=function(){S.buy[x.t]=!need(x);delete S.got[x.t];save();b.textContent=need(x)?'On shopping list':'Need to buy';b.setAttribute('aria-pressed',need(x));counts()}}
row.appendChild(b);
if(x.own&&S.view==='pack'){var r=el('button','Delete');r.type='button';r.setAttribute('aria-label','Delete '+x.t);r.onclick=function(){S.own=S.own.filter(function(o){return o!==x.t});delete S.buy[x.t];delete S.done[x.t];delete S.got[x.t];save();draw()};row.appendChild(r)}
li.appendChild(row);if(pk)li.appendChild(pk);ul.appendChild(li)});
if(!L.childNodes.length){var p=el('p','Nothing to buy. Tap Need to buy on the pack list to add something.');p.className='empty';L.appendChild(p)}
counts()}
document.querySelectorAll('[data-view]').forEach(function(b){b.onclick=function(){S.view=b.dataset.view;$('#msg').textContent='';save();draw()}});
document.querySelectorAll('[data-storm]').forEach(function(b){b.onclick=function(){S.storm=b.dataset.storm;save();draw()}});
$('#sleep').onchange=function(){S.sleep=this.checked;save();draw()};
$('#add').onsubmit=function(e){e.preventDefault();var t=$('#new').value.trim();if(!t)return;
var old=all().filter(function(x){return x.t.toLowerCase()===t.toLowerCase()})[0];
if(old&&S.view==='pack'){$('#msg').textContent='That is already on a list.';return}
if(old)t=old.t;else S.own.push(t);if(S.view==='buy')S.buy[t]=true;$('#new').value='';$('#msg').textContent='Added.';save();draw()};
$('#copy').onclick=function(){var m=S.view==='buy'?S.got:S.done,left=shown().filter(function(x){return!m[x.t]}),cur='',o=[S.view==='buy'?'Storm shopping list':'Storm pack list, still to pack'];
left.forEach(function(x){if(x.g!==cur){cur=x.g;o.push('',cur)}o.push('- '+x.t);if(S.view==='buy')(P[x.t]||[]).forEach(function(p){o.push('   '+p[0]+(p[2]?', '+p[2]:''),'   '+p[3])})});if(!left.length)o.push('Everything is ticked.');
var t=o.join('\n'),ok=function(){$('#msg').textContent='Copied what is left. Paste it into a text.'},no=function(){$('#msg').textContent='This browser would not copy it. Use Print instead.'};
if(navigator.clipboard)navigator.clipboard.writeText(t).then(ok,no);else no()};
$('#print').onclick=function(){window.print()};
var arm=0;$('#reset').onclick=function(){var b=this;if(!arm){arm=1;b.textContent='Tap again to clear the packed ticks';setTimeout(function(){arm=0;b.textContent='Start a new storm'},5000);return}
arm=0;b.textContent='Start a new storm';S.done={};S.view='pack';save();draw();$('#msg').textContent='Ready for the next storm. Your shopping list is unchanged.'};
draw()})();
