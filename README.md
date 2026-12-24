# kmnada.site

Photo portfolio. Static, no analytics, no cookies.

    fotos/las-calles/*.jpg   one folder per album
    sitio.json               album names and order, about text, links
    ./publicar               check, commit, push
    npm run ver              preview at http://localhost:8080

A push to `main` resizes every photo and publishes the site. A new folder inside `fotos/` becomes a new album by itself. Photos are ordered by file name.

## Lightroom Classic

1. Library, Publish Services, **Hard Drive, Set Up**. Destination: this repo's `fotos` folder.
2. JPEG, sRGB, quality 85, long edge 2400 px. Metadata: **All Except Camera Raw Info**, and tick **Remove Location Info**.
3. Right-click the service, **Create Published Folder**, named like the album folder: `las-calles`.
4. Drag photos in and click **Publish**. Then run `./publicar`.

Edit a photo later and Lightroom marks it to publish again. Take one out and it leaves the site.

## Lightroom (cloud)

Export the album to its folder in `fotos/` with the same settings, then run `./publicar`.

## From the phone

Export from Lightroom, then upload to the album folder on github.com. Turn off location when you export.

## What the site reads from each photo

Title and caption, camera, focal length, exposure and date, if they are in the file. The date shows in orange, like an old camera. The published copies never carry GPS, and `./publicar` stops if an original has it, because the originals live in this public repo.

## Keys

`+` `-` zoom, arrows change photo, space starts the slideshow, `esc` closes.

Colours: yellow orange #ffae42, its complement #4294ff, red and navy for the streets, green #1f8f68 for the markets, black for the blocks. Type: Fraunces and Archivo, with Jersey 10 for the date stamp (SIL OFL).

Night mode follows the device until someone presses the button.

## The back of the box

The words, the list of photo styles and the expiry date are in `sitio.json`, under `acerca` and `dorso`. The photo count, the lot number and the barcode are made by the build. The barcode reads the site address.

## The rolls

`sitio.json` holds four rolls under `rollos`: the streets from 100, the markets from 200, the black and white blocks from 300, the fiesta from 400. A roll with no photos stays hidden. Each one is its own box, with its own colour, front, sheet and back. Arrows, arrow keys or a swipe change the box. Each roll tells a day, morning to night, in file name order. A new folder joins the first roll. To put it in another, list it there. Adding a fifth roll needs a colour for it (`.c5`) and a line for `data-rollo="5"` in `estilo.css`.

A photo opens on a strip of film. It runs sideways on wide screens and up and down on phones. Arrows, wheel, swipe or a click on the next frame move it. The widest zoom (W) is the contact sheet.

## Full-size photos from Adobe

The `traer` workflow finds the photos in `fotos/` on the old Adobe site and swaps each one for its full-size copy. It adds no new photos. Tick `todas` to bring every photo in every album instead. Run it while kmnada.site still points at Adobe. Adobe refuses GitHub's servers (error 403, December 2026), so the workflow fails for now. Export the photos from Lightroom instead.

## The `fotos` command

```
git clone https://github.com/robotamerica/kmnada.site ~/kmnada.site && ~/kmnada.site/instalar
```

Then, in a new terminal, `fotos` lists the albums and the commands: `agregar`, `cambiar`, `mover`, `quitar`, `abrir`, `ver`, `publicar`. It resizes to 2400 px and removes the location. Nothing goes online until `fotos publicar`.

## El correo

El enlace "contacto" abre un correo nuevo. La dirección va codificada en `sitio.json` (`correo`), para que no la lean los robots. Para cambiarla:

```zsh
printf '%s' 'tu@correo.com' | base64
```

Pega el resultado en `correo` y publica.
