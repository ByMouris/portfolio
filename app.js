(() => {
  'use strict'
  const $ = selector => document.querySelector(selector)
  const all = selector => Array.from(document.querySelectorAll(selector))
  const key = 'mouris.v6.lang'
  const query = new URLSearchParams(location.search)
  const local = location.protocol === 'file:'
  let lang = 'en'
  try { if (localStorage.getItem(key) === 'es') lang = 'es' } catch {}
  if (['en', 'es'].includes(query.get('lang'))) lang = query.get('lang')
  const tr = (en, es) => lang === 'es' ? es : en
  const email = 'bymouris@gmail.com'
  const currentSlug = () => location.hash.slice(1)
  const photoIndex = () => /^photo-\d+$/.test(currentSlug()) ? Number(currentSlug().slice(6)) - 1 : -1
  const caption = el => el.getAttribute('data-caption-' + lang) || el.querySelector('img')?.alt || ''
  const title = $('.project-title')
  const links = all('a[href]').filter(a => /^(?:project-[a-z-]+|index)\.html/.test(a.getAttribute('href')))
  function translate() {
    document.documentElement.lang = lang
    for (const el of all('[data-en][data-es]')) el.textContent = el.dataset[lang]
    for (const attr of ['aria-label', 'alt', 'title']) {
      for (const el of all('[data-' + attr + '-' + lang + ']')) {
        el.setAttribute(attr, el.getAttribute('data-' + attr + '-' + lang))
      }
    }
    if (title) document.title = 'Mouris — ' + title.textContent.trim()
    $('#lang').textContent = tr('ES', 'EN')
    $('#lang').setAttribute('aria-label', tr('Cambiar a español','Switch to English'))
    if ($('#avatar')) $('#avatar').setAttribute('aria-label',tr('Drag or use arrow keys to turn. Press Enter to chat.','Arrastrá o usá las flechas para girar. Enter para charlar.'))
    if ($('#toggle-player')) $('#toggle-player').setAttribute('aria-label',tr('Hide or show mascot','Ocultar o mostrar mascota'))
    for (const b of all('.prev')) b.setAttribute('aria-label',tr('Previous image','Imagen anterior'))
    for (const b of all('.next')) b.setAttribute('aria-label',tr('Next image','Imagen siguiente'))
    if ($('#copy-status')) $('#copy-status').textContent = ''
    let stored = false
    try { localStorage.setItem(key,lang); stored = localStorage.getItem(key) === lang } catch {}
    // File origins may have separate storage for each HTML page.
    if (local || !stored || query.has('lang')) {
      for (const a of links) {
        const [path, hash] = a.getAttribute('href').split('#')
        const [page,search] = path.split('?')
        const params = new URLSearchParams(search)
        params.set('lang',lang)
        a.setAttribute('href',page + '?' + params + (hash ? '#' + hash : ''))
      }
    }
    document.dispatchEvent(new Event('language'))
  }
  $('#lang').onclick = () => { lang = tr('es','en'); translate() }
  translate()

  function setHash(value) {
    try { history.replaceState(null, '', '#' + value) } catch {}
  }

  // The same links open the corresponding item from the home page or a bookmark.
  const tabs = all('.quest-deck [role="tab"]')
  if (tabs.length) {
    function selectTab(index, focus = false) {
      if (index < 0) index = 0
      tabs.forEach((tab, i) => {
        const selected = i === index
        tab.tabIndex = selected ? 0 : -1
        tab.setAttribute('aria-selected', String(selected))
        document.getElementById(tab.getAttribute('aria-controls')).hidden = !selected
      })
      if (focus) {
        tabs[index].focus({preventScroll:true})
        setHash(tabs[index].dataset.slug)
      }
    }
    tabs.forEach((tab, i) => {
      tab.onclick = () => selectTab(i, true)
      tab.onkeydown = e => {
        const n = tabs.length
        const next = {ArrowRight:(i + 1) % n, ArrowLeft:(i + n - 1) % n, Home:0, End:n - 1}[e.key]
        if (typeof next !== 'number') return
        e.preventDefault()
        selectTab(next, true)
      }
    })
    const setFromHash = () => selectTab(tabs.findIndex(tab => tab.dataset.slug === currentSlug()))
    setFromHash()
    window.addEventListener('hashchange', setFromHash)
  }

  const frames = all('.open-photo')
  const gallery = $('.gallery')
  let index = Math.max(0, Math.min(photoIndex(), frames.length - 1))
  function showPhoto(id, remember = false) {
    if (!frames.length) return
    index = (id + frames.length) % frames.length
    if (gallery) {
      frames.forEach((frame, k) => frame.hidden = index !== k)
      gallery.querySelector('output').textContent = (index + 1) + ' / ' + frames.length
      gallery.querySelector('.gallery-caption').textContent = caption(frames[index])
      if (remember) setHash('photo-' + (index + 1))
    }
  }
  if (gallery && frames.length) {
    $('.prev').onclick = () => showPhoto(index - 1, true)
    $('.next').onclick = () => showPhoto(index + 1, true)
    gallery.addEventListener('keydown', e => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
      e.preventDefault()
      showPhoto(index + (e.key === 'ArrowLeft' ? -1 : 1), true)
      if (e.target.closest('.gallery-frame')) frames[index].focus({preventScroll:true})
    })
    document.addEventListener('language', () => showPhoto(index))
    window.addEventListener('hashchange', () => showPhoto(Math.max(0, photoIndex())))
    showPhoto(index)
  }
  if (frames.length && typeof HTMLDialogElement !== 'undefined') {
    const modal = document.createElement('dialog')
    modal.className = 'lightbox'
    modal.setAttribute('aria-labelledby', 'photo-caption')
    modal.innerHTML = '<div class="lightbox-top"><output></output><button type="button" class="close-photo">×</button></div>' +
      '<img class="full-image" alt="">' +
      '<div class="lightbox-controls"><button type="button" class="prev">‹</button>' +
      '<p id="photo-caption" aria-live="polite"></p><button type="button" class="next">›</button></div>'
    document.body.append(modal)
    const image = modal.querySelector('img')
    const close = modal.querySelector('.close-photo')
    const previous = modal.querySelector('.prev')
    const next = modal.querySelector('.next')
    const counter = modal.querySelector('output')
    function labels() {
      close.setAttribute('aria-label', tr('Close image','Cerrar imagen'))
      next.setAttribute('aria-label', tr('Next image','Imagen siguiente'))
      previous.setAttribute('aria-label', tr('Previous image','Imagen anterior'))
    }
    labels()
    document.addEventListener('language',labels)
    if (frames.length === 1) {
      next.hidden = previous.hidden = counter.hidden = true
      modal.classList.add('single')
    }
    const display = i => {
      showPhoto(i, Boolean(gallery))
      const frame = frames[index]
      image.src = frame.getAttribute('href')
      image.alt = caption(frame)
      modal.querySelector('p').textContent = image.alt
      counter.textContent = (index + 1) + ' / ' + frames.length
      modal.classList.toggle('white', Boolean(frame.closest('.skin-preview')))
    }
    const open = i => {
      display(i)
      modal.showModal()
      document.documentElement.classList.add('has-modal')
      close.focus({preventScroll:true})
    }
    frames.forEach((a,i) => a.addEventListener('click', e => {
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !modal.showModal) return
      e.preventDefault()
      open(i)
    }))
    previous.onclick = () => display(index - 1)
    next.onclick = () => display(index + 1)
    close.onclick = () => modal.close()
    modal.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault()
        display(index + (e.key === 'ArrowLeft' ? -1 : 1))
      }
    })
    modal.addEventListener('click', e => {
      if (e.target !== modal) return
      const r = modal.getBoundingClientRect()
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) modal.close()
    })
    modal.addEventListener('close', () => {
      document.documentElement.classList.remove('has-modal')
      image.removeAttribute('src')
      if (gallery) frames[index].focus({preventScroll:true})
      if (!gallery && photoIndex() >= 0) {
        try { history.replaceState(null, '', location.href.split('#')[0]) } catch {}
      }
    })
    if (!gallery && photoIndex() >= 0 && photoIndex() < frames.length && modal.showModal) open(photoIndex())
  }

  const form = $('#contact-form')
  if (!form) return
  const result = $('#result'), draft = $('#draft'), submit = $('#submit-inquiry')
  const status = $('#form-status'), note = $('#delivery-note')
  const id = window.MOURIS_FORM_ID || ''
  const localPreview = location.protocol === 'http:' && window.isSecureContext &&
    ['localhost','127.0.0.1','[::1]'].includes(location.hostname)
  const direct = /^[a-zA-Z0-9]{6,32}$/.test(id) && (location.protocol === 'https:' || localPreview)
  let state = 'ready'
  const labels = {
    ready: ['', ''],
    sending: ['Sending…','Enviando…'],
    sent: ['Thanks! Your message was submitted.', '¡Gracias! Tu consulta se envió.'],
    failed: ['I couldn’t confirm delivery. Your draft is ready to send from your email app.', 'No pude confirmar la entrega. Podés enviar el borrador desde tu aplicación de correo.'],
    limited: ['The form is temporarily unavailable. Please use the email draft.', 'El formulario no está disponible por el momento. Podés usar el borrador de correo.'],
    rejected: ['The form couldn’t be submitted. Check the fields or use the email draft.', 'No se pudo enviar la consulta. Revisá los campos o usá el borrador de correo.'],
    invalid: ['Please fill in your name, email and message.', 'Completá tu nombre, tu correo y tu mensaje.']
  }
  function renderContact(){
    const busy = state === 'sending'
    status.textContent = tr(...labels[state])
    submit.disabled = busy || state === 'sent'
    submit.textContent = busy ? tr(...labels.sending) : state === 'sent'
      ? tr('Sent', 'Enviada') : direct ? tr('Send inquiry', 'Enviar consulta') : tr('Preview inquiry', 'Previsualizar consulta')
    form.setAttribute('aria-busy', String(busy))
    note.textContent = direct
      ? tr('Formspree processes this form to deliver your inquiry to my inbox.','Formspree procesa este formulario para enviarme tu consulta por correo.')
      : tr('Preview your message, then send it from your email app.', 'Revisá tu mensaje y envialo desde tu aplicación de correo.')
  }
  document.addEventListener('language', () => {
    renderContact()
    if (state !== 'sending' && !draft.hidden) prepareDraft(new FormData(form), false)
  })
  renderContact()
  const clearDraft = () => {
    result.hidden = draft.hidden = true
    draft.removeAttribute('href')
    result.textContent = ''
  }
  form.oninput = () => {
    if (state === 'sending') return
    state = 'ready'
    clearDraft()
    renderContact()
  }
  function prepareDraft(fields, focus = true){
    const budget = fields.get('budget').trim()
    const message = [fields.get('name').trim()+' <'+fields.get('email').trim()+'>', fields.get('service')]
    if (budget) message.push(tr('Budget','Presupuesto') + ' · ' + budget)
    message.push('',fields.get('message').trim())
    result.textContent = message.join('\n')
    draft.href = 'mailto:' + email + '?subject=' + encodeURIComponent(fields.get('service')) + '&body=' + encodeURIComponent(result.textContent)
    result.hidden = draft.hidden = false
    if (focus) draft.focus()
  }
  form.onsubmit = async e => {
    e.preventDefault()
    if (state === 'sending' || state === 'sent' || !form.reportValidity()) return
    const fields = new FormData(form)
    if (fields.get('_gotcha')) return
    for (const field of ['name','email','message']){
      if (!fields.get(field)?.trim()) {
        state = 'invalid'
        renderContact()
        form.elements.namedItem(field).focus()
        return
      }
    }
    if (!direct) { prepareDraft(fields); return }
    clearDraft()
    state = 'sending'
    renderContact()
    const controls = all('#contact-form input, #contact-form textarea, #contact-form select')
    controls.forEach(c => { c.disabled = true })
    let failure = 'failed'
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), 15000)
    try {
      const reply = await fetch('https://formspree.io/f/' + id, {
        method:'POST', body:fields, headers:{Accept:'application/json'}, signal:controller.signal,
        credentials:'omit', referrerPolicy:'strict-origin', redirect:'error'
      })
      if (reply.status === 429) failure = 'limited'
      else if (reply.status >= 400 && reply.status < 500) failure = 'rejected'
      if (!reply.ok || reply.status === 204) throw new Error('Unconfirmed')
      const data = await reply.json()
      if (data.ok !== true || data.errors?.length) throw new Error('Unconfirmed')
      state = 'sent'
      form.reset()
    } catch {
      state = failure
      prepareDraft(fields, false)
    } finally {
      clearTimeout(timeout)
      controls.forEach(c => { c.disabled = false })
      renderContact()
      status.focus?.({preventScroll:false})
    }
  }
  $('#copy-email').onclick = async () => {
    let ok = false
    try { await navigator.clipboard.writeText(email); ok = true } catch {
      const t = document.createElement('textarea')
      t.value = email
      t.readOnly = true
      t.style.position = 'fixed'
      t.style.top = '0'
      t.style.opacity = '0'
      document.body.append(t)
      t.select()
      try { ok = document.execCommand('copy') } catch {}
      t.remove()
      $('#copy-email').focus({preventScroll: true})
    }
    $('#copy-status').textContent = ok ? tr('Copied!','¡Copiado!') : tr('Select the address to copy it.','Seleccioná la dirección para copiarla.')
  }
})()
