import { mkdir, readFile, readdir, rename, rm, writeFile, stat } from 'node:fs/promises'
import { spawnSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import exif from 'exif-reader'

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const desde = process.cwd()
const [orden, ...resto] = process.argv.slice(2)
const salir = m => { console.error(m); process.exit(1) }
const correr = (c, a, o = {}) => spawnSync(c, a, { cwd: repo, stdio: 'inherit', ...o })
const esFoto = f => /\.(jpe?g|png|tiff?|webp|avif)$/i.test(f) && !f.startsWith('.')

const conf = JSON.parse(await readFile(path.join(repo, 'sitio.json'), 'utf8'))
const albumes = conf.rollos.flatMap(r => r.carpetas.map((c, k) => ({ ...c, num: String(r.primera + k) })))
const sueltas = (await readdir(path.join(repo, 'fotos'), { withFileTypes: true }))
  .filter(d => d.isDirectory() && !albumes.some(a => a.dir === d.name)).map(d => d.name)
for (const [k, dir] of sueltas.entries()) albumes.push({ dir, nombre: dir.replaceAll('-', ' '), num: String(conf.rollos[0].primera + conf.rollos[0].carpetas.length + k) })

const buscar = q => {
  if (!q) salir('Falta el álbum. Mira la lista con: fotos')
  const n = q.toLowerCase()
  const si = albumes.filter(a => a.num === n || a.dir === n)
  const casi = si.length ? si : albumes.filter(a => a.dir.includes(n))
  if (casi.length !== 1) salir(`No sé qué álbum es "${q}". Mira la lista con: fotos`)
  return { ...casi[0], ruta: path.join(repo, 'fotos', casi[0].dir) }
}
const listar = async ruta => (await mkdir(ruta, { recursive: true }), await readdir(ruta)).filter(esFoto).sort((a, b) => a.localeCompare(b, 'es', { numeric: true }))
const lugar = (t, max) => {
  const n = Number(t)
  if (!Number.isInteger(n) || n < 1 || n > max) salir(`El número va de 1 a ${max}.`)
  return n - 1
}
const ordenar = async (ruta, lista) => {
  const temporales = []
  for (const [k, f] of lista.entries()) {
    const t = `.mover-${k}${path.extname(f).toLowerCase()}`
    await rename(path.join(ruta, f), path.join(ruta, t))
    temporales.push(t)
  }
  for (const [k, t] of temporales.entries()) await rename(path.join(ruta, t), path.join(ruta, String(k + 1).padStart(2, '0') + path.extname(t)))
}
const preparar = async archivo => {
  const origen = path.resolve(desde, archivo)
  if (!(await stat(origen).catch(() => null))?.isFile()) salir(`No encuentro ${archivo}`)
  try {
    const { exif: datos } = await sharp(origen).metadata()
    let gps = Boolean(datos)
    try { gps = Object.keys(exif(datos).GPSInfo ?? {}).length > 0 } catch {}
    let foto = sharp(origen).autoOrient().resize(2400, 2400, { fit: 'inside', withoutEnlargement: true }).toColourspace('srgb')
    if (datos && !gps) foto = foto.keepExif()
    if (gps) console.log(`${path.basename(archivo)}: le quité la ubicación`)
    return await foto.jpeg({ quality: 90, chromaSubsampling: '4:4:4' }).toBuffer()
  } catch (e) { salir(`No pude leer ${archivo}. Expórtala como JPG. (${e.message})`) }
}
const alDia = () => {
  const limpio = !spawnSync('git', ['status', '--porcelain'], { cwd: repo }).stdout.toString().trim()
  if (limpio && correr('git', ['pull', '-q', '--ff-only']).status) salir('No pude traer la última versión del sitio. Revisa tu conexión.')
}
const listo = async a => {
  console.log(`${a.num} ${a.nombre}: ${(await listar(a.ruta)).length} fotos`)
  console.log('Míralo con: fotos ver    Publícalo con: fotos publicar')
}

if (!orden || orden === 'ayuda') {
  for (const a of albumes) console.log(`${a.num}  ${a.nombre}  (${(await listar(path.join(repo, 'fotos', a.dir))).length})`)
  console.log(`
fotos agregar 100 foto.jpg [más...]   agrega al final del álbum
fotos cambiar 100 5 foto.jpg          cambia la foto 5
fotos mover 100 9 1                   mueve la foto 9 al lugar 1
fotos quitar 100 5                    quita la foto 5
fotos abrir 100                       abre la carpeta
fotos ver                             prueba el sitio en tu compu
fotos publicar                        lo sube`)
} else if (orden === 'agregar') {
  const a = buscar(resto[0])
  if (resto.length < 2) salir('Faltan las fotos: fotos agregar 100 foto.jpg')
  const nuevas = []
  for (const f of resto.slice(1)) nuevas.push(await preparar(f))
  alDia()
  await ordenar(a.ruta, await listar(a.ruta))
  let n = (await listar(a.ruta)).length
  for (const b of nuevas) await writeFile(path.join(a.ruta, String(++n).padStart(2, '0') + '.jpg'), b)
  await listo(a)
} else if (orden === 'cambiar') {
  const a = buscar(resto[0])
  if (!resto[2]) salir('Así: fotos cambiar 100 5 foto.jpg')
  const nueva = await preparar(resto[2])
  alDia()
  const lista = await listar(a.ruta), vieja = lista[lugar(resto[1], lista.length)]
  await rm(path.join(a.ruta, vieja))
  await writeFile(path.join(a.ruta, path.parse(vieja).name + '.jpg'), nueva)
  await listo(a)
} else if (orden === 'mover') {
  const a = buscar(resto[0])
  alDia()
  const lista = await listar(a.ruta), de = lugar(resto[1], lista.length), a2 = lugar(resto[2], lista.length)
  lista.splice(a2, 0, ...lista.splice(de, 1))
  await ordenar(a.ruta, lista)
  await listo(a)
} else if (orden === 'quitar') {
  const a = buscar(resto[0])
  alDia()
  const lista = await listar(a.ruta), k = lugar(resto[1], lista.length)
  if (lista.length === 1) salir('Es la última foto del álbum. No la quité.')
  await rm(path.join(a.ruta, lista.splice(k, 1)[0]))
  await ordenar(a.ruta, lista)
  await listo(a)
} else if (orden === 'abrir') {
  correr(process.platform === 'darwin' ? 'open' : 'xdg-open', [buscar(resto[0]).ruta])
} else if (orden === 'ver') {
  if (correr('npm', ['run', '-s', 'construir']).status) process.exit(1)
  console.log('http://localhost:8080   (ctrl+c para cerrar)')
  if (process.platform === 'darwin') spawnSync('sh', ['-c', '(sleep 1; open http://localhost:8080) >/dev/null 2>&1 &'])
  correr('python3', ['-m', 'http.server', '8080', '-d', 'sitio'])
} else if (orden === 'publicar') {
  process.exit(correr('./publicar', []).status ?? 1)
} else salir(`No conozco "${orden}". Mira la ayuda con: fotos`)
