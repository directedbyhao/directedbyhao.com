// Draws the opening's stills: the front one exactly as the 3D camera's first
// frame, and the back one turned around as the 3D camera turns, seen straight
// on and cropped to the camera, with where its screen sits on the picture as
// percentages.
import * as THREE from '../assets/vendor/three.module.min.js';
import { build_camera_scene, compute_eye_position, REST_VIEW, SCREEN, VERTICAL_FIELD_OF_VIEW_DEGREES } from '../assets/js/camera-scene.js';

const FRONT_SIZE = { width: 1600, height: 1200 };
const BACK_SIZE = { width: 2400, height: 1500 };
const BACK_FIELD_OF_VIEW_DEGREES = 18;
const BACK_FRAME_WIDTH_AT_SCREEN_MM = 180;
const BACK_CROP_PADDING_PX = 24;

const canvas = document.createElement('canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
const glb_bytes = await (await fetch('../assets/models/a7iii.glb')).arrayBuffer();
const { scene, pivot } = await build_camera_scene(THREE, renderer, glb_bytes);

renderer.setSize(FRONT_SIZE.width, FRONT_SIZE.height, false);
const front_view = new THREE.PerspectiveCamera(VERTICAL_FIELD_OF_VIEW_DEGREES, FRONT_SIZE.width / FRONT_SIZE.height, 1, 5000);
front_view.position.copy(compute_eye_position(THREE, REST_VIEW.polar_degrees, REST_VIEW.azimuth_degrees, REST_VIEW.distance_mm, REST_VIEW.target_y_mm));
front_view.lookAt(0, REST_VIEW.target_y_mm, 0);
renderer.render(scene, front_view);
show_picture('front-still', canvas.toDataURL('image/png'), 'The front still');

pivot.rotation.y = Math.PI;
renderer.setSize(BACK_SIZE.width, BACK_SIZE.height, false);
const back_view = new THREE.PerspectiveCamera(BACK_FIELD_OF_VIEW_DEGREES, BACK_SIZE.width / BACK_SIZE.height, 10, 3000);
const half_width_slope = Math.tan((BACK_FIELD_OF_VIEW_DEGREES / 2) * Math.PI / 180) * (BACK_SIZE.width / BACK_SIZE.height);
back_view.position.set(0, 0, -SCREEN.z_mm + (BACK_FRAME_WIDTH_AT_SCREEN_MM / 2) / half_width_slope);
back_view.lookAt(0, 0, 0);
renderer.render(scene, back_view);

const crop = crop_box_around_opaque_pixels(canvas, BACK_CROP_PADDING_PX);
const cropped = document.createElement('canvas');
cropped.width = crop.width;
cropped.height = crop.height;
cropped.getContext('2d').drawImage(canvas, crop.x, crop.y, crop.width, crop.height, 0, 0, crop.width, crop.height);
show_picture('back-still', cropped.toDataURL('image/png'), 'The back still');

const corner_on_picture = (x_sign, y_sign) => {
  const point = new THREE.Vector3(-(SCREEN.x_mm + x_sign * SCREEN.width_mm / 2), SCREEN.y_mm + y_sign * SCREEN.height_mm / 2, -SCREEN.z_mm).project(back_view);
  return { x: (point.x * 0.5 + 0.5) * BACK_SIZE.width - crop.x, y: (-point.y * 0.5 + 0.5) * BACK_SIZE.height - crop.y };
};
const top_left = corner_on_picture(1, 1);         // turned around, the screen's +x edge is on the left
const bottom_right = corner_on_picture(-1, -1);
const percent = (value, whole) => `${(value / whole * 100).toFixed(3)}%`;
document.getElementById('screen-position').textContent = [
  `picture: ${crop.width} × ${crop.height}`,
  `left: ${percent(top_left.x, crop.width)};`,
  `top: ${percent(top_left.y, crop.height)};`,
  `width: ${percent(bottom_right.x - top_left.x, crop.width)};`,
  `height: ${percent(bottom_right.y - top_left.y, crop.height)};`,
].join('\n');

function show_picture(slot_id, data_url, description) {
  const picture = document.createElement('img');
  picture.src = data_url;
  picture.alt = description;
  document.getElementById(slot_id).append(picture);
}

function crop_box_around_opaque_pixels(source, padding) {
  const copy = document.createElement('canvas');
  copy.width = source.width;
  copy.height = source.height;
  const context = copy.getContext('2d');
  context.drawImage(source, 0, 0);
  const alpha = context.getImageData(0, 0, copy.width, copy.height).data;
  let left = copy.width, top = copy.height, right = 0, bottom = 0;
  for (let y = 0; y < copy.height; y += 1) {
    for (let x = 0; x < copy.width; x += 1) {
      if (alpha[(y * copy.width + x) * 4 + 3] < 3) continue;
      left = Math.min(left, x); right = Math.max(right, x);
      top = Math.min(top, y); bottom = Math.max(bottom, y);
    }
  }
  return { x: left - padding, y: top - padding, width: right - left + 1 + 2 * padding, height: bottom - top + 1 + 2 * padding };
}
