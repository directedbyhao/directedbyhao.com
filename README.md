# directedbyhao.com

The source for **[directedbyhao.com](https://directedbyhao.com)** — Hao Bui's film director portfolio.

It's a plain static website (HTML + CSS, no build step) hosted for free on
**GitHub Pages**. Push to the `main` branch and the live site updates
automatically within a minute or two.

---

## Files

| Path | What it is |
| ---- | ---------- |
| `index.html` | The home page, built around Hao's camera: the opening (his photos on its screen), Work, Services, Off the road (a postcard that opens the Off the road page), About (with the résumé pop-up), Contact. |
| `off-the-road.html` | Off the road: every place Hao has filmed, each with its photos and vlogs, then Elsewhere for the ones without a pin. |
| `404.html` | What GitHub shows for a missing address. |
| `assets/css/site.css` | All the styling (colors, fonts, layout). |
| `assets/js/site.js` | The motion: the photos on the camera's screen, the arrival fades, the header, the résumé pop-up, the contact form. |
| `assets/js/camera.js` | The opening's 3D camera on wide screens: it turns around as you scroll and pushes into its screen. Phones, reduced motion and browsers without WebGL keep the still. |
| `assets/js/camera-scene.js` | The camera as a 3D scene: the model, the studio light, the screen. Shared by `camera.js` and the stills tool. |
| `assets/vendor/three.module.min.js` | three.js r160, the 3D library, kept here so the site loads nothing from other websites. |
| `assets/models/a7iii.glb` | The camera model: a free Sony a7 III from Sketchfab, with 2K textures. |
| `tools/camera-stills.html` | Renders the opening's two stills from the 3D scene; see `assets/images/README.md`. Not linked from the site. |
| `assets/images/` | One folder per section: `hero/` (the photos on the camera's screen), `camera/` (the camera itself), `work/`, `about/`, and `places/` (a folder per place on Off the road, plus `elsewhere/`). A photo that appears in two sections is in both folders. |
| `assets/resume/` | `hao-bui.pdf`. Replace the file to update the Résumé pop-up. |
| `assets/video/` | The Work section's films: H.264 MP4s under about 30 MB each, downloaded only when played. |
| `robots.txt` | Lets search engines index everything. |
| `CNAME` | Tells GitHub the custom domain is `directedbyhao.com`. **Do not delete or edit this.** |
| `.nojekyll` | Tells GitHub to serve the files as they are. Leave it. |
| `.github/workflows/check.yml` | Checks every change on GitHub: the HTML validates and every image, stylesheet, script and PDF path resolves. `.htmlvalidate.json` holds its rules. |
| `.editorconfig` | Editor settings so every edit uses the same indentation and line endings. |

---

## How to edit

### The easy way (in your browser)
1. Go to the file on GitHub (e.g. `index.html`).
2. Click the **pencil ✏️** icon (top right).
3. Make your change.
4. Scroll down, click **Commit changes**.
5. Wait ~1 minute — the live site updates on its own.

Look for the `EDIT ME` comments inside `index.html`; they mark the text
you'll most likely want to change.

### The full way (on your computer)
```bash
# get the code
git clone https://github.com/directedbyhao/directedbyhao.com.git
cd directedbyhao.com

# open index.html in your browser to preview (just double-click it),
# then after editing:
git add .
git commit -m "Describe what you changed"
git push
```

---

## Common tasks

**Add a film to Work** — In the `WORK` section copy a whole
`<article class="film">`, newest first, and give it an `id`: the film's name
in lowercase with words joined by `-`, so a service can link to it. Add
`film--tall` to the class for a portrait film. The MP4 goes in `assets/video/`
as H.264, 720p or 1080p, under about 30 MB (GitHub refuses a file over 100 MB,
and a visitor downloads the whole thing when they press play); compress it on a
computer with HandBrake or similar, the GitHub site cannot. Its poster goes in
`assets/images/work/` as a 1200px JPEG. Then the title, the client · kind ·
date line, the credits, and a short note if there is one. The players hide the
browser's download button and ignore right-click, which deters casual saving;
the file itself is still public at its address, like every file on this site.

**Add a service** — In the `SERVICES` section copy a whole
`<li class="service">`: a three-letter code, the name, one line, and a link to
the film in Work that shows it (`#` and the film's `id`). A service with no film
yet leaves the link out.

**Add a place to Off the road** — In `off-the-road.html`, find the `PLACES`
section and copy one whole `<li class="place"> … </li>` block. The list runs in
the order the route visits the places, so put the new one where it belongs on
the trip. Set `data-lat` and `data-lon` (decimal degrees; south and west are
negative — Boston is `42.36`, `-71.06`) and `data-country`, spelled the same
way as the other places in that country. A pin can be a city or a whole region;
each item's date-and-place line names the city.

**Add a photo or vlog to a place** — Inside the place's
`<ul class="place-media">`, copy one `<li>`. A photo is an `<img>` (keep its
`width` and `height`), a vlog is the YouTube link around its thumbnail (the ID
after `watch?v=` appears twice); then the title, the date and place, and an
optional `<p class="media-line">`. Photos go in `assets/images/places/<city>/`,
about 1200px on the long side, named for what they show with the city first
when there is one (`kyoto-temple-terrace.jpg`). Something with no place goes
in the `ELSEWHERE` list the same way, newest first, its photo in
`assets/images/places/elsewhere/`.

**Change the tabs** — The header bar in each page has one link per section;
on the home page each points at the section's `id`, and Off the road links back
to them as `index.html#id`. Change both pages together.

**Change your name, the pitch or the contact headline** — The name is the
`<h1>` in the opening, with the role line and the pitch under it; the contact
headline is the `<h2>` in the footer.

**Change the photos on the camera's screen** — See `assets/images/README.md`.

**Change the Off the road postcard** — In the `OFF THE ROAD` section of
`index.html`, each `<img class="slide">` is one photo, borrowed from
`assets/images/places/`; its `data-place` is the place stamped in the corner.
Copy a line to add one; the photos take turns every five seconds.

**Update the résumé** — Replace `assets/resume/hao-bui.pdf` with the new file, same
name; its address is `directedbyhao.com/assets/resume/hao-bui.pdf`. The Résumé button in About opens it in a pop-up with a download link.

**Change the About photo** — `assets/images/about/hao.png` is a cut-out of Hao on a
transparent background (the iMessage-sticker kind: Photos → long-press the
subject → Copy, or Preview → Remove Background). It stands on the camera's
flip-out screen, mirrored the way a selfie screen shows you, so head and
shoulders is the framing that works. Export it at least 1000px tall to stay
sharp on Retina screens. Its shape is the `width`/`height` on its `<img>` in
`index.html`; change those if the new cut-out has different proportions.

**Change the record red** — Edit `--record` at the top of `assets/css/site.css`.

**Change the fonts** — The page fonts are named in two places that must agree:
the Google Fonts `<link>` in `index.html` and `--font`, `--mono` at the top of
`assets/css/site.css`.

**Remove an effect** — Open `assets/js/site.js`. Each effect is one function, started
from the short list at the bottom of the first block. Delete the line that
starts it: `mirrorScreenPhotosIntoBackdrop` (the blurred photo behind the
opening), `rotatePhotos` (the photos taking turns on the camera's screen, its
backdrop and the Off the road postcard), `openResumeOnClick` (the résumé pop-up), `deterVideoSaving` (the
players' right-click guard), `revealOnArrival`, `underlineCurrentSection`,
`dimHeaderOnScroll`. The 3D camera is its own file: delete the
`<script type="module" src="assets/js/camera.js">` line at the bottom of
`index.html` and the opening keeps its still.

**Contact form** — The record button and "Start a project" open a pop-up
form; without scripts they open an email instead. Messages are relayed
by [Formspree](https://formspree.io), so **the address they get delivered to is
changed on the Formspree account, not in this repo.** In `index.html` you can
change the kinds of work listed in the "What's it for?" dropdown, and the
`ENDPOINT` line near the bottom if the form is ever rebuilt on a new Formspree
account. The free plan allows 50 messages a month.

---

## Collaborating

Working with others? To avoid overwriting each other:

1. Always `git pull` before you start editing.
2. Make your changes, then `git commit` and `git push`.
3. For bigger changes, create a branch and open a Pull Request so someone can review before it goes live.

---

## Security

Each page tells the browser exactly what it may load, in the
`Content-Security-Policy` line near its top. `index.html` allows scripts only
from this site, styles and fonts from this site and Google Fonts, images from
this site and YouTube's thumbnail server, network only to this site (the 3D
camera's model) and Formspree, and the résumé PDF as the only embedded
document. `off-the-road.html` allows the same
scripts, styles, fonts and images, and nothing else: it has no form, no
embedded document and no network calls. Anything a page's line leaves out is
refused. Two consequences:

- **Adding an image, font, or script from a new website** needs that site
  added to the matching part of the policy line (`img-src`, `font-src`,
  `script-src`, …) or the browser will silently not load it. Files inside
  this repo need nothing.
- **The one-line `<script>` in each page's `<head>` is pinned by its hash.**
  Editing that line without updating the hash disables it — the page then shows its
  no-script layout (everything visible, no motion). Leave it alone.

Photos should be exported without metadata (see `assets/images/README.md`).

Settings that keep the hosting itself safe, all in the owner's hands:

- GitHub → Settings → Pages: **Enforce HTTPS** on (it is) and the custom
  domain **verified**, so nobody can claim `directedbyhao.com` on Pages if
  this repo is ever renamed or deleted.
- GitHub → Settings → Branches: protect `main` (require a pull request, block
  force pushes). Settings → Code security: secret scanning and private
  vulnerability reporting on. Two-factor authentication on every account
  with write access.
- Formspree dashboard: reCAPTCHA on, and restrict the form to
  `directedbyhao.com`. The form already carries a hidden honeypot field.
- Domain registrar: transfer lock on, DNSSEC if offered, and a CAA record
  `0 issue "letsencrypt.org"` (GitHub Pages certificates come from Let's
  Encrypt).

## Hosting notes

- Host: **GitHub Pages**, serving the `main` branch.
- Domain: **directedbyhao.com** (DNS via Namecheap → GitHub).
- HTTPS is handled automatically by GitHub — no certificates to manage.
