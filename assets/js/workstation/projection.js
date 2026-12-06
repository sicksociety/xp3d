// Map the desktop rectangle onto the screen quad in clockwise corner order.
export function projectRectangle(
  width,
  height,
  [topLeft, topRight, bottomRight, bottomLeft],
) {
  const [x0, y0] = topLeft;
  const [x1, y1] = topRight;
  const [x2, y2] = bottomRight;
  const [x3, y3] = bottomLeft;
  const dx1 = x1 - x2;
  const dx2 = x3 - x2;
  const dx3 = x0 - x1 + x2 - x3;
  const dy1 = y1 - y2;
  const dy2 = y3 - y2;
  const dy3 = y0 - y1 + y2 - y3;
  const determinant = dx1 * dy2 - dx2 * dy1;
  const xPerspective = (dx3 * dy2 - dx2 * dy3) / determinant;
  const yPerspective = (dx1 * dy3 - dx3 * dy1) / determinant;

  const coefficients = [
    (x1 - x0 + xPerspective * x1) / width,
    (y1 - y0 + xPerspective * y1) / width,
    0,
    xPerspective / width,
    (x3 - x0 + yPerspective * x3) / height,
    (y3 - y0 + yPerspective * y3) / height,
    0,
    yPerspective / height,
    0,
    0,
    1,
    0,
    x0,
    y0,
    0,
    1,
  ];

  return `matrix3d(${coefficients.join(",")})`;
}
