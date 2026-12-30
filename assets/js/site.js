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

  // Scripted drawing waits while the page is scrolling, so nothing competes with it.
  var lastScroll = -Infinity;
  window.addEventListener('scroll', function () { lastScroll = performance.now(); }, { passive: true });
  function isScrolling() { return performance.now() - lastScroll < 150; }

  /* ---------- footer year ---------- */

  function fillCopyrightYear() {
    document.querySelectorAll('.year').forEach(function (slot) {
      slot.textContent = new Date().getFullYear();
    });
  }

  /* ---------- home: the hero photos take turns ----------
     Every HERO_TURN_MS the next .hero-photo takes over; the stylesheet owns
     the cross-fade. Reduced motion keeps the first photo; scrolling pauses it. */

  var HERO_TURN_MS = 3000;

  function rotateHeroPhotos() {
    var photos = document.querySelectorAll('.hero-photo');
    if (photos.length < 2 || reducedMotion) return;
    var active = 0;
    var hero = document.querySelector('.hero');
    setInterval(function () {
      if (isScrolling() || hero.classList.contains('is-off-screen')) return;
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
        if (document.hidden || isScrolling() || heading.closest('.is-off-screen')) return;
        flickerName(heading, faces);
      }, FLICKER_EVERY_MS);
    });
  }

  /* ---------- home: the door in focus plays its clip ----------
     The stylesheet's door-focus animation is the clock: each time a door's
     turn starts, its clip plays from the top and the others stop. A phone
     that refuses to play (Low Power Mode) keeps showing the photo. */

  // Returns play(clip): one clip of the list plays at a time; play(null) stops them.
  function takeTurns(clips) {
    var waiting = null;
    return function play(clip) {
      clearTimeout(waiting);
      // Starting a video is the one heavy moment here, so it waits for the scroll to settle.
      if (clip && isScrolling()) { waiting = setTimeout(play, 150, clip); return; }
      clips.forEach(function (other) { if (other !== clip) { other.pause(); other.classList.remove('is-playing'); } });
      if (!clip) return;
      clip.currentTime = 0;
      clip.play().then(function () { clip.classList.add('is-playing'); }).catch(function () {});
    };
  }

  function playDoorClips() {
    var doors = document.querySelector('.doors');
    if (!doors || reducedMotion) return;
    var clips = Array.prototype.slice.call(doors.querySelectorAll('.door-clip'));
    var play = takeTurns(clips);
    function onTurn(event) {
      if (event.animationName === 'door-focus') play(event.target.querySelector('.door-clip'));
    }
    doors.addEventListener('animationstart', onTurn);
    doors.addEventListener('animationiteration', onTurn);
    doors.querySelectorAll('.door').forEach(function (door) {
      door.addEventListener('pointerenter', function (event) {
        if (event.pointerType === 'mouse') play(door.querySelector('.door-clip'));
      });
    });
    new IntersectionObserver(function (entries) {
      if (!entries[0].isIntersecting) clips.forEach(function (clip) { clip.pause(); });
      else clips.forEach(function (clip) { if (clip.classList.contains('is-playing')) clip.play().catch(function () {}); });
    }).observe(doors);
  }

  /* ---------- home: going through a door ----------
     The link opens its page at once. All this does is mark the chosen door,
     and leave its edges for switchInPlace, so the page can open out
     of the door's frame (the stylesheet's @view-transition). */

  function openThroughDoor() {
    var doors = document.querySelector('.doors');
    if (!doors || reducedMotion) return;
    doors.addEventListener('click', function (event) {
      var door = event.target.closest('.door');
      if (!door || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      doors.querySelectorAll('.is-picked').forEach(function (other) { other.classList.remove('is-picked'); });
      door.classList.add('is-picked');
      door.querySelector('.door-clip').pause();
      var box = door.getBoundingClientRect();
      var edges = [box.top, window.innerWidth - box.right, window.innerHeight - box.bottom, box.left];
      try { sessionStorage.setItem('via-door', edges.map(function (edge) { return Math.max(0, Math.round(edge)); }).join(' ')); } catch (blocked) { /* the page still opens, with the plain melt */ }
    });
    // Put back as the page is left, so the Back button finds all three doors.
    window.addEventListener('pagehide', function () {
      doors.querySelectorAll('.is-picked').forEach(function (door) { door.classList.remove('is-picked'); });
    });
  }

  /* ---------- every page: tabs change the page in place ----------
     Work, UGC, Travel and Home are files of their own, but moving between
     them loads nothing: the other files are read ahead, and a tap swaps their
     contents into the page already open. A page once opened is kept as it was
     left. Whatever goes wrong here ends in an ordinary page load. */

  var PAGES = ['index', 'work', 'ugc', 'travel'];
  var here = location.href;
  var spots = {};     // how far down each address was when it was left

  function pushAddress(url) {
    if (url === location.href) return;
    history.scrollRestoration = 'manual';     // the browser would scroll the old page before the swap
    spots[here] = window.scrollY;
    history.pushState(null, '', url);
    here = location.href;
  }

  function pageOf(address) {
    var name = address.pathname.split('/').pop().replace(/\.html$/, '') || 'index';
    return PAGES.indexOf(name) < 0 ? '' : name;
  }

  function contentsOf(body) {
    return Array.prototype.filter.call(body.children, function (part) { return part.tagName !== 'SCRIPT'; });
  }

  function switchInPlace(show) {
    var root = document.documentElement;
    var version = document.querySelector('script[src]').getAttribute('src');
    var current = pageOf(location), wanted = current, latest = null, fetchedAt = 0;
    var fetched = {}, opened = {}, photos = [];
    if (!current) return;
    opened[current] = { title: document.title, move: document.body.dataset.titleMove, show: show };

    function fetchPage(name, done, failed) {
      var request = new XMLHttpRequest();     // not fetch: it hands back a parsed page, which Trusted Types allows
      request.open('GET', name + '.html');
      request.responseType = 'document';
      request.timeout = 8000;
      request.onload = function () {
        if (request.status !== 200 || !request.response) { failed(); return; }
        fetched[name] = request.response;
        done();
      };
      request.onerror = request.ontimeout = failed;
      request.send();
    }

    function swap(name, top, door) {
      document.querySelectorAll('.modal.is-open .modal-close, .viewer.is-open .viewer-close, .photo-view[open] .photo-view-close').forEach(function (button) { button.click(); });
      document.querySelectorAll('.is-picked').forEach(function (picked) { picked.classList.remove('is-picked'); });
      root.classList.toggle('via-door', Boolean(door));
      if (door) door.split(' ').forEach(function (edge, i) { root.style.setProperty('--door-' + 'trbl'[i], edge + 'px'); });

      var byKeyboard = document.activeElement.matches(':focus-visible');
      var old = opened[current], page = opened[name], isNew = !page;
      old.parts = contentsOf(document.body);
      old.width = window.innerWidth;
      if (isNew) page = opened[name] = { parts: contentsOf(fetched[name].body), title: fetched[name].title, move: fetched[name].body.dataset.titleMove };
      old.parts.forEach(function (part) { part.remove(); });
      document.body.dataset.titleMove = page.move;
      document.title = page.title;
      document.body.prepend.apply(document.body, page.parts);
      current = name;

      if (page.show) page.show();
      window.scrollTo({ top: top, behavior: 'instant' });
      if (isNew) page.show = startPage();
      else if (page.width !== window.innerWidth) window.dispatchEvent(new Event('resize'));     // turned or resized while away
      // A keyboard carries on from the new page's own tab.
      if (byKeyboard) (document.querySelector('.tabs [aria-current="page"]') || document.querySelector('.brand')).focus({ preventScroll: true });
    }

    function turnTo(name, top, isPlain) {
      wanted = name;
      if (!fetched[name] && !opened[name]) {
        fetchPage(name, function () { if (wanted === name) turnTo(name, top, isPlain); }, function () { if (wanted === name) location.reload(); });
        return;
      }
      // The site was updated since this page was opened: load it afresh.
      if (fetched[name] && fetched[name].querySelector('script[src]').getAttribute('src') !== version) { location.reload(); return; }
      var door = null;
      try { door = sessionStorage.getItem('via-door'); sessionStorage.removeItem('via-door'); } catch (blocked) { /* the plain change */ }
      if (isPlain || reducedMotion || !document.startViewTransition) { swap(name, top, null); return; }
      var change = latest = document.startViewTransition(function () { swap(name, top, door); });
      change.ready.catch(function () {});     // a quicker second tap cuts the first one's animation short
      change.finished.then(function () { if (latest === change) root.classList.remove('via-door'); }, function () { location.reload(); });
    }

    document.addEventListener('click', function (event) {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      var link = event.target.closest('a[href]');
      if (!link || link.target || link.hasAttribute('download') || link.origin !== location.origin) return;
      var name = pageOf(link);
      if (!name) return;
      if (name === wanted && link.hash) {     // further down this page: the browser goes there itself
        spots[here] = window.scrollY;
        here = link.href;
        return;
      }
      event.preventDefault();
      pushAddress(link.href);
      if (name !== wanted) { turnTo(name, 0); return; }
      if (opened[name] && opened[name].show) opened[name].show();
      window.scrollTo({ top: 0 });
    });

    window.addEventListener('popstate', function (event) {
      if (here === location.href) return;
      spots[here] = window.scrollY;
      here = location.href;
      var name = pageOf(location);
      if (name !== wanted) { turnTo(name, spots[here] || 0, event.hasUAVisualTransition); return; }     // a swipe back brings its own animation
      if (opened[name] && opened[name].show) opened[name].show();
      if (here in spots) window.scrollTo({ top: spots[here], behavior: 'instant' });
    });
    window.addEventListener('pagehide', function () { history.scrollRestoration = 'auto'; });     // a refresh, or coming back from another site

    // Read again when someone returns much later, to notice an updated site.
    function readAhead() {
      if (document.hidden || Date.now() - fetchedAt < 540000) return;
      fetchedAt = Date.now();
      PAGES.forEach(function (name) { if (name !== current || photos.length) fetchPage(name, function () {}, function () {}); });
      if (!photos.length) photos = ['work/dj-senika-backdrop.jpg', 'hero/jeju-coast-at-dusk.jpg'].map(function (file) {
        var photo = new Image();
        photo.src = 'assets/images/' + file;
        return photo;
      });
    }
    window.addEventListener('load', function () { setTimeout(readAhead, 600); });
    document.addEventListener('visibilitychange', readAhead);
  }

  /* ---------- home: a refresh starts at the top ----------
     The browser would otherwise reopen halfway between the photo and the doors. */

  function refreshFromTop() {
    var visit = performance.getEntriesByType('navigation')[0];
    if (!document.querySelector('.hero') || !visit || visit.type !== 'reload') return;
    history.scrollRestoration = 'manual';
    window.scrollTo({ top: 0, behavior: 'instant' });     // switchInPlace puts the setting back as the site is left
  }

  /* ---------- home: the photo and the doors rest while off screen ---------- */

  function pauseOffScreen() {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) { entry.target.classList.toggle('is-off-screen', !entry.isIntersecting); });
    });
    document.querySelectorAll('.hero, .choose').forEach(function (section) { observer.observe(section); });
  }

  /* ---------- Travel: the map ----------
     The .region is one picture made of two parts of the world, North America
     and Asia, joined side by side; travel.html has the edges of each part
     (Mercator projection). Every place in the list
     under it that falls inside a part gets a small round copy of its
     photo, tied to its spot; choosing it is choosePlace's job. Photos that would overlap push each other apart.
     shortcut: a place outside both parts (Europe, say) gets no photo until
     the picture is cut again, wider. */

  function mercator(latitude) { return Math.log(Math.tan(Math.PI / 4 + latitude * Math.PI / 360)); }

  function svgPart(tag, attributes, parent) {
    var part = document.createElementNS('http://www.w3.org/2000/svg', tag);
    Object.keys(attributes).forEach(function (name) { part.setAttribute(name, attributes[name]); });
    parent.appendChild(part);
    return part;
  }

  function makeSpot(place, region) {
    var x, y;
    var isInside = region.dataset.parts.split(',').some(function (part) {
      var edge = part.trim().split(' ').map(Number), top = mercator(edge[2]);   // west, east, north, south, start, end
      x = (place.dataset.lon - edge[0]) / (edge[1] - edge[0]);
      y = (top - mercator(+place.dataset.lat)) / (top - mercator(edge[3]));
      if (x < 0 || x > 1 || y < 0 || y > 1) return false;
      x = edge[4] + x * (edge[5] - edge[4]);
      return true;
    });
    if (!isInside) return null;
    var link = document.createElement('a');
    link.className = 'spot';
    link.href = place.hash;
    var photo = document.createElement('img');
    photo.alt = '';
    photo.loading = 'lazy';
    photo.decoding = 'async';
    photo.src = place.querySelector('img').getAttribute('src');
    link.appendChild(photo);
    link.appendChild(document.createTextNode(place.querySelector('strong').textContent));
    region.appendChild(link);
    return { link: link, x: x, y: y };
  }

  // Each photo starts just above its spot; overlapping pairs then move apart
  // along whichever way is shorter, a little each round, and nothing leaves
  // the picture.
  function layOutSpots(region, spots, strings) {
    var width = region.clientWidth, height = region.clientHeight, gap = 6;
    spots.forEach(function (spot) {
      spot.w = spot.link.offsetWidth; spot.h = spot.link.offsetHeight;
      spot.left = spot.x * width; spot.top = spot.y * height - spot.h * 0.65;
    });
    for (var round = 0; round < 300; round++) {
      spots.forEach(function (a, i) {
        spots.slice(i + 1).forEach(function (b) {
          var dx = b.left - a.left, dy = b.top - a.top;
          var overX = (a.w + b.w) / 2 + gap - Math.abs(dx), overY = (a.h + b.h) / 2 + gap - Math.abs(dy);
          if (overX <= 0 || overY <= 0) return;
          if (overX < overY) { var x = (dx < 0 ? -overX : overX) / 2; a.left -= x; b.left += x; }
          else { var y = (dy < 0 ? -overY : overY) / 2; a.top -= y; b.top += y; }
        });
        // Off every spot as well, or a photo hides where it (or a neighbour) belongs.
        spots.forEach(function (spot) {
          var dx = a.left - spot.x * width, dy = a.top - spot.y * height;
          var overX = a.w / 2 + gap - Math.abs(dx), overY = a.h / 2 + gap - Math.abs(dy);
          if (overX <= 0 || overY <= 0) return;
          if (overX < overY || round > 150) a.left += dx < 0 ? -overX : overX;     // still stuck between two spots: step aside
          else a.top += dy < 0 ? -overY : overY;
        });
        a.left = Math.min(Math.max(a.left, a.w / 2 + gap), width - a.w / 2 - gap);
        a.top = Math.min(Math.max(a.top, a.h / 2 + gap), height - a.h / 2 - gap);
      });
    }
    strings.textContent = '';
    spots.forEach(function (spot) {
      spot.link.style.left = spot.left + 'px';
      spot.link.style.top = spot.top + 'px';
      var x = spot.x * width, y = spot.y * height;
      svgPart('line', { x1: x, y1: y, x2: spot.left, y2: spot.top }, strings);
      svgPart('circle', { cx: x, cy: y, r: 2.5 }, strings);
    });
  }

  function drawMap() {
    var places = Array.prototype.slice.call(document.querySelectorAll('.place-list [data-lat]'));
    document.querySelectorAll('.region').forEach(function (region) {
      var strings = svgPart('svg', { 'class': 'strings', 'aria-hidden': 'true' }, region);
      var spots = places.map(function (place) { return makeSpot(place, region); }).filter(Boolean);
      function layOut() { if (region.isConnected) layOutSpots(region, spots, strings); }
      layOut();
      document.fonts.ready.then(layOut);
      window.addEventListener('resize', layOut);
      if (reducedMotion || !isBelowScreen(region)) return;
      region.classList.add('is-empty');
      whenFirstSeen([region], 0.1, function () { region.classList.replace('is-empty', 'is-filling'); });
    });
  }

  /* ---------- Travel: choosing a place ----------
     A place on the map or in the wall under it leaves only its own photos and
     vlogs on the page; each tile says how much it holds. The address keeps the choice (travel.html#seoul), so
     Back and shared links work. */

  function choosePlace() {
    var list = document.querySelector('.place-list');
    if (!list) return;
    var status = document.querySelector('.place-status'), vlogs = document.querySelector('.vlogs');
    var links = document.querySelectorAll('.place-list a, .spot');

    function count(name, key) {
      var found = document.querySelectorAll('.' + name + 's > [data-place="' + key + '"]').length;
      return found ? found + ' ' + name + (found > 1 ? 's' : '') : '';
    }
    function counts(key) { return [count('photo', key), count('vlog', key), count('edit', key)].filter(Boolean).join(' · '); }
    list.querySelectorAll('[data-lat]').forEach(function (tile) {
      var line = document.createElement('span');
      line.className = 'place-count';
      line.textContent = counts(tile.hash.slice(1));
      tile.appendChild(line);
    });

    var more = document.createElement('button');
    more.type = 'button';
    more.className = 'btn vlogs-more';
    more.textContent = 'Show all ' + vlogs.children.length + ' vlogs';
    more.addEventListener('click', function () {
      vlogs.classList.remove('is-short');
      more.remove();
      vlogs.children[8].querySelector('a').focus({ preventScroll: true });
    });
    vlogs.classList.add('is-short');
    vlogs.after(more);

    function addLink(text, href) {
      var link = document.createElement('a');
      link.href = href;
      link.rel = 'noopener noreferrer';
      link.textContent = text;
      status.append(link, ' ');
      return link;
    }

    function show() {
      var chosen = Array.prototype.find.call(list.querySelectorAll('[data-lat]'), function (link) { return link.hash === location.hash; });
      var key = chosen ? chosen.hash.slice(1) : '';
      document.querySelectorAll('.photos > li, .vlogs > li').forEach(function (item) { item.hidden = Boolean(key) && item.dataset.place !== key; });
      vlogs.classList.toggle('is-short', !key && more.isConnected);
      more.hidden = Boolean(key);
      links.forEach(function (link) {
        if (link.hash === (chosen ? chosen.hash : '#places')) link.setAttribute('aria-current', 'true');
        else link.removeAttribute('aria-current');
      });
      ['photos', 'vlogs'].forEach(function (name) {
        document.getElementById(name).hidden = !document.querySelector('.' + name + ' > li:not([hidden])');
      });
      list.classList.toggle('is-chosen', Boolean(chosen));
      status.textContent = '';
      if (chosen) {
        var title = document.createElement('strong');
        title.textContent = chosen.querySelector('strong').textContent;
        status.append(title, ' ' + counts(key) + ' ');
        document.querySelectorAll('.edits [data-place="' + key + '"]').forEach(function (edit) {
          addLink('Watch ' + edit.querySelector('.edit-title').textContent + ' ↗', edit.querySelector('a').href).target = '_blank';
        });
        addLink('Show everywhere', '#places').addEventListener('click', choose);
      }
      return chosen;
    }

    function choose(event) {
      if (event.metaKey || event.ctrlKey || event.shiftKey) return;
      event.preventDefault();
      pushAddress(event.currentTarget.href);
      (show() ? status : list).scrollIntoView();
    }
    links.forEach(function (link) { link.addEventListener('click', choose); });
    if (show()) status.scrollIntoView();
    return show;     // switchInPlace calls it when the address changes
  }

  /* ---------- Travel: the edits' silent previews ----------
     The big one plays while it is on screen, another when it is pointed at.
     On phones the one in the middle of the screen plays. */

  function playEdits() {
    var clips = Array.prototype.slice.call(document.querySelectorAll('.edit-clip'));
    if (!clips.length || reducedMotion) return;
    var play = takeTurns(clips);
    var isNarrow = window.matchMedia('(max-width: 860px)').matches;
    var inView = null;
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) inView = entry.target;
        else if (inView === entry.target) inView = null;
      });
      play(inView);
    }, { rootMargin: '-40% 0px -40% 0px' });
    // A moment after opening, so the page arrives still and the clip does not compete with it.
    setTimeout(function () { (isNarrow ? clips : clips.slice(0, 1)).forEach(function (clip) { observer.observe(clip); }); }, 1200);
    clips.forEach(function (clip, index) {
      if (isNarrow || !index) return;
      clip.parentNode.addEventListener('pointerenter', function () { play(clip); });
      clip.parentNode.addEventListener('pointerleave', function () { play(inView); });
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

  // Only what is still below the screen may animate in. What the page opens on
  // is already painted, so hiding it to bring it back looks like a second load.
  function isBelowScreen(element) { return element.getBoundingClientRect().top >= window.innerHeight; }

  function revealOnArrival() {
    var waiting = [];
    document.querySelectorAll('[data-reveal]').forEach(function (block) {
      if (!reducedMotion && isBelowScreen(block)) waiting.push(block);
      else block.classList.add('is-in');
    });
    waiting.forEach(function (block) { block.classList.add('is-waiting'); });
    whenFirstSeen(waiting, 0.15, function (block) { block.classList.replace('is-waiting', 'is-in'); });
  }

  /* ---------- titles: each page has its own move ----------
     Each title's letters become spans (the heading keeps its words for
     screen readers through aria-label). The page's <body data-title-move>
     names its move, which plays when a title is first scrolled to; the ones
     the page opens on are already in place. Pointing at or tapping a film,
     swipe or flip title plays it again:
       type   home    typed out behind a blinking cursor, like a title card
       film   Work    a strip of film running sideways, a frame per letter
       swipe  UGC     phone screens, letters swiped up like a feed
       flip   Travel  a departure board: each letter flaps through the
                      alphabet before landing
     The stylesheet owns type; the others are run here. */

  var FLIP_CHARACTERS = 'ABCDEFGHIJKLNOPQRSTUVXYZ';     // no M or W: too wide for a tile
  var FLIP_TICK_MS = 55;

  function flipBoard(title) {
    title.querySelectorAll('.title-letter').forEach(function (letter, index) {
      var final = letter.textContent;
      var flips = 5 + index * 2;     // later letters keep flapping a little longer
      var count = 0;
      letter.style.width = getComputedStyle(letter).width;     // passing letters must not push the others about
      var timer = setInterval(function () {
        count += 1;
        letter.textContent = count >= flips ? final : FLIP_CHARACTERS[Math.floor(Math.random() * FLIP_CHARACTERS.length)];
        letter.animate([{ transform: 'rotateX(80deg)' }, { transform: 'rotateX(0deg)' }], { duration: FLIP_TICK_MS, easing: 'ease-out' });
        if (count >= flips) { clearInterval(timer); letter.style.width = ''; }
      }, FLIP_TICK_MS);
    });
  }

  // Lays random letters behind the real one, to the left (film) or above
  // (swipe), and slides the row along until the real one is in the tile. Only
  // the row moves, so nothing is painted again; all sizes are read first.
  function runReel(title, isFilm) {
    var letters = Array.prototype.slice.call(title.querySelectorAll('.title-letter'));
    var sizes = letters.map(function (letter) { return isFilm ? letter.offsetWidth : letter.offsetHeight; });
    letters.forEach(function (letter, index) {
      var final = letter.textContent, size = sizes[index];
      var steps = (isFilm ? 4 : 3) + Math.ceil(index / 2);     // later letters stop a little later
      function at(step) { return (isFilm ? 'translateX(' : 'translateY(') + step * size + 'px)'; }
      var reel = document.createElement('span');
      reel.className = 'title-reel';
      reel.textContent = final;
      for (var step = 1; step <= steps; step++) {
        var passing = document.createElement('span');
        passing.textContent = pick(FLIP_CHARACTERS);
        passing.style[isFilm ? 'left' : 'top'] = -step * size + 'px';
        reel.appendChild(passing);
      }
      if (isFilm) {     // its sprocket holes: how far they reach, and four to a frame
        reel.style.setProperty('--run', steps * size + 'px');
        reel.style.setProperty('--hole', size / 4 + 'px');
      }
      letter.textContent = '';
      letter.appendChild(reel);
      letter.classList.add('is-running');
      var frames = isFilm ? [{ transform: at(steps) }, { transform: at(0) }] : [];
      for (var left = steps; !isFilm && left >= 0; left--) frames.push({ transform: at(left), easing: 'cubic-bezier(0.5, 0, 0.1, 1)' });
      reel.animate(frames, isFilm ? { duration: 700 + index * 80, easing: 'cubic-bezier(0.2, 0.6, 0.2, 1)' } : { duration: steps * 180 })
        .onfinish = function () { letter.textContent = final; letter.classList.remove('is-running'); };
    });
  }

  function playTiles(title) {
    if (title.dataset.busy) return;
    title.dataset.busy = 'yes';
    setTimeout(function () { delete title.dataset.busy; }, 2200);     // longer than the longest title takes
    if (title.dataset.move === 'flip') flipBoard(title);
    else runReel(title, title.dataset.move === 'film');
  }

  function playTitles() {
    var move = document.body.dataset.titleMove;
    var titles = Array.prototype.slice.call(document.querySelectorAll('.chapter-title, .contact-title')).filter(isBelowScreen);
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
      if (move !== 'type') playTiles(title);
    });
    if (move === 'type') return;
    document.querySelectorAll('.is-split').forEach(function (title) {
      title.addEventListener('pointerenter', function () { playTiles(title); });
    });
  }

  /* ---------- the skies: moving backgrounds ----------
     Each <canvas data-sky="…"> gets one theme, drawn only while it is on
     screen; reduced motion draws one still frame. Colours come from the
     page's --accent-rgb, so each page's background matches its titles.
       bokeh    About: out-of-focus lights, film-strip meteors, flashes
       phones   UGC: vertical phone frames floating up like stories
       films    Work: the same, as widescreen film frames
       prints   Travel: the same, as photo prints
       record   Press record: a live audio waveform and rising specks
     Drawn at 1x, about 30 frames a second and not during a scroll, so
     scrolling stays smooth; only the soundwave (record) never stops.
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

  // Outlines floating slowly up the page. `ratio` is height to width; `draw`
  // adds what is inside a frame of width w and height h, centred on 0,0.
  function floatingFrames(ratio, minWidth, maxWidth, draw) {
    return function (accent) {
      var frames = [], sparks = [];
      function makeFrame(w, h, anywhere) {
        var width = rand(minWidth, maxWidth);
        return { x: rand(0, w), y: anywhere ? rand(0, h) : h + width * ratio, w: width, vy: rand(14, 30), turn: rand(-0.25, 0.25), spin: rand(-0.08, 0.08), alpha: rand(0.08, 0.18) };
      }
      return {
        seed: function (w, h) { frames = []; for (var i = 0; i < 12; i++) frames.push(makeFrame(w, h, true)); },
        step: function (ctx, t, dt, w, h) {
          frames.forEach(function (frame, index) {
            frame.y -= frame.vy * dt; frame.turn += frame.spin * dt;
            var tall = frame.w * ratio;
            if (frame.y < -tall) frames[index] = makeFrame(w, h, false);
            ctx.save();
            ctx.translate(frame.x, frame.y);
            ctx.rotate(frame.turn);
            ctx.strokeStyle = 'rgba(' + accent + ',' + frame.alpha + ')';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            if (ctx.roundRect) ctx.roundRect(-frame.w / 2, -tall / 2, frame.w, tall, frame.w * 0.16); else ctx.rect(-frame.w / 2, -tall / 2, frame.w, tall);
            ctx.stroke();
            ctx.fillStyle = 'rgba(' + accent + ',' + frame.alpha * 1.4 + ')';
            draw(ctx, frame.w, tall);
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
    };
  }
  function playMark(ctx, w, h) {
    var s = Math.min(w, h) * 0.16;
    ctx.beginPath(); ctx.moveTo(-s * 0.7, -s); ctx.lineTo(s, 0); ctx.lineTo(-s * 0.7, s); ctx.closePath(); ctx.fill();
  }
  function printPicture(ctx, w, h) {
    var edge = w * 0.09;
    ctx.strokeRect(-w / 2 + edge, -h / 2 + edge, w - edge * 2, h - edge * 4);   // the wide strip is at the bottom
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

    phones: floatingFrames(16 / 9, 34, 70, playMark),
    films: floatingFrames(9 / 16, 46, 90, playMark),
    prints: floatingFrames(1.2, 30, 58, printPicture),

    record: function (accent, canvas) {
      var red = '224, 57, 46', specks = [], mid = 0;
      var copy = canvas.parentNode.querySelector('.footer-copy');
      return {
        seed: function (w, h) { mid = (copy ? copy.offsetTop : h) - 52; },   // the bars reach 40px each way: just above the footer line
        step: function (ctx, t, dt, w, h) {
          var bars = Math.floor(w / 9);
          ctx.fillStyle = 'rgba(' + red + ', 0.22)';
          for (var i = 0; i < bars; i++) {
            var x = i * 9;
            var level = Math.abs(Math.sin(i * 0.21 + t / 380) * 0.55 + Math.sin(i * 0.07 - t / 610) * 0.35 + Math.sin(i * 0.53 + t / 170) * 0.2);
            var bar = 3 + level * 34;
            ctx.fillRect(x, mid - bar, 4, bar * 2);
          }
          if (Math.random() < dt * 6) specks.push({ x: rand(0, w), y: mid, vy: rand(20, 55), life: 1, r: rand(1, 2.6) });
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
      var theme = make(accent, canvas);
      var ctx = canvas.getContext('2d');
      var width = 0, height = 0;
      function size() {
        if (!canvas.isConnected) return;     // its page is put away
        var ratio = Math.min(window.devicePixelRatio || 1, 1);
        width = canvas.offsetWidth; height = canvas.offsetHeight;
        canvas.width = Math.round(width * ratio); canvas.height = Math.round(height * ratio);
        ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
        theme.seed(width, height);
      }
      size();
      if (reducedMotion) { theme.step(ctx, 0, 0, width, height); return; }
      // The soundwave is light to draw, and a stopped one shows: it is already moving when the scroll reaches it.
      var isWave = canvas.dataset.sky === 'record';
      var running = false, last = 0, clock = 0;
      function frame(now) {
        if (!running) return;
        requestAnimationFrame(frame);
        if (!isWave && (now - last < 30 || isScrolling())) return;
        var dt = Math.min((now - last) / 1000, 0.05);
        last = now; clock += dt * 1000;
        ctx.clearRect(0, 0, width, height);
        theme.step(ctx, clock, dt, width, height);
      }
      new IntersectionObserver(function (entries) {
        var visible = entries[0].isIntersecting;
        if (visible && !running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
        if (!visible) running = false;
      }, { rootMargin: isWave ? '100% 0px' : '0px' }).observe(canvas);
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
      if (isScrolling() || hero.classList.contains('is-off-screen')) return;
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
    var photos = Array.prototype.slice.call(document.querySelectorAll('.photos img'));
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
      current = index;
      var photo = photos[current], item = photo.parentNode;
      var title = item.querySelector('.media-title'), when = item.querySelector('.media-when');
      big.src = photo.currentSrc || photo.src;
      big.alt = photo.alt;
      captionTitle.textContent = title ? title.textContent : photo.alt;
      captionWhen.textContent = when ? when.textContent : '';
    }
    function step(by) {     // past the photos of other places, when one is chosen
      var next = current;
      do { next = (next + by + photos.length) % photos.length; } while (photos[next].parentNode.hidden);
      show(next);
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
      if (event.key === 'ArrowRight') step(1);
      if (event.key === 'ArrowLeft') step(-1);
    });
    view.addEventListener('close', function () { photos[current].focus(); });
  }

  /* ---------- start everything ---------- */

  // Runs once for each page, the first time it is on screen.
  function startPage() {
    fillCopyrightYear();
    rotateHeroPhotos();
    startNameFlicker();
    playDoorClips();
    openThroughDoor();
    pauseOffScreen();
    drawMap();
    var showPlace = choosePlace();
    playEdits();
    openResumeOnClick();
    deterVideoSaving();
    playTitles();
    runTimecode();
    startSkies();
    revealOnArrival();
    underlineCurrentSection();
    expandPhotos();
    startContactForm();
    return showPlace;
  }

  refreshFromTop();
  switchInPlace(startPage());
  // So a later Back or Forward to this page gets the plain melt.
  window.addEventListener('pagehide', function () { document.documentElement.classList.remove('via-door'); });
})();

/* ============================================================
   CONTACT MODAL — behaviour
   The original, started by startPage() for each page's own copy of the form.
   ============================================================ */
function startContactForm() {
    if (!document.getElementById('contact-modal')) return;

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
}
