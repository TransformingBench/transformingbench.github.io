// The charged motion track and the tool stream have different indices.
// Frame numbers count moves (including blocks). Calls can leave the frame unchanged.
export function timeline(tools,key,track,includeTools){
 const run=tools.data[key],steps=[]
 let frame=0
 for(const [i,event] of run.events.entries()){
  const [name,arg]=event,move=name.startsWith('move')
  if(move&&arg)frame=arg
  else if(!includeTools)continue
  const step={name,frame,call:i+1,ids:[],pivots:[],aspect:tools.aspect}
  if(move){
   if(arg){
    step.motion=track[arg-1]
    step.ids=step.motion.j
    step.values=run.moves[arg-1]
   }else{
    step.free=true
    const x=event[2]
    step.ids=Object.keys(x.targets||x.steps||{[x.part]:x.position}).filter(id=>Object.hasOwn(tools.labels,id))
   }
  }else if(name==='view'||name==='pick'){
   const shot=name==='view'?event:arg>=0?run.events[arg]:null
   if(!shot?.[2])step.unavailable=true
   else{
    step.view=shot[1]
    step.shot=shot[2]
    step.focus=step.view.joint
    step.xray=!!step.view.xray
    if(name==='pick'){
     step.pick=event.slice(2,4)
     step.hit=event[4]
     if(step.hit&&step.hit!=='fixed')step.ids=[step.hit]
    }else if(step.focus){
     step.ids=[step.focus]
     step.pivots=[shot[3]]
    }
   }
  }
  step.move=!!step.motion
  step.color=step.motion?.c?'#f33c19':step.move?'#ffac21':step.pick?'#08b8da':'#00af98'
  step.key=step.ids.length||step.xray?[step.color,step.xray,step.focus,...step.ids].join('|'):''
  steps.push(step)
 }
 return steps
}
export function interpolate(step,f){
 return step.values.map(a=>a.slice(2,5).map((x,k)=>x+(a[k+5]-x)*f))
}
