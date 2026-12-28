// Orthographic viewer for the skin and the Blockbench models.
// Local nearest-neighbour sampling keeps the painted pixels sharp at any zoom.
window.Mini3D=(()=>{
  const rad=Math.PI/180,zero=[0,0,0],add=(a,b)=>a.map((x,i)=>x+b[i]);
  function transform([x,y,z]=zero,origin=zero,offset=zero,parent) {
    const cx=Math.cos(x*rad),sx=Math.sin(x*rad),cy=Math.cos(y*rad),sy=Math.sin(y*rad),cz=Math.cos(z*rad),sz=Math.sin(z*rad)
    const [ox,oy,oz]=origin,[tx,ty,tz]=offset;
    return p=>{
      const a=p[0]-ox,b=p[1]-oy,c=p[2]-oz;
      const q=b*cx-c*sx,r=b*sx+c*cx,s=a*cy+r*sy;
      const out=[ox+tx+s*cz-q*sz,oy+ty+s*sz+q*cz,oz+tz+r*cy-a*sy]
      return parent?parent(out):out
    }
  }
  async function texture(src){
    const img=new Image();img.src=src;await img.decode()
    const cv=document.createElement('canvas');cv.width=img.width;cv.height=img.height;
    const ctx=cv.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0);
    return {w:img.width,h:img.height,d:ctx.getImageData(0,0,img.width,img.height).data}
  }
  function bitmap(w,h,fn) {
    const d=new Uint8ClampedArray(w*h*4)
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const n=fn(x,y),i=(x+y*w)*4;if(n==null)continue
      d[i]=(n>>16)&255;d[i+1]=(n>>8)&255;d[i+2]=n&255;d[i+3]=255
    }
    return {w,h,d}
  }
  function renderer(canvas,W,H){
    const ctx=canvas.getContext('2d',{alpha:true})
    canvas.width=W;canvas.height=H
    const im=ctx.createImageData(W,H),out=im.data,depth=new Float32Array(W*H);
    let project,lightMode,ambient
    function frame(yaw,pitch,center,scale,mode=false,vertical=.5) {
      const pivot=transform([0,yaw,0],center),tilt=transform([pitch,0,0],center)
      project=v=>{
        const [x,y,z]=tilt(pivot(v))
        return [W/2+(x-center[0])*scale,H*vertical-(y-center[1])*scale,z]
      }
      out.fill(0);depth.fill(-1e6);lightMode=mode;ambient=mode?9:2;
    }
    function tri(a,b,c,t,boost=1){
      const x1=a[0],y1=a[1],z1=a[2],u1=a[3],v1=a[4],x2=b[0]-x1,y2=b[1]-y1,z2=b[2]-z1,x3=c[0]-x1,y3=c[1]-y1,z3=c[2]-z1;
      const det=x2*y3-y2*x3;if(Math.abs(det)<.00001)return;
      const l=Math.max(0,Math.floor(x1+Math.min(0,x2,x3))),r=Math.min(W-1,Math.ceil(x1+Math.max(0,x2,x3)));
      const top=Math.max(0,Math.floor(y1+Math.min(0,y2,y3))),bot=Math.min(H-1,Math.ceil(y1+Math.max(0,y2,y3)));
      const nx=(y2*z3-z2*y3)*H,ny=(z2*x3-x2*z3)*H,nz=det*H/scaleFactor;
      const sun=(-.43*nx-.81*ny+.44*nz)*Math.sign(det)/Math.sqrt(nx*nx+ny*ny+nz*nz);
      const br=(.68+.48*sun)*boost,red=br*.986,green=br+.02,blue=br+.04;
      const du=b[3]-u1,dv=b[4]-v1,eu=c[3]-u1,ev=c[4]-v1;
      const ux=y3/det,uy=-x3/det,vx=-y2/det,vy=x2/det,tw=t.w,th=t.h,D=t.d;
      for(let y=top;y<=bot;y++){
        let U=ux*(l+.5-x1)+uy*(y+.5-y1),V=vx*(l+.5-x1)+vy*(y+.5-y1)
        for(let x=l;x<=r;x++,U+=ux,V+=vx){
          if(U<-.00001||V<-.00001||U+V>1.00001)continue;
          const j=y*W+x,Z=z1+U*z2+V*z3;
          if(Z<depth[j])continue;
          let px=(u1+U*du+V*eu)|0,py=(v1+U*dv+V*ev)|0;
          const k=(Math.max(0,Math.min(th-1,py))*tw+Math.max(0,Math.min(tw-1,px)))*4;
          const alpha=D[k+3];
          if(alpha<3||alpha<255&&Z<=depth[j]+.00001)continue;
          let i=j*4
          depth[j]=Z
          const R=D[k]*red+ambient*.69,G=D[k+1]*green+ambient,B=D[k+2]*blue+ambient*1.22;
          if(alpha===255){out[i]=R;out[i+1]=G;out[i+2]=B;out[i+3]=255}
          else{
            // Preserve the translucent visor, drawn after the opaque meshes.
            const behind=(1-alpha/255)*out[i+3],total=behind+alpha;
            out[i]=(R*alpha+out[i]*behind)/total;
            out[i+1]=(G*alpha+out[i+1]*behind)/total;
            out[i+2]=(B*alpha+out[i+2]*behind)/total;
            out[i+3]=total
          }
        }
      }
    }
    let scaleFactor=1;
    function face(P,t,uv,boost){
      if(!t)return;
      const verts=P.map((p,i)=>[...p,...uv[i]])
      for(let i=1;i<verts.length-1;i++)tri(verts[0],verts[i],verts[i+1],t,boost)
    }
    // Face order is front / right / back / left / top / bottom.
    const order=[[4,5,6,7],[5,1,2,6],[1,0,3,2],[0,4,7,3],[0,1,5,4],[7,6,2,3]];
    function box(at,dims,sides,move,boost=1) {
      const [x,y,z]=at,w=dims[0]/2,h=dims[1]/2,d=dims[2]/2
      let points=[[x-w,y+h,z-d],[x+w,y+h,z-d],[x+w,y-h,z-d],[x-w,y-h,z-d],
        [x-w,y+h,z+d],[x+w,y+h,z+d],[x+w,y-h,z+d],[x-w,y-h,z+d]].map(v=>project(move?move(v):v))
      order.forEach((arr,i)=>{
        const [a,b,c,e]=arr.map(id=>points[id]);
        if((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])<=0)return
        const tex=sides[i]||sides[0];
        if(!tex)return
        let [t,u=0,v=0,sx=t.w,sy=t.h]=tex
        face([a,b,c,e],t,[[u,v],[u+sx,v],[u+sx,v+sy],[u,v+sy]],boost)
      })
    }
    function skinPart(tex,at,[w,h,d],x,y,inflate,move){
      const qty=[[d,d,w,h],[d+w,d,d,h],[d+w+d,d,w,h],[0,d,d,h],[d,0,w,d],[d+w,d,w,-d]]
      box(at,[w+inflate,h+inflate,d+inflate],qty.map(([u,v,dx,dy])=>[tex,x+u,y+v,dx,dy]),move,1.09)
    }
    function mesh(model,textures,action,elapsed){
      const clip=model.clips[action],poses=model.bones.map(()=>[zero,zero])
      if(clip){
        const t=action==='jump'?Math.min(clip[0],elapsed):elapsed%clip[0]
        for(const [bone,ch,keys] of clip[1]){
          const i=keys.findIndex(k=>k[0]>t),a=keys[i<0?keys.length-1:Math.max(i-1,0)],b=i<0?a:keys[i]
          poses[bone][ch]=a.slice(1).map((v,k)=>v+(b[k+1]-v)*(a===b?0:(t-a[0])/(b[0]-a[0])))
        }
      }
      const bones=[]
      for(let i=0;i<model.bones.length;i++){
        const [parent,o,rot]=model.bones[i];
        bones.push(transform(add(poses[i][1],rot),o,poses[i][0],bones[parent]))
      }
      for(let [parent,o,rot,v,f] of model.parts){
        const local=transform(rot,zero,o,bones[parent])
        const verts=v.map(p=>project(local(p)))
        for(const [id,...uvs] of f)face(uvs.map(p=>verts[p[0]]),textures[id],uvs.map(p=>p.slice(1)),1.1)
      }
    }
    function save(){return {pixels:out.slice(),z:depth.slice()}}
    function restore(mem){out.set(mem.pixels);depth.set(mem.z)}
    return {frame(...args){scaleFactor=args[3];frame(...args)},box,skinPart,mesh,save,restore,paint:()=>ctx.putImageData(im,0,0)}
  }
  return {transform,renderer,texture,bitmap,add,rad}
})()
