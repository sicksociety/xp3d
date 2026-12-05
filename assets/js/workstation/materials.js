import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from "three";

export function canvasTexture(width, height, paint) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext("2d"));
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

function noise(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

export function plasticTexture() {
  const random = noise(781);
  const texture = canvasTexture(128, 128, ink => {
    const grain = ink.createImageData(128, 128);
    for (let i = 0; i < grain.data.length; i += 4) {
      const shade = 234 + Math.floor(random() * 21);
      grain.data.set([shade, shade, shade, 255], i);
    }
    ink.putImageData(grain, 0, 0);
  });
  texture.wrapS = texture.wrapT = RepeatWrapping;
  return texture;
}

export function deskTexture(anisotropy) {
  const random = noise(2303);
  const texture = canvasTexture(1024, 512, ink => {
    ink.fillStyle = "#463c35";
    ink.fillRect(0, 0, 1024, 512);
    for (let line = 0; line < 2000; line += 1) {
      const x = random() * 1024;
      const y = random() * 512;
      const length = 28 + random() * 620;
      const drift = (random() - 0.5) * 4;
      ink.strokeStyle = random() > 0.48 ? "#977355" : "#1f2527";
      ink.globalAlpha = 0.05 + random() * 0.15;
      ink.lineWidth = 0.3 + random() * 1.5;
      ink.beginPath();
      ink.moveTo(x, y);
      ink.bezierCurveTo(
        x + length * 0.4,
        y + drift,
        x + length * 0.75,
        y - drift,
        x + length,
        y,
      );
      ink.stroke();
    }
  });
  texture.anisotropy = anisotropy;
  return texture;
}
