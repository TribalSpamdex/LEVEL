// Adapted from PULSE Glass 0.23. Positive pitch = front high, positive roll = right high.
const dotProduct=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0)
const unit=a=>a.map(v=>v/Math.hypot(...a))
function angles(up,reference,facing){
 const [i,j,k]=reference,right=unit([1-i*i,-i*j,-i*k]),front=unit([0,k,-j])
 const vertical=dotProduct(up,reference),neg=a=>a.map(v=>-v)
 if(vertical<.96)return null
 return [[front,right],[neg(front),neg(right)],[right,neg(front)],[neg(right),front]][facing].map(axis=>Math.atan2(dotProduct(up,axis),vertical)*180/Math.PI)
}
function lifts([p,r],base,track,rear=track){
 const h=base*Math.tan(p*Math.PI/180),s=Math.tan(r*Math.PI/180)
 const heights=[h-track*s/2,h+track*s/2,-rear*s/2,rear*s/2]
 return heights.map(v=>Math.round(Math.max(...heights)-v))
}
const $=id=>document.getElementById(id)
let cfg=JSON.parse(localStorage.getItem('level.v1')||'null')||{base:0,track:0,tol:.5,facing:0}
if(cfg.rear==null){
 if(!cfg.base&&!cfg.track)Object.assign(cfg,{base:2900,track:1570,rear:1550})
 else cfg.rear=cfg.track
}
let live=false,testing=false,samples=[],stable=null,last=0
function save(){localStorage.setItem('level.v1',JSON.stringify(cfg))}
function paint(a,msg){
 const ok=a&&a.every(v=>Math.abs(v)<=cfg.tol)
 $('mode').textContent=testing?'DEMO · SIMULATED':live?'LIVE SENSOR':'STANDBY'
 $('statusText').textContent=msg||(ok?'Within tolerance':'Adjustment needed')
 $('ref').textContent=(cfg.zero?'Saved zero':'Factory axes')+' · ±'+cfg.tol+'° tolerance'
 $('zero').disabled=!stable||!live
 $('start').textContent=live?'Stop':testing?'Exit demo':'Start level'
 $('demo').hidden=live||testing
 $('controls').hidden=!testing
 const dims=[cfg.base,cfg.track,cfg.rear]
 const mm=a&&dims.every(Boolean)?lifts(a,...dims):null
 document.querySelectorAll('.gauge b').forEach((el,i)=>{
  el.textContent=mm?mm[i]:'—'
  el.style.color=mm&&mm[i]&&!ok?'#ffca80':'#70f3ce'
 })
 $('hint').textContent=a?(mm?(testing?'Demo. ':'')+'Estimated lift in mm to reach zero. Dot points downhill.':'Enter wheelbase and track in Van setup for lift estimates.'):live?'Keep still and screen up. Use Set zero only on a known level pitch.':'Lay flat, screen up. Point the top edge towards the '+['windscreen','rear','right side','left side'][cfg.facing]+'.'
 ;['pitch','roll'].forEach((key,i)=>{
  $(key).textContent=a?Math.abs(a[i]).toFixed(2)+'°':'—'
  $(i?'side':'end').textContent=!a?(i?'Roll':'Pitch'):Math.abs(a[i])<=cfg.tol?'In range':(i?(a[i]>0?'Left':'Right'):(a[i]>0?'Rear':'Front'))+' low'
 })
 $('dot').setAttribute('opacity',a?1:0)
 if(a){
  const scale=Math.min(12/cfg.tol,42/Math.hypot(...a))
  $('dot').setAttribute('cx',80-scale*a[1])
  $('dot').setAttribute('cy',150+scale*a[0])
 }
}
function reset(msg){samples=[];stable=null;paint(null,msg)}
function read({beta,gamma}){
 if(!live||document.hidden||![beta,gamma].every(Number.isFinite))return
 const now=performance.now(),b=beta*Math.PI/180,g=gamma*Math.PI/180
 if(now-last>900)samples=[]
 last=now
 const up=[-Math.sin(g)*Math.cos(b),Math.sin(b),Math.cos(g)*Math.cos(b)]
 if(up[2]<.96)return reset('Place device flat')
 samples=samples.filter(s=>now-s.t<1250)
 samples.push({t:now,up})
 stable=null
 if(samples.length<5||now-samples[0].t<900)return paint(null,'Settling…')
 const avg=unit(up.map((_,i)=>samples.reduce((sum,s)=>sum+s.up[i],0)))
 if(samples.some(s=>dotProduct(s.up,avg)<Math.cos(.15*Math.PI/180)))return paint(null,'Movement detected')
 stable=avg
 const a=angles(avg,cfg.zero||[0,0,1],cfg.facing)
 paint(a,a?null:'Check device position')
}
setInterval(()=>{if(live&&performance.now()-last>1800)reset('No fresh sensor data')},400)
document.onvisibilitychange=()=>{if(live)reset('Waiting for sensor…')}
$('start').onclick=async()=>{
 if(live||testing){live=testing=false;removeEventListener('deviceorientation',read);return reset('Ready to measure')}
 if(!window.isSecureContext||!window.DeviceOrientationEvent)return reset('Use HTTPS on a phone with tilt sensors')
 try{
 if(DeviceOrientationEvent.requestPermission&&await DeviceOrientationEvent.requestPermission()!=='granted')throw Error()
 live=true;last=performance.now();reset('Waiting for sensor…');addEventListener('deviceorientation',read)
 }catch{reset('Motion access denied')}
}
$('zero').onclick=()=>{
 if(!stable||performance.now()-last>900)return
 const candidate=stable
 if(confirm('Only set zero if the van is already level. Save this position?')){
 cfg.zero=candidate;save();reset('Rechecking…')
 }
}
function simulate(){paint([+$('p').value,+$('r').value])}
$('p').oninput=$('r').oninput=simulate
$('demo').onclick=()=>{testing=true;simulate()}
$('settings').onclick=()=>{
 for(const key of ['base','track','rear','tol'])$(key).value=cfg[key]||''
 $('facing').selectedIndex=cfg.facing
 $('setup').showModal()
}
for(const [id,f] of [['ax',1570],['as',1560]])$(id).onclick=()=>{
 $('base').value=2900;$('track').value=f;$('rear').value=f-20
}
$('cancel').onclick=()=>$('setup').close()
$('clearZero').onclick=()=>{delete cfg.zero;save();$('setup').close();refresh()}
function refresh(){testing?simulate():reset(live?'Settling…':'Ready to measure')}
$('form').onsubmit=e=>{
 e.preventDefault()
 const count=['base','track','rear'].filter(k=>$(k).value).length
 if(count&&count!==3)return alert('Enter all three dimensions or leave all blank.')
 for(const key of ['base','track','rear','tol'])cfg[key]=+$(key).value
 if(cfg.facing!==$('facing').selectedIndex)delete cfg.zero
 cfg.facing=$('facing').selectedIndex;save();$('setup').close();refresh()
}
refresh()
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js')
