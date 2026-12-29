# assets/images/

One folder per section of the site. `hero/skyline.jpg` is the photo that
fills the home page.

## Changing the hero or a door's photo

1. Upload the photo (GitHub: **Add file → Upload files**). Name it for what
   it shows, no spaces, like `boston-harbour-at-night.jpg`. The hero goes in
   `hero/`, about 1600px on the long side; a door's photo goes in the folder
   of its page (`work/`, `places/…`), about 1200px.
2. Open `index.html`, find `HERO` or `THE THREE DOORS`, and change the
   filename (and the `width` and `height`) on the `hero-photo` or the
   door's `door-photo`. The door photos there now are stand-ins.

## What works best

- **The hero: landscape, with sky at the top** for the name to sit in.
- **A door: anything with its subject in the middle**; each door is a tall
  strip on a computer and a wide one on a phone, so the edges get cropped.
- **At least 1200px wide**, or it looks soft on big monitors.
- **Keep it under ~200KB each** so the page stays fast — export as JPG at
  75 to 80% quality; higher only adds weight. The ones here are 140–190KB.
- **Export, don't copy.** A photo straight from a phone carries the GPS
  location where it was taken, and camera files carry the body's serial
  number. Exporting from Photos/Lightroom without metadata removes both; the
  photos here have had it stripped.
- Frames from your own footage work well. Avoid ones with text already burned
  in.

## Also in here

- `work/` — posters for the films in Work, 1200px JPEGs, plus a client's logo
  where the client allows it.
- `places/<city>/` — the photos under each place on Travel, and
  `places/elsewhere/` for the ones without a pin. Around 1200px on the long
  side; every file is listed in `travel.html`, and a door on the home page may
  borrow one, so a photo removed here may need removing there too.
- `icon/app-icon.png` — the icon on a phone's home screen and in browser tabs:
  180 × 180, square, no transparency (the phone rounds the corners).
- `about/hao.png` — the cut-out of Hao on the flip-out screen in About;
  transparent background. Its proportions are the `width` and `height` on its
  `<img>` in `index.html`; see the README's "Change the About photo".
