import {timeline,interpolate,jointErrorAt} from './timeline.js?v=10'
import {words} from './words.js?v=20'
import {unpack,rig,viewport} from './scene.js?v=10'
const $=id=>document.getElementById(id)
const query=new URLSearchParams(location.search),langs=['en','zh','ja']
let preferred
try{preferred=localStorage.getItem('lang')}catch{}
let L=Math.max(0,langs.indexOf(query.get('lang')||preferred||navigator.language.slice(0,2)))
const t=k=>words[k][L]
const icons={
 paper:'M5 2h9l5 5v15H5zM14 2v6h5M8 12h8M8 16h6',
 database:'M3 6a9 3.5 0 1 0 18 0 9 3.5 0 1 0-18 0v12a9 3.5 0 0 0 18 0V6M3 12a9 3.5 0 0 0 18 0',
 bars:'M3 20h18M4 17v-6h3v6zM11 17V4h3v13zM18 17V8h3v9z',
 quote:'M4 6h6v7l-4 5H3l3-5H4zM15 6h6v7l-4 5h-3l3-5h-2z',
 copy:'M8 8h12v13H8zM4 16H3V3h12v2',
 download:'M12 3v12M7 10l5 5 5-5M4 16v5h16v-5',
 bot:'M12 7V3H9M7 7h10q3 0 3 3v7q0 3-3 3H7q-3 0-3-3v-7q0-3 3-3M1.5 12v3M22.5 12v3M9 12v3M15 12v3',
 cam:'M3 7h4l2-3h6l2 3h4q1 0 1 1v11H2V8q0-1 1-1M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 flag:'M5 21V4M5 5c6-5 8 4 15-1v10c-7 5-9-4-15 1',
 reset:'M3 4v6h6M3 10a9 9 0 1 1 2 8', full:'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
 arrow:'M3 12h17M13 5l7 7-7 7',play:'M6 4v16l13-8z',pause:'M6 5h3v14H6zM15 5h3v14h-3z',
 prev:'M6 5v14M18 5L8 12l10 7z', next:'M18 5v14M6 5l10 7-10 7z',axes:'M12 2v20M2 12h20M2 12l3-3M2 12l3 3M22 12l-3-3M22 12l-3 3M9 5l3-3 3 3M9 19l3 3 3-3',
 drag:'M7 6C0 8-1 15 8 17m9 0C25 15 24 8 17 6M5 14l3 3-4 2M12 2v20m-3-3 3 3 3-3',
 link:'M6 18 18 6M6 6h12v12'}
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="'+(['play','pause'].includes(k)?'currentColor':'none')+'" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[k]+'"/></svg>'
document.querySelectorAll('[data-i]').forEach(el=>el.innerHTML=icon(el.dataset.i))
let taskId,catalog,model,frames,log,cacheId,paint,loader,raf,last=0,n=0,playing=false
let angle=0,yaw=.52,pitch=.16,zoom=1
const cams=[[.52,.16],[0,0],[Math.PI,0],[1.57,0],[-1.57,0],[0,1.57],[0,-1.57]]
const select=(key,items,value)=>{
 const el=$(key)
 el.replaceChildren(...items.map(([val,text])=>new Option(text,val)))
 if(items.some(([val])=>String(val)===String(value)))el.value=value
}
const armKey=()=>$('arm').value==='gt'?'gt':$('arm').value+'-'+$('attempt').value
const task=()=>catalog.tasks[taskId]
function runs(choice){
 const list=Object.keys(task().runs).filter(s=>s.startsWith($('arm').value+'-'))
 select('attempt',list.map(x=>[x.split('-')[1],t('attempt')+' '+x.split('-')[1]]),choice)
 $('attemptLabel').hidden=list.length<2
}
function playIcon(){
 $('play').innerHTML=icon(playing?'pause':'play')
 $('play').title=t(playing?'pause':'play')
 $('play').setAttribute('aria-label',$('play').title)
}
const localizePractice=()=>{
 const lang=langs[L]
 const button=$('workbench').contentDocument?.getElementById(['langEN','langCN','langJP'][L])
 if(button&&button.getAttribute('aria-pressed')!=='true')button.click()
 if($('practice').hasAttribute('src'))$('practice').contentWindow.postMessage({lang},location.origin)
}
for(const id of ['workbench','practice'])$(id).addEventListener('load',localizePractice)
function chooseMode(timed){
 const trial=$('practice')
 $('free').setAttribute('aria-pressed',String(!timed))
 $('timed').setAttribute('aria-pressed',String(timed))
 $('workbench').hidden=$('freeHint').hidden=timed
 trial.hidden=$('trialHint').hidden=!timed
 if(timed&&!trial.hasAttribute('src'))trial.src=trial.dataset.src
}
$('free').onclick=()=>chooseMode(false)
$('timed').onclick=()=>chooseMode(true)
function buildGallery(){
 for(const id of Object.keys(catalog.tasks)){
  const button=document.createElement('button')
  button.type='button'
  button.dataset.id=id
  const pair=document.createElement('span')
  for(const kind of ['robot','target']){
   const img=document.createElement('img')
   img.alt=''
   img.src='assets/thumbs/'+id+'-'+kind+'.webp'
   img.decoding='async'
   pair.append(img)
  }
  button.append(pair,id)
  button.onclick=()=>{
   taskId=id
   changeReplay()
   if($('player').getBoundingClientRect().top<0)
    $('player').scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
  }
  $('gallery').append(button)
 }
}
function markSelection(){
 for(const button of $('gallery').children){
  const id=button.dataset.id
  button.setAttribute('aria-pressed',String(taskId===id))
  button.title=id+' · '+catalog.tasks[id].title[L]
  button.setAttribute('aria-label',button.title)
 }
}
let rankMetric='err'
const rankButtons=document.querySelectorAll('[data-rank]')
for(const btn of rankButtons)btn.onclick=()=>{
 rankMetric=btn.dataset.rank
 rankModels()
}
function rankModels(){
 for(const btn of rankButtons){
  const key=btn.dataset.rank
  btn.title=t('rankBy')+' · '+t(key)
  btn.setAttribute('aria-label',btn.title)
  if(key===rankMetric)btn.parentElement.setAttribute('aria-sort','descending')
  else btn.parentElement.removeAttribute('aria-sort')
 }
 const rows=catalog.stats.map(([agent,solved,joint,err])=>({agent,sr:solved*2,joint,err}))
 rows.sort((a,b)=>b[rankMetric]-a[rankMetric]||b.err-a.err)
 const body=$('scores')
 body.replaceChildren()
 let rank=0
 rows.forEach((row,i)=>{
  if(!i||row[rankMetric]!==rows[i-1][rankMetric])rank=i+1
  const tr=body.insertRow()
  const number=tr.insertCell()
  number.className='rank'
  number.textContent=rank
  const name=document.createElement('th')
  name.scope='row'
  name.className='who'
  const button=document.createElement('button')
  button.title=t('replayRun')+' · '+catalog.agents[row.agent]
  button.innerHTML=icon('play')+'<span>'+catalog.agents[row.agent]+'</span>'
  button.onclick=()=>{$('arm').value=row.agent;runs(1);load();$('replay').scrollIntoView({behavior:'smooth'})}
  name.append(button)
  tr.append(name)
  const plot=tr.insertCell()
  plot.className='plot'
  plot.setAttribute('aria-hidden','true')
  const bars=document.createElement('div')
  plot.append(bars)
  for(const metric of ['sr','joint','err']){
   const v=row[metric],bar=document.createElement('i')
   bar.className=metric
   bar.style.width=v+'%'
   bars.append(bar)
   const cell=tr.insertCell()
   cell.className=metric+(metric===rankMetric?' sorted':'')
   cell.textContent=(metric==='sr'?v:v.toFixed(2))+'%'
   if(metric==='sr')cell.title=(v/2)+' / 50'
  }
 })
}
function translate(){
 document.documentElement.lang=langs[L]
 document.querySelectorAll('[data-t]').forEach(el=>el.textContent=t(el.dataset.t))
 for(const link of document.querySelectorAll('[data-flow]')){
  const file='assets/flows/'+link.dataset.flow+'-'+langs[L]+'.svg'
  link.href=file
  link.querySelector('img').src=file
 }
 document.querySelectorAll('[data-lang]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.lang===langs[L]))
 document.querySelectorAll('[data-label]').forEach(el=>{el.title=t(el.dataset.label);el.setAttribute('aria-label',el.title)})
 if(navigator.maxTouchPoints)$('note').lastElementChild.textContent=t('touch')
 playIcon()
 localizePractice()
 if(!catalog)return
 const p=$('attempt').value||query.get('attempt')
 markSelection()
 select('arm',[['gt',t('gt')],...Object.entries(catalog.agents).map(([id,name])=>[id,name+'@Max'])],$('arm').value||query.get('arm')||'gt')
 runs(p)
 select('angle',[...t('angles').map((a,i)=>[i,a]),['agent',t('agentView')]],angle)
 $('angle').lastElementChild.disabled=true
 select('speed',[.25,.5,1,2,4,8].map(v=>[v,v+'×']),$('speed').value||1)
 rankModels()
 if(log){readout();render()}
}
function url(){
 const p=new URLSearchParams({lang:langs[L],task:taskId,arm:$('arm').value})
 if($('attempt').value>1)p.set('attempt',$('attempt').value)
 if(log&&withCalls&&n)p.set('call',Math.ceil(n))
 if(location.protocol!=='file:')history.replaceState(null,'','?'+p+location.hash)
}
function local(arr,original){
 if(!arr||!arr[L]||L===2&&arr[1]===arr[2]||/^[左右]?(躯干|胴体)$/.test(arr[L]))return arr?.[0]||original
 return arr[L].replace(/<[^>]*>/g,'')
}
let tools,jointError,steps=[],includeTools=query.has('call'),withCalls=false,heldCall=null,customAt=-1
const currentStep=()=>steps[Math.ceil(n)-1]
const label=id=>local(model.labels[id],id)
const jumpTypes={toXray:e=>e.name==='view'&&e.xray,toPick:e=>e.pick,toMove:e=>e.motion}
function setup(){
 const key=armKey(),run=tools.data[key]
 const available=key!=='gt'&&!run.incomplete
 withCalls=available&&includeTools
 steps=timeline(tools,key,log,withCalls)
 $('allTools').disabled=!available
 $('allTools').setAttribute('aria-checked',String(withCalls))
 for(const [key,match] of Object.entries(jumpTypes))$(key).hidden=!steps.some(match)
 $('seek').max=steps.length
 $('ticks').replaceChildren()
 steps.forEach((a,i)=>{
  if(!a.motion?.c)return
  const el=document.createElement('b')
  el.style.left=100*(i+1)/steps.length+'%'
  $('ticks').append(el)
 })
}
function switchMode(){
 if(!log)return
 const prev=currentStep(),atEnd=n===steps.length
 // Multiple observations may share a pose. Keep the exact call on a round trip.
 const fraction=prev?.move?Math.ceil(n)-n:0
 if(withCalls)heldCall={frame:prev?.frame||0,at:n}
 includeTools=!withCalls
 setup()
 if(withCalls&&heldCall?.frame===n)n=heldCall.at
 else n=(!prev?0:atEnd?steps.length:withCalls?prev.call:prev.frame)-fraction
 customAt=-1
 render();readout();url()
}
function describe(a){
 const partial=tools.data[armKey()].incomplete
 $('toolName').hidden=!a
 $('toolName').textContent=a?.name||''
 $('toolName').dataset.kind=a?.motion?.c?'block':a?.move?'motion':a?.view?'look':''
 const el=$('detail')
 if(!a){el.textContent=partial?t('partial'):taskId+' · '+task().title[L];return}
 if(a.move){
  el.textContent=a.ids.map((id,i)=>label(id)+'  '+a.values[i][0]+' → '+a.values[i][1]).join('   ·   ')
 }else if(a.free)el.textContent=[t('noCharge'),a.ids.join(' + ')].filter(Boolean).join(' · ')
 else if(a.unavailable)el.textContent=t('unavailable')
 else if(a.view){
  const v=a.view
  const preset=['angle','front','back','left','right','top','bottom'].indexOf(v.camera||'angle')
  const text=[v.subject==='target'?t('target'):t('live')]
  if(a.xray)text.push('X-ray')
  if(a.pick)text.push(a.hit?(a.hit==='fixed'?t('fixed'):label(a.hit)):t('miss'),a.pick.map(x=>x.toFixed(3)).join(', '))
  else{
   if(v.joint)text.push(label(v.joint))
   if(v.yaw==null||v.pitch==null)text.push(preset<0?t('rearCall'):t('angles')[preset])
   if(v.yaw!=null)text.push('↔ '+v.yaw+'°')
   if(v.pitch!=null)text.push('↕ '+v.pitch+'°')
   if(v.zoom!=null)text.push(v.zoom+'×')
  }
  el.textContent=text.join(' · ')
 }else el.textContent=t(({observe:'observeCall',list_parts:'listCall',submit:'submitCall',give_up:'gave_up'})[a.name])
}
function readout(){
 const k=Math.ceil(n),a=currentStep(),blocked=!!a?.motion?.c,meta=task().runs[armKey()]
 const frame=a?.frame||0
 $('current').textContent=n?(a?.view?.subject==='target'?t('target'):t('live')):t('start')
 $('step').textContent=(withCalls?t('call'):t('step'))+' '+k+' / '+steps.length
 $('spent').textContent=t('spent')+' '+(log[frame-1]?.s||0)+' / '+task().b
 $('joints').textContent=a?[withCalls?t('step')+' '+frame+' / '+log.length:'',a.ids.join(' + ')].filter(Boolean).join(' · '):taskId+' · '+task().v
 $('joints').title=$('joints').textContent
 describe(withCalls?a:null)
 $('collision').hidden=!blocked
 $('collision').title=blocked?a.motion.c.join(' ↔ '):''
 $('note').hidden=blocked
 if(blocked)$('collision').textContent=t('hit')+' · '+a.motion.c.map(x=>local(model.contact[x],x)).join(' ↔ ')
 $('outcome').classList.toggle('fail',!!meta&&!meta[1])
 $('outcome').textContent=!meta?t('ref'):t('final')+' · '+(meta[0]!=='submitted'?t(meta[0]):t(meta[1]?'ok':'fail'))
 $('jointErr').title=t('jointInfo')
 $('prev').disabled=k===0;$('next').disabled=k===steps.length
 $('seek').value=k
 $('ticks').style.setProperty('--p',100*n/steps.length+'%')
 $('jumps').hidden=!withCalls
 $('jumps').classList.toggle('center',!n||n===steps.length)
}
function render(){
 if(!log)return
 const k=Math.ceil(n),a=currentStep(),mid=n>0&&n<steps.length
 const board=$('board')
 board.classList.toggle('solo',mid)
 if(!mid){
  model.track(frames.gt)
  const preview=n===0&&angle===0
  paint(model,frames.gt.length,preview?.86:yaw,preview?.32:pitch,zoom,n===0)
  const src=$('live'),dest=$('target')
  dest.width=src.width;dest.height=src.height
  dest.getContext('2d').drawImage(src,0,0)
 }
 const goal=mid&&a.view?.subject==='target'
 model.track(goal?frames.gt:log)
 const f=n-k+1
 const errorText='JointErr '+jointError(a,f).toFixed(2)+'%'
 if($('jointErr').textContent!==errorText)$('jointErr').textContent=errorText
 const pos=goal?frames.gt.length:(a?.frame||0)-(a?.move?1-f:0)
 const cue=mid&&withCalls?{...a,shot:customAt===k?null:a.shot}:null
 if(cue?.move)cue.pivots=interpolate(a,f)
 board.classList.toggle('recorded',!!cue?.shot)
 const cameraOption=cue?.shot?'agent':String(Math.max(0,angle))
 if($('angle').value!==cameraOption)$('angle').value=cameraOption
 $('angle').lastElementChild.hidden=!cue?.shot
 const points=paint(model,pos,yaw,pitch,zoom,false,cue)||[]
 const marks=$('markers')
 marks.classList.toggle('aim',!!cue?.pick)
 if(cue)marks.style.setProperty('--mark',cue.color)
 while(marks.childElementCount>points.length)marks.lastChild.remove()
 points.forEach(([x,y],i)=>{
  const dot=marks.children[i]||marks.appendChild(document.createElement('i'))
  dot.style.left=x+'px';dot.style.top=y+'px'
 })
}
function stop(){playing=false;cancelAnimationFrame(raf);playIcon()}
function seek(k){
 stop();if(!log)return
 customAt=-1;n=Math.max(0,Math.min(k,steps.length))
 render();readout()
}
function tick(now){
 if(!playing||!log)return
 const prev=Math.ceil(n)
 n=Math.min(steps.length,n+Math.max(0,Math.min(now-last,220))*Number($('speed').value)/600)
 for(let i=prev+1;i<Math.ceil(n);i++)if(steps[i-1]?.motion?.c){n=i;break}
 last=now
 if(Math.ceil(n)!==prev||n===steps.length){customAt=-1;readout()}
 else $('ticks').style.setProperty('--p',100*n/steps.length+'%')
 if(currentStep()?.move||Math.ceil(n)!==prev||n===steps.length)render()
 if(n>=steps.length){stop();url()}
 else raf=requestAnimationFrame(tick)
}
function toggle(){
 if(!log)return
 if(playing){seek(Math.ceil(n));url();return}
 if(n>=steps.length)seek(0)
 playing=true;playIcon();last=performance.now();raf=requestAnimationFrame(tick)
}
function camera(i){
 angle=i;[yaw,pitch]=cams[i];zoom=1;$('angle').value=angle
}
function error(e){console.error(e);$('message').hidden=false;$('message').textContent=t('error')}
async function load(){
 stop();n=0;log=null;heldCall=null;$('allTools').disabled=true;url()
 const id=taskId
 markSelection()
 loader?.abort();const ctrl=loader=new AbortController()
 $('message').hidden=false;$('message').textContent=t('loading')
 try{
  if(!paint)paint=viewport($('live'))
  if(cacheId!==id){
   const file=id+'.bin'
   const [buf,logs,events]=await Promise.all(['models','tracks','actions'].map(k=>unpack(k+'/'+file+(k==='tracks'&&id==='MP-11'?'?orientation=2':k==='models'&&id==='MP-10'?'?guards=2':''),ctrl.signal)))
   if(ctrl.signal.aborted)return
   tools=JSON.parse(new TextDecoder().decode(events))
   model?.dispose();model=rig(buf,tools)
   // Distinguish different collision surfaces that share one translated part name.
   for(const i of [1,2]){
     const counts=new Map()
     for(const a of Object.values(model.contact))counts.set(a[i],(counts.get(a[i])||0)+1)
     for(const a of Object.values(model.contact))if(counts.get(a[i])>1)a[i]=a[0]
   }
   frames=JSON.parse(new TextDecoder().decode(logs))
   cacheId=id;camera(0)
  }
  log=frames[armKey()]
  jointError=jointErrorAt(task(),log,tools.data[armKey()].moves)
  customAt=-1
  setup()
  if(withCalls&&query.has('call'))n=Math.max(0,Math.min(steps.length,parseInt(query.get('call'),10)||0))
  query.delete('call');url()
  $('message').hidden=true
  render();readout()
 }catch(e){if(!ctrl.signal.aborted)error(e)}
}
function resize(){if(log)render()}
function manualCamera(){
 const k=Math.ceil(n),a=currentStep()
 if(customAt!==k&&a?.shot){
  yaw=a.shot[3];pitch=a.shot[4];zoom=a.view.zoom||1
 }
 customAt=k
}
const pointers=new Map()
let gap
for(const canvas of [$('live'),$('target')]){
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);gap=null}
 canvas.onlostpointercapture=e=>pointers.delete(e.pointerId)
 canvas.onpointermove=e=>{
  if(!pointers.has(e.pointerId)||!log)return
  manualCamera()
  const [x,y]=pointers.get(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY])
  if(pointers.size===2){
   const [a,b]=pointers.values(),d=Math.hypot(a[0]-b[0],a[1]-b[1])
   if(gap)zoom=Math.min(3,Math.max(.5,zoom*d/gap))
   gap=d
  }else{yaw-=(e.clientX-x)*.01;pitch=Math.min(1.57,Math.max(-1.57,pitch+(e.clientY-y)*.01))}
  angle=-1;$('angle').value=0
  render()
 }
 canvas.onwheel=e=>{
  if(!log)return
  manualCamera()
  e.preventDefault();zoom=Math.min(3,Math.max(.5,zoom*Math.exp(-e.deltaY*.001)));render()
 }
}
// Add the paper URL here once the arXiv identifier has been issued.
const arxivURL=''
if(arxivURL)for(const el of document.querySelectorAll('[data-arxiv]')){
 el.href=arxivURL
 el.removeAttribute('aria-disabled')
 el.querySelector('small').remove()
}
let feedback
$('copy').onclick=async()=>{
 const code=$('bib')
 let label='copied'
 try{await navigator.clipboard.writeText(code.textContent+'\n')}
 catch{
  const selection=getSelection()
  const range=document.createRange()
  range.selectNodeContents(code)
  selection.removeAllRanges()
  selection.addRange(range)
  label='select'
 }
 $('copyText').textContent=t(label)
 clearTimeout(feedback)
 feedback=setTimeout(()=>{$('copyText').textContent=t('copy')},1800)
}
function changeReplay(){
 $('retired').hidden=true
 runs(1)
 load()
}
async function init(){
 translate()
 catalog=await fetch('catalog.json?v=12').then(r=>r.json())
 buildGallery()
 if(query.has('task')&&!Object.hasOwn(catalog.tasks,query.get('task'))){
  $('retired').hidden=false
  query.delete('task');query.delete('arm');query.delete('attempt')
 }
 taskId=query.get('task')||'MP-10'
 translate()
 document.querySelectorAll('[data-lang]').forEach(el=>el.onclick=()=>{L=langs.indexOf(el.dataset.lang);try{localStorage.setItem('lang',langs[L])}catch{}translate();url()})
 $('arm').onchange=changeReplay
 document.querySelectorAll('.sequence button').forEach(btn=>btn.onclick=async()=>{
  taskId=btn.dataset.task
  $('arm').value='gt'
  runs(1)
  camera(0)
  $('replay').scrollIntoView({behavior:'smooth'})
  await load()
  if(log&&cacheId===btn.dataset.task&&armKey()==='gt')seek(+btn.dataset.step)
 })
 $('attempt').onchange=load
 $('allTools').onclick=switchMode
 for(const [id,match] of Object.entries(jumpTypes))$(id).onclick=()=>{
  if(!log)return
  let next=steps.findIndex((a,i)=>i>=Math.ceil(n)&&match(a))
  if(next<0)next=steps.findIndex(match)
  if(next>=0){seek(next+1);url()}
 }
 $('play').onclick=toggle
 $('prev').onclick=()=>{seek(Math.ceil(n)-1);url()}
 $('next').onclick=()=>{seek(Math.floor(n)+1);url()}
 $('seek').oninput=e=>seek(Number(e.target.value))
 $('seek').onchange=url
 $('angle').onchange=()=>{customAt=Math.ceil(n);camera(+$('angle').value);resize()}
 $('reset').onclick=()=>{customAt=-1;camera(0);resize()}
 $('full').onclick=async()=>{
   if(document.fullscreenElement){await document.exitFullscreen();return}
   if($('player').requestFullscreen){try{await $('player').requestFullscreen();return}catch{}}
   $('player').classList.toggle('expanded')
 }
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape')$('player').classList.remove('expanded')
  if(zoomFigure.open||e.target.matches('button,input,select,a'))return
  if(e.code==='Space'&&$('replay').getBoundingClientRect().bottom>0){e.preventDefault();toggle()}
  if(e.key==='ArrowLeft')$('prev').click()
  if(e.key==='ArrowRight')$('next').click()
 })
 new ResizeObserver(resize).observe($('live'))
 await load()
}
init().catch(error)

const plots=document.querySelectorAll('#plotChoice button')
for(const choice of plots)choice.onclick=()=>{
 for(const button of plots){
  const selected=button===choice
  button.setAttribute('aria-pressed',String(selected))
  $(button.getAttribute('aria-controls')).hidden=!selected
 }
}
const zoomFigure=$('zoomFigure')
for(const link of document.querySelectorAll('.paper-figure a'))link.onclick=e=>{
 if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return
 e.preventDefault()
 const img=$('zoomImage')
 img.src=link.href
 img.alt=link.firstElementChild.alt
 img.classList.remove('native')
 $('original').href=link.href
 $('zoomCaption').textContent=$(link.getAttribute('aria-describedby')).lastElementChild.textContent
 zoomFigure.showModal()
 $('zoomScroll').scrollTo(0,0)
}
$('zoomImage').onclick=e=>{
 const img=e.currentTarget,box=img.getBoundingClientRect()
 const x=(e.clientX-box.left)/box.width,y=(e.clientY-box.top)/box.height
 const pane=$('zoomScroll')
 if(img.classList.toggle('native'))pane.scrollTo(x*img.width-pane.clientWidth/2,y*img.height-pane.clientHeight/2)
 else pane.scrollTo(0,0)
}
$('closeFig').onclick=()=>zoomFigure.close()
zoomFigure.onclick=e=>{if(e.target===zoomFigure)zoomFigure.close()}
