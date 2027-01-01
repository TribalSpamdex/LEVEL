// Adapted from PULSE Glass 0.23. Positive pitch = front high, positive roll = right high.
const dotProduct=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0)
const unit=a=>a.map(v=>v/Math.hypot(...a))
function angles(up,reference,facing){
 const [i,j,k]=reference,right=unit([1-i*i,-i*j,-i*k]),front=unit([0,k,-j])
 const vertical=dotProduct(up,reference),neg=a=>a.map(v=>-v)
 if(vertical<.96)return null
 return [[front,right],[neg(front),neg(right)],[right,neg(front)],[neg(right),front]][facing].map(axis=>Math.atan2(dotProduct(up,axis),vertical)*180/Math.PI)
}
function lifts([p,r],base,track,rear=track,exact=false){
 const h=base*Math.tan(p*Math.PI/180),s=Math.tan(r*Math.PI/180)
 const heights=[h-track*s/2,h+track*s/2,-rear*s/2,rear*s/2]
 return heights.map(v=>exact?Math.max(...heights)-v:Math.round(Math.max(...heights)-v))
}
function liftLevel(mm,max){
 if(mm>max)return 'Over'
 if(mm<.5)return 0
 return Math.round(mm)===max?15:Math.max(1,Math.min(14,Math.round(15*mm/max)))
}
const $=id=>document.getElementById(id)
let cfg=JSON.parse(localStorage.getItem('level.v1')||'null')||{base:0,track:0,tol:.5,facing:0}
if(cfg.rear==null){
 if(!cfg.base&&!cfg.track)Object.assign(cfg,{base:2900,track:1570,rear:1550})
 else cfg.rear=cfg.track
}
// Rotate into a virtual flat device. Back of the screen becomes the forward edge.
function mounted([x,y,z]){
 const edge=[y,x,-y,-x]
 const n=edge.indexOf(Math.max(...edge))
 return {n,up:[[x,-z,y],[-y,-z,x],[-x,-z,-y],[y,-z,-x]][n]}
}
let edge=null,filtered=null
const zeroKey=()=>cfg.upright?'mountedZero':'zero'
const direction=()=>cfg.upright?(cfg.back||0):cfg.facing
cfg.limit??=10
let live=false,testing=false,samples=[],stable=null,last=0
function switchMode(){
 cfg.upright=!cfg.upright
 edge=null
 save()
 refresh()
}
if($('mount'))$('mount').onclick=switchMode
function save(){localStorage.setItem('level.v1',JSON.stringify(cfg))}
function rampPlan(a,tol){
 if(!a)return {wheels:[],title:''}
 const [p,r]=a
 const end=Math.abs(p)<=tol?'':p>0?'rear':'front'
 const side=Math.abs(r)<=tol?'':r>0?'left':'right'
 const wheels=['front left','front right','rear left','rear right'].filter(name=>
  (end||side)&&name.startsWith(end)&&name.endsWith(side))
 return {wheels,title:wheels.length===1?'Start at '+wheels[0]:wheels.length?'Both '+(end||side)+' wheels':'Within tolerance'}
}
function paint(a,msg){
 const plan=rampPlan(a,cfg.tol)
 const ok=a&&a.every(v=>Math.abs(v)<=cfg.tol)
 $('mode').textContent=testing?'DEMO · SIMULATED':live?'LIVE SENSOR':'STANDBY'
 $('statusText').textContent=msg||plan.title
 if($('mount'))$('mount').textContent=cfg.upright?'Upright ⇄':'Flat ⇄'
 $('ref').textContent=(cfg[zeroKey()]?'Calibrated':cfg.upright?'Calibration needed':'Factory axes')+' · Lift scale 0–15'
 $('zero').disabled=!stable||!live
 $('start').textContent=live?'Stop':testing?'Exit demo':'Start level'
 $('demo').hidden=live||testing
 $('controls').hidden=!testing
 const dims=[cfg.base,cfg.track,cfg.rear]
 const max=Math.round(cfg.limit*10)
 const mm=a&&dims.every(Boolean)?(ok?[0,0,0,0]:lifts(a,...dims,true)):null
 const peak=mm?Math.max(...mm):0
 const over=peak>max
 if(over)$('statusText').textContent='Over limit · '+plan.title.replace('Start at ','')
 if($('lift')){
  $('lift').textContent=!mm?'—':over?'Over limit':liftLevel(peak,max)+' / 15'
  $('top').textContent='15 · '+cfg.limit+' cm max'
  $('meter').style?.setProperty('--pct',100*Math.min(peak/max,1)+'%')
  $('meter').style?.setProperty('--fill',over?'#ff897f':'#ffca80')
 }
 document.querySelectorAll('.gauge b').forEach((el,i)=>{
  el.textContent=mm?liftLevel(mm[i],max):'—'
  const active=plan.wheels.includes(['front left','front right','rear left','rear right'][i])
  el.style.color=mm&&mm[i]>max?'#ff897f':active?'#ffca80':ok?'#70f3ce':'#b7c5cb'
  el.parentElement?.classList.toggle('selectedWheel',active)
 })
 const tip=ok?'No levellers needed.':plan.wheels.length===1?'1 leveller under the highlighted wheel. Park and recheck.':'2 levellers, one under each highlighted wheel. Park and recheck.'
 $('hint').textContent=a?(over?'Full correction exceeds '+cfg.limit+' cm. Find a flatter spot.':tip+(mm?'':' Add van dimensions for lift estimates.')):(cfg.upright?'Stand upright with the back towards the ':'Lay flat, screen up. Point the top edge towards the ')+['windscreen','rear','right side','left side'][direction()]+'.'+(live?' Calibrate only on level ground.':'')
 $('dot').setAttribute('opacity',a?1:0)
 if(a){
  const scale=Math.min(12/cfg.tol,42/Math.hypot(...a))
  $('dot').setAttribute('cx',80-scale*a[1])
  $('dot').setAttribute('cy',150+scale*a[0])
 }
}
function reset(msg){samples=[];filtered=null;stable=null;paint(null,msg)}
function read({beta,gamma}){
 if(!live||document.hidden||![beta,gamma].every(Number.isFinite))return
 const now=performance.now(),b=beta*Math.PI/180,g=gamma*Math.PI/180
 if(now-last>900){samples=[];filtered=null}
 last=now
 let up=[-Math.sin(g)*Math.cos(b),Math.sin(b),Math.cos(g)*Math.cos(b)]
 if(cfg.upright){
  const m=mounted(up)
  if(m.up[2]<.82)return reset('Stand device upright')
  if(edge!==m.n){reset('Settling…');edge=m.n}
  up=m.up
 }else if(up[2]<.96)return reset('Place device flat')
 samples=samples.filter(s=>now-s.t<1450)
 samples.push({t:now,up})
 stable=null
 if(samples.length<5||now-samples[0].t<900)return paint(null,'Settling…')
 const avg=unit(up.map((_,i)=>samples.reduce((sum,s)=>sum+s.up[i],0)))
 if(samples.some(s=>dotProduct(s.up,avg)<Math.cos(.18*Math.PI/180))){
  filtered=null
  return paint(null,'Movement detected')
 }
 stable=avg
 if(cfg.upright&&(!cfg.mountedZero||cfg.edge!==edge))return paint(null,'Calibrate upright')
 const a=angles(avg,cfg[zeroKey()]||[0,0,1],direction())
 // Hold tiny fluctuations, but always show a tolerance crossing.
 if(a&&filtered)a.forEach((v,i)=>{
  if(Math.abs(v-filtered[i])<.025 && (Math.abs(v)<=cfg.tol)===(Math.abs(filtered[i])<=cfg.tol))a[i]=filtered[i]
 })
 filtered=a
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
 if(confirm('Only calibrate if the van is already level. Save this position?')){
 cfg[zeroKey()]=candidate
 if(cfg.upright)cfg.edge=edge
 save();reset('Rechecking…')
 }
}
function simulate(){paint([+$('p').value,+$('r').value])}
$('p').oninput=$('r').oninput=simulate
$('demo').onclick=()=>{testing=true;simulate()}
$('settings').onclick=()=>{
 for(const key of ['base','track','rear'])$(key).value=cfg[key]||''
 if($('orientationLabel'))$('orientationLabel').textContent=cfg.upright?'Back of device points towards':'Physical top edge points towards'
 if($('limit')){
  $('limit').value=cfg.limit
  $('tol').value=(1000*Math.tan(cfg.tol*Math.PI/180)).toFixed(2)
 }else $('tol').value=cfg.tol
 $('facing').selectedIndex=direction()
 $('setup').showModal()
}
for(const [id,f] of [['ax',1570],['as',1560]])$(id).onclick=()=>{
 $('base').value=2900;$('track').value=f;$('rear').value=f-20
}
$('cancel').onclick=()=>$('setup').close()
$('clearZero').onclick=()=>{delete cfg[zeroKey()];save();$('setup').close();refresh()}
function refresh(){testing?simulate():reset(live?'Settling…':'Ready to measure')}
$('form').onsubmit=e=>{
 e.preventDefault()
 const count=['base','track','rear'].filter(k=>$(k).value).length
 if(count&&count!==3)return alert('Enter all three dimensions or leave all blank.')
 for(const key of ['base','track','rear'])cfg[key]=+$(key).value
 if($('limit')){
  cfg.limit=+$('limit').value
  if(+$('tol').value!==+((1000*Math.tan(cfg.tol*Math.PI/180)).toFixed(2)))cfg.tol=Math.atan(+$('tol').value/1000)*180/Math.PI
 }else cfg.tol=+$('tol').value
 if(direction()!==$('facing').selectedIndex)delete cfg[zeroKey()]
 cfg[cfg.upright?'back':'facing']=$('facing').selectedIndex;save();$('setup').close();refresh()
}
refresh()
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js')
