/* ============================================================
   directedbyhao.com — behaviour
   Plain JavaScript, no build step, loaded at the end of <body>.

   Each effect is one function, started from the list at the bottom of
   this block. To remove an effect, delete its line from that list. There
   are no on/off switches. Everything else arrives with one fade-and-settle
   owned by the stylesheet.

   Everything here is optional: without scripts the page still reads top
   to bottom, and reduced-motion settings turn every animation into its
   settled state.
   ============================================================ */
(function () {
  'use strict';

  // Pages cannot send frame-ancestors, and a frame may not navigate its
  // parent, so a framed copy hides itself instead.
  if (window.top !== window.self) { document.documentElement.hidden = true; return; }

  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- footer year ---------- */

  function fillCopyrightYear() {
    document.querySelectorAll('.year').forEach(function (slot) {
      slot.textContent = new Date().getFullYear();
    });
  }

  /* ---------- home: the hero photos take turns ----------
     Every HERO_TURN_MS the next .hero-photo takes over; the stylesheet owns
     the cross-fade. Reduced motion keeps the first photo; scrolling into
     the doors pauses it. */

  var HERO_TURN_MS = 3000;

  function rotateHeroPhotos() {
    var photos = document.querySelectorAll('.hero-photo');
    if (photos.length < 2 || reducedMotion) return;
    var active = 0;
    var hero = document.querySelector('.hero');
    setInterval(function () {
      // Paused once the doors start opening, so two photos never blend behind them.
      if (hero.getBoundingClientRect().top < -40) return;
      photos[active].classList.remove('is-active');
      active = (active + 1) % photos.length;
      photos[active].classList.add('is-active');
    }, HERO_TURN_MS);
  }

  /* ---------- home: the name's font flicker ----------
     As on the first version of the site: the name cycles through these
     faces, the gaps widening from FLICKER_FIRST_MS to FLICKER_LAST_MS, then
     lands on the site font. It runs once the fonts are in (or after
     FONT_WAIT_CAP_MS), then again every FLICKER_EVERY_MS while the name is
     on screen. Each face is its own copy of the words, made once and shown
     in turn, so a swap moves nothing in layout.
     EDIT ME: the faces. googleFontsFamily is the family= value for
     fonts.googleapis.com; null means index.html already loads it. */

  var FLICKER_FACES = [
    { family: 'Anton',            weight: 400, googleFontsFamily: 'Anton' },
    { family: 'Playfair Display', weight: 500, googleFontsFamily: 'Playfair+Display:wght@500' },
    { family: 'Unbounded',        weight: 500, googleFontsFamily: 'Unbounded:wght@500' },
    { family: 'Instrument Serif', weight: 400, googleFontsFamily: 'Instrument+Serif' },
    { family: 'Bebas Neue',       weight: 400, googleFontsFamily: 'Bebas+Neue' },
    { family: 'DM Mono',          weight: 400, googleFontsFamily: null }
  ];
  var FLICKER_STEPS = 12;
  var FLICKER_FIRST_MS = 60;
  var FLICKER_LAST_MS = 250;
  var FLICKER_EVERY_MS = 15000;
  var FONT_WAIT_CAP_MS = 2500;   // a stalled font download must not hold the flicker back

  function loadFlickerFonts() {
    var queries = FLICKER_FACES.filter(function (face) { return face.googleFontsFamily; })
                               .map(function (face) { return 'family=' + face.googleFontsFamily; });
    if (queries.length) {
      var link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = 'https://fonts.googleapis.com/css2?' + queries.join('&') + '&display=swap';
      document.head.appendChild(link);
    }
    // Declaring a face does not download it; asking for it does.
    return Promise.all(FLICKER_FACES.map(function (face) {
      return document.fonts.load(face.weight + ' 100px "' + face.family + '"').catch(function () {});
    }));
  }

  function flickerName(heading, faces) {
    var words = heading.firstElementChild;
    function show(face) {
      faces.forEach(function (layer) { layer.hidden = layer !== face; });
      words.style.visibility = face ? 'hidden' : '';   // stays in the box, so the heading keeps its text for readers
    }
    var step = 0;
    function next() {
      if (step >= FLICKER_STEPS) { show(null); return; }
      show(faces[step % faces.length]);
      var eased = Math.pow(step / (FLICKER_STEPS - 1), 2);
      step += 1;
      setTimeout(next, FLICKER_FIRST_MS + (FLICKER_LAST_MS - FLICKER_FIRST_MS) * eased);
    }
    next();
  }

  function startNameFlicker() {
    var heading = document.querySelector('.hero-name');
    if (!heading || !heading.firstElementChild || reducedMotion) return;
    var faces = FLICKER_FACES.map(function (face) {
      var layer = heading.firstElementChild.cloneNode(true);
      layer.setAttribute('aria-hidden', 'true');
      layer.style.fontFamily = '"' + face.family + '"';
      layer.style.fontWeight = face.weight;
      layer.hidden = true;
      heading.appendChild(layer);
      return layer;
    });
    var fontsReady = Promise.resolve().then(loadFlickerFonts).catch(function () {});
    var timeLimit = new Promise(function (resolve) { setTimeout(resolve, FONT_WAIT_CAP_MS); });
    Promise.race([fontsReady, timeLimit]).then(function () {
      flickerName(heading, faces);
      setInterval(function () {
        var box = heading.getBoundingClientRect();
        if (document.hidden || box.bottom <= 0 || box.top >= window.innerHeight || getComputedStyle(heading.parentNode).opacity < 0.5) return;
        flickerName(heading, faces);
      }, FLICKER_EVERY_MS);
    });
  }

  /* ---------- home: the hero splits into three doors ----------
     The hero is a tall section whose stage sticks to the window. Scrolling
     through it sets --p from 0 to 1 on the stage; the stylesheet turns
     that into the name fading out, the photo pushing in and dimming, and
     the doors rising into place one after another. Phones and desktops alike; reduced motion
     and no scripts keep the plain layout, the doors under the photo. */

  function splitHeroIntoDoors() {
    var hero = document.querySelector('.hero');
    if (!hero) return;
    if (reducedMotion) { hero.classList.add('hero--plain'); return; }
    var stage = hero.querySelector('.hero-stage');
    hero.classList.add('hero--live');
    var queued = false;
    function update() {
      queued = false;
      var travel = hero.offsetHeight - window.innerHeight;
      var p = Math.min(1, Math.max(0, -hero.getBoundingClientRect().top / travel));
      stage.style.setProperty('--p', p.toFixed(3));
      hero.classList.toggle('is-split', p > 0.6);   // doors take clicks once they have risen into place
    }
    window.addEventListener('scroll', function () {
      if (queued) return;
      queued = true;
      requestAnimationFrame(update);
    }, { passive: true });
    window.addEventListener('resize', update);
    update();
  }

  /* ---------- home: a door zooms into its page ----------
     A click on a door lifts a copy of it out of the page and grows it to
     fill the window in full colour, then dips to black and opens the page,
     which arrives with its own short zoom (the stylesheet's page-in).
     A click with a modifier key (a new tab) and reduced motion go straight
     there. Coming back with the browser's Back button removes the copy. */

  var DOOR_ZOOM_MS = 750;

  function zoomThroughDoors() {
    if (reducedMotion) return;
    document.querySelectorAll('.door').forEach(function (door) {
      door.addEventListener('click', function (event) {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        var box = door.getBoundingClientRect();
        var zoom = document.createElement('div');
        zoom.className = 'door-zoom';
        zoom.setAttribute('aria-hidden', 'true');
        zoom.appendChild(door.querySelector('.door-photo').cloneNode());
        var label = door.querySelector('.door-label').cloneNode(true);
        zoom.appendChild(label);
        zoom.style.left = box.left + 'px';
        zoom.style.top = box.top + 'px';
        zoom.style.width = box.width + 'px';
        zoom.style.height = box.height + 'px';
        document.body.appendChild(zoom);
        zoom.getBoundingClientRect();          // lay out the start before moving
        zoom.classList.add('is-zooming');
        zoom.style.left = '0px';
        zoom.style.top = '0px';
        zoom.style.width = window.innerWidth + 'px';
        zoom.style.height = window.innerHeight + 'px';
        setTimeout(function () { window.location.href = door.href; }, DOOR_ZOOM_MS);
      });
    });
    window.addEventListener('pageshow', function (event) {
      if (!event.persisted) return;
      document.querySelectorAll('.door-zoom').forEach(function (zoom) { zoom.remove(); });
    });
  }

  /* ---------- Travel: a pin on the map for every place ----------
     The map image is the Robinson projection of the whole world, centred
     on 10°E and cropped above Antarctica (Wikimedia's BlankMap-World). A
     latitude and longitude convert to a position on it with the standard
     Robinson table, as a fraction of the image, so pins stay put at any
     size. Each pin is a link to its place further down the page. */

  var MAP_CENTRAL_MERIDIAN = 10;
  var ROBINSON_HEIGHT_TO_WIDTH = 1218 / 2400;   // the full map, before the crop
  var ROBINSON_LENGTH = [1.0000, 0.9986, 0.9954, 0.9900, 0.9822, 0.9730, 0.9600, 0.9427, 0.9216,
                         0.8962, 0.8679, 0.8350, 0.7986, 0.7597, 0.7186, 0.6732, 0.6213, 0.5722, 0.4958];
  var ROBINSON_HEIGHT = [0.0000, 0.0620, 0.1240, 0.1860, 0.2480, 0.3100, 0.3720, 0.4340, 0.4958,
                         0.5571, 0.6176, 0.6769, 0.7346, 0.7903, 0.8435, 0.8936, 0.9394, 0.9761, 1.0000];

  function robinsonPoint(latitude, longitude) {
    var north = Math.abs(latitude);
    var row = Math.min(Math.floor(north / 5), 17);
    var between = (north - row * 5) / 5;
    var length = ROBINSON_LENGTH[row] + (ROBINSON_LENGTH[row + 1] - ROBINSON_LENGTH[row]) * between;
    var height = ROBINSON_HEIGHT[row] + (ROBINSON_HEIGHT[row + 1] - ROBINSON_HEIGHT[row]) * between;
    var east = longitude - MAP_CENTRAL_MERIDIAN;
    if (east < -180) east += 360;          // the far Pacific wraps to the right edge
    return { x: 0.5 + (east / 180) * 0.5 * length, y: 0.5 - (latitude < 0 ? -height : height) * 0.5 };
  }

  function pinPlacesOnMap() {
    var map = document.querySelector('.map');
    if (!map) return;
    var world = map.querySelector('.map-world');
    var yStretch = ROBINSON_HEIGHT_TO_WIDTH / (world.getAttribute('height') / world.getAttribute('width'));
    document.querySelectorAll('.place[id]').forEach(function (place) {
      var point = robinsonPoint(parseFloat(place.dataset.lat), parseFloat(place.dataset.lon));
      var pin = document.createElement('a');
      pin.className = 'pin';
      pin.href = '#' + place.id;
      pin.style.left = (point.x * 100).toFixed(2) + '%';
      pin.style.top = (point.y * yStretch * 100).toFixed(2) + '%';
      var name = document.createElement('span');
      name.className = 'pin-name';
      name.textContent = place.querySelector('.place-name').textContent;
      pin.appendChild(name);
      map.appendChild(pin);
    });
  }

  /* ---------- full-screen dialog: the résumé ----------
     `open` shows the dialog and moves focus to its ×; `close` hides it
     after the fade and returns focus to whatever opened it. The ×, a click
     on the empty backdrop, or Esc close it; Tab stays inside while open. */

  function makeDialog(viewer, onHidden) {
    var box = viewer.querySelector('.viewer-box');
    var openedFrom = null;

    function open(from) {
      openedFrom = from;
      viewer.hidden = false;
      requestAnimationFrame(function () { viewer.classList.add('is-open'); });
      document.body.classList.add('modal-lock');
      viewer.querySelector('.viewer-close').focus();
    }
    function close() {
      viewer.classList.remove('is-open');
      document.body.classList.remove('modal-lock');
      setTimeout(function () {
        viewer.hidden = true;
        if (onHidden) onHidden();
        openedFrom.focus();
      }, 250);
    }

    viewer.querySelector('.viewer-close').addEventListener('click', close);
    viewer.addEventListener('click', function (event) {
      if (event.target === viewer || event.target === box) close();
    });
    document.addEventListener('keydown', function (event) {
      if (viewer.hidden) return;
      if (event.key === 'Escape') { close(); return; }
      if (event.key !== 'Tab') return;
      var stops = Array.prototype.filter.call(
        box.querySelectorAll('button, a[href]'),
        function (el) { return el.offsetParent !== null; }
      );
      var first = stops[0], last = stops[stops.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
    return { open: open, close: close };
  }

  // The Résumé button opens the PDF in a dialog; without scripts it is a
  // plain link to the file.
  function openResumeOnClick() {
    var viewer = document.getElementById('resume-viewer');
    if (!viewer) return;
    var dialog = makeDialog(viewer);
    document.querySelectorAll('[data-resume-open]').forEach(function (link) {
      link.addEventListener('click', function (event) {
        event.preventDefault();
        dialog.open(link);
      });
    });
  }

  /* ---------- Work: the players ----------
     The players hide their download button and refuse the context menu,
     which deters saving; the files themselves stay public at their
     addresses. */

  function deterVideoSaving() {
    document.querySelectorAll('.film-video').forEach(function (video) {
      video.addEventListener('contextmenu', function (event) { event.preventDefault(); });
    });
  }

  /* ---------- arrivals: blocks lift in ---------- */

  function whenFirstSeen(elements, threshold, callback) {
    if (!elements.length) return;
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        callback(entry.target);
      });
    }, { threshold: threshold });
    elements.forEach(function (element) { observer.observe(element); });
  }

  function revealOnArrival() {
    var blocks = Array.prototype.slice.call(document.querySelectorAll('[data-reveal]'));
    if (reducedMotion) { blocks.forEach(function (block) { block.classList.add('is-in'); }); return; }
    whenFirstSeen(blocks, 0.15, function (block) { block.classList.add('is-in'); });
  }

  /* ---------- titles: each page has its own move ----------
     Each title's letters become spans (the heading keeps its words for
     screen readers through aria-label). The page's <body data-title-move>
     names its move, which plays once a title is first on screen:
       type   home    typed out behind a blinking cursor, like a title card
       focus  Work    a rack focus, each letter pulling from blur to sharp
       pop    UGC     letters pop up like captions on a vertical video
       flip   Travel  a departure board: each letter flaps through the
                      alphabet before landing
     The stylesheet owns type, focus and pop; flip is run here. */

  var FLIP_CHARACTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  var FLIP_TICK_MS = 55;

  function flipBoard(title) {
    title.querySelectorAll('.title-letter').forEach(function (letter, index) {
      var final = letter.textContent;
      var flips = 5 + index * 2;     // later letters keep flapping a little longer
      var count = 0;
      var timer = setInterval(function () {
        count += 1;
        letter.textContent = count >= flips ? final : FLIP_CHARACTERS[Math.floor(Math.random() * FLIP_CHARACTERS.length)];
        letter.animate([{ transform: 'rotateX(80deg)' }, { transform: 'rotateX(0deg)' }], { duration: FLIP_TICK_MS, easing: 'ease-out' });
        if (count >= flips) clearInterval(timer);
      }, FLIP_TICK_MS);
    });
  }

  function playTitles() {
    var move = document.body.dataset.titleMove;
    var titles = Array.prototype.slice.call(document.querySelectorAll('.chapter-title, .contact-title'));
    if (reducedMotion || !move) return;
    titles.forEach(function (title) {
      var text = title.textContent.trim();
      title.setAttribute('aria-label', text);
      title.textContent = '';
      var letterIndex = 0;
      text.split(' ').forEach(function (word, w) {
        if (w) title.appendChild(document.createTextNode(' '));
        var wordSpan = document.createElement('span');
        wordSpan.className = 'title-word';
        wordSpan.setAttribute('aria-hidden', 'true');
        Array.prototype.forEach.call(word, function (character) {
          var letter = document.createElement('span');
          letter.className = 'title-letter';
          letter.textContent = character;
          letter.style.setProperty('--i', letterIndex++);
          wordSpan.appendChild(letter);
        });
        title.appendChild(wordSpan);
      });
      title.dataset.move = move;
      title.classList.add('is-split');
    });
    whenFirstSeen(titles, 0.6, function (title) {
      title.classList.add('is-playing');
      if (move === 'flip') flipBoard(title);
    });
  }

  /* ---------- About: the moving background ----------
     Like a night sky, but a camera's: out-of-focus bokeh lights drift and
     twinkle, short strips of film streak across like meteors, a camera
     flash bursts now and then, and faint aperture blades turn slowly. It
     draws only while About is on screen; reduced motion draws one still
     frame of the bokeh. EDIT ME: the colours and how often things happen. */

  var SKY_COLOURS = ['255, 190, 110', '110, 220, 230', '255, 120, 190', '150, 160, 255', '255, 240, 200'];
  var SKY_BOKEH = 34;
  var SKY_APERTURES = 4;
  var SKY_STRIP_EVERY_MS = [2200, 5200];   // a film-strip meteor every 2.2 to 5.2 seconds
  var SKY_FLASH_EVERY_MS = [4500, 9000];

  function aboutSky() {
    var canvas = document.querySelector('.about-sky');
    if (!canvas || !canvas.getContext) return;
    var ctx = canvas.getContext('2d');
    var width = 0, height = 0, ratio = 1;
    function rand(min, max) { return min + Math.random() * (max - min); }
    function pick(list) { return list[Math.floor(Math.random() * list.length)]; }

    var bokeh = [], apertures = [], strips = [], flashes = [];
    var nextStrip = 0, nextFlash = 0;

    function size() {
      ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.offsetWidth;
      height = canvas.offsetHeight;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
    function seed() {
      bokeh = [];
      for (var i = 0; i < SKY_BOKEH; i++) {
        bokeh.push({ x: rand(0, width), y: rand(0, height), r: rand(6, 34), colour: pick(SKY_COLOURS),
                     alpha: rand(0.05, 0.2), vx: rand(-6, 6), vy: rand(-10, -2), phase: rand(0, Math.PI * 2) });
      }
      apertures = [];
      for (var k = 0; k < SKY_APERTURES; k++) {
        apertures.push({ x: rand(0, width), y: rand(0, height), r: rand(40, 90), turn: rand(0, Math.PI), spin: rand(-0.15, 0.15) });
      }
    }

    function drawBokeh(dot, t) {
      var twinkle = 0.65 + 0.35 * Math.sin(t / 900 + dot.phase);
      var glow = ctx.createRadialGradient(dot.x, dot.y, 0, dot.x, dot.y, dot.r);
      glow.addColorStop(0, 'rgba(' + dot.colour + ',' + (dot.alpha * twinkle) + ')');
      glow.addColorStop(0.7, 'rgba(' + dot.colour + ',' + (dot.alpha * twinkle * 0.55) + ')');
      glow.addColorStop(1, 'rgba(' + dot.colour + ',0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(dot.x, dot.y, dot.r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Six blades around an open centre, drawn as thin lines.
    function drawAperture(ring) {
      ctx.save();
      ctx.translate(ring.x, ring.y);
      ctx.rotate(ring.turn);
      ctx.strokeStyle = 'rgba(244, 244, 242, 0.07)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, ring.r, 0, Math.PI * 2);
      for (var b = 0; b < 6; b++) {
        var angle = b * Math.PI / 3;
        ctx.moveTo(Math.cos(angle) * ring.r, Math.sin(angle) * ring.r);
        ctx.lineTo(Math.cos(angle + 2.1) * ring.r * 0.42, Math.sin(angle + 2.1) * ring.r * 0.42);
      }
      ctx.stroke();
      ctx.restore();
    }
    // A short strip of film with sprocket holes, a fading trail behind it.
    function drawStrip(strip) {
      ctx.save();
      ctx.translate(strip.x, strip.y);
      ctx.rotate(strip.angle);
      ctx.globalAlpha = strip.life;
      var trail = ctx.createLinearGradient(-strip.trail, 0, 0, 0);
      trail.addColorStop(0, 'rgba(' + strip.colour + ',0)');
      trail.addColorStop(1, 'rgba(' + strip.colour + ',0.55)');
      ctx.fillStyle = trail;
      ctx.fillRect(-strip.trail, -2, strip.trail, 4);
      ctx.fillStyle = 'rgba(20, 20, 24, 0.95)';
      ctx.fillRect(0, -9, 34, 18);
      ctx.fillStyle = 'rgba(' + strip.colour + ',0.9)';
      ctx.fillRect(4, -5, 11, 10);
      ctx.fillRect(19, -5, 11, 10);
      ctx.fillStyle = 'rgba(244, 244, 242, 0.85)';
      for (var h = 0; h < 4; h++) {
        ctx.fillRect(3 + h * 8, -8, 3, 2);
        ctx.fillRect(3 + h * 8, 6, 3, 2);
      }
      ctx.restore();
    }
    // A flash: a white burst with four thin flare lines.
    function drawFlash(flash) {
      var grow = 1 - flash.life;
      var r = 20 + grow * 140;
      var burst = ctx.createRadialGradient(flash.x, flash.y, 0, flash.x, flash.y, r);
      burst.addColorStop(0, 'rgba(255, 255, 255,' + (0.45 * flash.life) + ')');
      burst.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = burst;
      ctx.beginPath();
      ctx.arc(flash.x, flash.y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255,' + (0.5 * flash.life) + ')';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (var f = 0; f < 4; f++) {
        var angle = f * Math.PI / 4 + 0.3;
        var reach = r * (f % 2 ? 0.9 : 1.6);
        ctx.moveTo(flash.x - Math.cos(angle) * reach, flash.y - Math.sin(angle) * reach);
        ctx.lineTo(flash.x + Math.cos(angle) * reach, flash.y + Math.sin(angle) * reach);
      }
      ctx.stroke();
    }

    function step(t, dt) {
      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'lighter';
      bokeh.forEach(function (dot) {
        dot.x += dot.vx * dt; dot.y += dot.vy * dt;
        if (dot.y < -dot.r) { dot.y = height + dot.r; dot.x = rand(0, width); }
        if (dot.x < -dot.r) dot.x = width + dot.r;
        if (dot.x > width + dot.r) dot.x = -dot.r;
        drawBokeh(dot, t);
      });
      ctx.globalCompositeOperation = 'source-over';
      apertures.forEach(function (ring) { ring.turn += ring.spin * dt; drawAperture(ring); });

      if (t > nextStrip) {
        var angle = rand(0.35, 0.6);
        strips.push({ x: rand(-100, width * 0.6), y: rand(-60, height * 0.35), angle: angle, speed: rand(420, 640),
                      trail: rand(120, 220), colour: pick(SKY_COLOURS), life: 1 });
        nextStrip = t + rand(SKY_STRIP_EVERY_MS[0], SKY_STRIP_EVERY_MS[1]);
      }
      strips = strips.filter(function (strip) {
        strip.x += Math.cos(strip.angle) * strip.speed * dt;
        strip.y += Math.sin(strip.angle) * strip.speed * dt;
        if (strip.x > width * 0.75 || strip.y > height * 0.8) strip.life -= dt * 1.6;   // fades out as it burns up
        drawStrip(strip);
        return strip.life > 0 && strip.x < width + 300 && strip.y < height + 300;
      });

      if (t > nextFlash) {
        flashes.push({ x: rand(width * 0.05, width * 0.95), y: rand(height * 0.1, height * 0.9), life: 1 });
        nextFlash = t + rand(SKY_FLASH_EVERY_MS[0], SKY_FLASH_EVERY_MS[1]);
      }
      ctx.globalCompositeOperation = 'lighter';
      flashes = flashes.filter(function (flash) {
        flash.life -= dt * 2.2;
        if (flash.life > 0) drawFlash(flash);
        return flash.life > 0;
      });
      ctx.globalCompositeOperation = 'source-over';
    }

    size();
    seed();
    if (reducedMotion) { bokeh.forEach(function (dot) { drawBokeh(dot, 0); }); return; }

    var running = false, last = 0;
    function frame(t) {
      if (!running) return;
      var dt = Math.min((t - last) / 1000, 0.05);
      last = t;
      step(t, dt);
      requestAnimationFrame(frame);
    }
    new IntersectionObserver(function (entries) {
      var visible = entries[0].isIntersecting;
      if (visible && !running) {
        running = true;
        last = performance.now();
        nextStrip = last + 600;
        nextFlash = last + 1800;
        requestAnimationFrame(frame);
      }
      if (!visible) running = false;
    }).observe(canvas);
    var resizeTimer = null;
    window.addEventListener('resize', function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () { size(); seed(); }, 200);
    });
  }

  /* ---------- home: the viewfinder's timecode ----------
     Counts hours:minutes:seconds:frames at 24 frames a second from the
     moment the page opens, as a camera does once REC is pressed. */

  function runTimecode() {
    var slot = document.querySelector('.vf-timecode');
    if (!slot || reducedMotion) return;
    var start = performance.now();
    function two(n) { return (n < 10 ? '0' : '') + n; }
    setInterval(function () {
      var frames = Math.floor((performance.now() - start) / (1000 / 24));
      var seconds = Math.floor(frames / 24);
      slot.textContent = two(Math.floor(seconds / 3600)) + ':' + two(Math.floor(seconds / 60) % 60) + ':' + two(seconds % 60) + ':' + two(frames % 24);
    }, 1000 / 24);
  }

  /* ---------- header: underline the section on screen ---------- */

  function underlineCurrentSection() {
    var tabs = Array.prototype.slice.call(document.querySelectorAll('.tabs a[href^="#"]'));
    if (!tabs.length) return;
    var sections = tabs.map(function (tab) { return document.querySelector(tab.getAttribute('href')); }).filter(Boolean);
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        tabs.forEach(function (tab) {
          if (tab.getAttribute('href') === '#' + entry.target.id) tab.setAttribute('aria-current', 'true');
          else tab.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-45% 0px -45% 0px' });   // the section crossing the middle of the viewport
    sections.forEach(function (section) { observer.observe(section); });
  }

  /* ---------- header bar: transparent at the top, translucent once scrolled ---------- */

  function dimHeaderOnScroll() {
    var header = document.querySelector('.site-header');
    if (!header) return;
    var queued = false;
    function update() { header.classList.toggle('is-scrolled', window.scrollY > 8); }
    window.addEventListener('scroll', function () {
      if (queued) return;
      queued = true;
      requestAnimationFrame(function () { queued = false; update(); });
    }, { passive: true });
    update();
  }

  /* ---------- start everything ---------- */

  fillCopyrightYear();
  rotateHeroPhotos();
  startNameFlicker();
  splitHeroIntoDoors();
  zoomThroughDoors();
  pinPlacesOnMap();
  openResumeOnClick();
  deterVideoSaving();
  playTitles();
  runTimecode();
  aboutSky();
  revealOnArrival();
  underlineCurrentSection();
  dimHeaderOnScroll();
})();

/* ============================================================
   CONTACT MODAL — behaviour
   Unchanged from the original. The guard is outside the block, the block
   is intact.
   ============================================================ */
if (document.getElementById('contact-modal'))

  (function () {
    // Formspree relays each submission to the address configured on the
    // form's account, so changing where mail lands is done there, not here.
    var ENDPOINT = "https://formspree.io/f/moeqrdyp"; // EDIT ME

    var modal   = document.getElementById('contact-modal');
    var box     = modal.querySelector('.modal-box');
    var head    = document.getElementById('contact-modal-head');
    var form    = document.getElementById('contact-form');
    var success = document.getElementById('contact-success');
    var submit  = document.getElementById('cf-submit');
    var closeButton = modal.querySelector('.modal-close');
    var formError = document.getElementById('cf-error');
    var lastFocused = null;

    var sending = false;
    var autoClose = null;

    /* ---------- open / close ---------- */

    function openModal(event) {
      event.preventDefault();
      lastFocused = document.activeElement;
      modal.hidden = false;
      // The transition only runs if the browser paints the closed state first.
      requestAnimationFrame(function () { modal.classList.add('is-open'); });
      document.body.classList.add('modal-lock');
      document.getElementById('cf-name').focus();
    }

    function closeModal() {
      if (sending) return;
      clearTimeout(autoClose);
      modal.classList.remove('is-open');
      document.body.classList.remove('modal-lock');
      // Stays in the layout until the fade-out finishes, then resets so the
      // next open starts from the empty form rather than the success panel.
      setTimeout(function () {
        modal.hidden = true;
        head.hidden = false;
        form.hidden = false;
        success.hidden = true;
        box.setAttribute('aria-labelledby', 'contact-modal-title');
        form.reset();
        clearErrors();
        setSending(false);
        if (lastFocused) lastFocused.focus();
      }, 200);
    }

    document.querySelectorAll('[data-contact-open]').forEach(function (el) {
      el.addEventListener('click', openModal);
    });
    modal.querySelectorAll('[data-close]').forEach(function (el) {
      el.addEventListener('click', closeModal);
    });

    /* ---------- keyboard: Esc closes, Tab stays inside ---------- */

    document.addEventListener('keydown', function (event) {
      if (modal.hidden) return;

      if (event.key === 'Escape') {
        closeModal();
        return;
      }
      if (event.key !== 'Tab') return;

      var stops = Array.prototype.filter.call(
        box.querySelectorAll('button, input, select, textarea, a[href]'),
        function (el) { return el.offsetParent !== null && !el.disabled; }
      );
      if (!stops.length) return;

      var first = stops[0];
      var last  = stops[stops.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    });

    /* ---------- validation ---------- */

    var CHECKED = ['cf-name', 'cf-email', 'cf-message'];

    function showError(id, message) {
      document.getElementById(id).setAttribute('aria-invalid', 'true');
      document.getElementById(id + '-error').textContent = message;
    }

    function clearErrors() {
      formError.textContent = '';
      CHECKED.forEach(function (id) {
        document.getElementById(id).removeAttribute('aria-invalid');
        document.getElementById(id + '-error').textContent = '';
      });
    }

    function validate(entry) {
      clearErrors();
      if (!entry.name) {
        showError('cf-name', 'Please add your name.');
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(entry.email)) {
        showError('cf-email', 'That email doesn\u2019t look right.');
      }
      if (!entry.message) {
        showError('cf-message', 'Please add a message.');
      }
      var firstBad = box.querySelector('[aria-invalid]');
      if (firstBad) firstBad.focus();
      return !firstBad;
    }

    /* ---------- send ---------- */

    function setSending(value) {
      sending = value;
      submit.disabled = value;
      submit.textContent = value ? 'Sending\u2026' : 'Send message';
      closeButton.disabled = value;
    }

    form.addEventListener('submit', function (event) {
      event.preventDefault();

      var entry = {
        name:    document.getElementById('cf-name').value.trim(),
        email:   document.getElementById('cf-email').value.trim(),
        topic:   document.getElementById('cf-topic').value,
        message: document.getElementById('cf-message').value.trim()
      };
      if (!validate(entry)) return;

      // A plain form post, not fetch: Formspree refuses fetch while the form
      // has reCAPTCHA on, but a post goes through its captcha page and sends.
      var subject = document.createElement('input');
      subject.type = 'hidden';
      subject.name = '_subject';
      subject.value = entry.topic + ' \u2014 ' + entry.name;
      form.appendChild(subject);
      form.method = 'POST';
      form.action = ENDPOINT;
      form.submit();
    });
  })();
  