import {
  CatmullRomCurve3,
  CylinderGeometry,
  DoubleSide,
  Group,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from "three";
import { box, horizontalPlane, material, roundedBox } from "./geometry";
import { canvasTexture, deskTexture } from "./materials";

export function deskFurniture(desk, anisotropy) {
  const edge = material("#46372e");
  const steel = material("#363a3d");
  const laminate = new MeshStandardMaterial({
    map: deskTexture(anisotropy),
    roughness: 0.74,
  });
  roundedBox(desk, edge, 0, 2.81, 0.55, 12.3, 0.26, 6.5, 0.17);
  horizontalPlane(desk, laminate, 0, 3.006, 0.55, 12.27, 6.56);
  for (const x of [-5.58, 5.58]) {
    for (const z of [-2.18, 3.16]) {
      box(desk, steel, x, 1.44, z, 0.23, 2.85, 0.23);
      box(desk, material("#222426"), x, 0.035, z, 0.29, 0.07, 0.29);
    }
    box(desk, steel, x, 2.62, 0.49, 0.23, 0.26, 5.56);
  }
  box(desk, steel, 0, 2.58, -2.16, 11.24, 0.34, 0.21);
}

export function cabinet(desk) {
  const shell = material("#555452");
  const face = material("#686662");
  const pull = material("#292a2b");
  roundedBox(desk, shell, -3.83, 1.36, 0.99, 2.65, 2.27, 3.94, 0.09);
  box(desk, pull, -3.83, 0.17, 0.97, 2.39, 0.34, 3.73);
  for (const y of [0.91, 1.96]) {
    roundedBox(desk, face, -3.83, y, 3.03, 2.35, 0.89, 0.13, 0.06);
    roundedBox(desk, pull, -3.83, y + 0.16, 3.155, 0.8, 0.11, 0.05, 0.05);
    box(desk, shell, -3.83, y + 0.152, 3.202, 0.57, 0.025, 0.02);
  }
}

export function desktopPC(desk, beige, trim) {
  const panel = material("#b4aa99");
  const x = -1.3;
  roundedBox(desk, beige, x, 3.43, -0.55, 4.92, 0.71, 3.45, 0.14);
  roundedBox(desk, panel, x, 3.43, 1.15, 4.77, 0.64, 0.28, 0.1);
  const front = 1.37;
  for (let slat = 0; slat < 9; slat += 1)
    box(desk, trim, x - 2 + slat * 0.135, 3.42, front, 0.06, 0.32, 0.018);
  box(desk, trim, x + 0.66, 3.55, front, 1.45, 0.22, 0.022);
  box(desk, beige, x + 0.66, 3.56, front + 0.016, 1.34, 0.143, 0.019);
  box(desk, trim, x + 0.63, 3.591, front + 0.029, 1.19, 0.022, 0.014);
  box(desk, trim, x + 1.18, 3.52, front + 0.032, 0.12, 0.035, 0.02);
  box(desk, trim, x + 0.13, 3.295, front, 0.78, 0.1, 0.02);
  box(desk, beige, x + 0.47, 3.252, front + 0.023, 0.11, 0.06, 0.027);
  roundedBox(desk, trim, x + 1.91, 3.49, front + 0.017, 0.24, 0.18, 0.035, 0.078);

  const diode = (color, y) => {
    const lens = new MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.2,
    });
    box(desk, lens, x + 1.55, y, front + 0.017, 0.11, 0.067, 0.035);
    return lens;
  };
  const power = diode("#57b679", 3.53);
  const activity = diode("#e09234", 3.35);
  return active => {
    power.emissiveIntensity = active ? 1.25 : 0.47;
    activity.emissiveIntensity = active ? 2.25 : 0.13;
  };
}

function addMesh(group, geometry, surface, x, y, z) {
  const mesh = new Mesh(geometry, surface);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

export function officeSupplies(desk) {
  const tray = new Group();
  tray.position.set(4.48, 3.016, 0.68);
  tray.rotation.y = 0.085;
  desk.add(tray);
  const shell = material("#343b40");
  const paper = material("#f1ece0");
  roundedBox(tray, shell, 0, 0.067, 0, 1.89, 0.025, 2.05, 0.14);
  for (const x of [-0.94, 0.94]) box(tray, shell, x, 0.23, 0, 0.075, 0.295, 2.08);
  box(tray, shell, 0, 0.235, -1.03, 1.92, 0.3, 0.075);
  for (let i = 0; i < 5; i += 1)
    box(tray, paper, 0, 0.188 + i * 0.023, 0.095, 1.54, 0.021, 1.67).rotation.y =
      0.025 * i;
  const topPage = canvasTexture(160, 180, ink => {
    ink.fillStyle = "#f0ede5";
    ink.fillRect(0, 0, 160, 180);
    ink.fillStyle = "#4c6381";
    ink.font = "bold 13px monospace";
    ink.fillText("BRIEFING", 17, 31);
    ink.fillStyle = "#a0a7aa";
    for (let i = 0; i < 6; i += 1) ink.fillRect(17, 48 + i * 11, 115 - (i % 3) * 16, 1);
  });
  const page = horizontalPlane(
    tray,
    new MeshStandardMaterial({ map: topPage }),
    0,
    0.293,
    0.095,
    1.54,
    1.67,
  );
  page.rotation.z = 0.1;

  for (const [index, color] of ["#294963", "#776044"].entries()) {
    const binder = new Group();
    binder.position.set(3.61 + index * 0.66, 3, -1.55);
    binder.rotation.y = -0.12 + index * 0.17;
    desk.add(binder);
    const cover = material(color);
    box(binder, paper, 0, 1.14, 0, 0.44, 2.24, 1.4);
    for (const x of [-0.263, 0.263]) box(binder, cover, x, 1.17, 0, 0.055, 2.34, 1.53);
    box(binder, cover, 0, 1.17, 0.742, 0.53, 2.34, 0.072);
    box(binder, paper, 0, 1.87, 0.783, 0.34, 0.38, 0.02);
    box(binder, cover, 0, 1.92, 0.799, 0.24, 0.018, 0.012);
    box(binder, cover, 0, 1.83, 0.799, 0.18, 0.018, 0.012);
    addMesh(binder, new TorusGeometry(0.092, 0.02, 6, 14), shell, 0, 0.52, 0.79);
  }
}

export function officeChair(scene) {
  const chair = new Group();
  chair.position.set(0.35, 0, 4.45);
  chair.rotation.y = -0.33;
  scene.add(chair);
  const vinyl = material("#b7855e");
  const piping = material("#865b43");
  const frame = material("#323334");
  const metal = new MeshStandardMaterial({
    color: "#62676a",
    metalness: 0.38,
    roughness: 0.52,
  });
  addMesh(chair, new CylinderGeometry(0.14, 0.15, 1.2, 16), metal, 0, 0.93, 0);
  addMesh(chair, new CylinderGeometry(0.19, 0.23, 0.41, 16), frame, 0, 0.47, 0);
  for (let index = 0; index < 5; index += 1) {
    const spoke = new Group();
    spoke.rotation.y = (index * Math.PI * 2) / 5;
    chair.add(spoke);
    box(spoke, metal, 0, 0.32, 0.59, 0.14, 0.13, 1.24).rotation.x = -0.09;
    for (const x of [-0.097, 0.097])
      addMesh(
        spoke,
        new CylinderGeometry(0.15, 0.15, 0.084, 12),
        frame,
        x,
        0.15,
        1.22,
      ).rotation.z = Math.PI / 2;
  }
  roundedBox(chair, frame, 0, 1.47, 0, 1.42, 0.15, 1.38, 0.18);
  roundedBox(chair, piping, 0, 1.64, 0, 2.18, 0.27, 2.04, 0.2);
  roundedBox(chair, vinyl, 0, 1.79, -0.045, 2.15, 0.24, 1.98, 0.21);
  for (const x of [-0.99, 0.99]) {
    box(chair, frame, x, 2.02, 0.35, 0.13, 0.59, 0.14);
    roundedBox(chair, piping, x, 2.34, 0.07, 0.24, 0.095, 0.88, 0.045);
    box(chair, frame, x * 0.67, 2.19, 0.91, 0.1, 1.24, 0.12).rotation.x = 0.15;
  }
  const back = new Group();
  back.position.set(0, 2.66, 1.03);
  back.rotation.x = 0.16;
  chair.add(back);
  roundedBox(back, piping, 0, 0, 0, 2.09, 1.38, 0.26, 0.23);
  roundedBox(back, vinyl, 0, 0, -0.126, 2.0, 1.27, 0.19, 0.23);
  roundedBox(back, vinyl, 0, 0, 0.13, 1.94, 1.25, 0.09, 0.21);
}

export function plant(scene) {
  const pot = new Group();
  pot.position.set(6.85, 0, -0.16);
  scene.add(pot);
  const clay = material("#a87761");
  const stem = material("#4d6740");
  const potProfile = [
    [0, 0.04],
    [0.53, 0.04],
    [0.6, 0.12],
    [0.78, 1.07],
    [0.82, 1.16],
    [0.82, 1.23],
    [0.72, 1.23],
    [0.7, 1.12],
    [0.51, 0.14],
    [0, 0.14],
  ];
  addMesh(
    pot,
    new LatheGeometry(
      potProfile.map(point => new Vector2(...point)),
      28,
    ),
    clay,
    0,
    0,
    0,
  );
  addMesh(
    pot,
    new CylinderGeometry(0.71, 0.66, 0.12, 28),
    material("#4d4138"),
    0,
    1.08,
    0,
  );
  addMesh(
    pot,
    new CylinderGeometry(0.67, 0.62, 0.075, 28),
    material("#836658"),
    0,
    0.04,
    0,
  );

  const palette = ["#3b6947", "#4c7b50", "#628650"].map(
    color => new MeshStandardMaterial({ color, roughness: 0.68, side: DoubleSide }),
  );
  const leaf = new SphereGeometry(1, 12, 8);
  for (let i = 0; i < 12; i += 1) {
    const angle = i * 2.39996;
    const reach = 0.34 + (i % 5) * 0.18;
    const rise = 1.25 + ((i * 3) % 7) * 0.26;
    const end = new Vector3(
      Math.cos(angle) * reach,
      1.12 + rise,
      Math.sin(angle) * reach,
    );
    const stalk = new CatmullRomCurve3([
      new Vector3(0, 1.09, 0),
      end.clone().lerp(new Vector3(0, 1.4, 0), 0.44),
      end,
    ]);
    addMesh(pot, new TubeGeometry(stalk, 9, 0.024, 5, false), stem, 0, 0, 0);
    const direction = new Vector3(
      Math.cos(angle),
      0.38 + (i % 4) * 0.21,
      Math.sin(angle),
    ).normalize();
    const center = end.clone().addScaledVector(direction, 0.365);
    const blade = addMesh(pot, leaf, palette[i % palette.length], ...center.toArray());
    blade.scale.set(0.22 + (i % 3) * 0.045, 0.52 + (i % 2) * 0.13, 0.048);
    blade.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), direction);
    blade.rotateY(angle);
  }
}
