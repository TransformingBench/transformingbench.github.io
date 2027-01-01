import {labels} from './text.js'
import {cameras,engine,events,view,show,adjust,localize,start,reset,inspect,perform,finish,grade,collisionName} from './session.js'
const $=id=>document.getElementById(id)
const samples={
 observe:{},list_parts:{},view:{subject:'current',camera:'angle',xray:false},pick:{x:.5,y:.5},
 move_to:{targets:{head:0}},move_by:{steps:{head:1}},move_part:{part:'door',side:'left',position:0},
 submit:{note:''},give_up:{reason:''}
}
const langs=['en','zh','ja']
let lang=0,tab='axes',selected='',queue={},result=null,pending=null,busy=false,lastEnd=null
const t=key=>labels[key]?.[lang]??key
const pressed=(id,on)=>$(id).setAttribute('aria-pressed',String(on))
const joints=engine.joints,parts=engine.parts
const current=id=>engine.index.get(id).encode(engine.q[id])
const has=(obj,id)=>Object.hasOwn(obj,id)
const selectedPart=()=>parts.find(p=>p.part===selected)
const by=()=>$('kind').value==='move_by'
const activeId=()=>tab==='parts'?Object.keys(selectedPart().positions[0].targets).find(id=>$('side').value==='both'||id.endsWith($('side').value==='left'?'L':'R')):selected
const partFor=id=>parts.find(p=>has(p.positions[0].targets,id))
const signed=n=>n>0?'+'+n:String(n)
const options=(el,items,value)=>{
 el.replaceChildren(...items.map(id=>new Option(t(id),id)))
 if(items.includes(value))el.value=value
}
function message(text,type=''){
 $('msg').className=type
 $('msg').textContent=text
}
function action(text,fn){
 const b=document.createElement('button')
 b.textContent=text;b.onclick=fn
 return b
}
function clickable(ids){
 for(const id of new Set(ids.filter(Boolean)))$('msg').append(action(id,()=>chooseJoint(id)))
}
function translate(code){
 lang=Math.max(langs.indexOf(code),0)
 localize(langs[lang])
 for(const el of document.querySelectorAll('[data-t]'))el.textContent=t(el.dataset.t)
 for(const el of document.querySelectorAll('[data-title]')){
  el.title=t(el.dataset.title);el.setAttribute('aria-label',el.title)
 }
 $('filter').placeholder=t('filter')
 $('filter').setAttribute('aria-label',t('filter'))
 options($('preset'),cameras,$('preset').value)
 if(tab==='parts'&&selected)options($('side'),selectedPart().sides,$('side').value)
 refresh()
 show()
 if(engine.over)endMessage()
 else message(t('intro'))
}
function rows(){
 const filter=$('filter').value.trim().toLowerCase()
 const list=$('list'),nodes=[]
 for(const item of tab==='axes'?joints:parts){
  const id=item.id||item.part
  if(filter&&!(id+' '+item.label+' '+(item.group||item.area)).toLowerCase().includes(filter))continue
  const row=action(item.label,()=>choose(id))
  row.dataset.id=id;row.setAttribute('aria-pressed',String(selected===id))
  const desc=document.createElement('small'),val=document.createElement('b')
  desc.textContent=id+' · '+item.min+' … '+item.max
  val.textContent=item.id?signed(current(id)):Object.keys(item.positions[0].targets).map(k=>signed(current(k))).join(' / ')
  row.append(desc,val);nodes.push(row)
 }
 list.replaceChildren(...nodes)
}
function choose(id,side){
 selected=id
 if(tab==='parts')options($('side'),selectedPart().sides,side)
 const key=activeId()
 view.axes=[key]
 edit();refresh();show()
}
function chooseJoint(id){
 if(!engine.index.has(id))return
 view.target=false
 if(tab!=='axes')change('axes')
 $('filter').value=''
 choose(id)
 const row=$('list').querySelector('[aria-pressed=true]')
 if(row)$('list').scrollTop=row.offsetTop-$('list').firstChild.offsetTop
}
function edit(){
 if(!selected){$('amount').value='';return}
 const key=activeId(),j=engine.index.get(key),v=current(key),zero=tab==='axes'&&by()?v:0
 for(const id of ['range','amount']){
  $(id).min=j.min-zero;$(id).max=j.max-zero
  $(id).value=(queue[key]??v)-zero
 }
}
function stage(){
 const a={...queue}
 if(tab==='axes'&&selected){
  const v=$('amount').valueAsNumber+(by()?current(selected):0)
  if(v!==current(selected))a[selected]=v
  else delete a[selected]
 }
 return a
}
function change(next){
 if(tab===next)return
 tab=next;selected='';queue={};view.axes=[];$('filter').value=''
 $('panel').hidden=tab==='api';$('console').hidden=tab!=='api'
 for(const k of ['axes','parts','api'])pressed(k,k===tab)
 refresh();show()
}
function refresh(){
 const locked=engine.over||busy
 pressed('target',view.target);pressed('current',!view.target)
 pressed('xray',!view.target&&view.xray);pressed('tags',!view.target&&view.tags)
 $('xray').disabled=$('tags').disabled=view.target
 $('focus').disabled=view.target||!view.axes.length
 $('submit').disabled=$('giveUp').disabled=$('run').disabled=locked
 $('reset').disabled=busy
 if(tab==='api')return
 rows()
 $('name').textContent=selected?activeId()+' · '+signed(current(activeId())):t('select')
 $('kind').hidden=tab!=='axes';$('side').hidden=tab!=='parts'||!selected
 $('add').hidden=tab!=='axes'
 for(const key of ['add','range','amount','less','more','kind','side'])$(key).disabled=!selected||locked||view.target
 $('apply').disabled=locked||view.target||(!selected&&!Object.keys(queue).length)
 $('queue').replaceChildren(...Object.entries(queue).map(([id,v])=>action(id+' → '+signed(v)+' ×',()=>{
  delete queue[id];edit();refresh()
 })))
}
function timer(){
 const p=engine.progress(),s=p.time_left_s
 $('clock').textContent=[Math.floor(s/60),s%60].map(x=>String(x).padStart(2,'0')).join(':')
 $('budget').textContent=p.budget_left+' / '+p.budget_total
 $('clock').classList.toggle('low',s<=300)
 $('budget').classList.toggle('low',p.budget_left<=10)
 if(engine.ended&&lastEnd!==engine.ended){
  lastEnd=engine.ended;refresh();endMessage()
 }
}
function pick(x,y,res){
 if(!res.hit){message(t('miss'));return}
 if(res.joint&&!view.target&&tab!=='api')chooseJoint(res.joint)
 const dot=$('spot')
 dot.hidden=false;dot.style.left=x*100+'%';dot.style.top=y*100+'%'
 message(res.joint?res.name:t('fixed'))
 clickable([res.joint])
 if(res.parents.length){$('msg').append(' · '+t('parents')+' ');clickable(res.parents)}
}
events.pick=pick
events.control=chooseJoint
function output(response){
 const {image,...data}=response
 $('png').hidden=!image
 if(image)$('png').src=image
 else $('png').removeAttribute('src')
 $('json').textContent=JSON.stringify(data,null,2)
 $('result').scrollTop=0
}
function move(tool,args){
 const before=engine.history.length
 const response=perform(tool,args)
 if(response.ok||response.reason==='blocked'){
  const ids=Object.keys(engine.history[before].targets)
  view.target=false;view.axes=ids
  if(response.ok){
   message(t('ok')+' · '+ids.map(id=>id+' '+signed(current(id))).join('  '),'good')
  }else{
   message(t('blocked')+' · '+(response.contact||[]).map(collisionName).join(' ↔ '),'bad')
   clickable(response.contact_links?.map(l=>l.joint)||[])
  }
  queue={};show()
  if(selected)edit()
 }else message(t(response.reason),'bad')
 refresh();timer()
 return response
}
function dialog(id){
 if(window.frameElement&&!document.fullscreenElement)window.frameElement.scrollIntoView({block:'center',behavior:'instant'})
 $(id).showModal()
}
function ask(tool,args={}){
 pending={tool,args}
 $('question').textContent=t(tool==='give_up'?'giveUp':tool)
 $('accept').textContent=$('question').textContent
 $('warning').textContent=t(tool==='reset'?'discard':'warning')
 dialog('confirm')
}
function endMessage(){
 message(t(engine.ended))
 if(result)$('msg').append(action(t('show'),report))
}
function report(){
 $('verdict').textContent=t(result.pass?'pass':'fail')
 $('stats').textContent=t('worst')+' '+result.worst.toFixed(4)+'%  '+(result.pass?'≤':'>')+' 0.1%\nJointAcc '+result.acc.toFixed(2)+'%   ·   JointErr '+result.err.toFixed(2)+'%'
 $('scores').replaceChildren(...cameras.map(id=>{
  const row=document.createElement('span'),b=document.createElement('b')
  b.textContent=result.scores[id].distance.toFixed(4)+'%'
  b.className=result.scores[id].distance>.1?'low':''
  row.append(t(id),b);return row
 }))
 dialog('report')
}
async function evaluate(){
 busy=true;refresh();message(t('score'))
 await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))
 try{result=grade();endMessage();report()}
 catch(e){console.error(e);message(t('error'),'bad');$('msg').append(action(t('retry'),evaluate))}
 finally{busy=false;refresh()}
}
$('accept').onclick=()=>{
 const {tool,args}=pending
 $('confirm').close()
 if(tool==='reset'){
  selected='';queue={};result=lastEnd=null
  $('filter').value='';$('preset').value='angle';$('kind').value='move_to'
  $('png').hidden=true;$('json').textContent='';$('tool').value='observe';example()
  reset();change('axes');refresh();timer()
  $('amount').value='';$('range').value=0;$('list').scrollTop=0
  $('spot').hidden=true;message(t('intro'));return
 }
 const r=finish(tool,args)
 if(tab==='api')output({...r,...engine.progress()})
 timer()
 if(r.reason==='submitted'){view.target=false;view.axes=[];view.xray=view.tags=false;show();evaluate()}
}
$('cancel').onclick=()=>$('confirm').close()
$('close').onclick=()=>$('report').close()
$('reset').onclick=()=>ask('reset')
$('submit').onclick=()=>ask('submit')
$('giveUp').onclick=()=>ask('give_up')
$('full').onclick=async()=>{
 if(document.fullscreenElement)await document.exitFullscreen()
 else if(window.frameElement?.matches(':fullscreen'))await parent.document.exitFullscreen()
 else if(document.fullscreenEnabled)await document.documentElement.requestFullscreen()
 else window.open(location.href,'_blank','noopener')
}
for(const key of ['current','target'])$(key).onclick=()=>{
 view.target=key==='target';show({reset:true,car:view.target});refresh();$('preset').value='angle'
}
for(const key of ['tags','xray'])$(key).onclick=()=>{view[key]=!view[key];refresh();show()}
$('preset').onchange=e=>adjust(e.target.value)
for(const id of ['out','in','fit','focus'])$(id).onclick=()=>adjust(id)
for(const k of ['axes','parts','api'])$(k).onclick=()=>change(k)
$('filter').oninput=rows
$('kind').onchange=edit
$('side').onchange=()=>choose(selected,$('side').value)
$('range').oninput=e=>$('amount').value=e.target.value
$('amount').oninput=e=>$('range').value=e.target.value
for(const id of ['less','more'])$(id).onclick=()=>{
 const el=$('range')
 if(id==='less')el.stepDown();else el.stepUp()
 $('amount').value=el.value
}
function valid(){
 if(!$('amount').checkValidity()||!Number.isSafeInteger($('amount').valueAsNumber)){message(t('limit'),'bad');return false}
 return true
}
$('add').onclick=()=>{
 if(!valid())return
 const a=stage()
 if(Object.keys(a).length>4){message(t('max'),'bad');return}
 if(!has(a,selected)){message(t('unchanged'));return}
 queue=a;selected='';view.axes=Object.keys(a);refresh();show();message(t('staged'))
}
$('apply').onclick=()=>{
 if(selected&&!valid())return
 if(tab==='parts'){
  move('move_part',{part:selected,side:$('side').value,position:$('amount').valueAsNumber})
  return
 }
 const a=stage()
 if(!Object.keys(a).length){message(t('unchanged'));return}
 if(Object.keys(a).length>4){message(t('max'),'bad');return}
 if(by())move('move_by',{steps:Object.fromEntries(Object.entries(a).map(([k,v])=>[k,v-current(k)]))})
 else move('move_to',{targets:a})
}
function example(){$('args').value=JSON.stringify(samples[$('tool').value],null,2)}
$('tool').replaceChildren(...Object.keys(samples).map(name=>new Option(name,name)))
$('tool').onchange=example
$('run').onclick=async()=>{
 const tool=$('tool').value
 try{
  const args=JSON.parse($('args').value)
  if(!args||Array.isArray(args)||typeof args!=='object')throw Error()
  if(tool==='submit'||tool==='give_up'){
   const value=tool==='submit'?args.note:args.reason
   if(value!=null&&(typeof value!=='string'||value.length>500))throw Error()
   ask(tool,args);return
  }
  if(tool.startsWith('move_')){output(move(tool,args));return}
  const response=await inspect(tool,args)
  if(tool==='pick')pick(args.x,args.y,response)
  if(tool==='view')$('preset').value=args.camera||'angle'
  output(response);refresh()
 }catch(e){
  const reason=e.message==='noView'?'noView':'invalid'
  message(t(reason),'bad');output({ok:false,error:t(reason)})
 }
}
for(const event of ['pointerdown','keydown','wheel']){
 document.addEventListener(event,e=>{
  if(!e.target.closest('#full,#reset,dialog')&&!(e.type==='wheel'&&!e.target.closest('#canvas')))start()
  $('spot').hidden=true
 },{capture:true,passive:true})
}
window.addEventListener('message',e=>{if(e.origin===location.origin&&e.source===parent&&langs.includes(e.data?.lang))translate(e.data.lang)})
example();reset()
translate(window.frameElement?parent.document.documentElement.lang:navigator.language.slice(0,2))
$('load').hidden=true;timer();setInterval(timer,500)
