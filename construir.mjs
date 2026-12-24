import { readFile, writeFile, readdir, mkdir, rm, cp, stat } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import exif from 'exif-reader'

const conf = JSON.parse(await readFile('sitio.json', 'utf8'))
const soloRevisar = process.argv.includes('--revisar')
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const quitar = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'").replace(/&amp;/g, '&')
const slug = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\.[^.]+$/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

const xmpTexto = (xmp, campo) => {
  const bloque = xmp?.match(new RegExp(`<dc:${campo}>([\\s\\S]*?)</dc:${campo}>`))?.[1]
  return bloque ? quitar(bloque.match(/<rdf:li[^>]*>([\s\S]*?)<\/rdf:li>/)?.[1] ?? '').trim() : ''
}

const datos = meta => {
  let e = {}
  try { if (meta.exif) e = exif(meta.exif) } catch {}
  const f = e.Photo ?? {}, i = e.Image ?? {}
  const xmp = meta.xmp?.toString('utf8')
  const t = f.ExposureTime
  const camara = [i.Model?.replace(/^NIKON\s+/i, 'Nikon ').trim(), f.FocalLength && `${Math.round(f.FocalLength)}mm`, f.FNumber && `f/${f.FNumber}`, t && (t < 1 ? `1/${Math.round(1 / t)}` : `${t}s`), f.ISOSpeedRatings && `ISO ${[].concat(f.ISOSpeedRatings)[0]}`].filter(Boolean).join('  ')
  const fecha = f.DateTimeOriginal instanceof Date && !isNaN(f.DateTimeOriginal) ? f.DateTimeOriginal.toISOString().slice(2, 10).split('-').map((n, j) => (j ? String(+n).padStart(2) : `'${n}`)).join(' ') : ''
  const gps = Boolean(e.GPSInfo?.GPSLatitude) || /exif:GPSLatitude/.test(xmp ?? '')
  return { titulo: xmpTexto(xmp, 'title'), texto: xmpTexto(xmp, 'description'), camara, fecha, gps }
}

const conocidas = new Set(conf.rollos.flatMap(r => r.carpetas.map(c => c.dir)))
for (const d of (await readdir('fotos', { withFileTypes: true })).filter(d => d.isDirectory() && !conocidas.has(d.name)))
  conf.rollos[0].carpetas.push({ dir: d.name, nombre: d.name.replace(/[-_]+/g, ' ') })

const hayFotos = async dir => existsSync(path.join('fotos', dir)) && (await readdir(path.join('fotos', dir))).some(f => /\.(jpe?g|png|tiff?|webp|avif)$/i.test(f))
const llenos = []
for (const r of conf.rollos) for (const c of r.carpetas) if (!llenos.includes(r) && await hayFotos(c.dir)) llenos.push(r)
conf.rollos = llenos

const carpetas = [], conGps = []
for (const [r, k, c] of conf.rollos.flatMap((r, j) => r.carpetas.map((c, k) => [j, k, c]))) {
  const dir = path.join('fotos', c.dir)
  if (!existsSync(dir)) continue
  const archivos = (await readdir(dir)).filter(f => /\.(jpe?g|png|tiff?|webp|avif)$/i.test(f)).sort((a, b) => a.localeCompare(b, 'es', { numeric: true }))
  if (!archivos.length) continue
  const num = conf.rollos[r].primera + k, fotos = [], vistos = new Set()
  for (const [j, archivo] of archivos.entries()) {
    const origen = path.join(dir, archivo), meta = await sharp(origen).metadata(), d = datos(meta)
    if (d.gps) conGps.push(origen)
    let id = slug(archivo) || String(j + 1)
    while (vistos.has(id)) id += '-b'
    vistos.add(id)
    const giro = (meta.orientation ?? 1) > 4
    fotos.push({ ...d, origen, id, cuadro: `${num}-${String(j + 1).padStart(4, '0')}`, w: giro ? meta.height : meta.width, h: giro ? meta.width : meta.height })
  }
  carpetas.push({ ...c, id: slug(c.dir), num, r, fotos })
}

if (conGps.length) {
  console.log(`\nEstas fotos llevan la ubicación GPS:\n  ${conGps.join('\n  ')}\n\nEn Lightroom, exporta de nuevo con "Remove Location Info" marcado.\n`)
  if (soloRevisar) process.exit(1)
}
if (soloRevisar) { console.log('Sin ubicaciones GPS. Todo bien.'); process.exit(0) }

const S = 'sitio'
await mkdir('.cache', { recursive: true })
await rm(S, { recursive: true, force: true })
await mkdir(S, { recursive: true })

const hacer = async (f, carpeta, tipo, lado, calidad) => {
  const s = await stat(f.origen), nombre = `${tipo}-${carpeta}-${f.id}-${s.size}-${lado}.webp`, guardado = path.join('.cache', nombre)
  if (!existsSync(guardado)) await sharp(f.origen).rotate().resize(lado, lado, { fit: 'inside', withoutEnlargement: true }).webp({ quality: calidad }).toFile(guardado)
  const destino = path.join(S, tipo, carpeta, `${f.id}.webp`)
  await mkdir(path.dirname(destino), { recursive: true })
  await cp(guardado, destino)
}
const pixeles = async f => {
  const b = await sharp(f.origen).rotate().resize(9, 9, { fit: 'inside', kernel: 'cubic' }).modulate({ saturation: 1.15 }).png({ compressionLevel: 9 }).toBuffer()
  return `data:image/png;base64,${b.toString('base64')}`
}

let hoja = '', total = 0
for (const c of carpetas) {
  const sola = conf.rollos[c.r].carpetas.length === 1
  hoja += `<h2 class="${sola ? 'sola' : `ficha" id="${c.id}`}" data-r="${c.r + 1}" data-c="${c.id}"><span class="num">${c.num}</span><span class="nom">${esc(c.nombre)}</span><span class="cta">${c.fotos.length} fotos</span></h2>\n`
  for (const f of c.fotos) {
    await Promise.all([hacer(f, c.id, 'm', 900, 76), hacer(f, c.id, 'g', 2400, 82)])
    total++
    const alt = f.texto || f.titulo || `${c.nombre}, foto ${f.cuadro.slice(-4).replace(/^0+/, '')}`
    const extra = [['t', f.titulo || f.texto], ['x', f.camara], ['f', f.fecha]].filter(([, v]) => v).map(([n, v]) => ` data-${n}="${esc(v)}"`).join('')
    hoja += `<a class="f" href="g/${c.id}/${f.id}.webp" data-r="${c.r + 1}" data-c="${c.id}" data-i="${f.id}" data-n="${f.cuadro}" data-p="${esc(conf.rollos[c.r].pelicula ?? '400')}"${extra} style="--a:${(f.w / f.h).toFixed(4)};background-image:url(${await pixeles(f)})"><img src="m/${c.id}/${f.id}.webp" width="${f.w}" height="${f.h}" alt="${esc(alt)}" loading="lazy" decoding="async"></a>\n`
  }
}

const portada = carpetas[0].fotos[0]
await sharp(portada.origen).rotate().resize(1200, 630, { fit: 'cover' }).jpeg({ quality: 82 }).toFile(path.join(S, 'tarjeta.jpg'))
const v = Date.now().toString(36)
const barras = texto => {
  const T = '212222222122222221121223121322131222122213122312132212221213221312231212112232122132122231113222123122123221223211221132221231213212223112312131311222321122321221312212322112322211212123212321232121111323131123131321112313132113132311211313231113231311112133112331132131113123113321133121313121211331231131213113213311213131311123311321331121312113312311332111314111221411431111111224111422121124121421141122141221112214112412122114122411142112142211241211221114413111241112134111111242121142121241114212124112124211411212421112421211212141214121412121111143111341131141114113114311411113411311113141114131311141411131211412211214211232'
  const v = [104, ...[...texto].map(c => c.charCodeAt(0) - 32)]
  v.push(v.reduce((s, n, k) => s + n * (k || 1), 0) % 103)
  let x = 0, d = ''
  for (const [k, n] of [...v.map(n => T.slice(n * 6, n * 6 + 6)), '2331112'].join('').split('').entries()) { if (k % 2 === 0) d += `M${x} 0h${n}v40h-${n}z`; x += +n }
  return `<svg class="barras" viewBox="-10 0 ${x + 20} 40" preserveAspectRatio="none" aria-hidden="true"><path d="${d}"/></svg>`
}
const D = conf.dorso, sitioCorto = conf.url.replace(/^https?:\/\//, '')
const cuenta = r => carpetas.filter(c => c.r === r).reduce((n, c) => n + c.fotos.length, 0)
const corto = r => r ? conf.rollos[r].titulo : conf.rollos[r].nombre
const caja = (r, k) => {
  const t = k ? 'h2' : 'h1', suyas = carpetas.filter(c => c.r === k)
  const lista = suyas.length > 1 ? `<nav aria-label="carpetas">${suyas.map(c => `<a href="#${c.id}"><span>${c.num}</span> ${esc(c.nombre)}</a>`).join('')}</nav>` : `<p class="dato"><span>${esc(r.nombre)}</span><b>${cuenta(k)}</b> fotos</p>`
  const antes = k ? `<button type="button" class="giro" data-a="${k}"><span aria-hidden="true">&lsaquo;</span> ${esc(corto(k - 1))}</button>` : ''
  const luego = conf.rollos[k + 1] ? `<button type="button" class="giro" data-a="${k + 2}">${esc(corto(k + 1))} <span aria-hidden="true">&rsaquo;</span></button>` : ''
  return `<section class="portada c${k + 1}" aria-label="${esc(corto(k))}">\n<${t} class="titulo" style="--l:${Math.max(7, r.titulo.length)}">${esc(r.titulo)}</${t}>\n${lista}\n<p class="giros">${antes}${luego}</p>\n</section>`
}
let html = await readFile('plantilla.html', 'utf8')
const pon = {
  titulo: esc(conf.titulo), descripcion: esc(conf.descripcion), url: conf.url, v, hoja, total,
  cajas: conf.rollos.map(caja).join('\n'), mapa: JSON.stringify(Object.fromEntries(carpetas.map(c => [c.id, c.r + 1]))),
  es: conf.acerca.es.map(p => `<p>${esc(p)}</p>`).join(''), en: conf.acerca.en.map(p => `<p>${esc(p)}</p>`).join(''),
  guia: esc(D.guia), tipo: esc(D.tipo), caduca: esc(D.caduca), barras: barras(sitioCorto), corto: esc(sitioCorto),
  cuantas: conf.rollos.map((_, r) => `<b data-r="${r + 1}">${cuenta(r)}</b>`).join(''),
  lote: conf.rollos.map((_, r) => { const n = carpetas.filter(c => c.r === r).map(c => c.num); return `<span data-r="${r + 1}">${[...new Set([n[0], n.at(-1)])].join('-')}</span>` }).join(''),
  estilos: D.estilos.map(([i, n, f]) => `<tr><td><svg aria-hidden="true"><use href="#i-${i}"/></svg></td><th scope="row">${esc(n)}</th><td>${esc(f)}</td></tr>`).join(''),
  avisos: D.avisos.map(a => `<li>${esc(a)}</li>`).join(''),
  enlaces: conf.enlaces.map(e => `<a href="${e.url}"${e.correo ? ` data-correo="${esc(e.correo)}"` : ''}>${esc(e.nombre)}</a>`).join('')
}
html = html.replace(/\{\{(\w+)\}\}/g, (_, k) => pon[k] ?? '')
await writeFile(path.join(S, 'index.html'), html)
for (const a of ['estilo.css', 'visor.js', 'icono.svg', 'CNAME']) if (existsSync(a)) await cp(a, path.join(S, a))
for (const d of ['fuentes', 'img']) await cp(d, path.join(S, d), { recursive: true })
await writeFile(path.join(S, '.nojekyll'), '')
console.log(`${total} fotos en ${carpetas.length} carpetas → ${S}/`)
