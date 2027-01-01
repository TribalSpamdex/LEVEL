const assert=require('node:assert/strict')
const code=require('fs').readFileSync('level.js','utf8').split('const $=')[0]
const {angles,lifts}=Function(code+';return {angles,lifts}')()
const z=[0,0,1],a=Math.PI/180,x=[Math.sin(a),0,Math.cos(a)]
assert.deepEqual(lifts([1,0],3500,1800),[0,0,61,61])
assert.deepEqual(lifts([-1,1],3500,1800),[93,61,31,0])
assert.deepEqual(lifts([0,-1],3500,1800),[0,31,0,31])
for(let f=0;f<4;f++){
 assert(angles(x,x,f).every(v=>Math.abs(v)<1e-9))
 assert.deepEqual(angles(x,z,f).map(v=>Math.round(v)||0),[[0,1],[0,-1],[1,0],[-1,0]][f])
}
assert.equal(angles([1,0,0],z,0),null)
const el={},wheels=[0,1,2,3].map(()=>({style:{},parentElement:{classList:{toggle(k,v){this[k]=v}}}}))
let now=5000,tick
const ctx={document:{getElementById:id=>el[id]??={setAttribute(){}},querySelectorAll:()=>wheels},localStorage:{getItem:()=>null},navigator:{},performance:{now:()=>now},setInterval:f=>tick=f}
const run=s=>require('node:vm').runInNewContext(s,ctx)
run(require('fs').readFileSync('level.js','utf8'))
run('live=true;cfg.base=3500;cfg.track=1800')
for(let i=0;i<15;i++){now+=80;run('read({beta:1,gamma:0})')}
assert.equal(el.statusText.textContent,'Both rear wheels')
assert.deepEqual(wheels.map(e=>e.textContent),['','',9,9])
run('read({beta:2,gamma:1})')
assert.equal(el.lift.textContent,'—')
now+=2000;tick()
assert.equal(el.statusText.textContent,'No fresh sensor data')

assert.deepEqual(lifts([0,2],2900,1570,1550),[55,0,54,0])
assert.deepEqual(lifts([1,0],2900,1560,1540),[0,0,51,51])

ctx.localStorage.setItem=()=>{}
ctx.confirm=()=>true
function feed(beta,gamma){
 for(let i=0;i<21;i++){now+=80;run('read({beta:'+beta+',gamma:'+gamma+'})')}
}
feed(0,0)
el.zero.onclick()
el.mount.onclick()
feed(80,0)
assert.equal(el.statusText.textContent,'Calibrate upright')
el.zero.onclick()
feed(81,0)
assert.equal(el.statusText.textContent,'Both rear wheels')
assert.equal(el.lift.textContent,'9 / 15')
feed(81.01,0)
assert.equal(el.lift.textContent,'9 / 15')
feed(0,-90)
assert.equal(el.statusText.textContent,'Calibrate upright')
el.zero.onclick()
feed(-1,-90)
assert.equal(el.statusText.textContent,'Both left wheels')
feed(0,-89)
assert.equal(el.statusText.textContent,'Both front wheels')
feed(0,90)
el.zero.onclick()
feed(1,90)
assert.equal(el.statusText.textContent,'Both left wheels')
el.mount.onclick()
feed(0,0)
assert.equal(el.statusText.textContent,'Within tolerance')
assert(run('!!cfg.zero && !!cfg.mountedZero'))

for(const [p,r,expected] of [
 [-1,1,'front left'],[-1,-1,'front right'],[1,1,'rear left'],[1,-1,'rear right'],
 [-1,0,'front left,front right'],[1,0,'rear left,rear right'],
 [0,1,'front left,rear left'],[0,-1,'front right,rear right'],[.5,-.5,'']
])assert.equal(run('rampPlan(['+p+','+r+'],.5).wheels.join()'),expected)
run('paint([-1,1])')
assert.equal(el.statusText.textContent,'Start at front left')
run('reset("Settling…")')
assert(!el.hint.textContent.includes('leveller'))

for(const max of [100,120,150]){
 const scores=Array.from({length:max+1},(_,i)=>run('liftLevel('+i+','+max+')'))
 assert.equal(scores[0],0)
 assert.equal(scores[max],15)
 assert.equal(new Set(scores).size,16)
 assert(scores.every((v,i)=>!i||scores[i-1]<=v))
 assert.equal(run('liftLevel('+(max+1)+','+max+')'),'Over')
}
run('cfg.base=2900;paint([-2,0])')
assert.equal(el.lift.textContent,'Over limit')
run('cfg.limit=12;paint([-2,0])')
assert.equal(el.lift.textContent,'13 / 15')
run('paint([.2,.1])')
assert.deepEqual(wheels.map(e=>e.textContent),['','','',''])
assert.equal(run('liftLevel(100.1,100)'),'Over')
ctx.document.getElementById('setup').showModal=()=>{}
el.setup.close=()=>{}
el.settings.onclick()
assert.equal(el.limit.value,12)
el.limit.value=10
el.form.onsubmit({preventDefault(){}})
assert.equal(run('cfg.limit'),10)
assert.equal(run('cfg.tol'),.5)

for(const [p,r,selected] of [[-1,1,[0]],[-1,-1,[1]],[1,1,[2]],[1,-1,[3]],[-1,0,[0,1]],[1,0,[2,3]],[0,1,[0,2]],[0,-1,[1,3]],[0,0,[]]]){
 run('paint(['+p+','+r+'])')
 wheels.forEach((w,i)=>{
 assert.equal(w.parentElement.classList.active,selected.includes(i))
 assert.equal(w.textContent!=='',selected.includes(i))
 })
}
run('paint([-3,0])')
assert.equal(wheels[0].textContent,'Over')
run('reset("Settling…")')
assert(wheels.every(w=>!w.parentElement.classList.active && !w.parentElement.classList.excess && w.textContent===''))
