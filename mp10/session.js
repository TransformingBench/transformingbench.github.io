import {createEngine,studio,score,setLanguage,contactName} from './rig.js'
export const cameras=['angle','front','left','right','back','rear','top','bottom']
export const engine=createEngine()
const canvas=document.getElementById('canvas')
let began=null,viewPng=null
export const start=()=>{began??=performance.now()}
engine.configure({submit:true,budget:105,time_limit_s:2400,elapsed:()=>began===null?0:(performance.now()-began)/1000})
const scene=studio(engine,ids=>{if(ids.length)events.control(ids[0])})
export const events={}
export const view={target:false,axes:[],xray:false,tags:false}
export function show(options={}){
 scene.show(view.target?engine.goal:engine.q,{
   target:view.target,axes:view.target?[]:view.axes,tags:!view.target&&view.tags,
   xray:!view.target&&view.xray,...options
 })
}
function observe(){return {level:'hard',...engine.observe(),...engine.progress()}}
function camera(subject,cam,joint,xray,free){
 const target=subject==='target'
 if(!['target','current'].includes(subject)||!cameras.includes(cam)||typeof xray!=='boolean'||
   (target&&(joint||xray))||(joint&&!engine.index.has(joint)))throw Error('invalid')
 for(const [k,min,max] of [['yaw',-360,360],['pitch',-90,90],['zoom',.55,5]]){
  if(free?.[k]!=null&&(!Number.isFinite(free[k])||free[k]<min||free[k]>max))throw Error('invalid')
 }
 scene.show(target?engine.goal:engine.q,{target,axes:joint?[joint]:[],tags:!!joint,xray,reset:true,car:target})
 scene.command(cam)
 if(free)scene.look(free)
}
// The reference scorer and the spatial adapter access these two station calls.
window.bench={observe,view:camera}
const spatial=scene.spatial,links=spatial.links()
export function localize(lang){setLanguage(lang==='ja'?'jp':lang==='en')}
export function reset(){
 began=viewPng=null
 spatial.clear()
 engine.reset('T1')
 Object.assign(view,{target:false,axes:[],tags:false,xray:false})
 show({reset:true})
}
export function adjust(cam){scene.command(cam)}
export function hit(x,y){
 if(![x,y].every(f=>Number.isFinite(f)&&f>=0&&f<=1))throw Error('invalid')
 scene.manual.freeze()
 const picked=scene.manual.pick(x,y)
 scene.manual.clear()
 return picked?{hit:true,...picked}:{hit:false}
}
scene.onPick((x,y)=>events.pick(x,y,hit(x,y)))
export async function inspect(tool,args){
 if(tool==='observe')return observe()
 if(tool==='list_parts')return {parts:engine.parts,...engine.progress()}
 if(tool==='view'){
  const {subject,camera:cam='angle',joint,xray=false,yaw,pitch,zoom}=args
  camera(subject,cam,joint,xray,{yaw,pitch,zoom})
  Object.assign(view,{target:subject==='target',xray,axes:joint?[joint]:[],tags:!!joint})
  spatial.freeze()
  viewPng=canvas.toDataURL()
  return {image:viewPng,...engine.progress()}
 }
 if(!viewPng)throw Error('noView')
 if(Object.keys(args).length!==2||![args.x,args.y].every(f=>Number.isFinite(f)&&f>=0&&f<=1))throw Error('invalid')
 const pick=spatial.pick(args.x,args.y)
 const result=pick?{hit:true,...pick}:{hit:false}
 if(result.hit){
  const png=await spatial.mark(viewPng.split(',')[1])
  if(png)result.image='data:image/png;base64,'+png
 }
 return {...result,...engine.progress()}
}
export function perform(tool,args){
 const result=tool==='move_part'?engine.movePart(args):engine.move(tool==='move_to'?args.targets:args.steps,tool==='move_by')
 const {ok,reason,contact}=result
 if(ok){viewPng=null;spatial.clear()}
 const detail=contact?{contact,contact_links:contact.map(name=>({name,...(links[name.toLowerCase()]||{joint:null,parents:[],unknown:true})}))}:{}
 return {ok,reason,...detail,...observe()}
}
export function collisionName(name){
 const id=links[name.toLowerCase()]?.joint
 return id?engine.index.get(id).label:contactName(name)
}
export function finish(tool,args){
 const val=tool==='submit'?args.note:args.reason
 if(val!=null&&(typeof val!=='string'||val.length>500))throw Error('invalid')
 return tool==='submit'?engine.submit(val):engine.giveUp(val)
}
export function grade(){
 // The submitted pose already resides in the engine. No action is replayed.
 const saved=scene.view
 try{
  scene.scoreSize(true)
  const {scores}=score()
  const worst=Math.max(...Object.values(scores).map(v=>v.distance))
  const residual=q=>engine.joints.map(({id})=>{
   const gap=Math.abs(engine.goal[id]-q[id])
   return id==='waist'?Math.min(gap,24-gap):gap
  })
  const sum=arr=>arr.reduce((a,b)=>a+b,0),gaps=residual(engine.q)
  return {scores,worst,pass:worst<=.1,acc:100*gaps.filter(g=>!g).length/gaps.length,
    err:100*sum(gaps)/sum(residual(engine.model.start))}
 }finally{
  scene.scoreSize(false)
  show({view:saved})
 }
}
