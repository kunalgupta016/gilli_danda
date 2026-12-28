import * as THREE from 'three';

/**
 * Generates crisp, lightweight procedural CanvasTextures so the village
 * looks rich and authentic while loading instantaneously offline.
 */
export interface VillageTextures {
  dirtGround: THREE.CanvasTexture;
  mudWall: THREE.CanvasTexture;
  thatchRoof: THREE.CanvasTexture;
  woodGrain: THREE.CanvasTexture;
  gilliWood: THREE.CanvasTexture;
  brickWall: THREE.CanvasTexture;
  cropField: THREE.CanvasTexture;
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  srgb = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (srgb) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

export function createVillageTextures(): VillageTextures {
  // 1. Dusty warm Indian village earth
  const [dirtC, dirtCtx] = makeCanvas(256);
  dirtCtx.fillStyle = '#c49664';
  dirtCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3200; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 1 + Math.random() * 2.5;
    const shade = Math.random();
    dirtCtx.fillStyle =
      shade < 0.35 ? '#b38350' : shade < 0.7 ? '#d1a574' : '#9c6e40';
    dirtCtx.fillRect(x, y, r, r);
  }
  const dirtGround = finalizeTexture(dirtC, 22, 22);

  // 2. Kachcha ghar mud plaster (warm ochre/terracotta/cow-dung-mud wash)
  const [mudC, mudCtx] = makeCanvas(256);
  mudCtx.fillStyle = '#d8b48a';
  mudCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1600; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    mudCtx.fillStyle = Math.random() > 0.5 ? 'rgba(166,120,76,0.18)' : 'rgba(235,205,168,0.18)';
    mudCtx.fillRect(x, y, 3 + Math.random() * 6, 2 + Math.random() * 4);
  }
  // Subtle traditional white geru/chuna border band at bottom
  mudCtx.fillStyle = 'rgba(182, 82, 52, 0.25)';
  mudCtx.fillRect(0, 220, 256, 36);
  const mudWall = finalizeTexture(mudC, 2, 1);

  // 3. Thatched straw roof
  const [thatchC, thatchCtx] = makeCanvas(256);
  thatchCtx.fillStyle = '#9c7b43';
  thatchCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    thatchCtx.strokeStyle = Math.random() > 0.45 ? '#b89454' : '#73582b';
    thatchCtx.lineWidth = 1.5;
    thatchCtx.beginPath();
    thatchCtx.moveTo(x, y);
    thatchCtx.lineTo(x + (Math.random() - 0.5) * 6, y + 12 + Math.random() * 14);
    thatchCtx.stroke();
  }
  const thatchRoof = finalizeTexture(thatchC, 3, 2);

  // 4. Aged Indian hardwood (charpai, bullock cart, danda)
  const [woodC, woodCtx] = makeCanvas(128);
  woodCtx.fillStyle = '#7c4c27';
  woodCtx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 2) {
    woodCtx.fillStyle = Math.random() > 0.5 ? 'rgba(54,30,14,0.22)' : 'rgba(155,102,56,0.18)';
    woodCtx.fillRect(0, y, 128, 1 + Math.random() * 2);
  }
  const woodGrain = finalizeTexture(woodC, 1, 2);

  // 5. Gilli carved wood (lighter sheesham/babool with painted red-saffron center band)
  const [gilliC, gilliCtx] = makeCanvas(128);
  gilliCtx.fillStyle = '#b98249';
  gilliCtx.fillRect(0, 0, 128, 128);
  for (let x = 0; x < 128; x += 2) {
    gilliCtx.fillStyle = Math.random() > 0.5 ? 'rgba(92,55,22,0.18)' : 'rgba(218,170,110,0.2)';
    gilliCtx.fillRect(x, 0, 2, 128);
  }
  // Traditional red/saffron stripe around the middle so it's easy to spot in flight & grass
  gilliCtx.fillStyle = '#c83e2b';
  gilliCtx.fillRect(0, 52, 128, 24);
  const gilliWood = finalizeTexture(gilliC, 1, 1);

  // 6. Sun-baked clay brick boundary wall
  const [brickC, brickCtx] = makeCanvas(256);
  brickCtx.fillStyle = '#a86044';
  brickCtx.fillRect(0, 0, 256, 256);
  const rowH = 24;
  const colW = 48;
  for (let row = 0; row < 256 / rowH; row++) {
    const offset = (row % 2) * (colW / 2);
    for (let col = -1; col < 256 / colW + 1; col++) {
      const bx = col * colW + offset;
      const by = row * rowH;
      brickCtx.fillStyle = Math.random() > 0.5 ? '#9c5236' : '#b56a4c';
      brickCtx.fillRect(bx + 2, by + 2, colW - 4, rowH - 4);
    }
  }
  const brickWall = finalizeTexture(brickC, 6, 1);

  // 7. Agricultural field furrows (mustard/wheat green-gold)
  const [fieldC, fieldCtx] = makeCanvas(256);
  fieldCtx.fillStyle = '#6c8738';
  fieldCtx.fillRect(0, 0, 256, 256);
  for (let y = 0; y < 256; y += 10) {
    fieldCtx.fillStyle = y % 20 === 0 ? '#556e28' : '#89a344';
    fieldCtx.fillRect(0, y, 256, 5);
  }
  const cropField = finalizeTexture(fieldC, 8, 8);

  return {
    dirtGround,
    mudWall,
    thatchRoof,
    woodGrain,
    gilliWood,
    brickWall,
    cropField,
  };
}
