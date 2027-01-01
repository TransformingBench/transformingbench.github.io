import * as T from './assets/three.js'

// The trajectory player only reads baked part transforms and display geometry.
export async function unpack(file,signal) {
  const res=await fetch(file,{signal})
  if(!res.ok) throw Error(file+' '+res.status)
  const stream=res.body.pipeThrough(new DecompressionStream('gzip'))
  return new Response(stream).arrayBuffer()
}
const vert=`
attribute float node;
attribute vec4 paint;
attribute vec2 finish;
uniform sampler2D bones,marks;
varying vec2 emphasis;
varying vec3 n, pigment;
varying vec2 mr;
void main(){
 int j=int(node);
 emphasis=texelFetch(marks,ivec2(0,j),0).rg;
 mat4 m=mat4(texelFetch(bones,ivec2(0,j),0),texelFetch(bones,ivec2(1,j),0),texelFetch(bones,ivec2(2,j),0),texelFetch(bones,ivec2(3,j),0));
 mat3 basis=mat3(m);
 vec3 norm=normal/vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2]));
 n=normalMatrix*basis*norm;
 pigment=paint.rgb*paint.rgb;
 mr=finish;
 gl_Position=projectionMatrix*modelViewMatrix*m*vec4(position,1.);
}`
const frag=`
varying vec2 emphasis;
uniform vec3 accent;
uniform bool under,glass;
varying vec3 n,pigment;
varying vec2 mr;
void main(){
 if(under&&emphasis.x<.7)discard;
 if(glass!=(emphasis.y>0.))discard;
 vec3 N=normalize(n),C=pigment;
 vec3 R=reflect(vec3(0.,0.,-1.),N);
 float key=max(0.,dot(N,normalize(vec3(-.76,.93,.66))));
 float rim=max(0.,dot(N,normalize(vec3(.42,.7,-.84))));
 float fill=max(0.,dot(N,normalize(vec3(.94,.25,.41))));
 vec3 D=vec3(.34,.38,.45)+.15*N.y+key*vec3(1.06,.98,.92)+fill*vec3(.32,.38,.46)+.6*rim;
 float lobe=pow(max(0.,dot(R,normalize(vec3(-.95,.93,.53)))),max(9.,130.*(1.-mr.y)));
 float strip=smoothstep(.76,.91,dot(R,normalize(vec3(.69,.63,.43))));
 float env=.25+.56*max(0.,R.y)+.47*smoothstep(.28,.35,R.y);
 env+=mr.x*(.57*smoothstep(.81,.96,abs(R.x))+.34*smoothstep(.87,.94,R.z)-.21*smoothstep(.06,.12,-R.y));
 vec3 S=mix(vec3(.036),C,mr.x)*(1.75*lobe+.62*strip+env);
 float h=R.y+.092*R.x;
 float studio=.052+.19*smoothstep(-.56,-.08,h)+1.13*smoothstep(.081,.118,h);
 studio+=.53*(1.-smoothstep(.03,.12,abs(h+.29)))+.82*(1.-smoothstep(.048,.079,abs(R.x-.723)));
 vec3 plating=C*(vec3(.93,.96,1.)*studio+.13*D+1.32*lobe+.41*strip);
 vec3 shaded=mix(C*D*(1.-.58*mr.x)+S,plating,smoothstep(.5,.86,mr.x));

 if(emphasis.x>0.)shaded=mix(shaded,accent*(.6+.46*key+.15*fill),emphasis.x);
 gl_FragColor=vec4(shaded+(.041+.228*rim)*pow(1.-abs(N.z),4.),glass?emphasis.y:(under?.18:1.));
 #include <colorspace_fragment>
}`
const v=(...a)=>new T.Vector3(...a)
function set(node,a){
 node.position.fromArray(a,1);node.quaternion.fromArray(a,4);node.scale.fromArray(a,8)
}
export function rig(buffer,tools){
 const size=new DataView(buffer).getUint32(0,true)
 const {parts,nv,ni,labels,contact,midpoints=[]}=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,size)))
 const geom=new T.BufferGeometry(),p=new Float32Array(nv*3),n=new Int8Array(nv*3)
 const colors=new Uint8Array(nv*4),finish=new Uint8Array(nv*2),joint=new Uint16Array(nv),idx=new Uint32Array(ni)
 const nodes=parts.map(()=>new T.Object3D()),data=new Float32Array(nodes.length*16)
 const bones=new T.DataTexture(data,4,nodes.length,T.RGBAFormat,T.FloatType)
 let offset=size+4,V=0,I=0
 const boxes=[]
 // A mesh inherits the selectable control on its nearest moving ancestor.
 parts.forEach((a,i)=>{
   const node=nodes[i]
   if(a[0]!==-1)nodes[a[0]].add(node)
   set(node,a)
   if(!a[11])return
   const [count,len,lo,span,metal,rough]=a.slice(11)
   const bytes=new Uint8Array(buffer,offset,count*12+len*(count>=65536?3:2))
   offset+=bytes.length
   for(let j=0;j<count;j++){
     const pt=V+j
     for(let k=0;k<3;k++){
       p[3*pt+k]=lo[k]+(bytes[count*2*k+j]+256*bytes[count*(2*k+1)+j])*span[k]/65535
       n[3*pt+k]=bytes[count*(6+k)+j]-127
       colors[4*pt+k]=bytes[count*(9+k)+j]
     }
     finish[pt*2]=metal*255;finish[pt*2+1]=rough*255
     joint[pt]=i
   }
   const l=count*12
   for(let j=0;j<len;j++)idx[I++]=V+bytes[l+j]+256*bytes[l+j+len]+(count>=65536?65536*bytes[l+j+2*len]:0)
   V+=count
   boxes.push([node,new T.Box3(v(...lo),v(...lo).add(v(...span)))])
 })
 if(offset!==buffer.byteLength||V!==nv||I!==ni)throw Error('Geometry size')
 for(const [name,src,k,normalized] of [['position',p,3,false],['normal',n,3,true],['paint',colors,4,true],['node',joint,1,false],['finish',finish,2,true]])
   geom.setAttribute(name,new T.BufferAttribute(src,k,normalized))
 geom.setIndex(new T.BufferAttribute(idx,1))
 const flags=new Float32Array(nodes.length*4)
 const marks=new T.DataTexture(flags,1,nodes.length,T.RGBAFormat,T.FloatType)
 marks.needsUpdate=true
 const accent=new T.Color()
 const material=(under,glass=false)=>new T.ShaderMaterial({
  uniforms:{bones:{value:bones},marks:{value:marks},accent:{value:accent},under:{value:under},glass:{value:glass}},
  vertexShader:vert,fragmentShader:frag,transparent:under||glass,depthWrite:!under&&!glass,depthFunc:under?6:3 // Three.js GreaterDepth : LessEqualDepth
 })
 const mat=material(false),ghost=material(true)
 const veil=new T.Mesh(geom,ghost),shell=new T.Mesh(geom,material(false,true))
 shell.frustumCulled=false;shell.visible=false
 veil.frustumCulled=false;veil.visible=false
 // Display-only sleeves inherit the tool highlights of the moving cover.
 const owners=tools.owner.slice()
 for(const [sleeve,cover] of midpoints){
   const owner=tools.owner.find(([i])=>nodes[i].parent===nodes[cover])
   owners.push([sleeve,...owner.slice(1)])
 }
 const direct=new Set(owners.map(x=>x[1]))
 let lastMark=''
 function highlight(cue){
  const key=cue?.key||''
  if(key===lastMark)return
  lastMark=key
  flags.fill(0)
  shell.visible=!!cue?.xray
  veil.visible=!!cue?.ids.length&&!shell.visible
  if(cue){
   accent.set(cue.color)
   for(const row of owners){
    const j=row[1],k=4*row[0],hit=cue.ids.includes(j)
    if(hit)flags[k]=.86
    else if(cue.move&&row.some((id,i)=>i&&cue.ids.includes(id)))flags[k]=.28
    if(cue.ids.some(id=>!direct.has(id)&&row.includes(id)))flags[k]=.8
    if(cue.xray&&!(cue.focus?cue.focus===j:tools.keep.includes(j)))flags[k+1]=cue.focus&&row.includes(cue.focus)?.31:.13
   }
  }
  marks.needsUpdate=true
 }
 const mesh=new T.Mesh(geom,mat),scene=new T.Scene()
 mesh.frustumCulled=false;scene.add(mesh,veil,shell)
 const box=new T.Box3(),temp=new T.Box3(),quat=new T.Quaternion()
 let frames=[],at=-1
 const paths=new WeakMap()
 function track(arr){
   if(frames===paths.get(arr))return
   at=-1
   if(paths.has(arr)){frames=paths.get(arr);return}
   const base=parts.slice()
   frames=[base.slice()]
   for(const a of arr){
     for(const step of a.d||[[],[],[]]){
       for(const pos of step)base[pos[0]]=pos
       frames.push(base.slice())
     }
   }
   paths.set(arr,frames)
 }
 function pose(step){
   let t=step*3,i=Math.floor(t),frac=t-i
   const from=frames[i],to=frames[i+1]
   if(at===t)return box
   at=t
   for(let j=0;j<nodes.length;j++){
     const node=nodes[j],a=from[j]
     set(node,a)
     if(frac&&to&&a!==to[j]){
       const b=to[j]
       node.position.lerp(v().fromArray(b,1),frac)
       node.quaternion.slerp(quat.fromArray(b,4),frac)
       node.scale.lerp(v().fromArray(b,8),frac)
     }
   }
   // Both share the same parent. Follow the interpolated displacement,
   // including partial moves, without adding samples to the recorded track.
   for(const [sleeve,cover] of midpoints)nodes[sleeve].position.copy(nodes[cover].position).multiplyScalar(.5)
   nodes[0].updateMatrixWorld(true)
   box.makeEmpty()
   for(const [node,local] of boxes)box.union(temp.copy(local).applyMatrix4(node.matrixWorld))
   nodes.forEach((node,j)=>node.matrixWorld.toArray(data,j*16))
   bones.needsUpdate=true
   return box
 }
 return {labels:tools.labels,contact,scene,track,pose,highlight,dispose(){geom.dispose();mat.dispose();ghost.dispose();shell.material.dispose();marks.dispose();bones.dispose();frames=[]}}
}

export function viewport(canvas){
 const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'})
 renderer.setClearColor(0,0)
 const cam=new T.OrthographicCamera(),tmp=new T.Box3()
 let W,H
 function paint(model,pos,yaw,elev,zoom,goal=false,cue=null){
  const w=canvas.clientWidth,h=canvas.clientHeight
  if(!w||!h)return
  const dpi=Math.min(devicePixelRatio,2)
  if(W!==w*dpi||H!==h*dpi){W=w*dpi;H=h*dpi;renderer.setSize(W,H,false)}
  model.highlight(cue)
  const box=model.pose(pos)
  const shot=cue?.shot
  let width=w,height=h
  if(shot){
   const [x,y,z,az,el,cx,cy,span]=shot
   cam.position.set(x,y,z)
   cam.lookAt(v(x-Math.sin(az)*Math.cos(el),y-Math.sin(el),z-Math.cos(az)*Math.cos(el)))
   cam.left=cx-span*cue.aspect/2;cam.right=cx+span*cue.aspect/2
   cam.top=cy+span/2;cam.bottom=cy-span/2
   cam.near=.1;cam.far=200
   width=Math.min(w,h*cue.aspect);height=width/cue.aspect
  }else{
  const c=box.getCenter(v()),s=box.getSize(v()).length()
  const a=v(Math.sin(yaw)*Math.cos(elev),Math.sin(elev),Math.cos(yaw)*Math.cos(elev))
  cam.position.copy(c).addScaledVector(a,s*2);cam.lookAt(c);cam.updateMatrixWorld()
  tmp.copy(box).applyMatrix4(cam.matrixWorldInverse)
  const extent=tmp.getSize(v())
  const scale=Math.max(extent.y,extent.x*h/w)*(goal?1.08:1.02)/zoom
  cam.left=-scale*w/h/2;cam.right=-cam.left;cam.top=scale/2;cam.bottom=-cam.top
  cam.near=s*.01;cam.far=s*5
  }
  cam.updateMatrixWorld();cam.updateProjectionMatrix()
  renderer.setViewport((w-width)*dpi/2,(h-height)*dpi/2,width*dpi,height*dpi)
  renderer.render(model.scene,cam)
  if(!cue)return []
  const points=cue.pick&&shot?[cue.pick]:cue.pivots.map(pt=>{
    const p=v(...pt).project(cam)
    return [(1+p.x)/2,(1-p.y)/2]
  })
  return points.filter(([x,y])=>x>=0&&y>=0&&x<=1&&y<=1).map(([x,y])=>[
    (w-width)/2+x*width,(h-height)/2+y*height
  ])
 }
 return paint
}
