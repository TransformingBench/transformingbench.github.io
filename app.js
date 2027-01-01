import {words} from './words.js?v=5'
import {unpack,rig,viewport} from './scene.js?v=4'
import {practice} from './practice.js?v=4'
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
 box:'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5',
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
let catalog,model,frames,log,cacheId,paint,loader,raf,last=0,n=0,playing=false
let angle=0,yaw=.52,pitch=.16,zoom=1
const cams=[[.52,.16],[0,0],[Math.PI,0],[1.57,0],[-1.57,0],[0,1.57],[0,-1.57]]
const select=(key,items,value)=>{
 const el=$(key)
 el.replaceChildren(...items.map(([val,text])=>new Option(text,val)))
 if(items.some(([val])=>String(val)===String(value)))el.value=value
}
const armKey=()=>$('arm').value==='gt'?'gt':$('arm').value+'-'+$('attempt').value
const task=()=>catalog.tasks[$('task').value]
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
const localizePractice=practice(t)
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
   $('task').value=id
   $('task').dispatchEvent(new Event('change'))
   if($('player').getBoundingClientRect().top<0)
    $('player').scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
  }
  $('gallery').append(button)
 }
}
function markSelection(){
 for(const button of $('gallery').children){
  const id=button.dataset.id
  button.setAttribute('aria-pressed',String($('task').value===id))
  button.title=id+' · '+catalog.tasks[id].title[L]
  button.setAttribute('aria-label',button.title)
 }
}
function translate(){
 document.documentElement.lang=langs[L]
 document.title='TransformingBench · '+t('tag')
 document.querySelectorAll('[data-t]').forEach(el=>el.textContent=t(el.dataset.t))
 document.querySelectorAll('[data-lang]').forEach(el=>el.setAttribute('aria-pressed',el.dataset.lang===langs[L]))
 document.querySelectorAll('[data-label]').forEach(el=>{el.title=t(el.dataset.label);el.setAttribute('aria-label',el.title)})
 if(navigator.maxTouchPoints)$('note').lastElementChild.textContent=t('touch')
 playIcon()
 localizePractice()
 if(!catalog)return
 const p=$('attempt').value||query.get('attempt')
 select('task',Object.entries(catalog.tasks).map(([id,v])=>[id,id+' · '+v.title[L]]),$('task').value||query.get('task')||'MP-10')
 markSelection()
 select('arm',[['gt',t('gt')],...Object.entries(catalog.agents)],$('arm').value||query.get('arm')||'gt')
 runs(p)
 select('angle',t('angles').map((a,i)=>[i,a]),angle)
 select('speed',[.25,.5,1,2,4,8].map(v=>[v,v+'×']),$('speed').value||1)
 $('scores').replaceChildren()
 for(const [agent,s,j,e] of catalog.stats){
  const tr=$('scores').insertRow()
  const button=document.createElement('button')
  button.innerHTML=catalog.agents[agent]+icon('link')
  button.onclick=()=>{$('arm').value=agent;runs(1);load();$('replay').scrollIntoView({behavior:'smooth'})}
  tr.insertCell().append(button)
  for(const v of [2*s,j,e]) tr.insertCell().innerHTML='<div class="meter"><i><b style="width:'+v+'%"></b></i><span>'+Number(v.toFixed(1))+'%</span></div>'
 }
 if(log)readout()
}
function url(){
 const p=new URLSearchParams({lang:langs[L],task:$('task').value,arm:$('arm').value})
 if($('attempt').value>1)p.set('attempt',$('attempt').value)
 if(location.protocol!=='file:')history.replaceState(null,'','?'+p+location.hash)
}
function local(arr,original){
 if(!arr||!arr[L]||L===2&&arr[1]===arr[2]||/^[左右]?(躯干|胴体)$/.test(arr[L]))return arr?.[0]||original
 return arr[L].replace(/<[^>]*>/g,'')
}
function readout(){
 const k=Math.floor(n),a=log[k-1],blocked=!!a?.c,meta=task().runs[armKey()]
 $('current').textContent=k?t('live'):t('start')
 $('step').textContent=t('step')+' '+k+' / '+log.length
 $('spent').textContent=t('spent')+' '+(a?.s||0)+' / '+task().b
 $('joints').textContent=a?a.j.map(id=>local(model.labels[id],id)).join(' + '):$('task').value+' · '+task().v
 $('joints').title=$('joints').textContent
 $('collision').hidden=!blocked
 $('collision').title=blocked?a.c.join(' ↔ '):''
 $('note').hidden=blocked
 if(blocked)$('collision').textContent=t('hit')+' · '+a.c.map(x=>local(model.contact[x],x)).join(' ↔ ')
 $('jump').hidden=!meta
 $('jump').disabled=!log.some(x=>x.c)
 $('jump').textContent=t('blocked')+' '+log.slice(0,k).filter(a=>a.c).length+' / '+log.filter(a=>a.c).length
 $('outcome').classList.toggle('fail',!!meta&&!meta[1])
 $('outcome').textContent=!meta?t('ref'):t('final')+' · '+(meta[0]!=='submitted'?t(meta[0]):t(meta[1]?'ok':'fail')+' '+Number(meta[2].toFixed(3))+'%')
 $('prev').disabled=k===0;$('next').disabled=k===log.length
 $('seek').value=k
 $('ticks').style.setProperty('--p',100*n/log.length+'%')
}
function render(both=false){
 if(!log)return
 if(both){
   model.track(frames.gt)
   paint(model,frames.gt.length,angle===0?.86:yaw,angle===0?.32:pitch,zoom,true)
   const a=$('live'),b=$('target')
   b.width=a.width;b.height=a.height
   b.getContext('2d').drawImage(a,0,0)
   model.track(log)
 }
 paint(model,n,yaw,pitch,zoom)
}
function stop(){playing=false;cancelAnimationFrame(raf);playIcon()}
function seek(k){stop();if(!log)return;n=Math.max(0,Math.min(k,log.length));render();readout()}
function tick(now){
 if(!playing||!log)return
 let prev=Math.floor(n)
 n=Math.min(log.length,n+Math.max(0,Math.min(now-last,220))*Number($('speed').value)/600)
 for(let i=prev+1;i<Math.floor(n);i++)if(log[i-1]?.c){n=i;break}
 last=now
 if(Math.floor(n)!==prev)readout()
 else $('ticks').style.setProperty('--p',100*n/log.length+'%')
 render()
 if(n>=log.length)stop()
 else raf=requestAnimationFrame(tick)
}
function toggle(){
 if(!log)return
 if(playing){seek(Math.floor(n));return}
 if(n>=log.length)seek(0)
 playing=true;playIcon();last=performance.now();raf=requestAnimationFrame(tick)
}
function camera(i){
 angle=i;[yaw,pitch]=cams[i];zoom=1;$('angle').value=angle
}
function error(e){console.error(e);$('message').hidden=false;$('message').textContent=t('error')}
async function load(){
 stop();url();n=0;log=null
 const id=$('task').value
 markSelection()
 loader?.abort();const ctrl=loader=new AbortController()
 $('message').hidden=false;$('message').textContent=t('loading')
 try{
  if(!paint)paint=viewport($('live'))
  if(cacheId!==id){
   // Keep stale, pre-correction UT-R10 poses out of browser caches.
   const file=id+'.bin'+(id==='UT-R10'?'?rig=2':'')
   const [buf,logs]=await Promise.all(['models','tracks'].map(k=>unpack(k+'/'+file,ctrl.signal)))
   if(ctrl.signal.aborted)return
   model?.dispose();model=rig(buf)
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
  $('seek').max=log.length
  $('ticks').replaceChildren()
  log.forEach((a,i)=>{
   if(!a.c)return
   const el=document.createElement('b')
   el.style.left=100*(i+1)/log.length+'%'
   $('ticks').append(el)
  })
  $('message').hidden=true
  render(true);readout()
 }catch(e){if(!ctrl.signal.aborted)error(e)}
}
function resize(){if(log)render(true)}
const pointers=new Map()
let gap
for(const canvas of [$('live'),$('target')]){
 canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);gap=null}
 canvas.onlostpointercapture=e=>pointers.delete(e.pointerId)
 canvas.onpointermove=e=>{
  if(!pointers.has(e.pointerId)||!log)return
  const [x,y]=pointers.get(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY])
  if(pointers.size===2){
   const [a,b]=pointers.values(),d=Math.hypot(a[0]-b[0],a[1]-b[1])
   if(gap)zoom=Math.min(3,Math.max(.5,zoom*d/gap))
   gap=d
  }else{yaw-=(e.clientX-x)*.01;pitch=Math.min(1.57,Math.max(-1.57,pitch+(e.clientY-y)*.01))}
  angle=-1;$('angle').value=0
  render(true)
 }
 canvas.onwheel=e=>{
  if(!log)return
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
async function init(){
 translate()
 catalog=await fetch('catalog.json?v=5').then(r=>r.json())
 buildGallery()
 if(['UT10','UT-10','UTR10'].includes(query.get('task')?.toUpperCase()))query.set('task','UT-R10')
 if(query.has('task')&&!Object.hasOwn(catalog.tasks,query.get('task'))){
  $('retired').hidden=false
  query.delete('task');query.delete('arm');query.delete('attempt')
 }
 translate()
 document.querySelectorAll('[data-lang]').forEach(el=>el.onclick=()=>{L=langs.indexOf(el.dataset.lang);try{localStorage.setItem('lang',langs[L])}catch{}translate();url()})
 $('task').onchange=$('arm').onchange=()=>{$('retired').hidden=true;runs(1);load()}
 document.querySelectorAll('.sequence button').forEach(btn=>btn.onclick=async()=>{
  $('task').value=btn.dataset.task
  $('arm').value='gt'
  runs(1)
  camera(0)
  $('replay').scrollIntoView({behavior:'smooth'})
  await load()
  if(log&&cacheId===btn.dataset.task&&armKey()==='gt')seek(+btn.dataset.step)
 })
 $('attempt').onchange=load
 $('play').onclick=toggle
 $('prev').onclick=()=>seek(Math.ceil(n)-1)
 $('next').onclick=()=>seek(Math.floor(n)+1)
 $('seek').oninput=e=>seek(Number(e.target.value))
 $('jump').onclick=()=>{if(log){const i=log.findIndex((a,i)=>a.c&&i>=n);seek(1+(i<0?log.findIndex(a=>a.c):i))}}
 $('angle').onchange=()=>{camera(+$('angle').value);resize()}
 $('reset').onclick=()=>{camera(0);resize()}
 $('full').onclick=async()=>{
   if(document.fullscreenElement){await document.exitFullscreen();return}
   if($('player').requestFullscreen){try{await $('player').requestFullscreen();return}catch{}}
   $('player').classList.toggle('expanded')
 }
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape')$('player').classList.remove('expanded')
  if(e.target.matches('button,input,select,a'))return
  if(e.code==='Space'&&$('replay').getBoundingClientRect().bottom>0){e.preventDefault();toggle()}
  if(e.key==='ArrowLeft')$('prev').click()
  if(e.key==='ArrowRight')$('next').click()
 })
 new ResizeObserver(resize).observe($('live'))
 await load()
}
init().catch(error)
