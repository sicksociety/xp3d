import {
  BoxGeometry,
  ExtrudeGeometry,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Shape,
} from "three";

export function material(color) {
  return new MeshStandardMaterial({ color, roughness: 0.8 });
}

export function box(group, surface, x, y, z, width, height, depth) {
  const mesh = new Mesh(new BoxGeometry(width, height, depth), surface);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

export function roundedBox(group, surface, x, y, z, width, height, depth, radius) {
  const face = new Shape();
  const left = -width / 2;
  const right = width / 2;
  const bottom = -height / 2;
  const top = height / 2;
  face.moveTo(left + radius, bottom);
  face.lineTo(right - radius, bottom);
  face.quadraticCurveTo(right, bottom, right, bottom + radius);
  face.lineTo(right, top - radius);
  face.quadraticCurveTo(right, top, right - radius, top);
  face.lineTo(left + radius, top);
  face.quadraticCurveTo(left, top, left, top - radius);
  face.lineTo(left, bottom + radius);
  face.quadraticCurveTo(left, bottom, left + radius, bottom);
  const geometry = new ExtrudeGeometry(face, {
    depth,
    bevelEnabled: true,
    bevelSegments: 1,
    bevelSize: 0.065,
    bevelThickness: 0.065,
    curveSegments: 5,
  });
  const mesh = new Mesh(geometry, surface);
  mesh.position.set(x, y, z - depth / 2);
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  return mesh;
}

export function horizontalPlane(group, surface, x, y, z, width, depth) {
  const plane = new Mesh(new PlaneGeometry(width, depth), surface);
  plane.rotation.x = -Math.PI / 2;
  plane.position.set(x, y, z);
  plane.receiveShadow = true;
  group.add(plane);
  return plane;
}
