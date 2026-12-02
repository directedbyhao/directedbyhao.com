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

  var PHOTO_TURN_MS = 5000;   // how long each photo stays on the camera's screen, its backdrop and the postcard

  /* ---------- footer year ---------- */

  function fillCopyrightYear() {
    document.querySelectorAll('.year').forEach(function (slot) {
      slot.textContent = new Date().getFullYear();
    });
  }

  /* ---------- the opening's backdrop: the screen's photo, blurred ----------
     A copy of the photos on the camera's screen fills the opening behind
     everything, so the screen's list in index.html is the only one to edit.
     Without scripts the opening keeps its plain ground. */

  function mirrorScreenPhotosIntoBackdrop() {
    var screen = document.querySelector('.camera-screen');
    var stage = document.querySelector('.opening-stage');
    if (!screen || !stage) return;
    var backdrop = document.createElement('div');
    backdrop.className = 'opening-backdrop';
    backdrop.setAttribute('aria-hidden', 'true');
    screen.querySelectorAll('.slide').forEach(function (photo) { backdrop.appendChild(photo.cloneNode()); });
    stage.insertBefore(backdrop, stage.firstChild);
  }

  /* ---------- photos taking turns: the camera's screen, its backdrop, the postcard ----------
     Every PHOTO_TURN_MS the next .slide in each frame takes over, all on one
     clock so the screen and its backdrop change together; the stylesheet
     owns the cross-fade. A frame's .stamp shows the current photo's
     data-place. A frame with one photo never changes. */

  function rotatePhotos() {
    var frames = Array.prototype.map.call(document.querySelectorAll('.camera-screen, .opening-backdrop, .postcard'), function (frame) {
      return { photos: frame.querySelectorAll('.slide'), stamp: frame.querySelector('.stamp'), activeIndex: 0 };
    });
    function showPlace(frame) {
      if (frame.stamp) frame.stamp.textContent = frame.photos[frame.activeIndex].dataset.place;
    }
    function advance(frame) {
      if (frame.photos.length < 2) return;
      frame.photos[frame.activeIndex].classList.remove('is-active');
      frame.activeIndex = (frame.activeIndex + 1) % frame.photos.length;
      frame.photos[frame.activeIndex].classList.add('is-active');
      showPlace(frame);
    }
    frames.forEach(showPlace);
    setInterval(function () { frames.forEach(advance); }, PHOTO_TURN_MS);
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
  mirrorScreenPhotosIntoBackdrop();
  rotatePhotos();
  openResumeOnClick();
  deterVideoSaving();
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

    // A send holds the modal open so the request cannot be orphaned midway.
    // The timeout is what guarantees that hold always ends: without it a
    // stalled network would trap the visitor in a box they cannot dismiss.
    var SEND_TIMEOUT_MS = 15000;
    var AUTO_CLOSE_MS = 2500;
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
      if (entry.message.length < 10) {
        showError('cf-message', 'A sentence or two, please.');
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

    function showSuccess() {
      head.hidden = true;
      form.hidden = true;
      success.hidden = false;
      box.setAttribute('aria-labelledby', 'contact-success-title');
      // Release the hold before scheduling the close, or closeModal bails.
      setSending(false);
      success.querySelector('button').focus();
      autoClose = setTimeout(closeModal, AUTO_CLOSE_MS);
    }

    function showFailure() {
      // Nothing was delivered, so keep the typed message on screen and
      // point at the email link already sitting below the button.
      setSending(false);
      formError.textContent =
        'That didn\u2019t go through. Please try again, or use the email link below.';
      submit.focus();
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

      entry._subject = entry.topic + ' \u2014 ' + entry.name;
      entry._gotcha  = form.querySelector('.hp').value;

      setSending(true);

      var abort = new AbortController();
      var expiry = setTimeout(function () { abort.abort(); }, SEND_TIMEOUT_MS);

      fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify(entry),
        signal: abort.signal,
        // Lets the request finish even if the visitor closes the tab first.
        keepalive: true
      })
        .then(function (response) {
          clearTimeout(expiry);
          if (!response.ok) throw new Error(response.status);
          showSuccess();
        })
        .catch(function () {
          clearTimeout(expiry);
          showFailure();
        });
    });
  })();
  