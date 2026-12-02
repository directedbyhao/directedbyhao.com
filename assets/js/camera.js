/* The opening's camera in 3D (an ES module, loaded after site.js).
   Where the opening shows its front still — a screen as wide as the still's
   <source> media query, with motion allowed and WebGL — the model takes over
   from the still in the same box. As the visitor scrolls it turns around
   like it is on a turntable, its screen showing the photo that is up on the
   camera's screen in the page, and the view pushes into that screen until
   it fills the window; then the viewfinder's shot takes over and the page
   carries on to Work. Anywhere else, or if anything fails, the still stays
   and the opening scrolls like any other section. */

const TEXT_FADE = [0.02, 0.12];       // stretches of the opening's scroll, 0 to 1
const TURN = [0.08, 0.5];
const PUSH = [0.5, 0.88];
const SCREEN_OVERLAY_FADE = [0.74, 0.86];  // the screen's REC bar leaves before the shot takes over
const SHOT_FADE = [0.88, 0.96];
const TURNED_VIEW = { polar_degrees: 88, azimuth_degrees: 0 };
const CENTRED_FRAME_HEIGHT_SHARE = 0.92;
const SCREEN_FILL_DISTANCE_MM = 105;  // from the screen, it slightly overfills the window
const RECORDED_SECONDS_AT_END = 12;
const FRAMES_PER_SECOND = 24;
const SCREEN_OVERLAY_BAR_PX = 86;     // the strip across the top of the camera's screen

const opening = document.getElementById('top');
const wide_still_source = opening && opening.querySelector('.opening-camera source');

if (wide_still_source && wants_live_camera(wide_still_source.media)) {
  start_live_camera().catch((error) => {
    console.error('The opening keeps its still: the 3D camera could not start.', error);
    stop_live_camera();
  });
}

function wants_live_camera(still_media_query) {
  if (!matchMedia(still_media_query).matches) return false;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  return Boolean(document.createElement('canvas').getContext('webgl2'));
}

async function start_live_camera() {
  // The opening takes its full scroll length straight away, holding the still
  // on its sticky stage while the model loads, so nothing below it moves later.
  const stage = opening.querySelector('.opening-stage');
  const still = opening.querySelector('.camera-still');
  const text = opening.querySelector('.opening-text');
  const screen_photos = Array.from(opening.querySelectorAll('.camera-screen .slide'));
  const canvas = document.createElement('canvas');
  canvas.className = 'opening-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  stage.append(canvas);
  const shot = build_viewfinder_shot();
  stage.append(shot.element);
  opening.classList.add('opening--live');

  const [THREE, camera_scene_module, glb_bytes] = await Promise.all([
    import('../vendor/three.module.min.js'),
    import('./camera-scene.js'),
    fetch_model_bytes('assets/models/a7iii.glb'),
  ]);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const { scene, pivot, screen_canvas, screen_texture } = await camera_scene_module.build_camera_scene(THREE, renderer, glb_bytes);
  const { REST_VIEW, SCREEN, VERTICAL_FIELD_OF_VIEW_DEGREES, compute_eye_position } = camera_scene_module;
  const view = new THREE.PerspectiveCamera(VERTICAL_FIELD_OF_VIEW_DEGREES, 1, 1, 5000);

  const rest_target = new THREE.Vector3(0, REST_VIEW.target_y_mm, 0);
  const turned_screen_centre = new THREE.Vector3(-SCREEN.x_mm, SCREEN.y_mm, -SCREEN.z_mm);
  const screen_eye = turned_screen_centre.clone().add(new THREE.Vector3(0, 0, SCREEN_FILL_DISTANCE_MM));
  const eye = new THREE.Vector3();
  const target = new THREE.Vector3();
  let rest_frame = null;
  let drawn_screen_state = '';
  let frame_requested = false;
  let opening_on_screen = true;

  function measure_rest_frame() {
    const stage_box = stage.getBoundingClientRect();
    const still_box = still.getBoundingClientRect();
    rest_frame = { x: still_box.left - stage_box.left, y: still_box.top - stage_box.top, width: still_box.width, height: still_box.height };
    renderer.setSize(stage.clientWidth, stage.clientHeight, false);
  }

  function render_at(progress) {
    const stage_width = stage.clientWidth;
    const stage_height = stage.clientHeight;
    const turn = ease_in_out(stretch(progress, TURN));
    const push = ease_in_out(stretch(progress, PUSH));
    const centred_frame = centre_frame_like(rest_frame, stage_width, stage_height);
    const whole_stage = { x: 0, y: 0, width: stage_width, height: stage_height };
    apply_frame(view, mix_frames(mix_frames(rest_frame, centred_frame, turn), whole_stage, push), stage_width, stage_height);

    pivot.rotation.y = Math.PI * turn;
    const turned_eye = compute_eye_position(THREE,
      mix(REST_VIEW.polar_degrees, TURNED_VIEW.polar_degrees, turn),
      mix(REST_VIEW.azimuth_degrees, TURNED_VIEW.azimuth_degrees, turn),
      REST_VIEW.distance_mm, REST_VIEW.target_y_mm);
    eye.lerpVectors(turned_eye, screen_eye, ease_in(stretch(progress, PUSH)));
    target.lerpVectors(rest_target, turned_screen_centre, push);
    view.position.copy(eye);
    view.lookAt(target);

    const active_photo = screen_photos.find((photo) => photo.classList.contains('is-active')) || screen_photos[0];
    const recorded_seconds = stretch(progress, PUSH) * RECORDED_SECONDS_AT_END;
    const overlay_opacity = 1 - stretch(progress, SCREEN_OVERLAY_FADE);
    const screen_state = `${active_photo.src}|${push > 0}|${Math.floor(recorded_seconds * FRAMES_PER_SECOND)}|${overlay_opacity.toFixed(2)}`;
    if (screen_state !== drawn_screen_state) {
      draw_live_view(screen_canvas, active_photo, push > 0, recorded_seconds, overlay_opacity);
      screen_texture.needsUpdate = true;
      drawn_screen_state = screen_state;
    }
    renderer.render(scene, view);

    text.style.opacity = String(1 - stretch(progress, TEXT_FADE));
    text.style.visibility = progress >= TEXT_FADE[1] ? 'hidden' : '';
    shot.show(active_photo, stretch(progress, SHOT_FADE), recorded_seconds);
  }

  function request_frame() {
    if (frame_requested || !opening_on_screen) return;
    frame_requested = true;
    requestAnimationFrame(() => {
      frame_requested = false;
      render_at(scroll_progress_through(opening));
    });
  }

  measure_rest_frame();
  render_at(scroll_progress_through(opening));
  opening.classList.add('opening--ready');

  addEventListener('scroll', request_frame, { passive: true });
  addEventListener('resize', () => { measure_rest_frame(); request_frame(); });
  new IntersectionObserver((entries) => {
    opening_on_screen = entries.some((entry) => entry.isIntersecting);
    request_frame();
  }).observe(opening);
  new MutationObserver(request_frame).observe(opening.querySelector('.camera-screen'), { attributes: true, subtree: true, attributeFilter: ['class'] });
}

async function fetch_model_bytes(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url} answered HTTP ${response.status}`);
  return response.arrayBuffer();
}

function stop_live_camera() {
  opening.classList.remove('opening--live', 'opening--ready');
  opening.querySelectorAll('.opening-canvas, .viewfinder-shot').forEach((element) => element.remove());
}

// How far the visitor has scrolled through a tall section: 0 at its top, 1
// when its bottom meets the bottom of the window.
function scroll_progress_through(section) {
  const box = section.getBoundingClientRect();
  return clamp_unit(-box.top / (box.height - innerHeight));
}

function stretch(progress, [from, to]) { return clamp_unit((progress - from) / (to - from)); }
function clamp_unit(value) { return Math.min(1, Math.max(0, value)); }
function mix(from, to, amount) { return from + (to - from) * amount; }
function ease_in(amount) { return amount * amount * amount; }
function ease_in_out(amount) { return amount < 0.5 ? 4 * amount * amount * amount : 1 - Math.pow(-2 * amount + 2, 3) / 2; }

function mix_frames(from, to, amount) {
  return {
    x: mix(from.x, to.x, amount),
    y: mix(from.y, to.y, amount),
    width: mix(from.width, to.width, amount),
    height: mix(from.height, to.height, amount),
  };
}

// The rest frame's shape, centred in the stage and nearly as tall as it.
function centre_frame_like(frame, stage_width, stage_height) {
  const aspect = frame.width / frame.height;
  const height = Math.min(stage_height * CENTRED_FRAME_HEIGHT_SHARE, stage_width / aspect);
  const width = height * aspect;
  return { x: (stage_width - width) / 2, y: (stage_height - height) / 2, width, height };
}

// Draws the scene as if its picture were `frame`, placed at the frame's
// position in a canvas the size of the stage.
function apply_frame(view, frame, stage_width, stage_height) {
  view.aspect = frame.width / frame.height;
  view.setViewOffset(frame.width, frame.height, -frame.x, -frame.y, stage_width, stage_height);
  view.updateProjectionMatrix();
}

// The camera's live view: the photo, and over it the record state and its
// timecode at `overlay_opacity`.
function draw_live_view(canvas, photo, recording, recorded_seconds, overlay_opacity) {
  const context = canvas.getContext('2d');
  const width = canvas.width;
  const height = canvas.height;
  context.fillStyle = '#000';
  context.fillRect(0, 0, width, height);
  if (photo.complete && photo.naturalWidth) {
    const scale = Math.max(width / photo.naturalWidth, height / photo.naturalHeight);
    const drawn_width = photo.naturalWidth * scale;
    const drawn_height = photo.naturalHeight * scale;
    context.drawImage(photo, (width - drawn_width) / 2, (height - drawn_height) / 2, drawn_width, drawn_height);
  }
  context.globalAlpha = overlay_opacity;
  context.fillStyle = 'rgba(0, 0, 0, 0.25)';
  context.fillRect(0, 0, width, SCREEN_OVERLAY_BAR_PX);
  context.font = '600 36px "DM Mono", ui-monospace, monospace';
  context.textBaseline = 'middle';
  context.fillStyle = recording ? '#ff3b30' : '#f4f4f2';
  if (recording) {
    context.beginPath();
    context.arc(52, 44, 14, 0, Math.PI * 2);
    context.fill();
  }
  context.fillText(recording ? 'REC' : 'STBY', recording ? 78 : 40, 46);
  context.fillStyle = '#f4f4f2';
  context.fillText(format_timecode(recorded_seconds), 220, 46);
  context.globalAlpha = 1;
}

function format_timecode(seconds) {
  const whole_seconds = Math.floor(seconds);
  const frames = Math.floor((seconds - whole_seconds) * FRAMES_PER_SECOND);
  const two_digits = (value) => String(value).padStart(2, '0');
  return `00:00:${two_digits(whole_seconds)}:${two_digits(frames)}`;
}

// The shot the push lands in: the same photo over the whole window, with the
// viewfinder's corners, record mark and timecode on top.
function build_viewfinder_shot() {
  const element = document.createElement('div');
  element.className = 'viewfinder-shot';
  element.setAttribute('aria-hidden', 'true');
  const photo = document.createElement('img');
  photo.alt = '';
  const viewfinder = document.createElement('div');
  viewfinder.className = 'viewfinder';
  for (const corner of ['top-left', 'top-right', 'bottom-left', 'bottom-right']) {
    const mark = document.createElement('span');
    mark.className = `viewfinder-corner viewfinder-corner--${corner}`;
    viewfinder.append(mark);
  }
  const record = document.createElement('span');
  record.className = 'viewfinder-record mono';
  const timecode = document.createElement('span');
  timecode.className = 'viewfinder-timecode';
  record.append('REC ', timecode);
  viewfinder.append(record);
  element.append(photo, viewfinder);
  return {
    element,
    show(source_photo, opacity, recorded_seconds) {
      if (photo.src !== source_photo.src) photo.src = source_photo.src;
      element.style.opacity = String(opacity);
      timecode.textContent = format_timecode(recorded_seconds);
    },
  };
}
