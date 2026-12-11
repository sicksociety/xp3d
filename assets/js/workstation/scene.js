import {
  AmbientLight,
  BoxGeometry,
  CatmullRomCurve3,
  Color,
  DirectionalLight,
  EllipseCurve,
  FogExp2,
  ExtrudeGeometry,
  Group,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PCFShadowMap,
  OrthographicCamera,
  Raycaster,
  ShadowMaterial,
  PlaneGeometry,
  PointLight,
  Scene,
  Shape,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { box, horizontalPlane, material, roundedBox } from "./geometry";
import {
  cabinet,
  desktopPC,
  deskFurniture,
  officeChair,
  officeSupplies,
  plant,
} from "./studio";
import { canvasTexture, deskTexture, plasticTexture } from "./materials";

const screenWidth = 6.3;
const screenHeight = (screenWidth * 3) / 4;
const screenTop = 6.49;
const screenBottom = screenTop - screenHeight;
const screenCenter = (screenTop + screenBottom) / 2;
const screenZ = 0.98;

function monitor(scene, beige, trim) {
  const stand = material("#8a8274");
  roundedBox(scene, stand, -0.24, 1.07, -0.1, 3.85, 0.28, 2.1, 0.17);
  roundedBox(scene, beige, -0.24, 1.46, -0.35, 2.25, 0.68, 1.3, 0.14);
  roundedBox(scene, beige, 0, 4.24, -1.46, 5.8, 4.66, 2.6, 0.44);
  roundedBox(scene, stand, 0, 4.13, -0.45, 7.08, 5.49, 1.3, 0.31);
  roundedBox(scene, beige, 0, 4.13, 0.57, 7.34, 5.66, 0.6, 0.21);
  roundedBox(
    scene,
    trim,
    0,
    screenCenter,
    0.902,
    6.55,
    screenHeight + 0.18,
    0.04,
    0.16,
  );
  box(
    scene,
    new MeshBasicMaterial({ color: "#172437" }),
    0,
    screenCenter,
    0.966,
    screenWidth + 0.02,
    screenHeight + 0.02,
    0.015,
  );
  for (let index = 0; index < 15; index += 1) {
    box(scene, stand, -2.98 + index * 0.132, 1.51, 0.936, 0.05, 0.12, 0.014);
  }
  const paper = canvasTexture(128, 104, ink => {
    ink.fillStyle = "#f3d771";
    ink.fillRect(0, 0, 128, 104);
    ink.fillStyle = "#d7b854";
    ink.fillRect(0, 0, 128, 13);
    ink.fillStyle = "#564631";
    ink.font = "italic 22px sans-serif";
    ink.fillText("save often", 10, 61);
  });
  const note = new Mesh(
    new PlaneGeometry(0.62, 0.5),
    new MeshStandardMaterial({ map: paper, roughness: 1 }),
  );
  note.position.set(-3.38, 6.67, 0.953);
  note.rotation.z = 0.13;
  note.castShadow = true;
  note.receiveShadow = true;
  scene.add(note);
}

function keyboard(scene, beige, trim) {
  const board = new Group();
  board.position.set(-1.05, 1.075, 2.74);
  board.rotation.y = 0.046;
  scene.add(board);
  roundedBox(board, beige, 0, 0, 0, 5.77, 0.19, 1.63, 0.14);
  box(board, trim, 0, 0.105, 0, 5.51, 0.022, 1.39);

  const codes = [
    "Backquote Digit1 Digit2 Digit3 Digit4 Digit5 Digit6 Digit7 Digit8 Digit9 Digit0 Minus Equal Backspace",
    "Tab KeyQ KeyW KeyE KeyR KeyT KeyY KeyU KeyI KeyO KeyP BracketLeft BracketRight Backslash",
    "CapsLock KeyA KeyS KeyD KeyF KeyG KeyH KeyJ KeyK KeyL Semicolon Quote Enter",
    "ShiftLeft KeyZ KeyX KeyC KeyV KeyB KeyN KeyM Comma Period Slash ShiftRight",
    "ControlLeft MetaLeft AltLeft Space AltRight MetaRight ContextMenu ControlRight",
  ].map(row => row.split(" "));
  const numpadCodes = [
    "NumLock NumpadDivide NumpadMultiply NumpadSubtract",
    "Numpad7 Numpad8 Numpad9 NumpadAdd",
    "Numpad4 Numpad5 Numpad6 Delete",
    "Numpad1 Numpad2 Numpad3 NumpadEnter",
    "ArrowLeft Numpad0 ArrowDown ArrowRight",
  ].map(row => row.split(" "));
  const rows = [
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.85],
    [1.45, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.4],
    [1.7, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.15],
    [2.2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.65],
    [1.25, 1.25, 1.25, 6.5, 1.25, 1.25, 1.25, 0.85],
  ];
  const keyCount = rows.reduce((total, row) => total + row.length, 20);
  const keyGeometry = new BoxGeometry(1, 0.08, 0.19);
  const keyVertices = keyGeometry.attributes.position;
  for (let vertex = 0; vertex < keyVertices.count; vertex += 1) {
    if (keyVertices.getY(vertex) <= 0) continue;
    keyVertices.setX(vertex, keyVertices.getX(vertex) * 0.88);
    keyVertices.setZ(vertex, keyVertices.getZ(vertex) * 0.82);
  }
  keyGeometry.computeVertexNormals();
  const keys = new InstancedMesh(keyGeometry, beige, keyCount);
  const transform = new Matrix4();
  const keyIds = new Map();
  const idleKeyMatrices = [];
  const pressed = new Map();
  let keyIndex = 0;
  const placeKey = (code, x, z, width, alternate) => {
    keyIds.set(code, keyIndex);
    transform.makeScale(width, 1, 1);
    transform.setPosition(x, 0.155, z);
    keys.setMatrixAt(keyIndex, transform);
    idleKeyMatrices.push(transform.clone());
    keys.setColorAt(keyIndex, new Color(alternate ? "#b9b4a7" : "#fff7dd"));
    keyIndex += 1;
  };
  rows.forEach((row, index) => {
    let x = -2.65;
    row.forEach((units, column) => {
      const width = units * 0.278;
      placeKey(
        codes[index][column],
        x + width / 2,
        index * 0.252 - 0.5,
        width - 0.035,
        column === 0 || index === 4,
      );
      x += width;
    });
    for (let column = 0; column < 4; column += 1) {
      placeKey(
        numpadCodes[index][column],
        1.81 + column * 0.245,
        index * 0.252 - 0.5,
        0.206,
        column === 0,
      );
    }
  });
  keys.castShadow = keys.receiveShadow = true;
  board.add(keys);
  return {
    press(code, now) {
      const index = keyIds.get(code);
      if (index === undefined) return false;
      pressed.set(index, now);
      return true;
    },
    update(now, motion) {
      if (!pressed.size) return false;
      for (const [index, start] of pressed) {
        const phase = motion ? Math.min((now - start) / 145, 1) : 1;
        const travel = Math.sin(Math.PI * phase) * 0.055;
        transform.copy(idleKeyMatrices[index]);
        transform.elements[13] -= travel;
        keys.setMatrixAt(index, transform);
        if (phase === 1) pressed.delete(index);
      }
      keys.instanceMatrix.needsUpdate = true;
      return true;
    },
  };
}

function mouse(scene, beige, trim, hostLabel) {
  const pad = new Group();
  pad.position.set(3.3, 0.929, 2.65);
  pad.rotation.y = -0.1;
  scene.add(pad);
  roundedBox(pad, trim, 0, 0, 0, 2.26, 0.033, 1.71, 0.16);
  const print = canvasTexture(384, 176, ink => {
    ink.fillStyle = "#d8d6cb";
    ink.font = "600 66px Arial, sans-serif";
    ink.fillText(hostLabel, 16, 75, 352);
    ink.fillStyle = "#b4c6cc";
    ink.font = "600 47px Arial, sans-serif";
    ink.fillText("xp3d-ctfd", 18, 137, 350);
  });
  const ink = new MeshStandardMaterial({
    map: print,
    transparent: true,
    depthWrite: false,
    roughness: 0.95,
  });
  horizontalPlane(pad, ink, 0.74, 0.085, 0.21, 0.64, 0.29);

  const points = new EllipseCurve(0, 0, 0.39, 0.62).getPoints(32);
  const geometry = new ExtrudeGeometry(new Shape(points), {
    depth: 0.13,
    bevelEnabled: true,
    bevelThickness: 0.075,
    bevelSize: 0.075,
    bevelSegments: 4,
  });
  const body = new Mesh(geometry, beige);
  body.rotation.x = -Math.PI / 2;
  body.castShadow = body.receiveShadow = true;
  const shell = new Group();
  shell.position.set(3.25, 1.03, 2.51);
  shell.add(body);
  box(shell, trim, 0, 0.235, -0.21, 0.11, 0.04, 0.2);
  box(shell, trim, 0, 0.222, -0.47, 0.018, 0.012, 0.26);
  scene.add(shell);
  return shell;
}

function deskBadge(scene, eventName, hostLabel) {
  const texture = canvasTexture(384, 128, ink => {
    const finish = ink.createLinearGradient(0, 0, 0, 128);
    finish.addColorStop(0, "#344553");
    finish.addColorStop(1, "#202b34");
    ink.fillStyle = finish;
    ink.fillRect(0, 0, 384, 128);
    ink.strokeStyle = "#8296a3";
    ink.lineWidth = 3;
    ink.strokeRect(6, 6, 372, 116);
    ink.fillStyle = "#f3e9d5";
    ink.font = "bold 49px Arial, sans-serif";
    ink.fillText(eventName, 26, 63, 332);
    ink.fillStyle = "#c2d6de";
    ink.font = "600 28px Arial, sans-serif";
    ink.fillText(hostLabel, 28, 103, 328);
  });
  const badge = horizontalPlane(
    scene,
    new MeshStandardMaterial({ map: texture }),
    -4.65,
    0.957,
    1.42,
    1.84,
    0.61,
  );
  badge.rotation.z = -0.14;
}

function cables(scene, trim) {
  const coil = [];
  for (let step = 0; step <= 90; step += 1) {
    const t = step / 90;
    const angle = t * Math.PI * 12;
    coil.push(
      new Vector3(
        3.72 + Math.sin(angle) * 0.125,
        1.09 + Math.cos(angle) * 0.125,
        0.52 + t * 0.91,
      ),
    );
  }
  for (const points of [
    [
      [-1.8, 1.32, -2.25],
      [-2.7, 0.99, -2.35],
      [-3.34, 0.99, -1.31],
      [-3.85, 0.99, 0.82],
      [-3.58, 1.1, 1.94],
    ],
    [
      [3.26, 1.08, 1.89],
      [3.32, 0.98, 1.65],
      [3.56, 0.98, 1.46],
      [3.74, 1.04, 1.46],
      ...coil.reverse().map(v => v.toArray()),
      [3.63, 0.98, 0.28],
      [2.22, 0.98, -0.05],
      [1.12, 1.45, -2.28],
    ],
  ]) {
    const curve = new CatmullRomCurve3(points.map(point => new Vector3(...point)));
    const cable = new Mesh(
      new TubeGeometry(curve, points.length * 2, 0.026, 6, false),
      trim,
    );
    cable.castShadow = cable.receiveShadow = true;
    scene.add(cable);
  }
}

function mug(scene, hostLabel) {
  const ceramic = new MeshStandardMaterial({ color: "#dfd8c3", roughness: 0.28 });
  const cup = new Mesh(
    new LatheGeometry(
      [
        [0, 0.01],
        [0.32, 0.01],
        [0.37, 0.08],
        [0.39, 0.61],
        [0.38, 0.64],
        [0.34, 0.64],
        [0.34, 0.55],
        [0.32, 0.11],
        [0, 0.1],
      ].map(point => new Vector2(...point)),
      32,
    ),
    ceramic,
  );
  const handle = new Mesh(new TorusGeometry(0.21, 0.062, 8, 22), ceramic);
  const label = new Mesh(
    new PlaneGeometry(0.57, 0.26),
    new MeshStandardMaterial({
      map: canvasTexture(224, 96, ink => {
        ink.fillStyle = "#243950";
        ink.textAlign = "center";
        ink.font = "bold 30px sans-serif";
        ink.fillText(hostLabel, 112, 48, 204);
        ink.font = "22px sans-serif";
        ink.fillText("xp3d-ctfd", 112, 75);
      }),
      transparent: true,
      depthWrite: false,
      roughness: 0.45,
    }),
  );
  const prop = new Group();
  prop.position.set(-4.5, 0.951, 0.88);
  prop.rotation.y = 0.19;
  handle.scale.y = 1.14;
  handle.position.set(0.39, 0.34, 0);
  label.position.set(0, 0.34, 0.39);
  handle.castShadow = cup.castShadow = true;
  handle.receiveShadow = cup.receiveShadow = true;
  prop.add(cup, handle, label);
  scene.add(prop);
}

function studioFloor(scene) {
  horizontalPlane(
    scene,
    new MeshBasicMaterial({ color: "#dedede" }),
    0,
    -0.018,
    0,
    160,
    160,
  );
  horizontalPlane(scene, new ShadowMaterial({ opacity: 0.13 }), 0, -0.01, 0, 160, 160);
  const contact = canvasTexture(128, 128, ink => {
    const gradient = ink.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, "rgba(40, 36, 31, .21)");
    gradient.addColorStop(0.38, "rgba(40, 36, 31, .15)");
    gradient.addColorStop(1, "rgba(40, 36, 31, 0)");
    ink.fillStyle = gradient;
    ink.fillRect(0, 0, 128, 128);
  });
  const shade = new MeshBasicMaterial({
    map: contact,
    transparent: true,
    depthWrite: false,
  });
  for (const [x, z, width, depth] of [
    [0, 0.6, 14, 7.8],
    [-3.83, 1.05, 4, 4.7],
    [0.35, 4.45, 4, 4],
    [6.85, -0.16, 2.7, 2.65],
    ...[-5.58, 5.58].flatMap(x => [-2.18, 3.16].map(z => [x, z, 1.35, 1.35])),
  ])
    horizontalPlane(scene, shade, x, -0.004, z, width, depth);
}

export function createWorkstation(canvas, { eventName, hostLabel }) {
  const renderer = new WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const scene = new Scene();
  scene.background = new Color("#e0e0e0");
  scene.fog = new FogExp2(scene.background, 0.009);
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  scene.add(new AmbientLight("#e9edf7", 1.92));
  const key = new DirectionalLight("#fff2df", 2.65);
  key.position.set(-8, 18, 6);
  key.target.position.set(0, 1.2, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(1536, 1536);
  Object.assign(key.shadow.camera, {
    left: -13,
    right: 13,
    top: 11,
    bottom: -11,
    near: 1,
    far: 40,
  });
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.normalBias = 0.028;
  key.shadow.bias = -0.00015;
  key.shadow.radius = 3.6;
  scene.add(key, key.target);
  const fill = new DirectionalLight("#dae6fa", 0.85);
  fill.position.set(6, 10, -8);
  scene.add(fill);

  const grain = plasticTexture();
  const beige = new MeshStandardMaterial({
    color: "#c8bda7",
    map: grain,
    bumpMap: grain,
    bumpScale: 0.012,
    roughness: 0.78,
  });
  const trim = material("#414244");
  studioFloor(scene);
  const desk = new Group();
  scene.add(desk);
  deskFurniture(desk, Math.min(renderer.capabilities.getMaxAnisotropy(), 4));
  cabinet(desk);
  const setDiskActivity = desktopPC(desk, beige, trim);
  officeSupplies(desk);
  officeChair(scene);
  plant(scene);

  const crt = new Group();
  crt.position.set(-1.3, 3.32, -0.39);
  crt.scale.setScalar(0.62);
  desk.add(crt);
  monitor(crt, beige, trim);
  const glow = new PointLight("#93c5fa", 2.2, 3.4, 2);
  glow.position.set(-1.3, 5.8, 0.54);
  scene.add(glow);

  const peripherals = new Group();
  peripherals.position.y = 2.055;
  desk.add(peripherals);
  const keys = keyboard(peripherals, beige, trim);
  const mouseShell = mouse(peripherals, beige, trim, hostLabel);
  deskBadge(peripherals, eventName, hostLabel);
  cables(peripherals, trim);
  mug(peripherals, hostLabel);

  scene.updateMatrixWorld(true);
  const toWorld = (x, y, z) => crt.localToWorld(new Vector3(x, y, z));
  const quad = (left, top, right, bottom, z) => [
    toWorld(left, top, z),
    toWorld(right, top, z),
    toWorld(right, bottom, z),
    toWorld(left, bottom, z),
  ];
  const corners = quad(
    -screenWidth / 2,
    screenTop,
    screenWidth / 2,
    screenBottom,
    screenZ,
  );
  const controlCorners = quad(-0.92, 1.73, 3.48, 1.3, 0.947);
  const focusTarget = toWorld(0, screenCenter, screenZ);
  const overviewTarget = new Vector3(0.1, 3.52, 1.02);
  const target = new Vector3();
  const cameraRight = new Vector3();
  const cameraUp = new Vector3();
  const projected = new Vector3();
  const ray = new Raycaster();
  const pickPoint = new Vector2();
  let oldWidth = 0;
  let oldHeight = 0;
  renderer.shadowMap.needsUpdate = true;

  return {
    pressKey: keys.press,
    setDiskActivity,
    hitsDesk(x, y, monitorOnly) {
      pickPoint.set(x, y);
      ray.setFromCamera(pickPoint, camera);
      const hit = ray.intersectObject(desk, true)[0];
      if (!monitorOnly) return Boolean(hit);
      for (let object = hit?.object; object; object = object.parent) {
        if (object === crt) return true;
      }
      return false;
    },
    draw({
      width,
      height,
      orbit,
      navigation,
      mouseOffset,
      now,
      motion,
      zoom,
      hover,
      exploring,
      entry,
    }) {
      if (width !== oldWidth || height !== oldHeight) {
        renderer.setSize(width, height, false);
        oldWidth = width;
        oldHeight = height;
      }

      const aspect = width / height;
      const wide =
        Math.max(5.95, 8.1 / aspect) *
        Math.max(exploring ? 0.53 : aspect < 1.35 ? 0.95 : 0.84, navigation.scale);
      const close =
        Math.max(screenHeight / 2, screenWidth / (aspect * 2)) * crt.scale.x;
      const idle = motion ? Math.sin(now / 2350) : 0;
      const heading = 0.58 + navigation.x + orbit.x * 0.34 + idle * 0.009;
      const azimuth =
        (exploring ? heading : Math.min(1.14, Math.max(-0.72, heading))) * (1 - zoom);
      const elevation =
        Math.min(
          exploring ? 1.37 : 0.78,
          Math.max(
            exploring ? 0.16 : 0.21,
            0.44 + navigation.y + orbit.y * 0.36 + idle * 0.005,
          ),
        ) *
        (1 - zoom);
      const sinAzimuth = Math.sin(azimuth);
      const cosAzimuth = Math.cos(azimuth);
      const sinElevation = Math.sin(elevation);
      const cosElevation = Math.cos(elevation);
      cameraRight.set(cosAzimuth, 0, -sinAzimuth);
      cameraUp.set(
        -sinAzimuth * sinElevation,
        cosElevation,
        -cosAzimuth * sinElevation,
      );
      target
        .copy(overviewTarget)
        .addScaledVector(cameraRight, navigation.panX)
        .addScaledVector(cameraUp, navigation.panY);
      target.y = Math.max(0.55, target.y);
      target.lerp(focusTarget, zoom);
      const radius = (23 - 16 * zoom) * (1 + 0.45 * entry);
      camera.position.set(
        target.x + radius * sinAzimuth * cosElevation,
        target.y + radius * sinElevation,
        target.z + radius * cosAzimuth * cosElevation,
      );
      camera.lookAt(target);

      const frame = wide * Math.pow(close / wide, zoom) * (1 + 0.45 * entry);
      camera.left = -frame * aspect;
      camera.right = frame * aspect;
      camera.top = frame;
      camera.bottom = -frame;
      camera.updateProjectionMatrix();
      glow.intensity = 2.2 + hover * (1.08 + idle * 0.21);

      const mouseX = 3.25 + mouseOffset.x * 0.19;
      const mouseZ = 2.51 + mouseOffset.y * 0.15;
      const mouseMoved =
        mouseShell.position.x !== mouseX || mouseShell.position.z !== mouseZ;
      if (mouseMoved) mouseShell.position.set(mouseX, 1.03, mouseZ);
      const keysChanged = keys.update(now, motion);
      if (mouseMoved || keysChanged) renderer.shadowMap.needsUpdate = true;
      renderer.render(scene, camera);
      const project = point => {
        projected.copy(point).project(camera);
        return [((projected.x + 1) * width) / 2, ((1 - projected.y) * height) / 2];
      };
      // The desktop is a DOM surface, so omit it when the physical case faces away.
      if (exploring && (cosAzimuth < 0.52 || elevation > 0.94)) return null;
      return {
        corners: corners.map(project),
        controls: controlCorners.map(project),
      };
    },
  };
}
