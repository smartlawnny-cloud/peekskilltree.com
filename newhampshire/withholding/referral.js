(function(){
/* The referral share only. Nothing here touches the truck payments. */
var FROM=10,MAX={to:FROM,over:30,amt:1e7},v={to:FROM,over:0,amt:0},last;
function $(i){return document.getElementById(i)}
function clean(k,t){var n=parseFloat(String(t).replace(/[^0-9.]/g,''));if(!isFinite(n))n=0;n=Math.min(MAX[k],n);return k==='to'?Math.round(n*10)/10:Math.round(n)}
function num(n){return n.toLocaleString('en-US')}
function steps(v){
 var a=[],n,s;
 if(v.to>=FROM||!v.over)return a;
 for(n=0;n<=v.over;n++){s=Math.round((FROM-(FROM-v.to)*n/v.over)*100)/100;a.push([n+1,s,Math.round(v.amt*s/100)])}
 return a;
}
window.referralSteps=steps;
function show(skip){
 var y=steps(v);
 if(skip!=='to')$('to').value=num(v.to);
 if(skip!=='over')$('over').value=v.over;
 if(skip!=='amt')$('amt').value=v.amt?num(v.amt):'';
 $('to-r').value=v.to;$('over-r').value=v.over;
 var sig=JSON.stringify([y,!!v.amt]);if(sig===last)return;last=sig; /* leave the table alone when nothing changed, so a tap on a button is not lost */
 $('rows').textContent='';
 y.forEach(function(a,n){var e=document.createElement('tr');[a[0]+(n===v.over?' and after':''),num(a[1])+'%',v.amt?'$'+num(a[2]):'\u2013'].forEach(function(x){var c=document.createElement('td');c.textContent=x;e.appendChild(c)});$('rows').appendChild(e)});
 $('yrs').hidden=!y.length;
 $('refwhy').textContent=!y.length?'Slide both to see each year.':v.amt?'':'Type the storm work in a year to see what each year pays.';
 $('refwhy').hidden=!$('refwhy').textContent;
}
function say(t){$('refmsg').textContent=t;$('reflk').hidden=true}
function load(){
 var got=false;
 location.hash.slice(1).split('&').forEach(function(x){var p=x.split('=');if(/^(to|over|amt)$/.test(p[0])&&/^\d+(\.\d+)?$/.test(p[1]||'')){v[p[0]]=clean(p[0],p[1]);got=true}});
 if(got){show();say('These are the numbers from the link you opened.');$('referral').scrollIntoView()}
}
['to','over','amt'].forEach(function(k){
 $(k).addEventListener('input',function(){v[k]=clean(k,this.value);say('');show(k)});
 $(k).addEventListener('blur',function(){show()});
 $(k).addEventListener('focus',function(){this.select()});
 if($(k+'-r'))$(k+'-r').addEventListener('input',function(){v[k]=clean(k,this.value);say('');show()});
});
$('refreset').addEventListener('click',function(){v={to:FROM,over:0,amt:0};show();say('Back to the start.');history.replaceState(null,'',location.pathname+location.search)});
$('refsend').addEventListener('click',function(){
 var u=location.href.split('#')[0]+'#to='+v.to+'&over='+v.over+'&amt='+v.amt;
 function manual(){say('Copy this link and text it:');$('reflk').value=u;$('reflk').hidden=false;$('reflk').select()}
 function copy(){if(navigator.clipboard&&navigator.clipboard.writeText)navigator.clipboard.writeText(u).then(function(){say('Link copied. Paste it into a text.')},manual);else manual()}
 if(navigator.share&&matchMedia('(pointer:coarse)').matches)navigator.share({text:'Referral share, numbers to play with',url:u}).then(function(){say('')},function(e){if(!e||e.name!=='AbortError')copy()});
 else copy();
});
window.addEventListener('hashchange',load);
show();load();
})();
