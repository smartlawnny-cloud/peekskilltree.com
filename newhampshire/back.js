// Sends the back link on a job to the page it was opened from.
(()=>{
const $=i=>document.getElementById(i),view=$('view');
if(view){
const m=location.hash&&document.referrer.match(/\/newhampshire\/(maps|photos)\//);
if(!m)return;
const fix=()=>{const a=view.querySelector('.back');if(!a)return;a.href=m[1]+'/#job-'+location.hash.split('-')[1];a.textContent='‹ Back to the '+(m[1]==='maps'?'map':'photos')};
fix();new MutationObserver(fix).observe(view,{childList:true});
}else{
document.querySelectorAll('.stops li,#pics h3').forEach(e=>{const a=e.querySelector('a[href^="#job-"]');if(a){e.id=a.getAttribute('href').slice(1);e.style.scrollMarginTop='110px'}});
const jump=()=>{const e=/^#job-/.test(location.hash)&&$(location.hash.slice(1));if(e)e.scrollIntoView()};
jump();addEventListener('load',jump);
}})();
