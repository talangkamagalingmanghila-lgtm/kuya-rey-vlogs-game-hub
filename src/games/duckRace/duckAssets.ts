import * as THREE from 'three';
import { loadSafeImage } from '../../utils/threeHelpers';
import type { DuckStatusKind } from './duckMaps';

export const CUSTOM_DUCK_STORAGE_KEY = 'krv_custom_duck_sprite_v1';
export const MAP_SEQ_STORAGE_KEY = 'krv_duck_map_seq_v1';

export const ATTACHED_DUCK_SPRITES: string[] = [
  '/assets/aistudio/1b2d9d02-1445-4c6f-85da-2e681b7e0a9f_5f5d57d5.png',
  '/assets/aistudio/6ead12c7-03ee-4604-b9d3-e6b63a2a83e9_2971057c.png',
  '/assets/aistudio/9dbbf157-0d34-49db-97a2-f579809e42aa_7110e2e8.png',
  '/assets/aistudio/10d0e9ea-dd5b-4dbd-b3f2-5896e4d23836_d429634b.png',
  '/assets/aistudio/13a1e123-1e89-44a8-8e35-17eec46c662f_5539af9f.png',
  '/assets/aistudio/18a29e62-e2d0-47da-8b8c-94d7aabc7e81_e6cc1434.png',
  '/assets/aistudio/85d178ad-baf3-4574-9d4a-90de62ade642_d7ef582c.png',
  '/assets/aistudio/191371fb-eee7-46d3-8893-2185e33720a7_7253c582.png',
  '/assets/aistudio/de7c1ff9-3511-4dd0-8e8a-7222bcfd4e47_6e7318ee.png',
  '/assets/aistudio/ee0ff906-23b1-45d4-bca9-0e32ef8d21ac_e5251f03.png',
  '/assets/aistudio/2f0e2073-82fd-4146-856e-5762fc45744e_6dc0e3b7.png',
  '/assets/aistudio/3ec99e14-90bd-4421-9f1d-85c093e66d35_61112b09.png',
  '/assets/aistudio/04fb8b1b-d2e2-40df-be0b-6b23a2b43f32_736c2e60.png',
  '/assets/aistudio/9c988d94-55ef-45b1-a8da-aa278e75a692_440a9410.png',
  '/assets/aistudio/75a40dd5-8b43-4a35-9d1d-e242b4654e55_a2298fb7.png',
  '/assets/aistudio/77c3bc7e-2dc6-4a4e-ad20-2153994535e2_3aad3148.png',
  '/assets/aistudio/300caad9-459b-4b6f-8d85-923f7c4d3767_06d229b9.png',
  '/assets/aistudio/908af9e4-400a-43cc-9e8b-3a8198df6a13_793f7ee6.png',
  '/assets/aistudio/041304ec-db9b-4c39-b4f8-7771dde25813_f59d37df.png',
  '/assets/aistudio/ab7bef03-c07e-4bb3-b035-a39bf3f911d6_e3272472.png',
  '/assets/aistudio/acb16be5-115b-45a6-89db-8f2375a3475d_99a90f4c.png',
];

export const ACCENT_PALETTE = [
  '#F5B800',
  '#06B6D4',
  '#FF0033',
  '#22C55E',
  '#EC4899',
  '#A855F7',
  '#F97316',
  '#38BDF8',
];

function paintFallbackDuckEmblem(
  ctx: CanvasRenderingContext2D,
  size: number,
  accentHex: string
): void {
  ctx.clearRect(0, 0, size, size);
  const cx = size * 0.5;
  const cy = size * 0.54;
  const r = size * 0.34;

  // Soft water ripple halo
  ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
  ctx.beginPath();
  ctx.ellipse(cx, size * 0.84, r * 1.1, r * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();

  const grad = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.28, r * 0.12, cx, cy, r);
  grad.addColorStop(0, '#FEF08A');
  grad.addColorStop(0.55, '#FACC15');
  grad.addColorStop(1, '#EA580C');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.lineWidth = size * 0.03;
  ctx.strokeStyle = accentHex;
  ctx.stroke();

  // Cute duck beak
  ctx.fillStyle = '#F97316';
  ctx.beginPath();
  ctx.ellipse(cx + r * 0.36, cy + r * 0.14, r * 0.36, r * 0.18, 0, 0, Math.PI * 2);
  ctx.fill();

  // Eyes
  ctx.fillStyle = '#090B14';
  ctx.beginPath();
  ctx.arc(cx - r * 0.15, cy - r * 0.16, r * 0.14, 0, Math.PI * 2);
  ctx.arc(cx + r * 0.28, cy - r * 0.16, r * 0.14, 0, Math.PI * 2);
  ctx.fill();
}

function paintDuckImageToCanvas(
  canvas: HTMLCanvasElement,
  img: HTMLImageElement,
  accentHex: string
): void {
  const size = canvas.width;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, size, size);

  // Subtle water shadow ellipse anchored under the character
  const shadowGrad = ctx.createRadialGradient(
    size * 0.5,
    size * 0.89,
    size * 0.04,
    size * 0.5,
    size * 0.89,
    size * 0.36
  );
  shadowGrad.addColorStop(0, 'rgba(6, 182, 212, 0.38)');
  shadowGrad.addColorStop(0.55, 'rgba(9, 11, 20, 0.22)');
  shadowGrad.addColorStop(1, 'rgba(9, 11, 20, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.beginPath();
  ctx.ellipse(size * 0.5, size * 0.89, size * 0.36, size * 0.09, 0, 0, Math.PI * 2);
  ctx.fill();

  // Fit character preserving exact aspect ratio with small glossy highlight margin
  const pad = size * 0.06;
  const avail = size - pad * 2;
  const iw = Math.max(1, img.naturalWidth || img.width);
  const ih = Math.max(1, img.naturalHeight || img.height);
  const scale = Math.min(avail / iw, avail / ih);
  const dw = iw * scale;
  const dh = ih * scale;
  const dx = (size - dw) * 0.5;
  const dy = size - pad - dh;

  ctx.save();
  ctx.shadowColor = accentHex;
  ctx.shadowBlur = size * 0.035;
  ctx.drawImage(img, dx, dy, dw, dh);
  ctx.restore();
}

export interface DuckCharacterTextureEntry {
  texture: THREE.CanvasTexture;
  material: THREE.MeshBasicMaterial;
  canvas: HTMLCanvasElement;
}

export function createDuckBillboardMaterial(
  srcUrl: string,
  accentHex: string,
  maxAniso: number
): DuckCharacterTextureEntry {
  const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
  const size = Math.round(384 * dpr); // 384–768px HiDPI offscreen texture
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    paintFallbackDuckEmblem(ctx, size, accentHex);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(8, maxAniso);
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;

  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    alphaTest: 0.08,
    side: THREE.DoubleSide,
    fog: true,
  });

  loadSafeImage(srcUrl, ATTACHED_DUCK_SPRITES[0]).then((img) => {
    if (!img) return;
    paintDuckImageToCanvas(canvas, img, accentHex);
    texture.needsUpdate = true;
  });

  return { texture, material, canvas };
}

export function preloadBuiltInDuckPalette(maxAniso: number): DuckCharacterTextureEntry[] {
  return ATTACHED_DUCK_SPRITES.map((url, idx) =>
    createDuckBillboardMaterial(url, ACCENT_PALETTE[idx % ACCENT_PALETTE.length], maxAniso)
  );
}

export async function resizeCustomDuckImageFile(file: File): Promise<string> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode custom duck image'));
      el.src = objectUrl;
    });

    const maxSide = 440;
    const iw = Math.max(1, img.naturalWidth || img.width);
    const ih = Math.max(1, img.naturalHeight || img.height);
    const scale = Math.min(maxSide / iw, maxSide / ih);
    const w = Math.max(64, Math.round(iw * scale));
    const h = Math.max(64, Math.round(ih * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
    }
    return canvas.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function createNameBadgeSprite(
  name: string,
  laneNumber: number,
  accentHex: string,
  maxAniso: number
): THREE.Sprite {
  const dpr = typeof window !== 'undefined' ? Math.min(window.devicePixelRatio || 1, 2) : 1;
  const w = Math.round(320 * dpr);
  const h = Math.round(72 * dpr);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, 320, 72);

    ctx.fillStyle = 'rgba(9, 11, 20, 0.94)';
    ctx.beginPath();
    ctx.roundRect(6, 8, 308, 54, 27);
    ctx.fill();

    ctx.lineWidth = 3.5;
    ctx.strokeStyle = accentHex;
    ctx.beginPath();
    ctx.roundRect(6, 8, 308, 54, 27);
    ctx.stroke();

    const numStr = `#${laneNumber}`;
    const pillW = numStr.length >= 4 ? 72 : 56;
    ctx.fillStyle = accentHex;
    ctx.beginPath();
    ctx.roundRect(14, 15, pillW, 40, 20);
    ctx.fill();

    ctx.fillStyle = '#090B14';
    ctx.font = '900 21px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(numStr, 14 + pillW / 2, 36);

    const label = name.length > 14 ? `${name.slice(0, 13)}…` : name;
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 24px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 24 + pillW, 36);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAniso);
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;

  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(3.05, 0.69, 1);
  return sprite;
}

export function createStatusIconTexture(
  emoji: string,
  label: string,
  bgHex: string,
  borderHex: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 232;
  canvas.height = 88;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 232, 88);
    ctx.fillStyle = bgHex;
    ctx.beginPath();
    ctx.roundRect(6, 8, 220, 68, 20);
    ctx.fill();

    ctx.lineWidth = 4;
    ctx.strokeStyle = borderHex;
    ctx.beginPath();
    ctx.roundRect(6, 8, 220, 68, 20);
    ctx.stroke();

    ctx.font = '900 32px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(emoji, 42, 43);

    ctx.font = '900 26px "Outfit", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(label, 72, 44);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

export function createAllStatusTextures(): Record<
  Exclude<DuckStatusKind, 'none'>,
  THREE.CanvasTexture
> {
  return {
    rocket: createStatusIconTexture('🚀', 'TURBO!', 'rgba(180, 28, 12, 0.94)', '#FACC15'),
    bazooka: createStatusIconTexture('💦', 'BAZOOKA!', 'rgba(8, 145, 178, 0.94)', '#67E8F9'),
    glove: createStatusIconTexture('🥊', 'SMASH!', 'rgba(190, 18, 60, 0.94)', '#FDE047'),
    wave: createStatusIconTexture('🌊', 'TSUNAMI!', 'rgba(3, 105, 161, 0.94)', '#7DD3FC'),
    dizzy: createStatusIconTexture('💫', 'BONKED!', 'rgba(124, 58, 237, 0.94)', '#FDE047'),
    slipped: createStatusIconTexture('🍌', 'SLIPPED!', 'rgba(161, 98, 7, 0.94)', '#FEF08A'),
  };
}

export function createCrateTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, 128, 128);
    grad.addColorStop(0, '#FDE047');
    grad.addColorStop(0.5, '#F59E0B');
    grad.addColorStop(1, '#B45309');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);

    ctx.strokeStyle = '#451A03';
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 118, 118);

    ctx.strokeStyle = '#FEF08A';
    ctx.lineWidth = 4;
    ctx.strokeRect(14, 14, 100, 100);

    ctx.fillStyle = '#090B14';
    ctx.font = '900 76px "Outfit", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', 66, 70);

    ctx.fillStyle = '#FFFFFF';
    ctx.fillText('?', 64, 67);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createCheckerTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const sq = 32;
    for (let y = 0; y < canvas.height; y += sq) {
      for (let x = 0; x < canvas.width; x += sq) {
        const dark = (x / sq + y / sq) % 2 === 0;
        ctx.fillStyle = dark ? '#090B14' : '#F8FAFC';
        ctx.fillRect(x, y, sq, sq);
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export function createPodiumPlaqueTexture(
  rankText: string,
  accentHex: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0B1124';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 10;
    ctx.strokeRect(6, 6, 244, 116);
    ctx.fillStyle = accentHex;
    ctx.font = '900 58px "Outfit", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(rankText, 128, 66);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function paintBannerCanvas(
  canvas: HTMLCanvasElement,
  channelName: string,
  mapSubtitle: string,
  bannerImg: HTMLImageElement | null,
  avatarImg: HTMLImageElement | null
): void {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, w, h);

  if (bannerImg) {
    ctx.drawImage(bannerImg, 0, 0, w, h);
    ctx.fillStyle = 'rgba(9, 11, 20, 0.48)';
    ctx.fillRect(0, 0, w, h);
  } else {
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, '#1E0816');
    grad.addColorStop(0.5, '#090B14');
    grad.addColorStop(1, '#082032');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  ctx.strokeStyle = '#F5B800';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, w - 10, h - 10);

  const sq = 24;
  for (let row = 0; row < Math.ceil(h / sq); row++) {
    for (let col = 0; col < 3; col++) {
      ctx.fillStyle = (row + col) % 2 === 0 ? '#FFFFFF' : '#090B14';
      ctx.fillRect(14 + col * sq, row * sq, sq, sq);
      ctx.fillRect(w - 14 - (col + 1) * sq, row * sq, sq, sq);
    }
  }

  const avRadius = 74;
  const avCx = 190;
  const avCy = h / 2;
  ctx.save();
  ctx.beginPath();
  ctx.arc(avCx, avCy, avRadius, 0, Math.PI * 2);
  ctx.clip();
  if (avatarImg) {
    ctx.drawImage(avatarImg, avCx - avRadius, avCy - avRadius, avRadius * 2, avRadius * 2);
  } else {
    ctx.fillStyle = '#FF0033';
    ctx.fillRect(avCx - avRadius, avCy - avRadius, avRadius * 2, avRadius * 2);
  }
  ctx.restore();

  ctx.strokeStyle = '#F5B800';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(avCx, avCy, avRadius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#FDE047';
  ctx.font = '800 30px "Outfit", Arial, sans-serif';
  ctx.fillText(`FINISH LINE • ${mapSubtitle.toUpperCase()}`, 292, h * 0.34);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 58px "Outfit", Arial, sans-serif';
  ctx.fillText(channelName.toUpperCase().slice(0, 22), 292, h * 0.67);
}
