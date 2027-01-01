import {unpack,rig,viewport} from './scene.js?v=4'

const $=id=>document.getElementById(id)
const names=['leftPanel','rightPanel','neck']
const contacts={'Left chest window':'leftPanel','Right chest window':'rightPanel','Head tilt':'headTilt','Neck platform':'neck'}
const bits=mask=>names.map((_,i)=>i).filter(i=>mask&(1<<i))
const budget=7

// The three bits represent the two open windows and the raised neck.
export function practice(t){
 const canvas=$('cab')
 let spec,model,paint,base,anim,yaw,pitch,pose,selected,spent,target,xray,ended,message,parts
 function update(){
  if(!model)return
  const left=budget-spent,cost=bits(selected).length,locked=ended||target||!!anim
  const current=target?0:pose
  $('dCount').textContent=left+' / '+budget
  $('pips').replaceChildren(...Array.from({length:budget},(_,i)=>{
   const mark=document.createElement('i')
   if(i<left)mark.className='available'
   return mark
  }))
  names.forEach((key,i)=>{
   const b=$('axis'+i)
   b.disabled=locked||!left
   b.setAttribute('aria-pressed',String(!!(selected&(1<<i))&&!target&&!ended))
   const detent=(current&(1<<i))?'−5':'+5'
   b.querySelector('b').textContent=locked||!left?detent:detent+' → '+(detent==='+5'?'−5':'+5')
  })
  $('dMove').disabled=locked||!cost||cost>left
  $('dMove').textContent=t('move')+(cost&&!target&&!ended?' · '+cost:'')
  $('dSubmit').disabled=locked
  $('dTarget').setAttribute('aria-pressed',String(target))
  $('dView').setAttribute('aria-pressed',String(!target))
  $('dXray').setAttribute('aria-pressed',String(xray))
  $('dTarget').disabled=!!anim
  const f=$('feedback')
  f.className=''
  if(target)f.textContent=t('targetNote')
  else if(ended){
   const worst=Math.max(...spec.views[pose])
   f.className=worst<=.1?'success':'warning'
   f.textContent=t(worst<=.1?'ok':'fail')+' · '+t('worst')+' '+Number(worst.toFixed(3))+'%'
  }else if(message==='hit'){
   f.className='warning'
   f.textContent=t('hit')+' · '+parts.map(x=>t(contacts[x])).join(' ↔ ')+(left?'':' · '+t('empty'))
  }else if(!left)f.textContent=t('empty')
  else if(cost>left)f.textContent=t('over')
  else if(message==='picked'||message==='moved'){
   f.textContent=(!cost&&message==='picked')?t('pickOne'):t(message)+' · '+parts.map(i=>t(names[i])).join(' + ')
  }else f.textContent=t(message)
 }
 function render(){
  if(!model)return
  const highlight=target||ended?0:selected
  model.uniforms.selection.value.set(highlight&1,(highlight>>1)&1,(highlight>>2)&1)
  model.uniforms.xray.value=xray
  paint(model,target?1:anim?anim.frame:2,yaw,pitch,1.07)
 }
 function keyframe(state,s=12){
  return spec.samples.map((path,i)=>path[state&(1<<i)?s:0])
 }
 function buildPath(from,to){
  // Prefix the exercise with the truck pose, then interpolate the selected axes together.
  const first=keyframe(from)
  const steps=[{d:[[],[],base]},{d:[[],[],first]}]
  for(let j=0;j<4;j++){
   const d=[1,2,3].map(k=>spec.samples.map((path,i)=>{
    const a=from&(1<<i),b=to&(1<<i),s=3*j+k
    return path[a===b?(a?12:0):a?12-s:s]
   }))
   steps.push({d})
  }
  model.track(steps)
 }
 function refresh(){update();render()}
 function reset(){
  if(!model)return
  if(anim)cancelAnimationFrame(anim.id)
  pose=4;selected=4;spent=0;target=xray=ended=false;anim=null
  message='begin';yaw=.42;pitch=.24
  buildPath(pose,pose);refresh()
 }
 function toggle(i){
  if(!model||target||ended||anim||spent===budget)return
  if(i<0){message='pickMiss';update();return}
  selected^=1<<i
  parts=bits(selected);message='picked'
  refresh()
 }
 function move(){
  const cost=bits(selected).length
  if(!model||target||ended||anim||!cost||spent+cost>budget)return
  spent+=cost
  const collision=spec.blocked[pose][selected]
  if(collision){message='hit';parts=collision;selected=0;refresh();return}
  const next=pose^selected
  buildPath(pose,next)
  message='moved';parts=bits(selected);selected=0
  const start=performance.now(),duration=matchMedia('(prefers-reduced-motion: reduce)').matches?1:650
  anim={frame:2};update()
  function tick(now){
   const u=Math.min(1,Math.max(0,(now-start)/duration))
   anim.frame=2+4*u*u*(3-2*u)
   if(u<1){render();anim.id=requestAnimationFrame(tick)}
   else{pose=next;anim=null;buildPath(pose,pose);refresh()}
  }
  anim.id=requestAnimationFrame(tick)
 }
 async function open(){
  try{
   const [buf,runs,data]=await Promise.all([unpack('models/MP-10.bin'),unpack('tracks/MP-10.bin'),fetch('assets/practice.json').then(r=>r.json())])
   spec=data
   const gt=JSON.parse(new TextDecoder().decode(runs)).gt
   const final=new Map()
   for(const cmd of gt)for(const changes of cmd.d)for(const a of changes)final.set(a[0],a)
   base=[...final.values()]
   paint=viewport(canvas)
   model=rig(buf,data.samples.map(s=>s[0][0]))
   reset()
   $('dLoad').hidden=true
   new ResizeObserver(render).observe(canvas)
  }catch(e){$('dLoad').textContent=t('error');console.error(e)}
 }
 const observer=new IntersectionObserver(([entry])=>{
  if(entry.isIntersecting){observer.disconnect();open()}
 },{rootMargin:'360px'})
 observer.observe($('practice'))
 names.forEach((_,i)=>$('axis'+i).onclick=()=>toggle(i))
 $('dMove').onclick=move
 $('dSubmit').onclick=()=>{if(!model||anim||target||ended)return;ended=true;selected=0;refresh()}
 $('dTarget').onclick=()=>{target=true;refresh()}
 $('dView').onclick=()=>{target=false;refresh()}
 $('restart').onclick=reset
 $('dXray').onclick=()=>{xray=!xray;refresh()}
 $('dReset').onclick=()=>{yaw=.42;pitch=.24;render()}
 let drag
 canvas.onpointerdown=e=>{
  if(!model||!e.isPrimary)return
  canvas.setPointerCapture(e.pointerId)
  drag={x:e.clientX,y:e.clientY,yaw,pitch}
 }
 canvas.onpointermove=e=>{
  if(!drag||!e.isPrimary)return
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y
  if(Math.hypot(dx,dy)<4&&!drag.moved)return
  drag.moved=true;yaw=drag.yaw-dx*.01;pitch=Math.max(-1.5,Math.min(1.5,drag.pitch+dy*.01))
  render()
 }
 canvas.onpointerup=e=>{
  if(!drag||!e.isPrimary)return
  const moved=drag.moved;drag=null
  if(moved||target||ended||anim)return
  const box=canvas.getBoundingClientRect()
  toggle(paint.pick(model,(e.clientX-box.left)/box.width,(e.clientY-box.top)/box.height))
 }
 canvas.onlostpointercapture=()=>{drag=null}
 return update
}
