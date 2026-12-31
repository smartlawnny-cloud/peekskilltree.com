(function(){
var A={price:50000,down:5000,years:5,rate:5,storms:10,each:7700,cut:10},B={start:10,drop:1,storms2:10,each2:7700},v={};
var MAX={price:1e6,down:1e6,years:30,rate:50,storms:365,each:1e6,cut:100,start:100,drop:100,storms2:365,each2:1e6},DEC={years:1,rate:1,cut:1,start:1,drop:1};
function $(i){return document.getElementById(i)}
function clean(k,t){var n=parseFloat(String(t).replace(/[^0-9.]/g,''));if(!isFinite(n))n=0;n=Math.min(MAX[k],n);return DEC[k]?Math.round(n*10)/10:Math.round(n)}
function num(n){return n.toLocaleString('en-US')}
function usd(n){return '$'+num(Math.round(n)||0)}
function pct(n){return n>0&&n<.05?'Under 0.1%':num(Math.round(n*10)/10)+'%'}
function work(v){
 var o={share:'None',both:pct(v.cut),per:'$0',month:'$0',year:'$0',int:'$0',all:usd(v.price),why:''},m=Math.round(v.years*12),i=v.rate/1200,made=v.storms*v.each,loan=v.price-v.down;
 if(loan<=0){if(v.price)o.why='The down payment covers the whole price, so there is no loan.';return o}
 if(!m){o.share=o.both=o.per=o.month=o.year=o.int=o.all='\u2013';o.why='Set how many years to pay it off.';return o}
 var pay=i?loan*i/(1-Math.pow(1+i,-m)):loan/m,all=pay*m,year=pay*Math.min(12,m),share=made?year/made*100:0;
 o.month=usd(pay);o.year=usd(year);o.int=usd(all-loan);o.all=usd(all+v.down);
 if(!made){o.share=o.both=o.per='\u2013';o.why='With no storm work there is nothing to pay it with.';return o}
 o.share=pct(share);o.both=pct(share+v.cut);o.per=usd(year/v.storms);
 if(share+v.cut>100)o.why='This storm work cannot cover it. The truck brings in '+usd(made)+' a year here.';
 return o;
}
function drops(v){
 var a=[],n,s;
 for(n=0;n<10;n++){s=Math.round((v.start-n*v.drop)*10)/10;if(s<=0)break;a.push([n+1,s,v.storms2*v.each2*s/100])}
 return a;
}
window.stormCalc=work;window.dropCalc=drops;
function show(skip){
 Object.keys(v).forEach(function(k){if(skip!==k)$(k).value=num(v[k]);$(k+'-r').value=v[k]});
 var r=work(v),y=drops(v),t=0;
 ['share','both','month','year','per','int','all'].forEach(function(x){$('o-'+x).textContent=r[x]});
 $('why').textContent=r.why;$('why').hidden=!r.why;
 $('rows').textContent='';
 y.forEach(function(a){var e=document.createElement('tr');t+=a[2];[a[0],num(a[1])+'%',usd(a[2])].forEach(function(x){var c=document.createElement('td');c.textContent=x;e.appendChild(c)});$('rows').appendChild(e)});
 $('total').textContent=usd(t);
 $('end').textContent=!y.length?'Set a starting share.':y.length<10?'The share reaches zero in year '+(y.length+1)+'.':'This shows the first 10 years.';
}
function wire(S,b){
 Object.keys(S).forEach(function(k){
  v[k]=S[k];
  $(k).addEventListener('input',function(){v[k]=clean(k,this.value);show(k)});
  $(k).addEventListener('blur',function(){show()});
  $(k).addEventListener('focus',function(){this.select()});
  $(k+'-r').addEventListener('input',function(){v[k]=clean(k,this.value);show()});
 });
 $(b).addEventListener('click',function(){Object.keys(S).forEach(function(k){v[k]=S[k]});show()});
}
wire(A,'reset1');wire(B,'reset2');show();
var T=['clean','storm','ref'],fr=$('seller');
function pick(x,focus){T.forEach(function(k){var on=k===x;$('t-'+k).setAttribute('aria-selected',on);$('t-'+k).tabIndex=on?0:-1;$('p-'+k).hidden=!on});if(focus)$('t-'+x).focus();fit()}
T.forEach(function(k,n){
 $('t-'+k).addEventListener('click',function(){pick(k)});
 $('t-'+k).addEventListener('keydown',function(e){var s=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?2:0;if(s){e.preventDefault();pick(T[(n+s)%3],true)}});
});
function fit(){try{var b=fr.contentDocument.body;if(b&&b.scrollHeight>300&&!$('p-clean').hidden)fr.style.height=(b.scrollHeight+4)+'px'}catch(e){}}
function dress(){try{var d=fr.contentDocument;if(!d.head||d.getElementById('rv'))return;var s=d.createElement('style');s.id='rv';s.textContent='header,footer{display:none}';d.head.appendChild(s);fit();if(window.ResizeObserver)new ResizeObserver(fit).observe(d.body)}catch(e){}}
fr.addEventListener('load',dress);if(fr.contentDocument&&fr.contentDocument.readyState==='complete')dress();
window.addEventListener('resize',fit);
})();
