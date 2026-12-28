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
  var touchScreen = window.matchMedia('(pointer: coarse)').matches;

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
     that into the name fading out and the photo pushing in and dimming. The
     doors get .is-in once the name has gone, and the stylesheet plays their
     entrances while the page holds still for DOORS_LAND_MS, so a fast flick
     can't skip them; scrolling back up fades them out in one
     step to the name, and resets them. Phones and desktops alike; reduced motion
     and no scripts keep the plain layout, the doors under the photo. */

  var DOORS_LAND_MS = 1100;       // the last door's --wait plus its move
  var GLIDE_MS = 400;
  var DOORS_HOLD_CAP_MS = 2000;   // the longest a trackpad's leftover glide can stretch it

  function splitHeroIntoDoors() {
    var hero = document.querySelector('.hero');
    if (!hero) return;
    if (reducedMotion) { hero.classList.add('hero--plain'); return; }
    var stage = hero.querySelector('.hero-stage');
    var doors = hero.querySelectorAll('.door');
    hero.classList.add('hero--live');
    var queued = false, landing = false, arrived = false, lastP = 0, lastSwipe = -Infinity;
    function draw(p) {
      stage.style.setProperty('--p', p.toFixed(3));
      hero.classList.toggle('is-split', p > 0.3);   // the name has faded: the doors take the clicks
    }
    function noteSwipe() { lastSwipe = performance.now(); }
    window.addEventListener('wheel', noteSwipe, { passive: true });
    window.addEventListener('touchmove', noteSwipe, { passive: true });

    // Parks the scroll at one end, the name (0) or the doors (1), and eases
    // the photo there, holding the page still for holdMs.
    function glide(p, end, top, holdMs, capMs) {
      landing = true;
      lastP = end;
      var start = performance.now();
      document.documentElement.classList.add('doors-landing');
      window.scrollTo({ top: top, behavior: 'instant' });
      (function step() {
        var now = performance.now(), held = now - start;
        draw(p + (end - p) * Math.min(1, held / GLIDE_MS));
        if (held < holdMs || (now - lastSwipe < 100 && held < capMs)) { requestAnimationFrame(step); return; }
        landing = false;
        document.documentElement.classList.remove('doors-landing');
      })();
    }

    function update() {
      queued = false;
      if (landing) return;
      var travel = hero.offsetHeight - stage.offsetHeight;   // not innerHeight: it jumps as a phone's address bar hides
      var heroTop = hero.getBoundingClientRect().top;
      var p = Math.min(1, Math.max(0, -heroTop / travel));
      draw(p);
      var goingDown = p > lastP, goingUp = p < lastP;
      lastP = p;
      // Only for a swipe or wheel: keys, links and a restored position go where they were sent.
      var swiped = performance.now() - lastSwipe < 1500;
      if (goingUp && p < (swiped ? 0.9 : 0.45) && arrived && !hero.classList.contains('is-leaving')) {
        hero.classList.add('is-leaving');
        setTimeout(function () {   // once the fade is over
          arrived = false;
          doors.forEach(function (door) { door.classList.remove('is-in'); });
        }, 300);
        if (swiped) glide(p, 0, window.scrollY + heroTop, GLIDE_MS + 50, 0);
      }
      if (goingDown && p > 0.3 && !arrived) {
        arrived = true;
        hero.classList.remove('is-leaving');
        doors.forEach(function (door) { door.classList.add('is-in'); });
        if (swiped) glide(p, 1, window.scrollY + heroTop + travel, DOORS_LAND_MS, DOORS_HOLD_CAP_MS);
      }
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
      place.style.setProperty('--n', Math.min(place.querySelectorAll('.place-media > li').length, 5));   // its width in the packed rows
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

  /* ---------- the skies: moving backgrounds ----------
     Each <canvas data-sky="…"> gets one theme, drawn only while it is on
     screen; reduced motion draws one still frame. Colours come from the
     page's --accent-rgb, so each page's background matches its titles.
       bokeh    About: out-of-focus lights, film-strip meteors, flashes
       film     Work: an old projector, with scratches, dust and strips
       phones   UGC: vertical phone frames floating up like stories
       flights  Travel: a faint map grid, twinkling dots, flight paths
       record   Press record: a live audio waveform and rising specks
     Drawn at 1x and about 30 frames a second, so scrolling stays smooth.
     EDIT ME: the counts and timings inside each theme. */

  function rand(min, max) { return min + Math.random() * (max - min); }
  function pick(list) { return list[Math.floor(Math.random() * list.length)]; }

  // A short strip of film with sprocket holes, a fading trail behind it.
  function drawFilmStrip(ctx, strip) {
    ctx.save();
    ctx.translate(strip.x, strip.y);
    ctx.rotate(strip.angle);
    ctx.globalAlpha = Math.max(0, strip.life);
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
    for (var h = 0; h < 4; h++) { ctx.fillRect(3 + h * 8, -8, 3, 2); ctx.fillRect(3 + h * 8, 6, 3, 2); }
    ctx.restore();
  }
  function makeStrips(colours, everyMs) {
    var strips = [], next = 0;
    return function (ctx, t, dt, w, h) {
      if (t > next) {
        strips.push({ x: rand(-100, w * 0.6), y: rand(-60, h * 0.35), angle: rand(0.35, 0.6), speed: rand(420, 640),
                      trail: rand(120, 220), colour: pick(colours), life: 1 });
        next = t + rand(everyMs[0], everyMs[1]);
      }
      strips = strips.filter(function (strip) {
        strip.x += Math.cos(strip.angle) * strip.speed * dt;
        strip.y += Math.sin(strip.angle) * strip.speed * dt;
        if (strip.x > w * 0.75 || strip.y > h * 0.8) strip.life -= dt * 1.6;   // burns up near the far side
        drawFilmStrip(ctx, strip);
        return strip.life > 0;
      });
    };
  }

  var SKY_THEMES = {
    bokeh: function (accent) {
      var colours = ['255, 190, 110', '110, 220, 230', '255, 120, 190', '150, 160, 255', '255, 240, 200'];
      var dots = [], flashes = [], nextFlash = 1800;
      var strips = makeStrips(colours, [2200, 5200]);
      return {
        seed: function (w, h) {
          dots = [];
          for (var i = 0; i < 34; i++) dots.push({ x: rand(0, w), y: rand(0, h), r: rand(6, 34), colour: pick(colours), alpha: rand(0.05, 0.2), vx: rand(-6, 6), vy: rand(-10, -2), phase: rand(0, 6.3) });
        },
        step: function (ctx, t, dt, w, h) {
          ctx.globalCompositeOperation = 'lighter';
          dots.forEach(function (dot) {
            dot.x += dot.vx * dt; dot.y += dot.vy * dt;
            if (dot.y < -dot.r) { dot.y = h + dot.r; dot.x = rand(0, w); }
            var a = dot.alpha * (0.65 + 0.35 * Math.sin(t / 900 + dot.phase));
            var glow = ctx.createRadialGradient(dot.x, dot.y, 0, dot.x, dot.y, dot.r);
            glow.addColorStop(0, 'rgba(' + dot.colour + ',' + a + ')');
            glow.addColorStop(0.7, 'rgba(' + dot.colour + ',' + a * 0.55 + ')');
            glow.addColorStop(1, 'rgba(' + dot.colour + ',0)');
            ctx.fillStyle = glow;
            ctx.beginPath(); ctx.arc(dot.x, dot.y, dot.r, 0, 6.3); ctx.fill();
          });
          if (t > nextFlash) { flashes.push({ x: rand(w * 0.05, w * 0.95), y: rand(h * 0.1, h * 0.9), life: 1 }); nextFlash = t + rand(4500, 9000); }
          flashes = flashes.filter(function (flash) {
            flash.life -= dt * 2.2;
            if (flash.life <= 0) return false;
            var r = 20 + (1 - flash.life) * 140;
            var burst = ctx.createRadialGradient(flash.x, flash.y, 0, flash.x, flash.y, r);
            burst.addColorStop(0, 'rgba(255, 255, 255,' + 0.45 * flash.life + ')');
            burst.addColorStop(1, 'rgba(255, 255, 255, 0)');
            ctx.fillStyle = burst;
            ctx.beginPath(); ctx.arc(flash.x, flash.y, r, 0, 6.3); ctx.fill();
            ctx.strokeStyle = 'rgba(255, 255, 255,' + 0.5 * flash.life + ')';
            ctx.lineWidth = 1;
            ctx.beginPath();
            for (var f = 0; f < 4; f++) {
              var angle = f * Math.PI / 4 + 0.3, reach = r * (f % 2 ? 0.9 : 1.6);
              ctx.moveTo(flash.x - Math.cos(angle) * reach, flash.y - Math.sin(angle) * reach);
              ctx.lineTo(flash.x + Math.cos(angle) * reach, flash.y + Math.sin(angle) * reach);
            }
            ctx.stroke();
            return true;
          });
          ctx.globalCompositeOperation = 'source-over';
          strips(ctx, t, dt, w, h);
        }
      };
    },

    film: function (accent) {
      var scratches = [], dust = [];
      var strips = makeStrips([accent, '244, 244, 242'], [3000, 6500]);
      return {
        seed: function () {},
        step: function (ctx, t, dt, w, h) {
          if (Math.random() < 0.06) scratches.push({ x: rand(0, w), life: rand(0.15, 0.5), drift: rand(-20, 20) });
          if (Math.random() < 0.35) dust.push({ x: rand(0, w), y: rand(0, h), r: rand(0.6, 2.2), life: rand(0.05, 0.14), hair: Math.random() < 0.2 });
          ctx.lineWidth = 1;
          scratches = scratches.filter(function (scratch) {
            scratch.life -= dt; scratch.x += scratch.drift * dt;
            ctx.strokeStyle = 'rgba(244, 244, 242, 0.08)';
            ctx.beginPath(); ctx.moveTo(scratch.x, 0); ctx.lineTo(scratch.x + rand(-1, 1), h); ctx.stroke();
            return scratch.life > 0;
          });
          dust = dust.filter(function (speck) {
            speck.life -= dt;
            ctx.fillStyle = ctx.strokeStyle = 'rgba(244, 244, 242, 0.22)';
            if (speck.hair) { ctx.beginPath(); ctx.moveTo(speck.x, speck.y); ctx.quadraticCurveTo(speck.x + 8, speck.y - 6, speck.x + 14, speck.y + 3); ctx.stroke(); }
            else { ctx.beginPath(); ctx.arc(speck.x, speck.y, speck.r, 0, 6.3); ctx.fill(); }
            return speck.life > 0;
          });
          strips(ctx, t, dt, w, h);
        }
      };
    },

    phones: function (accent) {
      var frames = [], sparks = [];
      function phone(w, h, anywhere) {
        var width = rand(34, 70);
        return { x: rand(0, w), y: anywhere ? rand(0, h) : h + width * 2, w: width, vy: rand(14, 30), turn: rand(-0.25, 0.25), spin: rand(-0.08, 0.08), alpha: rand(0.08, 0.18) };
      }
      return {
        seed: function (w, h) { frames = []; for (var i = 0; i < 12; i++) frames.push(phone(w, h, true)); },
        step: function (ctx, t, dt, w, h) {
          frames.forEach(function (frame, index) {
            frame.y -= frame.vy * dt; frame.turn += frame.spin * dt;
            var tall = frame.w * 16 / 9;
            if (frame.y < -tall) frames[index] = phone(w, h, false);
            ctx.save();
            ctx.translate(frame.x, frame.y);
            ctx.rotate(frame.turn);
            ctx.strokeStyle = 'rgba(' + accent + ',' + frame.alpha + ')';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            if (ctx.roundRect) ctx.roundRect(-frame.w / 2, -tall / 2, frame.w, tall, frame.w * 0.16); else ctx.rect(-frame.w / 2, -tall / 2, frame.w, tall);
            ctx.stroke();
            ctx.fillStyle = 'rgba(' + accent + ',' + frame.alpha * 1.4 + ')';
            var s = frame.w * 0.16;
            ctx.beginPath(); ctx.moveTo(-s * 0.7, -s); ctx.lineTo(s, 0); ctx.lineTo(-s * 0.7, s); ctx.closePath(); ctx.fill();   // its play button
            ctx.restore();
          });
          if (Math.random() < 0.12) sparks.push({ x: rand(0, w), y: h + 10, vy: rand(30, 70), life: 1, size: rand(3, 6) });
          sparks = sparks.filter(function (spark) {
            spark.y -= spark.vy * dt; spark.life -= dt * 0.25;
            ctx.strokeStyle = 'rgba(' + accent + ',' + 0.35 * spark.life + ')';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(spark.x - spark.size, spark.y); ctx.lineTo(spark.x + spark.size, spark.y);
            ctx.moveTo(spark.x, spark.y - spark.size); ctx.lineTo(spark.x, spark.y + spark.size);
            ctx.stroke();
            return spark.life > 0 && spark.y > -10;
          });
        }
      };
    },

    flights: function (accent) {
      var stars = [], flights = [], pings = [], next = 600;
      return {
        seed: function (w, h) { stars = []; for (var i = 0; i < 70; i++) stars.push({ x: rand(0, w), y: rand(0, h), r: rand(0.6, 1.6), phase: rand(0, 6.3) }); },
        step: function (ctx, t, dt, w, h) {
          ctx.strokeStyle = 'rgba(' + accent + ', 0.05)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          for (var gx = 1; gx < 12; gx++) { var x = gx * w / 12; ctx.moveTo(x, 0); ctx.quadraticCurveTo(x + (x - w / 2) * 0.12, h / 2, x, h); }   // meridians
          for (var gy = 1; gy < 7; gy++) { var y = gy * h / 7; ctx.moveTo(0, y); ctx.lineTo(w, y); }
          ctx.stroke();
          stars.forEach(function (star) {
            ctx.fillStyle = 'rgba(244, 244, 242,' + (0.12 + 0.18 * (0.5 + 0.5 * Math.sin(t / 700 + star.phase))) + ')';
            ctx.beginPath(); ctx.arc(star.x, star.y, star.r, 0, 6.3); ctx.fill();
          });
          if (t > next) {
            var from = { x: rand(0.05, 0.95) * w, y: rand(0.15, 0.9) * h };
            var to = { x: rand(0.05, 0.95) * w, y: rand(0.15, 0.9) * h };
            var lift = Math.hypot(to.x - from.x, to.y - from.y) * 0.35;
            flights.push({ from: from, to: to, via: { x: (from.x + to.x) / 2, y: Math.min(from.y, to.y) - lift }, p: 0, speed: rand(0.18, 0.3), fade: 1 });
            next = t + rand(1400, 3200);
          }
          function at(f, p) {
            var q = 1 - p;
            return { x: q * q * f.from.x + 2 * q * p * f.via.x + p * p * f.to.x, y: q * q * f.from.y + 2 * q * p * f.via.y + p * p * f.to.y };
          }
          flights = flights.filter(function (f) {
            if (f.p < 1) { f.p = Math.min(1, f.p + f.speed * dt); if (f.p === 1) pings.push({ x: f.to.x, y: f.to.y, life: 1 }); }
            else f.fade -= dt * 0.8;
            ctx.setLineDash([4, 6]);
            ctx.strokeStyle = 'rgba(' + accent + ',' + 0.45 * f.fade + ')';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            for (var k = 0; k <= 40; k++) { var point = at(f, f.p * k / 40); if (k) ctx.lineTo(point.x, point.y); else ctx.moveTo(point.x, point.y); }
            ctx.stroke();
            ctx.setLineDash([]);
            if (f.p < 1) {
              var head = at(f, f.p);
              ctx.fillStyle = 'rgba(' + accent + ', 0.95)';
              ctx.beginPath(); ctx.arc(head.x, head.y, 3, 0, 6.3); ctx.fill();
            }
            return f.fade > 0;
          });
          pings = pings.filter(function (ping) {
            ping.life -= dt * 0.9;
            ctx.strokeStyle = 'rgba(' + accent + ',' + 0.6 * ping.life + ')';
            ctx.lineWidth = 1.5;
            ctx.beginPath(); ctx.arc(ping.x, ping.y, 4 + (1 - ping.life) * 26, 0, 6.3); ctx.stroke();
            return ping.life > 0;
          });
        }
      };
    },

    record: function () {
      var red = '224, 57, 46', specks = [];
      return {
        seed: function () {},
        step: function (ctx, t, dt, w, h) {
          var mid = h - 46, bars = Math.floor(w / 9);   // along the very bottom, under the footer line
          ctx.fillStyle = 'rgba(' + red + ', 0.22)';
          for (var i = 0; i < bars; i++) {
            var x = i * 9;
            var level = Math.abs(Math.sin(i * 0.21 + t / 380) * 0.55 + Math.sin(i * 0.07 - t / 610) * 0.35 + Math.sin(i * 0.53 + t / 170) * 0.2);
            var bar = 3 + level * 34;
            ctx.fillRect(x, mid - bar, 4, bar * 2);
          }
          if (Math.random() < 0.2) specks.push({ x: rand(0, w), y: h, vy: rand(20, 55), life: 1, r: rand(1, 2.6) });
          specks = specks.filter(function (speck) {
            speck.y -= speck.vy * dt; speck.life -= dt * 0.3;
            ctx.fillStyle = 'rgba(' + red + ',' + 0.5 * speck.life + ')';
            ctx.beginPath(); ctx.arc(speck.x, speck.y, speck.r, 0, 6.3); ctx.fill();
            return speck.life > 0;
          });
        }
      };
    }
  };

  function startSkies() {
    var accent = getComputedStyle(document.body).getPropertyValue('--accent-rgb').trim() || '224, 57, 46';
    document.querySelectorAll('canvas[data-sky]').forEach(function (canvas) {
      var make = SKY_THEMES[canvas.dataset.sky];
      if (!make || !canvas.getContext) return;
      var theme = make(accent);
      var ctx = canvas.getContext('2d');
      var width = 0, height = 0;
      function size() {
        var ratio = Math.min(window.devicePixelRatio || 1, 1);
        width = canvas.offsetWidth; height = canvas.offsetHeight;
        canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        theme.seed(width, height);
      }
      size();
      if (reducedMotion) { theme.step(ctx, 0, 0, width, height); return; }
      var running = false, last = 0, clock = 0;
      function frame(now) {
        if (!running) return;
        requestAnimationFrame(frame);
        if (now - last < 30) return;
        var dt = Math.min((now - last) / 1000, 0.05);
        last = now; clock += dt * 1000;
        ctx.clearRect(0, 0, width, height);
        theme.step(ctx, clock, dt, width, height);
      }
      new IntersectionObserver(function (entries) {
        var visible = entries[0].isIntersecting;
        if (visible && !running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
        if (!visible) running = false;
      }).observe(canvas);
      var resizeTimer = null;
      window.addEventListener('resize', function () {
        if (touchScreen && canvas.offsetWidth === width) return;   // only the address bar hiding or showing
        clearTimeout(resizeTimer); resizeTimer = setTimeout(size, 200);
      });
    });
  }

  /* ---------- home: the viewfinder's timecode ----------
     Counts hours:minutes:seconds:frames at 24 frames a second from the
     moment the page opens, as a camera does once REC is pressed. */

  function runTimecode() {
    var slot = document.querySelector('.vf-timecode');
    if (!slot || reducedMotion) return;
    var start = performance.now();
    var hero = document.querySelector('.hero');
    function two(n) { return (n < 10 ? '0' : '') + n; }
    setInterval(function () {
      if (hero.getBoundingClientRect().top < -40) return;   // paused once scrolling starts, like the photos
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

  /* ---------- Travel: a photo opens full screen ----------
     Click (or Enter on) a photo to see it big with its title and date;
     the arrow keys step through the photos, and Esc, a click or the ×
     close it. Videos keep their link to YouTube. */
  function expandPhotos() {
    var photos = Array.prototype.slice.call(document.querySelectorAll('.place-media li > img'));
    if (!photos.length || !window.HTMLDialogElement) return;
    var view = document.createElement('dialog');
    view.className = 'photo-view';
    view.setAttribute('aria-label', 'Photo');
    // Built from elements: the pages' Trusted Types policy refuses innerHTML.
    function make(tag, parent, className) {
      var element = document.createElement(tag);
      if (className) element.className = className;
      parent.appendChild(element);
      return element;
    }
    var close = make('button', view, 'photo-view-close');
    close.type = 'button';
    close.setAttribute('aria-label', 'Close');
    close.textContent = '×';
    var figure = make('figure', view);
    var big = make('img', figure);
    big.alt = '';
    var caption = make('figcaption', figure);
    var captionTitle = make('strong', caption);
    var captionWhen = make('span', caption);
    document.body.appendChild(view);
    var current = 0;
    function show(index) {
      current = (index + photos.length) % photos.length;
      var photo = photos[current], item = photo.parentNode;
      var title = item.querySelector('.media-title'), when = item.querySelector('.media-when');
      big.src = photo.currentSrc || photo.src;
      big.alt = photo.alt;
      captionTitle.textContent = title ? title.textContent : photo.alt;
      captionWhen.textContent = when ? when.textContent : '';
    }
    photos.forEach(function (photo, index) {
      photo.tabIndex = 0;
      photo.setAttribute('role', 'button');
      photo.setAttribute('aria-label', 'Open photo: ' + photo.alt);
      function open() { show(index); view.showModal(); }
      photo.addEventListener('click', open);
      photo.addEventListener('keydown', function (event) {
        if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); open(); }
      });
    });
    view.addEventListener('click', function () { view.close(); });   // anywhere, the × included
    view.addEventListener('keydown', function (event) {
      if (event.key === 'ArrowRight') show(current + 1);
      if (event.key === 'ArrowLeft') show(current - 1);
    });
    view.addEventListener('close', function () { photos[current].focus(); });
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
  startSkies();
  revealOnArrival();
  underlineCurrentSection();
  expandPhotos();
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
  