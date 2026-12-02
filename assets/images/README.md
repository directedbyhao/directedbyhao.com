# assets/images/

One folder per section of the page. Photos in `hero/` show on the screen of
Hao's camera at the top of the home page; with two or more, they take turns,
each fading into the next.

## Adding a photo to the camera's screen

1. Upload the photo to `hero/` (GitHub: **Add file → Upload files**).
   Name it for what it shows, no spaces, like `jeju-coast-at-dusk.jpg`.
2. Open `index.html` and find the block that says
   `PHOTOS ON THE CAMERA'S SCREEN`.
3. Copy one of the `<img class="slide" ...>` lines and change the
   filename to yours.

That's it. The first photo in the list is the one visitors see first.

## What works best

- **Landscape, not vertical.** The screen is wider than it is tall, so a tall
  phone photo gets cropped to a thin strip.
- **At least 1200px wide**, or it looks soft on big monitors.
- **Keep it under ~200KB each** so the page stays fast — export as JPG at
  75 to 80% quality; higher only adds weight. The ones here are 140–190KB.
- **Export, don't copy.** A photo straight from a phone carries the GPS
  location where it was taken, and camera files carry the body's serial
  number. Exporting from Photos/Lightroom without metadata removes both; the
  photos here have had it stripped.
- **Nothing important in the top-left corner**, where the red REC mark sits.
- Frames from your own footage work well. Avoid ones with text already burned
  in.

## Also in here

- `camera/` — the opening's two stills of the 3D camera (a free Sony a7 III
  from Sketchfab), on transparent backgrounds. `a7iii-front.webp` is what wide
  screens show first, drawn exactly as the 3D camera's first frame, so the
  model takes over without a jump. `a7iii-back.webp` is what phones show, the
  camera turned around with the photos on its screen; where its screen sits is
  written as four percentages on `.camera-screen` in `assets/css/site.css`.
  If the model, its light or its first view change, render both again: run
  `python3 -m http.server` in the repository, open
  `http://localhost:8000/tools/camera-stills.html`, save each picture, convert
  it to WebP at about 82% quality, and copy the printed percentages into
  `site.css` and the back still's size into its `<img>`.
- `work/` — posters for the films in Work, 1200px JPEGs, plus a client's logo
  where the client allows it.
- `places/<city>/` — the photos under each place on Off the road, and
  `places/elsewhere/` for the ones without a pin. Around 1200px on the long
  side; every file is listed in `off-the-road.html`, and the postcard on the
  home page borrows a few, so a photo removed here may need removing there too.
- `about/hao.png` — the cut-out of Hao on the flip-out screen in About;
  transparent background. Its proportions are the `width` and `height` on its
  `<img>` in `index.html`; see the README's "Change the About photo".
