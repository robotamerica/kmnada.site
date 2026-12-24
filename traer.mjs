import { readFile, writeFile, mkdir, readdir, rm } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'

const todas = process.argv.includes('--todas')
const origen = process.argv.slice(2).find(a => a.startsWith('http')) ?? 'https://kmnada.site'
const huella = async f => {
  const { data } = await sharp(f).rotate().resize(24, 24, { fit: 'fill' }).removeAlpha().toColourspace('srgb').raw().toBuffer({ resolveWithObject: true })
  return data
}
const distancia = (a, b) => a.reduce((s, v, k) => s + Math.abs(v - b[k]), 0) / a.length
let faltan = 0
const carpetas = JSON.parse(await readFile('sitio.json', 'utf8')).rollos.flatMap(r => r.carpetas)

for (const { dir } of carpetas) {
  const r = await fetch(`${origen}/${dir}`)
  if (!r.ok) { console.log(`${dir}: ${r.status}`); process.exitCode = 1; continue }
  const html = (await r.text()).replace(/&amp;/g, '&').replace(/\\\//g, '/')
  const fotos = new Map()
  for (const [, url, base, ancho] of html.matchAll(/((https:\/\/cdn\.myportfolio\.com\/[^"'\s,)]+?)_rw_(\d+)\.(?:jpe?g|png|webp)\?h=[a-f0-9]+)/gi)) {
    if (+ancho > (fotos.get(base)?.ancho ?? 0)) fotos.set(base, { url, ancho: +ancho })
  }
  if (!fotos.size) { console.log(`${dir}: no encontré fotos, no cambio nada`); continue }
  const bajadas = []
  for (const { url } of fotos.values()) {
    const f = await fetch(url)
    if (!f.ok) throw new Error(`${f.status} ${url}`)
    bajadas.push([Buffer.from(await f.arrayBuffer()), path.extname(new URL(url).pathname)])
  }
  const destino = path.join('fotos', dir)
  await mkdir(destino, { recursive: true })
  if (!todas) {
    const huellas = await Promise.all(bajadas.map(([datos]) => huella(datos)))
    let n = 0
    for (const viejo of (await readdir(destino)).filter(f => /\.(jpe?g|png|webp)$/i.test(f)).sort()) {
      const ruta = path.join(destino, viejo), h = await huella(ruta), m = await sharp(ruta).metadata()
      const [mejor, segundo] = huellas.map((x, k) => ({ k, d: distancia(h, x) })).sort((a, b) => a.d - b.d)
      if (mejor.d > 12 || (segundo && mejor.d > segundo.d * .6)) { faltan++; console.log(`  ${ruta}: no la encontré, se queda igual`); continue }
      const [datos, ext] = bajadas[mejor.k], g = await sharp(datos).metadata()
      if (g.width * g.height <= m.width * m.height) { console.log(`  ${ruta}: ya es la más grande`); continue }
      await rm(ruta)
      await writeFile(path.join(destino, path.parse(viejo).name + ext), datos)
      console.log(`  ${ruta}: ${m.width}×${m.height} → ${g.width}×${g.height}`)
      n++
    }
    console.log(`${dir}: ${n} fotos cambiadas a tamaño completo`)
    continue
  }
  for (const viejo of await readdir(destino)) await rm(path.join(destino, viejo))
  for (const [i, [datos, ext]] of bajadas.entries()) await writeFile(path.join(destino, String(i + 1).padStart(2, '0') + ext), datos)
  console.log(`${dir}: ${bajadas.length} fotos`)
}
if (faltan) console.log(`\n${faltan} fotos sin pareja en Adobe`)
