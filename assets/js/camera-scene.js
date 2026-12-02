/* Hao's camera as a 3D scene: the model from assets/models/a7iii.glb, lit
   like a studio product shot, standing on its own shadow, with a screen on
   its back that a canvas draws. Shared by camera.js and by whatever renders
   the opening's still, so the two match. Units are millimetres; the camera
   faces +z. */

export const VERTICAL_FIELD_OF_VIEW_DEGREES = 22;

// Where the opening first shows the camera: front left, a little above.
export const REST_VIEW = { polar_degrees: 62, azimuth_degrees: -38, distance_mm: 470, target_y_mm: -4 };

// The rear screen, measured on the model: its centre, size and the plane it
// faces out of, in the pivot's frame before any turn.
export const SCREEN = { x_mm: 17.7, y_mm: -15.2, z_mm: -80.15, width_mm: 70, height_mm: 46.7 };

const MODEL_UNITS_TO_MM = 26.3;
const MODEL_CENTRE_Y_MM = -49;
const GROUND_Y_MM = -48.7;
const SCREEN_CANVAS_WIDTH_PX = 1050;
const SCREEN_CANVAS_HEIGHT_PX = 700;
const BODY_METALNESS = 0.4;   // the model marks the painted body as bare metal

export async function build_camera_scene(THREE, renderer, glb_bytes) {
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.3;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  scene.environment = build_studio_environment(THREE, renderer);
  scene.add(build_key_light(THREE));
  scene.add(build_ground_shadow(THREE));

  const pivot = new THREE.Group();
  const model = await parse_glb(THREE, glb_bytes);
  model.scale.setScalar(MODEL_UNITS_TO_MM);
  model.position.y = MODEL_CENTRE_Y_MM;
  model.traverse((part) => {
    if (!part.isMesh) return;
    part.castShadow = true;
    part.receiveShadow = true;
    part.material.metalness = BODY_METALNESS;
    part.material.envMapIntensity = 1.7;
  });
  pivot.add(model);
  scene.add(pivot);

  const screen = build_screen(THREE);
  pivot.add(screen.mesh);
  return { scene, pivot, screen_canvas: screen.canvas, screen_texture: screen.texture };
}

// The eye's position for a view given in degrees around the camera's centre.
export function compute_eye_position(THREE, polar_degrees, azimuth_degrees, distance_mm, target_y_mm) {
  const to_radians = Math.PI / 180;
  return new THREE.Vector3()
    .setFromSphericalCoords(distance_mm, polar_degrees * to_radians, azimuth_degrees * to_radians)
    .add(new THREE.Vector3(0, target_y_mm, 0));
}

function build_studio_environment(THREE, renderer) {
  const room = new THREE.Scene();
  room.add(new THREE.Mesh(new THREE.BoxGeometry(220, 220, 220), new THREE.MeshBasicMaterial({ color: 0x07070a, side: THREE.BackSide })));
  const add_softbox = (width, height, brightness, position, tint) => {
    const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    material.color.setRGB(tint[0] * brightness, tint[1] * brightness, tint[2] * brightness);
    const softbox = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material);
    softbox.position.set(position[0], position[1], position[2]);
    softbox.lookAt(0, 0, 0);
    room.add(softbox);
  };
  add_softbox(130, 60, 7, [0, 95, 15], [1, 1, 1]);
  add_softbox(26, 120, 5, [-100, 10, 35], [1, 1, 1]);
  add_softbox(22, 120, 3.2, [100, 20, -35], [0.72, 0.8, 1]);
  add_softbox(90, 34, 1.1, [0, -5, 105], [1, 1, 1]);
  add_softbox(70, 26, 1.4, [0, -100, 10], [1, 0.78, 0.66]);
  const generator = new THREE.PMREMGenerator(renderer);
  const environment = generator.fromScene(room, 0.015).texture;
  generator.dispose();
  return environment;
}

function build_key_light(THREE) {
  const key_light = new THREE.DirectionalLight(0xffffff, 2.2);
  key_light.position.set(-90, 220, 140);
  key_light.castShadow = true;
  key_light.shadow.mapSize.set(2048, 2048);
  Object.assign(key_light.shadow.camera, { left: -180, right: 180, top: 180, bottom: -180, near: 10, far: 700 });
  key_light.shadow.bias = -0.0004;
  key_light.shadow.normalBias = 0.5;
  return key_light;
}

function build_ground_shadow(THREE) {
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.ShadowMaterial({ opacity: 0.45 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = GROUND_Y_MM;
  ground.receiveShadow = true;
  return ground;
}

function build_screen(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = SCREEN_CANVAS_WIDTH_PX;
  canvas.height = SCREEN_CANVAS_HEIGHT_PX;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(SCREEN.width_mm, SCREEN.height_mm),
    new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }),
  );
  mesh.position.set(SCREEN.x_mm, SCREEN.y_mm, SCREEN.z_mm);
  mesh.rotation.y = Math.PI;
  return { canvas, texture, mesh };
}

// A binary glTF with one scene, read straight from its bytes: no fetch and
// no object URLs, so it needs nothing beyond the page's own policy.
async function parse_glb(THREE, glb_bytes) {
  const json_length = new DataView(glb_bytes).getUint32(12, true);
  const gltf = JSON.parse(new TextDecoder().decode(new Uint8Array(glb_bytes, 20, json_length)));
  const binary = glb_bytes.slice(20 + json_length + 8);
  const COMPONENTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
  const ARRAYS = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };

  const read_attribute = (accessor_index) => {
    const accessor = gltf.accessors[accessor_index];
    const view = gltf.bufferViews[accessor.bufferView];
    const components = COMPONENTS[accessor.type];
    const offset = (view.byteOffset || 0) + (accessor.byteOffset || 0);
    return new THREE.BufferAttribute(new ARRAYS[accessor.componentType](binary, offset, accessor.count * components), components);
  };
  const textures = await Promise.all(gltf.textures.map(async (texture_spec) => {
    const image = gltf.images[texture_spec.source];
    const view = gltf.bufferViews[image.bufferView];
    const blob = new Blob([new Uint8Array(binary, view.byteOffset || 0, view.byteLength)], { type: image.mimeType });
    const texture = new THREE.Texture(await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));
    texture.flipY = false;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = 8;
    texture.needsUpdate = true;
    return texture;
  }));
  const materials = gltf.materials.map((material_spec) => {
    const pbr = material_spec.pbrMetallicRoughness;
    const material = new THREE.MeshStandardMaterial({ metalness: 1, roughness: 1, side: THREE.DoubleSide });
    material.map = textures[pbr.baseColorTexture.index];
    material.map.colorSpace = THREE.SRGBColorSpace;
    material.metalnessMap = textures[pbr.metallicRoughnessTexture.index];
    material.roughnessMap = textures[pbr.metallicRoughnessTexture.index];
    return material;
  });
  const build_node = (node_index) => {
    const node_spec = gltf.nodes[node_index];
    const node = new THREE.Group();
    if (node_spec.matrix) {
      node.matrix.fromArray(node_spec.matrix);
      node.matrix.decompose(node.position, node.quaternion, node.scale);
    }
    if (node_spec.mesh !== undefined) {
      for (const primitive of gltf.meshes[node_spec.mesh].primitives) {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', read_attribute(primitive.attributes.POSITION));
        geometry.setAttribute('normal', read_attribute(primitive.attributes.NORMAL));
        geometry.setAttribute('uv', read_attribute(primitive.attributes.TEXCOORD_0));
        geometry.setIndex(read_attribute(primitive.indices));
        node.add(new THREE.Mesh(geometry, materials[primitive.material]));
      }
    }
    for (const child_index of node_spec.children || []) node.add(build_node(child_index));
    return node;
  };
  const root = new THREE.Group();
  for (const node_index of gltf.scenes[gltf.scene || 0].nodes) root.add(build_node(node_index));
  return root;
}
