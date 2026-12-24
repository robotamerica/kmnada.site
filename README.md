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

Colours: Sanzo Wada 295. Type: Rollo, drawn for this site (`rollo` solid, `rollo-linea` striped; k m n a d, period and numbers; source in `fuentes/letra.py`), with Archivo for text and Jersey 10 for the date stamp (SIL OFL).
