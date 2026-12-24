import { readFile, writeFile, mkdir, readdir, rm } from 'node:fs/promises'
import path from 'node:path'

const origen = process.argv[2] ?? 'https://kmnada.site'
const { carpetas } = JSON.parse(await readFile('sitio.json', 'utf8'))

for (const { dir } of carpetas) {
  const r = await fetch(`${origen}/${dir}`)
  if (!r.ok) { console.log(`${dir}: ${r.status}`); continue }
  const html = (await r.text()).replace(/&amp;/g, '&').replace(/\\\//g, '/')
  const fotos = new Map()
  for (const [url, base, ancho] of html.matchAll(/((https:\/\/cdn\.myportfolio\.com\/[^"'\s,)]+?)_rw_(\d+)\.(?:jpe?g|png|webp)\?h=[a-f0-9]+)/gi)) {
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
  for (const viejo of await readdir(destino)) await rm(path.join(destino, viejo))
  for (const [i, [datos, ext]] of bajadas.entries()) await writeFile(path.join(destino, String(i + 1).padStart(2, '0') + ext), datos)
  console.log(`${dir}: ${bajadas.length} fotos`)
}
