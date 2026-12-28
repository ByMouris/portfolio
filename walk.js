// The automatic FixShip preview has its own clock, camera and motion settings.
(() => {
  'use strict'
  const stage = document.querySelector('.walk-stage')
  if (!stage || !window.Mini3D || !window.meshLibrary) return
  const canvas = stage.querySelector('canvas')
  const toggle = stage.querySelector('button')
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
  let visible = false, paused = motion.matches, frame = 0, time = 0, last = 0
  let textures, renderer, scale

  function render() {
    if (!renderer || !textures) return
    renderer.frame((58 + time * 20) % 360, 7, [0, 12.6, 0], scale, false, .49)
    renderer.mesh(meshLibrary.astro, textures, 'walk', time * .43)
    renderer.paint()
    stage.classList.add('ready')
  }
  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h) return
    const dpr = Math.min(1.65, Math.max(window.devicePixelRatio || 1, 1), 1050 / w)
    const W = Math.round(w * dpr), H = Math.round(h * dpr)
    if (renderer && canvas.width === W && canvas.height === H) return
    renderer = Mini3D.renderer(canvas, W, H)
    scale = Math.min(H * .78, W * .77) / 25.4
    render()
  }
  function label() {
    const es = document.documentElement.lang === 'es'
    toggle.title = paused ? (es ? 'Reproducir caminata y giro' : 'Play walk and rotation')
                          : (es ? 'Pausar caminata y giro' : 'Pause walk and rotation')
    toggle.setAttribute('aria-label', toggle.title)
    toggle.classList.toggle('is-paused', paused)
  }
  function step(now) {
    if (now - last >= 1000 / 31) {
      time += Math.min(.08, (now - last) / 1000)
      last = now
      render()
    }
    frame = requestAnimationFrame(step)
  }
  function sync() {
    const play = visible && !paused && !document.hidden && textures && renderer
    if (!play && frame) {
      cancelAnimationFrame(frame)
      frame = 0
    } else if (play && !frame) {
      last = performance.now()
      frame = requestAnimationFrame(step)
    }
  }

  toggle.addEventListener('click', () => { paused = !paused; label(); sync() })
  motion.addEventListener('change', () => { paused = motion.matches; label(); sync() })
  document.addEventListener('language', label)
  document.addEventListener('visibilitychange', sync)
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync() }).observe(canvas)
  new ResizeObserver(() => { resize(); sync() }).observe(canvas)
  label()
  Promise.all(meshLibrary.astro.tex.map(Mini3D.texture)).then(images => {
    textures = images
    resize()
    render()
    toggle.hidden = false
    sync()
  }).catch(() => {
    // Keep the original gameplay still accessible if textures can't be decoded.
    toggle.hidden = true
    canvas.hidden = true
    stage.classList.remove('ready')
  })
})()
