(() => {
  'use strict'
  const $=s=>document.querySelector(s)
  const cv=$('#avatar'), say=$('#speech'), toggle=$('#toggle-player')
  const motion=matchMedia('(prefers-reduced-motion: reduce)')
  const draw=Mouris3D.renderer(cv)
  const lines=[
    {clip:'potato',en:'I like potatoes.',es:'Me gustan las papas.'},
    {clip:'wave',en:'I coded this website without hands.',es:'Programé esta página sin manos.'},
    {clip:'please',en:'Please give me money 😔',es:'Denme plata por favor 😔'},
    {clip:'grandma',en:'My grandma taught me how to code, seriously.',es:'Mi abuela me enseñó a programar, en serio.'}
  ]
  let yaw=-.36, index=-1, active=null, drag=null, frame=0, visible=false, previous=-100
  let dismissTimer=0, finishTimer=0
  function paint(now){
    const clip=active?active.clip:'idle'
    const t=active?(motion.matches?1.03:Math.max(0,now-active.start)/1000):(motion.matches?0:now/1000)
    if(active && motion.matches && say.hidden){paintRest();return}
    draw(Mouris3D.pose(clip,t),{yaw,hero:true})
  }
  function loop(now){
    frame=0
    if(!visible||cv.hidden||motion.matches||document.hidden)return
    if(now-previous>=(active?32:80)){paint(now);previous=now}
    start()
  }
  function start(){
    if(!frame&&visible&&!cv.hidden&&!document.hidden&&!motion.matches)frame=requestAnimationFrame(loop)
  }
  function label(){
    if(active&&!say.hidden)say.textContent=active[document.documentElement.lang==='es'?'es':'en']
  }
  function finish(){
    clearTimeout(dismissTimer);clearTimeout(finishTimer)
    active=null;say.hidden=true
    cv.removeAttribute('aria-disabled')
    paint(performance.now());start()
  }
  function greet(){
    if(active||cv.hidden||drag)return
    index=(index+1)%lines.length
    active={...lines[index],start:performance.now()}
    cv.setAttribute('aria-disabled','true')
    say.hidden=false;label()
    dismissTimer=setTimeout(()=>{say.hidden=true;if(motion.matches)paintRest()},Mouris3D.speechEnd*1000)
    finishTimer=setTimeout(finish,1000*Mouris3D.durations[active.clip])
    paint(active.start);start()
  }
  function paintRest(){draw(Mouris3D.pose(),{yaw,hero:true})}
  cv.onpointerdown=e=>{
    if(active||drag||e.button!==0||!e.isPrimary)return
    cv.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,a:yaw,moved:false}
  }
  cv.onpointermove=e=>{
    if(active||drag?.id!==e.pointerId)return
    const d=e.clientX-drag.x
    if(Math.hypot(d,e.clientY-drag.y)>5)drag.moved=true
    if(drag.moved){yaw=drag.a+d*.015;paint(performance.now())}
  }
  cv.onpointercancel=cv.onlostpointercapture=e=>{if(drag?.id===e.pointerId)drag=null}
  cv.onpointerup=e=>{
    if(drag?.id!==e.pointerId)return
    const tap=!drag.moved
    drag=null
    if(tap)greet()
  }
  // Keyboard and assistive technology activation, without a synthetic second tap.
  cv.onclick=e=>{if(e.detail===0)greet()}
  cv.onkeydown=e=>{
    if(!['ArrowLeft','ArrowRight','Home','Enter',' '].includes(e.key))return
    e.preventDefault()
    if(active||drag)return
    if(e.key==='Enter'||e.key===' '){if(!e.repeat)greet();return}
    yaw=e.key==='Home'?-.36:yaw+(e.key==='ArrowLeft'?-.2:.2)
    paint(performance.now())
  }
  toggle.onclick=()=>{
    drag=null;cv.hidden=!cv.hidden
    $('#player').classList.toggle('off',cv.hidden);$('.hint').hidden=cv.hidden
    toggle.textContent=cv.hidden?'+':'×';toggle.setAttribute('aria-expanded',String(!cv.hidden))
    $('.hero-inner').classList.toggle('alone',cv.hidden)
    if(!cv.hidden){paint(performance.now());start()}
  }
  motion.onchange=()=>{paint(performance.now());start()}
  document.addEventListener('language',label)
  document.addEventListener('visibilitychange',start)
  new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(visible){paint(performance.now());start()}}).observe(cv)
  paint(0)
  Mouris3D.renderer($('#still'))(Mouris3D.pose('profile'),{yaw:-.52,hero:true})
})()
