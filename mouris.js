/* Mouris. Local-space mesh, articulation and orthographic renderer.
   One unit equals a centimetre in the optional glTF export. +Y up, +Z front. */
const Mouris3D = (() => {
  'use strict'
  const {sin,cos,PI,abs,sign,pow,sqrt,max,min,hypot,floor} = Math, tau=PI*2
  const plus=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]]
  const times=(a,t)=>[a[0]*t,a[1]*t,a[2]*t]
  const diff=(a,b)=>plus(a,times(b,-1))
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
  const unit=a=>times(a,1/(hypot(...a)||1))
  const lerp=(a,b,t)=>plus(a,times(diff(b,a),t))
  const signed=(x,k)=>sign(x)*pow(abs(x),k)
  const sat=t=>max(0,min(t,1))
  const ease=(t,a=0,b=1)=>{const k=sat((t-a)/(b-a)); return k*k*(3-2*k)}
  const mod=(x,n)=>(x%n+n)%n
  const I=[0,0,0,1], one=[1,1,1], zero=[0,0,0]
  const axis=(k,a)=>{const q=[0,0,0,cos(a/2)];q[k]=sin(a/2);return q}
  const mul=([x,y,z,w],[a,b,c,d])=>[w*a+d*x+y*c-z*b,w*b+d*y+z*a-x*c,w*c+d*z+x*b-y*a,w*d-x*a-y*b-z*c]
  const angles=(x,y,z)=>mul(axis(1,y),mul(axis(2,z),axis(0,x)))
  const rotate=(q,v)=>{const c=times(cross(q,v),2);return plus(v,plus(times(c,q[3]),cross(q,c)))}
  const green=[33,191,42],ice=[101,207,255],ochre=[217,157,79]
  function surface(rings,n,paint=green){
    const vertices=rings.flat(), faces=[]
    for(let i=0;i<rings.length-1;i++)for(let j=0;j<n;j++){
      const a=i*n+j,b=i*n+(j+1)%n
      if(i!==0)faces.push([a,b,a+n,paint])
      if(i!==rings.length-2)faces.push([b,b+n,a+n,paint])
    }
    return {vertices,faces}
  }
  function shape(w,h,d,e,taper=0,steps=20,rows=14,potato=false){
    const rings=[]
    for(let i=0;i<=rows;i++){
      const a=PI*(i/rows-.5),y=signed(sin(a),e),r=(i===0||i===rows?0:signed(cos(a),e))*(1+taper*y)
      rings.push(Array.from({length:steps},(_,j)=>{
        const b=j*tau/steps
        const k=potato?1+.045*sin(3*b+2*a)+.04*cos(5*b-2*a):1
        return [w*(r*k*signed(sin(b),.83)+(potato?.17*y*y:0)),h*y,d*r*k*signed(cos(b),.83)]
      }))
    }
    return surface(rings,steps,potato?ochre:green)
  }
  function tube(radius,length,depth){
    const rings=[],n=14
    for(let i=0;i<=9;i++){
      const a=(i>4?i-5:i-4)*PI/8
      const r=i===0||i===9?0:cos(a),y=(i>4?1:-1)*length/2+radius*sin(a)
      rings.push(Array.from({length:n},(_,j)=>[radius*r*sin(tau*j/n),y,depth*r*cos(tau*j/n)]))
    }
    return surface(rings,n)
  }
  function spud(){
    const m=shape(9.3,14,8.6,.85,-.08,12,8,true)
    // Small irregular russet markings follow individual triangular facets.
    for(const [i,f] of m.faces.slice().entries()){
      const v=m.vertices, [a,b,c]=f
      f[3]=[ochre,[222,161,81],[208,148,72],[230,171,91],[219,153,73]][(i*17+floor(i/5))%5]
      if(![9,21,32,44,57,69,77,85,99,109,127,139,150].includes(i)) continue
      const n=unit(cross(diff(v[b],v[a]),diff(v[c],v[a]))),t=unit(diff(v[b],v[a])),u=cross(n,t)
      const p=plus(times(plus(plus(v[a],v[b]),v[c]),1/3),times(n,.065))
      const l=v.length
      for(let j=0;j<5;j++)v.push(plus(p,plus(times(t,cos(tau*j/5)*1.14),times(u,sin(tau*j/5)*.77))))
      for(let j=1;j<4;j++)m.faces.push([l,l+j,l+j+1,[138,84,38]])
    }
    return m
  }
  const cube={
    vertices:[[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1],[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1]],
    faces:[[0,1,2,3],[5,4,7,6],[4,0,3,7],[1,5,6,2],[3,2,6,7],[4,5,1,0]].flatMap(([a,b,c,d])=>[[a,b,c,ice],[a,c,d,ice]])
  }
  const meshes={head:shape(30,30,28,.91),body:shape(26,35,17,.52,.07),
    arm:tube(9.8,25,10),leg:tube(11.7,30,13),potato:spud(),cube}
  // One unit of the exposure sheet is 40 ms. Each pose is held, never tweened.
  const exposures=[
    5,4,3,4,3,1,1,1,3,4,3,4,3,1,1,1,4,
    ...Array(36).fill(1),
    3,4,3,4,4,1,1,1,1,2,1,1,2,
    3,4,3,4,3,1,1,1,1,1,2,1,1,2,
    3,4,3,4,3,1,1,1,4,1,1,2,
    3,4,3,4,3,1,1,1,4,1,1,2
  ]
  const frameLookup=exposures.flatMap((length,index)=>Array(length).fill(index))
  const danceTimes=[]
  for(let i=0;i<frameLookup.length;i++)if(frameLookup[i]!==frameLookup[i-1])danceTimes.push(i/25)
  danceTimes.push(frameLookup.length/25)
  const danceFrame=seconds=>frameLookup[mod(floor(seconds*25+1e-7),frameLookup.length)]
  // Head tracing and hand meeting points for the two circular phrases.
  // Entries: head lateral travel, vertical drop, wrist centre X/Y and torso pitch.
  const rolls=[
    [-23,20, 9,23, .15],[-27,16, 8,22,.10],[-29,12, 6,20,.05],
    [-24, 7, 4,18,-.04],[-20,2, 2,17,-.09],[-10,0,1,16,-.13],
    [  2, 0, 0,16,-.15],[ 12,0,-1,17,-.12],[21,2,-3,20,-.08],
    [ 29, 7,-5,24,-.03],[ 34,14,-6,28,.04],[29,17,-7,30,.10],
    [ 25,20,-8,31,.16],[16,22,-5,31,.23],[ 8,25,-1,28,.28],
    [  0,22, 3,25,.27],[-8,22,5,24,.24],[-16,21,7,24,.20]
  ]
  const kicks=new Set([54,56,67,69,81,83,93,95])
  // Joint angles for the two overhead waves. The return hand folds at the elbow.
  const waves=[
    [ 1,  0,  0, 0],[ 3,  1,  3,-2],[13, 21, 35, 1],[13, 15, 68,10],
    [13, 10,102,14],[13, 12, 85,13],[13,15, 66,10],[13,18, 43, 4]
  ]
  function danceRig(n){
    const rad=PI/180, root=[0,67,0], feet={},arms={},directions=[-1,1]
    let spin=0, lean=.03, bank=0, roll=0, turn=0, nod=0
    let step=0, wave=0, bow=0, bridge=null, swing=null, side=0
    const kick=kicks.has(n)
    for(const s of directions)feet[s]=[s*21,11.8,6]
    if(n<17){
      // Two steps towards the camera, a half turn, repeat facing away, turn back.
      spin=[0,38,0,-38,0,-45,-90,-135,-180,-218,-180,-142,-180,-225,-270,-315,-360][n]
      step=({1:1,3:-1,9:1,11:-1})[n]||0
      if(step){
        root[0]=-step*5;root[1]=58;root[2]=2
        bank=-step*.21;roll=-step*.38;nod=-.1;lean=.025
        feet[-step]=[-step*34,11.8,10];feet[step]=[step*25,11.8,-4]
      }else if(n%8>=5){
        const k=n%8-5
        bank=[-.08,-.12,-.08][k];roll=bank
        root[1]=[64,67,65][k]
        feet[1]=[18,11.8,10];feet[-1]=[-18,11.8,-5]
      }
    }else if(n<=52){
      bridge=rolls[(n-17)%18]
      const [x,drop]=bridge
      root[0]=-x*.14;root[1]=70.6-drop*.48
      lean=bridge[4];bank=-x*.0127;roll=bank*.94;nod=.06+lean*.38
      feet[-1]=[-20,11.8,6];feet[1]=[20,11.8,6]
    }else if(kick){
      // Both feet swing forward together into a seated V.
      root[1]=33;root[2]=-15;lean=-.12;nod=.16
      for(const s of directions)feet[s]=[s*41,25,37]
    }else if((n>=59&&n<=65)||(n>=72&&n<=79)){
      wave=n<70?1:-1
      swing=waves[n-(wave===1?58:72)]
      bank=swing[0]*wave*.012;roll=bank*.58;turn=-wave*.08
    }else if((n>=85&&n<=91)||(n>=97&&n<=103)){
      side=n<96?1:-1
      bow=4-abs(n-(side===1?88:100))
      spin=side*[0,43,59,74,87][bow]
      lean=[0,.10,.44,.78,1.06][bow]
      nod=[0,.03,.32,.69,1.13][bow]
      root[1]=[67,65,61,58,55][bow]
      root[2]=[0,-4,-13,-21,-27][bow]
      for(const s of directions)feet[s]=[s*19,11.8,s*side*3]
    }
    const q=angles(lean,0,bank)
    const bodyPoint=local=>plus(root,rotate(q,local))
    const torso=bodyPoint([0,29.3,0]),head=bodyPoint([0,92.6,1])
    for(const s of directions){
      const shoulder=bodyPoint(bridge?[s*28.7,48.4,8.4]:[s*33.5,51,0])
      if(bridge){
        const x=bridge[2]+s*7.6,y=bridge[3]
        // Protract the far shoulder to keep both hands together as the chest turns.
        const wrist=[x,root[1]+y-1.5,bodyPoint([0,28,0])[2]+29]
        const dist=hypot(...diff(wrist,shoulder))
        const a=lerp(shoulder,wrist,max(0,1-49.2/dist))
        arms[s]={a,b:wrist,pole:[s*(.49+(y-16)*.055),-.78,.25]}
      }else{
        let upper=-57,lower=-76,zu=.08,zl=.04
        if(step){
          upper=s===-step?-32:-61;lower=s===-step?-52:-77
          zu=s===-step?.02:-.08;zl=s===-step?.07:-.12
        }else if(kick){
          upper=-48;lower=-65;zu=.25;zl=.35
        }else if(bow){
          upper=-50-11*bow;lower=-75-2*bow;zu=-.08*bow;zl=-.145*bow
        }else if(wave===s){
          upper=swing[1];lower=swing[2];zu=.02;zl=sin(swing[3]*rad)
        }
        const armVector=(angle,depth)=>{
          const a=angle*rad,r=sqrt(1-depth*depth)
          return [s*cos(a)*r*25.2,sin(a)*r*25.2,depth*25.2]
        }
        const elbow=plus(shoulder,armVector(upper,zu))
        arms[s]={a:shoulder,joint:elbow,b:plus(elbow,armVector(lower,zl))}
      }
    }
    return {root,torso,q,head,headTurn:angles(nod,turn,roll),spin:spin*rad,arms,feet}
  }
  const durations={dance:frameLookup.length/25,cry:3.6,potato:3.2,wave:3.2,please:3.2,grandma:3.2,idle:3.8}
  const speechEnd=2.74
  function crying(t){
    const a=t*tau/3.6,sob=sin(7*a+.26*sin(2*a))*(.57+.43*cos(2*a))
    const wipe=pow(max(0,cos(a-3)),4)
    const rise=1.4*sob+1.6*sin(2*a)
    const head=[-2+2*sin(a),149+rise,23+1.3*sob]
    return {sob,wipe,rise,head,tilt:.42+.09*sob-.19*wipe}
  }
  function pose(action='idle',seconds=0){
    const t=durations[action]?mod(seconds,durations[action]):0
    const turn=t*tau/durations.idle, breath=action==='idle'?sin(turn):0
    const k=action==='dance'?0:ease(t,.02,.48)*(1-ease(t,2.78,3.2))
    let hop=0,hipX=0,dy=breath*.48,sway=.018,lean=0,twist=0,headRoll=.115+.015*breath,nod=0,look=0
    let head,cry,spin=0,dance
    const feet={},hands={},poles={},parts=[]
    const sides=[-1,1]
    for(const s of sides){
      feet[s]=[s*14.6,11.8,s*2]
      hands[s]=[s*(41+.9*breath),74+dy,5.5]
      poles[s]=[s*.22,0,-1]
    }
    switch(action){
      case 'dance':
        dance=danceRig(danceFrame(t))
        spin=dance.spin
        head=dance.head
        break
      case 'cry':
        cry=crying(t)
        dy=-5+cry.rise;lean=.28+.04*cry.sob;sway=.05*sin(t*tau/3.6)
        head=cry.head;nod=cry.tilt;headRoll=.07+.045*cry.sob
        for(const s of sides){
          const wipe=s===1?cry.wipe:0
          hands[s]=[s*(19-17*wipe)+head[0],146+cry.rise+6*wipe,46+5*wipe]
          poles[s]=[s*.5,-1,.16]
        }
        break
      case 'potato':{
        const reach=ease(t,0,.33),show=ease(t,.26,.97)
        const pocket=lerp(hands[-1],[-34,78,13],reach)
        hands[-1]=lerp(hands[-1],lerp(pocket,[-40,107+1.8*sin(4.2*t),41],show),1-ease(t,2.85,3.2))
        poles[-1]=[-.6,-1,-.46]
        nod=.18*k;look=-.39*k;headRoll+=.13*k;sway=-.038*k
        break
      }
      case 'wave':{
        const angle=2.4+.29*sin(t*12.2)
        hands[1]=lerp(hands[1],[35+48*sin(angle),124-48*cos(angle),16],k)
        poles[1]=[1,-.35,-.4];headRoll+=.085*k
        break
      }
      case 'please':{
        const j=t-.45, cycle=mod(j,.74), air=j>=0&&j<2.22&&cycle<.5
        const h=cycle/.5
        hop=air?12.5*(4*h*(1-h)):0
        const dip=j<0?Math.max(0,1-abs(j+.115)/.115):j<2.22&&cycle>.5?sin((cycle-.5)/.24*PI):0
        dy=hop-4*dip;nod=-.19*k;headRoll=.115-.095*k
        for(const s of sides){
          hands[s]=lerp(hands[s],[s*9.4,115+dy+2*sin(t*9),29],k)
          poles[s]=[s*.7,-1,-.24]
          feet[s][1]+=hop
        }
        break
      }
      case 'grandma':
        nod=k*(.08+.29*pow(max(0,sin((t-.62)*5.05)),2))
        headRoll-=.095*k;sway=.04*k
        hands[1]=lerp(hands[1],[1,113,25.8],k)
        poles[1]=[.44,-1,0]
        break
      case 'profile':
        hands[-1]=[-82,113,5];poles[-1]=[-.2,-1,0]
        break
    }
    const torso=dance?.torso??[hipX,101+dy,0],q=dance?.q??angles(lean,twist,sway)
    const onBody=p=>plus(torso,rotate(q,p))
    const yaw=axis(1,spin)
    function add(name,mesh,position,rotation=I,scale=one){
      parts.push({name,mesh,position:rotate(yaw,position),rotation:mul(yaw,rotation),scale})
    }
    function segment(name,mesh,a,b,length){
      const v=diff(b,a),l=hypot(...v),u=unit(v)
      // Rotate a downward-pointing limb into place, retaining its round caps.
      const r=hypot(u[0],u[2])
      const angle=r<1e-7?(u[1]>0?PI:0):Math.atan2(r,-u[1])
      const f=sin(angle/2)/(r||1)
      add(name,mesh,lerp(a,b,.5),r<1e-7?axis(0,angle):[-u[2]*f,0,u[0]*f,cos(angle/2)],[1,l/length,1])
    }
    function limb(label,mesh,a,b,pole,len){
      const u=unit(diff(b,a))
      let distance=hypot(...diff(b,a))
      if(mesh==='arm' && distance>48){
        distance=48+3*Math.tanh((distance-48)/3)
        b=plus(a,times(u,distance))
      }
      const m=unit(diff(pole,times(u,dot(pole,u))))
      const delta=len*len-distance*distance*.25
      const h=sqrt(.5*(delta+sqrt(delta*delta+36)))
      const joint=plus(lerp(a,b,.5),times(m,h))
      segment(label+' upper',mesh,a,joint,len)
      segment(label+' lower',mesh,joint,b,len)
    }
    if(!head)head=plus(onBody([0,62,0]),[-.86,2,1])
    add('Torso','body',torso,q)
    add('Head','head',head,dance?.headTurn??angles(nod+lean*.42,look+twist,headRoll))
    for(const s of sides){
      const side=s<0?'Right':'Left'
      if(dance){
        const {a,b,pole,joint}=dance.arms[s]
        limb(side+' leg','leg',plus(dance.root,[s*13.8,0,0]),dance.feet[s],[s*.35,0,1],30)
        if(joint){
          segment(side+' arm upper','arm',a,joint,25.2)
          segment(side+' arm lower','arm',joint,b,25.2)
        }else limb(side+' arm','arm',a,b,pole,25.2)
        continue
      }
      limb(side+' leg','leg',[hipX+s*13.8,71.7+dy,s*1.1],feet[s],[s*.12,0,1],30)
      const wipe=cry&&s===1?cry.wipe:0
      const shoulder=cry?onBody([s*(29.5-5*wipe),25+6*wipe,6+5*wipe]):onBody([s*33.6,22,0])
      limb(side+' arm','arm',shoulder,hands[s],poles[s],25.2)
    }
    const size=action==='potato'?ease(t,.29,.91)*(1-ease(t,speechEnd,2.91)):0
    add('Potato','potato',plus(hands[-1],[-2,16*size,2]),angles(.18,.33,-1.09+.08*k),times(one,size))
    // Each tear detaches at its own birth time. Its trajectory then ignores the head.
    for(let i=0;i<16;i++){
      const s=i%2===0?1:-1, phase=mod(t-i*.225,3.6)
      let pos=zero,rotation=I,d=0
      if(cry&&phase<1.12){
        const at=crying(t-phase).head, start=at[1]+1
        const flight=sqrt((start-2.6)/254),u=phase-flight
        const bounce=u<0?start-254*phase*phase:2.6+max(0,u*(.29-u)*412)
        pos=[at[0]+s*(12+(30+5*sin(i))*phase),bounce,at[2]+29+46*phase]
        d=2.95*ease(phase,0,.07)*(1-ease(phase,.94,1.12))
        rotation=angles(phase*3,s*phase*4,i+phase)
      }
      add('Tear '+(i+1),'cube',pos,rotation,times(one,d))
    }
    return parts
  }

  function renderer(canvas){
    const ctx=canvas.getContext('2d'),W=canvas.width,H=canvas.height
    const img=ctx.createImageData(W,H),pixels=new Uint32Array(img.data.buffer),depth=new Float32Array(W*H)
    function triangle(a,b,c,color){
      const [x,y,z]=a,dx=b[0]-x,dy=b[1]-y,dz=b[2]-z,du=c[0]-x,dv=c[1]-y,dw=c[2]-z
      const nz=dx*dv-dy*du
      if(nz<1e-7)return
      const nx=dy*dw-dz*dv,ny=dz*du-dx*dw,len=sqrt(nx*nx+ny*ny+nz*nz)
      const k=.49+.57*max(0,(-.49*nx+.7*ny+.55*nz)/len)+.11*max(0,(nx-.5*nz)/len)
      const light=max(0,k-.9)*190
      const col=(255<<24)|(min(255,color[2]*k+light)<<16)|(min(255,color[1]*k+light*.52)<<8)|min(255,color[0]*k+light)
      const l=max(0,Math.ceil(min(x,b[0],c[0]))),r=min(W-1,max(x,b[0],c[0]))
      const bottom=max(0,Math.ceil(min(y,b[1],c[1]))),top=min(H-1,max(y,b[1],c[1]))
      for(let j=bottom;j<=top;j++){
        let n=(H-1-j)*W+l,u=(l-x)*dv-(j-y)*du,v=(j-y)*dx-(l-x)*dy
        for(let i=l;i<=r;i++,n++,u+=dv,v-=dy){
          if(u<-.001||v<-.001||u+v>nz+.001)continue
          const h=z+(u*dz+v*dw)/nz
          if(depth[n]<h){depth[n]=h;pixels[n]=col}
        }
      }
    }
    return (parts,{yaw=-.36,pitch=.118,zoom=1,hero=false}={})=>{
      depth.fill(-Infinity);pixels.fill(0)
      const scale=min(W/(hero?222:215),H/(hero?222:258))*zoom
      const camera=mul(axis(0,pitch),axis(1,yaw))
      for(const part of parts){
        const [sx,sy,sz]=part.scale
        if(sx===0)continue
        const geo=meshes[part.mesh]
        const origin=rotate(camera,diff(part.position,[0,hero?97:99,0]))
        const [x,y,z,w]=mul(camera,part.rotation)
        const x0=1-2*y*y-2*z*z,x1=2*(x*y-z*w),x2=2*(x*z+y*w)
        const y0=2*(x*y+z*w),y1=1-2*x*x-2*z*z,y2=2*(y*z-x*w)
        const z0=2*(x*z-y*w),z1=2*(y*z+x*w),z2=1-2*x*x-2*y*y
        const vertices=geo.vertices.map(p=>{
          const a=p[0]*sx,b=p[1]*sy,c=p[2]*sz
          return [W/2+scale*(origin[0]+x0*a+x1*b+x2*c),H/2+scale*(origin[1]+y0*a+y1*b+y2*c),origin[2]+z0*a+z1*b+z2*c]
        })
        for(let i=0;i<geo.faces.length;i++){
          const f=geo.faces[i];triangle(vertices[f[0]],vertices[f[1]],vertices[f[2]],f[3])
        }
      }
      ctx.putImageData(img,0,0)
    }
  }
  return {pose,renderer,meshes,durations,speechEnd,rotate,danceFrame,danceTimes}
})()
if(typeof module!=='undefined' && module.exports)module.exports=Mouris3D
