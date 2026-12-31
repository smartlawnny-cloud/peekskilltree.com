(function(){
var START={price:50000,down:5000,years:5,rate:5,storms:10,each:7700,cut:10,drop:0},MAX={price:1e6,down:1e6,years:30,rate:50,storms:365,each:1e6,cut:100,drop:100},K=Object.keys(START),v={};
function $(i){return document.getElementById(i)}
function clean(k,t){var n=parseFloat(String(t).replace(/[^0-9.]/g,''));if(!isFinite(n))n=0;n=Math.min(MAX[k],n);return k==='rate'||k==='years'||k==='cut'||k==='drop'?Math.round(n*10)/10:Math.round(n)}
function num(n){return n.toLocaleString('en-US')}
function usd(n){return '$'+num(Math.round(n)||0)}
function work(v){
 var o={month:'$0',year:'$0',int:'$0',all:usd(v.price),why:''},m=Math.round(v.years*12),i=v.rate/1200,loan=v.price-v.down;
 if(loan<=0){if(v.price)o.why='The down payment covers the whole price, so there is no loan.';return o}
 if(!m){o.month=o.year=o.int=o.all='\u2013';o.why='Set how many years to pay it off.';return o}
 var pay=i?loan*i/(1-Math.pow(1+i,-m)):loan/m,all=pay*m;
 o.month=usd(pay);o.year=usd(pay*Math.min(12,m));o.int=usd(all-loan);o.all=usd(all+v.down);
 return o;
}
function years(v){
 var a=[],n,s;
 if(!v.drop||!v.cut)return a;
 for(n=0;n<10;n++){s=Math.round((v.cut-n*v.drop)*10)/10;if(s<=0)break;a.push([n+1,num(s)+'%',usd(v.storms*v.each*s/100)])}
 return a;
}
window.truckCalc=work;window.stormYears=years;
function show(skip){
 K.forEach(function(k){if(skip!==k)$(k).value=num(v[k]);$(k+'-r').value=v[k]});
 var r=work(v),y=years(v);['month','year','int','all'].forEach(function(x){$('o-'+x).textContent=r[x]});
 $('why').textContent=r.why;$('why').hidden=!r.why;
 $('rows').textContent='';
 y.forEach(function(a){var t=document.createElement('tr');a.forEach(function(x){var d=document.createElement('td');d.textContent=x;t.appendChild(d)});$('rows').appendChild(t)});
 $('yrs').hidden=$('end').hidden=!y.length;$('pick').hidden=!!y.length;
 $('end').textContent=y.length<10?'At this rate the share reaches zero in year '+(y.length+1)+'. An example, not an offer.':'The first 10 years. An example, not an offer.';
}
function say(t){$('msg').textContent=t;$('lk').hidden=true}
function link(){return location.href.split('#')[0]+'#'+K.map(function(k){return k+'='+v[k]}).join('&')}
function load(){
 var q={},got=false,old;
 location.hash.slice(1).split('&').forEach(function(x){var p=x.split('=');if(/^\d+(\.\d+)?$/.test(p[1]||''))q[p[0]]=p[1]});
 old=!('down' in q);
 if('pct' in q){q.storms=q.year;q.each=q.storm} /* links from the first version of this calculator */
 K.forEach(function(k){if(q[k]!==undefined){v[k]=clean(k,q[k]);got=true}});
 if(got&&old)v.down=0;
 if(got){show();say(old?'This link is from an earlier version, before there was a down payment.':'These are the numbers from the link you opened.');$('calc').scrollIntoView()}
}
K.forEach(function(k){
 v[k]=START[k];
 $(k).addEventListener('input',function(){v[k]=clean(k,this.value);say('');show(k)});
 $(k).addEventListener('blur',function(){show()});
 $(k).addEventListener('focus',function(){this.select()});
 $(k+'-r').addEventListener('input',function(){v[k]=clean(k,this.value);say('');show()});
});
$('reset').addEventListener('click',function(){K.forEach(function(k){v[k]=START[k]});show();say('Back to the starting numbers.');history.replaceState(null,'',location.pathname+location.search)});
$('send').addEventListener('click',function(){
 var u=link(),t='Truck buyout numbers: $'+num(v.price)+' with $'+num(v.down)+' down, the rest over '+v.years+(v.years===1?' year':' years')+' at '+v.rate+'%, is '+work(v).month+' a month. Storm share starts at '+v.cut+'%'+(v.drop?' and comes down '+v.drop+'% a year':'');
 function manual(){say('Copy this link and text it:');$('lk').value=u;$('lk').hidden=false;$('lk').select()}
 function copy(){if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(u).then(function(){say('Link copied. Paste it into a text.')},manual);else manual()}
 if(navigator.share&&matchMedia('(pointer:coarse)').matches)navigator.share({text:t,url:u}).then(function(){say('')},function(e){if(!e||e.name!=='AbortError')copy()});
 else copy();
});
var name=document.title;
window.addEventListener('beforeprint',function(){document.title='Bucket truck purchase, draft terms'});
window.addEventListener('afterprint',function(){document.title=name});
$('print').addEventListener('click',function(){window.print()});
window.addEventListener('hashchange',load);
show();load();
})();
