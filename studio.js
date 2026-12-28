(()=>{
  'use strict'
  const cv=document.getElementById('model'),clipBox=document.getElementById('clips'),pause=document.getElementById('pause')
  const zoomIn=document.getElementById('zoom-in'),zoomOut=document.getElementById('zoom-out')
  const all=q=>[...document.querySelectorAll(q)],models=all('[data-model]'),clips=all('[data-clip]')
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const view={
    mouris:{yaw:-18,pitch:7},
    astro:{yaw:60,pitch:7,center:[0,12.6,0],height:25.4,label:'Astronaut'},
    moth:{yaw:-25,pitch:8,center:[0,27,0],height:56,label:'Polypolilla'},
  }
  const danceView={yaw:0,pitch:17}
  let name='mouris',yaw,pitch,zoom=1,action='dance',paused=reduced.matches,visible=false
  let elapsed=0,loop=0,last=0,canvas,character,unit,ready=false
  const tex={}
  const textures=Promise.all(Object.entries(meshLibrary).map(async([key,data])=>{
    tex[key]=await Promise.all(data.tex.map(Mini3D.texture))
  }))
  function draw(){
    if(!ready)return
    if(name==='mouris'){
      character(Mouris3D.pose(action,elapsed),{yaw:yaw*Math.PI/180,pitch:pitch*Math.PI/180,zoom:action==='dance'?zoom*1.07:zoom})
      return
    }
    if(!tex[name])return
    const current=view[name]
    // Use the original keyframes. The short jump reaches a held pose at the apex.
    let time=elapsed,offset=0
    if(action==='jump'){
      time=Math.min(.25,elapsed,.8-elapsed)
      offset=Math.sin(Math.max(0,elapsed-.1)/.7*Math.PI)*2.35
    }
    if(action==='walk')time*=.64
    canvas.frame(yaw,pitch,current.center,unit*zoom/current.height,false,.484-offset*.024)
    canvas.mesh(meshLibrary[name],tex[name],action,time)
    canvas.paint()
  }
  function resize(){
    const w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return
    const ratio=Math.min(1.6,Math.max(1,devicePixelRatio),1160/w)
    const W=Math.round(w*ratio), H=Math.round(h*ratio)
    if(ready&&cv.width===W&&cv.height===H)return
    canvas=Mini3D.renderer(cv,W,H)
    character=Mouris3D.renderer(cv)
    unit=Math.min(cv.height*.675,cv.width*.71)
    ready=true;draw()
  }
  function updateControls(){
    clipBox.hidden=name==='moth'
    for(const btn of clips)btn.hidden=btn.dataset.actor!==name
    for(const btn of models)btn.setAttribute('aria-pressed',String(btn.dataset.model===name))
    for(const btn of clips)btn.setAttribute('aria-pressed',String(btn.dataset.clip===action))
    pause.title=document.documentElement.lang==='es'?(paused?'Reproducir':'Pausar'):(paused?'Play animation':'Pause animation');pause.setAttribute('aria-label',pause.title)
    pause.querySelector('use').setAttribute('href',paused?'#play':'#pause-glyph')
    zoomIn.disabled=zoom>=2.5;zoomOut.disabled=zoom<=.66
  }
  function tick(now){
    if(!visible||paused||name==='moth'||document.hidden){loop=0;return}
    if(action==='dance'){
      const previous=Mouris3D.danceFrame(elapsed)
      if(now>last){elapsed+=(now-last)/1000;last=now}
      if(Mouris3D.danceFrame(elapsed)!==previous)draw()
    }else if(now-last>32){
      elapsed+=Math.min(.08,(now-last)/1000);last=now
      if(action==='jump'&&elapsed>=.8){action='idle';elapsed=0;paused=reduced.matches;updateControls()}
      draw()
    }
    loop=requestAnimationFrame(tick)
  }
  function start(){if(!loop&&visible&&!paused&&name!=='moth'&&!document.hidden){last=performance.now();loop=requestAnimationFrame(tick)}}
  const framing=()=>action==='dance'?danceView:view[name]
  function reset(){
    yaw=framing().yaw;pitch=framing().pitch;zoom=1
    updateControls();draw()
  }
  function labels(){
    const es=document.documentElement.lang==='es'
    document.getElementById('model-note').textContent=name==='mouris'
     ?(es?'Mouris, la mascota de esta página. Cambiá de animación y arrastrá para verlo desde otro ángulo.':'Mouris, the little green guy from the home page. Switch animations and drag to see him from another angle.')
     :name==='astro' 
     ?(es?'Un astronauta para FixShip. Probá las tres animaciones y girá el modelo para ver el traje.':'An astronaut for FixShip. Try all three animations and turn the model to inspect the suit.')
     :(es?'Polypolilla, un desafío personal de modelado en Blockbench.':'Polypolilla, a personal modeling challenge in Blockbench.')
    const title=document.querySelector('[data-model="'+name+'"]').textContent
    cv.setAttribute('aria-label',title+(es?'. Usá las flechas para girar el modelo.':'. Rotate with the arrow keys.'))
    const tool=document.getElementById('model-tool')
    if(tool)tool.textContent=name==='mouris'?'JavaScript · Canvas':'Blockbench'
    zoomIn.setAttribute('aria-label',es?'Acercar':'Zoom in')
    zoomOut.setAttribute('aria-label',es?'Alejar':'Zoom out')
    updateControls()
  }
  function select(id){
    name=id;last=performance.now();action=id==='mouris'?'dance':'idle';elapsed=0;paused=reduced.matches
    labels();reset();start()
  }
  document.addEventListener('language',labels)
  function magnify(n){
    zoom=Math.max(.66,Math.min(2.5,zoom*Math.pow(1.21,n)));updateControls();draw()
  }
  function turn(x,y){
    yaw=(yaw+x)%360;pitch=Math.min(80,Math.max(-70,pitch+y));draw()
  }
  function play(clip){
    const defaultAngle = yaw===framing().yaw && pitch===framing().pitch
    action=clip;paused=false;elapsed=0;last=performance.now()
    if(defaultAngle){yaw=framing().yaw;pitch=framing().pitch}
    updateControls();draw();start()
  }
  pause.onclick=()=>{paused=!paused;last=performance.now();updateControls();start()}
  zoomIn.onclick=()=>magnify(1);zoomOut.onclick=()=>magnify(-1);
  document.getElementById('reset-view').onclick=reset
  for(const btn of models)btn.onclick=()=>{
    select(btn.dataset.model)
    if(!cv.closest('.project-page'))return
    const url=new URL(location.href)
    if(name==='mouris')url.searchParams.delete('model')
    else url.searchParams.set('model',name)
    try{history.replaceState(null,'',url)}catch{}
  }
  for(const btn of clips)btn.onclick=()=>play(btn.dataset.clip)
  let drag
  cv.addEventListener('pointerdown',e=>{if(e.button!==0)return;cv.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY]})
  cv.addEventListener('pointermove',e=>{
    if(!drag)return
    turn((e.clientX-drag[0])*.7,(drag[1]-e.clientY)*.55);drag=[e.clientX,e.clientY]
  })
  cv.onlostpointercapture=cv.onpointerup=cv.onpointercancel=()=>{drag=null}
  cv.onkeydown=e=>{
    const k=e.key
    if(k.startsWith('Arrow'))turn(k==='ArrowLeft'?-12:k==='ArrowRight'?12:0,k==='ArrowUp'?8:k==='ArrowDown'?-8:0)
    else if(k==='Home')reset()
    else if(k==='+'||k==='=')magnify(1)
    else if(k==='-')magnify(-1)
    else return
    e.preventDefault()
  }
  const requested=cv.closest('.project-page') && new URLSearchParams(location.search).get('model')
  select(models.some(b=>b.dataset.model===requested)?requested:name);resize()
  textures.then(draw)
  new ResizeObserver(resize).observe(cv)
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible){last=performance.now();draw();start()}}).observe(cv)
  document.addEventListener('visibilitychange',()=>{last=performance.now();start()})
  reduced.addEventListener('change',e=>{paused=e.matches;updateControls();start()})
})()
