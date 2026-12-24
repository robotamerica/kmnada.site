const $ = s => document.querySelector(s)
const hoja = $('#hoja'), z = $('#z'), visor = $('#visor'), mesa = $('#mesa'), cinta = $('#cinta')
const fotos = [...hoja.querySelectorAll('.f')], fichas = [...hoja.querySelectorAll('h2')], raiz = document.documentElement
const suyo = el => el.dataset.r === raiz.dataset.rollo
const quieto = matchMedia('(prefers-reduced-motion:reduce)')
let actual = -1, reloj = 0, destino = null

const guardar = (k, v) => { try { localStorage[k] = v } catch {} }
const leer = k => { try { return localStorage[k] } catch {} }

for (const img of hoja.querySelectorAll('img')) {
  const lista = () => img.classList.add('lista')
  img.complete && img.naturalWidth ? lista() : img.addEventListener('load', lista, { once: true })
}

const barra = $('#barra')
const caber = extra => {
  const W = document.documentElement.clientWidth, H = innerHeight - barra.offsetHeight
  const suyos = [...hoja.children].filter(el => suyo(el) && !el.matches('.sola'))
  let h = Math.sqrt(W * H / suyos.reduce((s, el) => s + (parseFloat(el.style.getPropertyValue('--a')) || 1), 0))
  for (let k = 0; k < 60; k++) {
    let x = 0, alto = 0
    for (const el of suyos) {
      const w = h * (el.classList.contains('f') ? parseFloat(el.style.getPropertyValue('--a')) : 1)
      if (x + w > W) { alto += h * W / x + extra; x = 0 }
      x += w
    }
    if (alto + h + extra <= H) break
    h *= .98
  }
  return Math.max(26, Math.floor(h)) + 'px'
}
const muro = () => {
  hoja.style.setProperty('--muro', caber(0))
  hoja.style.setProperty('--tira', caber(30))
}
muro()
addEventListener('resize', muro)

const centro = () => {
  const y = innerHeight / 2, x = innerWidth / 2
  let mejor, d = Infinity
  for (const f of fotos.filter(suyo)) {
    const r = f.getBoundingClientRect(), n = Math.abs(r.top + r.height / 2 - y) * 3 + Math.abs(r.left + r.width / 2 - x)
    if (n < d) { d = n; mejor = f }
  }
  return mejor
}
const zoom = (n, ancla) => {
  n = Math.max(0, Math.min(5, n))
  const dentro = hoja.getBoundingClientRect().top < innerHeight * .35
  if (ancla === undefined && dentro) ancla = centro()
  hoja.dataset.z = n
  z.value = n
  guardar('zoom', n)
  requestAnimationFrame(() => ubicar())
  if (ancla && n < 2 && hoja.offsetHeight < innerHeight * 1.2) hoja.scrollIntoView()
  else if (ancla) ancla.scrollIntoView({ block: 'center' })
}
z.addEventListener('input', () => zoom(+z.value))
$('#menos').onclick = () => zoom(+z.value - 1)
$('#mas').onclick = () => zoom(+z.value + 1)
if (leer('zoom')) zoom(+leer('zoom'), null)

const luz = $('#luz')
const tono = () => { $('meta[name=theme-color]').content = getComputedStyle(raiz).getPropertyValue('--caja') }
const ponerLuz = n => {
  raiz.dataset.luz = n ? 'noche' : 'dia'
  luz.setAttribute('aria-pressed', n)
  tono()
}
ponerLuz(raiz.dataset.luz === 'noche')
luz.onclick = () => { const n = raiz.dataset.luz !== 'noche'; ponerLuz(n); guardar('luz', n ? 'noche' : 'dia') }

const donde = $('#donde')
let pendiente = false
const ubicar = () => {
  pendiente = false
  let c
  const arriba = hoja.getBoundingClientRect().top > barra.offsetHeight + 40
  document.body.classList.toggle('arriba', arriba)
  if (!arriba && hoja.dataset.z > 1) for (const f of fichas.filter(suyo)) if (f.getBoundingClientRect().top < innerHeight * .5) c = f
  donde.textContent = c ? c.querySelector('.num').textContent : `${fotos.filter(suyo).length} fotos`
  if (c) donde.append(Object.assign(document.createElement('i'), { textContent: ` ${c.querySelector('.nom').textContent}` }))
}
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', e => { if (!leer('luz')) ponerLuz(e.matches) })
addEventListener('scroll', () => { if (!pendiente) { pendiente = true; requestAnimationFrame(ubicar) } }, { passive: true })
ubicar()

const cajas = $('#cajas'), cuantos = cajas.children.length
const albumes = Object.fromEntries(fichas.map(f => [f.dataset.c, f.dataset.r]))
const direccion = () => location.pathname + location.search + (raiz.dataset.rollo === '1' ? '' : '#' + fichas.find(suyo).dataset.c)
let meta = null
const ponerRollo = r => {
  if (raiz.dataset.rollo === r) return
  const lejos = hoja.getBoundingClientRect().top < 0, lado = r > raiz.dataset.rollo ? 60 : -60
  raiz.dataset.rollo = r
  muro()
  tono()
  if (lejos) hoja.scrollIntoView()
  if (!visor.open) history.replaceState(null, '', direccion())
  if (!quieto.matches && !visor.open) for (const el of [hoja, $('.pie')]) el.animate([{ transform: `translateX(${lado}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 280, easing: 'ease-out' })
  ubicar()
}
const alinear = suave => cajas.scrollTo({ left: (raiz.dataset.rollo - 1) * cajas.clientWidth, behavior: suave ? 'smooth' : 'instant' })
const pasarRollo = n => girar(String((raiz.dataset.rollo - 1 + n + cuantos) % cuantos + 1))
const girar = r => {
  const visible = cajas.getBoundingClientRect().bottom > 0
  meta = r
  ponerRollo(r)
  alinear(visible && !visor.open && !quieto.matches)
}
cajas.addEventListener('scroll', () => {
  const r = String(Math.round(cajas.scrollLeft / cajas.clientWidth) + 1)
  if (meta) { if (r === meta) meta = null; return }
  ponerRollo(r)
}, { passive: true })
cajas.addEventListener('touchstart', () => { meta = null }, { passive: true })
cajas.addEventListener('wheel', () => { meta = null }, { passive: true })
addEventListener('resize', () => alinear())
for (const b of document.querySelectorAll('.giro')) b.onclick = () => girar(b.dataset.a)
$('#izq').onclick = () => pasarRollo(-1)
$('#der').onclick = () => pasarRollo(1)
alinear()
let dedo = null
for (const el of [hoja, $('.pie')]) {
  el.addEventListener('touchstart', e => { dedo = e.touches.length === 1 && (visualViewport?.scale ?? 1) < 1.05 ? [e.touches[0].clientX, e.touches[0].clientY] : null }, { passive: true })
  el.addEventListener('touchcancel', () => { dedo = null })
  el.addEventListener('touchend', e => {
    if (!dedo) return
    const x = e.changedTouches[0].clientX - dedo[0], y = e.changedTouches[0].clientY - dedo[1]
    dedo = null
    if (Math.abs(x) > 60 && Math.abs(x) > Math.abs(y) * 2) pasarRollo(x < 0 ? 1 : -1)
  })
}

const inicio = i => fotos.findIndex(f => f.dataset.r === fotos[i].dataset.r)
const largo = i => fotos.filter(f => f.dataset.r === fotos[i].dataset.r).length
const tomas = fotos.map((f, i) => {
  const d = f.dataset, n = i - inicio(i) + 1, chica = f.querySelector('img'), el = document.createElement('figure'), img = new Image()
  el.className = 'toma'
  el.style.setProperty('--a', f.style.getPropertyValue('--a'))
  el.dataset.p = `KM.NADA  ${d.p}`
  el.dataset.n = `${n}     \u25b8 ${n}A`
  img.alt = chica.alt
  img.loading = 'lazy'
  img.decoding = 'async'
  img.draggable = false
  el.append(img)
  if (d.f) el.append(Object.assign(document.createElement('p'), { textContent: d.f }))
  el.onclick = () => { if (i !== actual) mover(i - actual) }
  return el
})
const razones = tomas.map(t => parseFloat(t.style.getPropertyValue('--a')))
const vertical = () => mesa.dataset.eje === 'y'
const medir = () => {
  const W = mesa.clientWidth, H = mesa.clientHeight, y = W < H * 1.05
  const a = inicio(actual), suyas = razones.slice(a, a + largo(actual))
  const banda = Math.round(Math.max(26, Math.min(62, Math.min(W, H) * .078)))
  const lado = y ? Math.min(W - banda * 2, H * .94 * Math.min(...suyas)) : Math.min(H - banda * 2 - 12, W * .95 / Math.max(...suyas))
  mesa.dataset.eje = y ? 'y' : 'x'
  for (const [k, v] of [['--banda', banda], ['--paso', Math.round(banda * .72)], ['--lado-foto', Math.floor(lado)], ['--orilla', Math.round((y ? H : W) / 2)]]) mesa.style.setProperty(k, v + 'px')
}
const centrar = (i, suave) => {
  const t = tomas[i], y = vertical()
  const p = y ? t.offsetTop + t.offsetHeight / 2 - mesa.clientHeight / 2 : t.offsetLeft + t.offsetWidth / 2 - mesa.clientWidth / 2
  if (Math.abs((y ? mesa.scrollTop : mesa.scrollLeft) - p) < 2) return
  destino = suave ? i : null
  mesa.scrollTo({ [y ? 'top' : 'left']: p, behavior: suave ? 'smooth' : 'instant' })
}
const enfocar = i => {
  const t = tomas[i], img = t.firstChild
  if (img.dataset.g) return
  img.dataset.g = 1
  const g = new Image()
  g.src = fotos[i].href
  g.decode().then(() => { img.src = g.src }).catch(() => { delete img.dataset.g })
}
const poner = i => {
  actual = i
  const d = fotos[i].dataset
  $('#num').textContent = d.n
  $('#tit').textContent = d.t ?? hoja.querySelector(`h2[data-c="${d.c}"] .nom`).textContent
  $('#cam').textContent = d.x ?? ''
  history.replaceState(null, '', `#/${d.c}/${d.i}`)
  tomas.forEach((t, k) => { t.classList.toggle('si', k === i); t.setAttribute('aria-hidden', k !== i) })
  for (const n of [0, 1, -1]) if (tomas[i + n]?.isConnected) enfocar(i + n)
}
const mostrar = i => {
  const r = fotos[i]?.dataset.r, abierto = visor.open && r === cinta.dataset.r, lejos = Math.abs(i - actual) > 3
  if (!abierto) {
    actual = i
    if (r !== raiz.dataset.rollo) girar(r)
    if (cinta.dataset.r !== r) {
      const n = inicio(i)
      tomas.forEach((t, k) => { t.firstChild.src ||= fotos[k].querySelector('img').src })
      cinta.dataset.r = r
      cinta.replaceChildren(...tomas.slice(n, n + largo(i)))
    }
    if (!visor.open) visor.showModal()
    medir()
  }
  poner(i)
  centrar(i, abierto && !lejos && !quieto.matches)
}
let mirando = false
mesa.addEventListener('scroll', () => {
  if (mirando) return
  mirando = true
  requestAnimationFrame(() => {
    mirando = false
    if (!visor.open) return
    const y = vertical(), c = y ? mesa.scrollTop + mesa.clientHeight / 2 : mesa.scrollLeft + mesa.clientWidth / 2
    let mejor = actual, d = Infinity
    tomas.forEach((t, k) => {
      if (!t.isConnected) return
      const n = Math.abs((y ? t.offsetTop + t.offsetHeight / 2 : t.offsetLeft + t.offsetWidth / 2) - c)
      if (n < d) { d = n; mejor = k }
    })
    if (destino !== null) { if (mejor === destino) destino = null; return }
    if (mejor !== actual) poner(mejor)
  })
}, { passive: true })
mesa.addEventListener('touchstart', () => { destino = null; if (reloj) parar() }, { passive: true })
let rueda = 0
mesa.addEventListener('wheel', e => {
  if (e.ctrlKey) return
  if (vertical() || Math.abs(e.deltaX) > Math.abs(e.deltaY)) { destino = null; return }
  e.preventDefault()
  if (Math.abs(e.deltaY) < 8 || e.timeStamp - rueda < 420) return
  rueda = e.timeStamp
  mover(Math.sign(e.deltaY))
}, { passive: false })
const vecina = n => {
  const a = inicio(actual), l = largo(actual)
  return a + (actual - a + n + l) % l
}
const parar = () => { clearInterval(reloj); reloj = 0; $('#pase').setAttribute('aria-pressed', false) }
const pasar = () => {
  if (reloj) return parar()
  reloj = setInterval(() => mostrar(vecina(1)), 4000)
  $('#pase').setAttribute('aria-pressed', true)
}
const mover = n => { if (reloj) parar(); mostrar(vecina(n)) }

hoja.addEventListener('click', e => {
  const f = e.target.closest('.f')
  if (!f || e.metaKey || e.ctrlKey || e.shiftKey) return
  e.preventDefault()
  mostrar(fotos.indexOf(f))
})
$('#ant').onclick = () => mover(-1)
$('#sig').onclick = () => mover(1)
$('#pase').onclick = pasar
$('#cerrar').onclick = () => visor.close()
visor.addEventListener('close', () => {
  parar()
  const f = fotos[actual]
  history.replaceState(null, '', direccion())
  f.scrollIntoView({ block: 'center' })
  f.focus({ preventScroll: true })
})
addEventListener('resize', () => { if (visor.open) { medir(); centrar(actual) } })
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return
  if (visor.open) {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown' || e.key === 'l') mover(1)
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp' || e.key === 'h') mover(-1)
    else if (e.key === ' ' && e.target.tagName !== 'BUTTON') pasar()
    else return
    e.preventDefault()
  } else if (e.target !== z) {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); pasarRollo(e.key === 'ArrowRight' ? 1 : -1) }
    if (e.key === '+' || e.key === '=') zoom(+z.value + 1)
    else if (e.key === '-') zoom(+z.value - 1)
  }
})
const abrirDesdeUrl = () => {
  const m = location.hash.match(/^#\/([^/]+)\/(.+)$/)
  const i = m ? fotos.findIndex(f => f.dataset.c === m[1] && f.dataset.i === m[2]) : -1
  if (i >= 0) mostrar(i)
  else if (albumes[location.hash.slice(1)] && albumes[location.hash.slice(1)] !== raiz.dataset.rollo) girar(albumes[location.hash.slice(1)])
}
addEventListener('hashchange', abrirDesdeUrl)
abrirDesdeUrl()

const contacto = $('[data-correo]')
if (contacto) contacto.addEventListener('click', () => {
  if (!contacto.dataset.correo) return
  const correo = atob(contacto.dataset.correo)
  contacto.dataset.correo = ''
  contacto.href = `mailto:${correo}`
  contacto.textContent = correo
})
