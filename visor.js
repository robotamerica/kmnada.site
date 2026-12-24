const $ = s => document.querySelector(s)
const hoja = $('#hoja'), z = $('#z'), visor = $('#visor'), grande = $('#grande'), lienzo = $('#lienzo')
const fotos = [...hoja.querySelectorAll('.f')], fichas = [...hoja.querySelectorAll('.ficha')]
const quieto = matchMedia('(prefers-reduced-motion:reduce)')
let actual = -1, reloj = 0, turno = 0

const guardar = (k, v) => { try { localStorage[k] = v } catch {} }
const leer = k => { try { return localStorage[k] } catch {} }

for (const img of hoja.querySelectorAll('img')) {
  const lista = () => img.classList.add('lista')
  img.complete && img.naturalWidth ? lista() : img.addEventListener('load', lista, { once: true })
}

const barra = $('#barra'), aspectos = fotos.reduce((s, f) => s + parseFloat(f.style.getPropertyValue('--a')), fichas.length)
const muro = () => {
  const W = document.documentElement.clientWidth, H = innerHeight - barra.offsetHeight
  let h = Math.sqrt(W * H / aspectos)
  for (let k = 0; k < 40; k++) {
    let x = 0, alto = 0
    for (const el of hoja.children) {
      const w = h * (el.classList.contains('f') ? parseFloat(el.style.getPropertyValue('--a')) : 1)
      if (x + w > W) { alto += h * W / x; x = 0 }
      x += w
    }
    alto += h
    if (alto <= H) break
    h *= .98
  }
  hoja.style.setProperty('--muro', Math.max(26, Math.floor(h)) + 'px')
}
muro()
addEventListener('resize', muro)

const centro = () => {
  const y = innerHeight / 2, x = innerWidth / 2
  let mejor, d = Infinity
  for (const f of fotos) {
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

const luz = $('#luz'), raiz = document.documentElement
const ponerLuz = n => {
  raiz.dataset.luz = n ? 'noche' : 'dia'
  luz.setAttribute('aria-pressed', n)
  document.querySelector('meta[name=theme-color]').content = n ? '#12213f' : '#ffae42'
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
  if (!arriba && hoja.dataset.z > 1) for (const f of fichas) if (f.getBoundingClientRect().top < innerHeight * .5) c = f
  donde.textContent = c ? c.querySelector('.num').textContent : `${fotos.length} fotos`
  if (c) donde.append(Object.assign(document.createElement('i'), { textContent: ` ${c.querySelector('.nom').textContent}` }))
}
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', e => { if (!leer('luz')) ponerLuz(e.matches) })
addEventListener('scroll', () => { if (!pendiente) { pendiente = true; requestAnimationFrame(ubicar) } }, { passive: true })
ubicar()

const medir = (w, h) => {
  const caja = $('.marco'), p = parseFloat(getComputedStyle(caja).paddingLeft) * 2
  const e = Math.min((caja.clientWidth - p) / w, (caja.clientHeight - p) / h, 1), ancho = Math.round(w * e) + 'px', alto = Math.round(h * e) + 'px'
  for (const el of [grande, lienzo]) { el.style.width = ancho; el.style.height = alto }
  caja.style.setProperty('--fw', ancho)
  caja.style.setProperty('--fh', alto)
}
const revelar = async (chica, w, h, mio) => {
  medir(w, h)
  if (quieto.matches || !chica.naturalWidth) return
  const c = lienzo.getContext('2d')
  lienzo.hidden = false
  grande.style.visibility = 'hidden'
  for (const n of [8, 14, 26, 50, 110]) {
    lienzo.width = n
    lienzo.height = Math.max(1, Math.round(n * h / w))
    c.drawImage(chica, 0, 0, lienzo.width, lienzo.height)
    await new Promise(r => setTimeout(r, 55))
    if (mio !== turno) return
  }
}
const mostrar = async i => {
  actual = (i + fotos.length) % fotos.length
  const mio = ++turno, f = fotos[actual], chica = f.querySelector('img'), d = f.dataset
  chica.loading = 'eager'
  $('#num').textContent = d.n
  $('#tit').textContent = d.t ?? hoja.querySelector(`.ficha[data-c="${d.c}"] .nom`).textContent
  $('#cam').textContent = d.x ?? ''
  $('#fecha').textContent = d.f ?? ''
  if (!visor.open) visor.showModal()
  history.replaceState(null, '', `#/${d.c}/${d.i}`)
  grande.alt = chica.alt
  grande.src = f.href
  const lista = grande.decode().catch(() => {})
  await revelar(chica, +chica.getAttribute('width'), +chica.getAttribute('height'), mio)
  await lista
  if (mio !== turno) return
  grande.style.visibility = ''
  lienzo.hidden = true
  for (const n of [1, -1]) new Image().src = fotos[(actual + n + fotos.length) % fotos.length].href
}
const parar = () => { clearInterval(reloj); reloj = 0; $('#pase').setAttribute('aria-pressed', false) }
const pasar = () => {
  if (reloj) return parar()
  reloj = setInterval(() => mostrar(actual + 1), 4000)
  $('#pase').setAttribute('aria-pressed', true)
}
const mover = n => { if (reloj) parar(); mostrar(actual + n) }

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
  turno++
  const f = fotos[actual]
  history.replaceState(null, '', location.pathname + location.search)
  f.scrollIntoView({ block: 'center' })
  f.focus({ preventScroll: true })
})
addEventListener('resize', () => {
  if (!visor.open) return
  const c = fotos[actual].querySelector('img')
  medir(+c.getAttribute('width'), +c.getAttribute('height'))
})
addEventListener('keydown', e => {
  if (e.metaKey || e.ctrlKey || e.altKey) return
  if (visor.open) {
    if (e.key === 'ArrowRight' || e.key === 'l') mover(1)
    else if (e.key === 'ArrowLeft' || e.key === 'h') mover(-1)
    else if (e.key === ' ' && e.target.tagName !== 'BUTTON') pasar()
    else return
    e.preventDefault()
  } else if (e.target !== z) {
    if (e.key === '+' || e.key === '=') zoom(+z.value + 1)
    else if (e.key === '-') zoom(+z.value - 1)
  }
})
let x0 = null
$('.marco').addEventListener('pointerdown', e => { x0 = e.isPrimary && e.pointerType !== 'mouse' ? e.clientX : null })
$('.marco').addEventListener('pointerup', e => {
  if (x0 === null) return
  const d = e.clientX - x0
  x0 = null
  if (Math.abs(d) > 45) mover(d < 0 ? 1 : -1)
})
const abrirDesdeUrl = () => {
  const m = location.hash.match(/^#\/([^/]+)\/(.+)$/)
  const i = m ? fotos.findIndex(f => f.dataset.c === m[1] && f.dataset.i === m[2]) : -1
  if (i >= 0) mostrar(i)
}
addEventListener('hashchange', abrirDesdeUrl)
abrirDesdeUrl()
