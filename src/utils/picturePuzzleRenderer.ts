import { BuiltInPuzzleItem } from '../data/picturePuzzleBank';
import { drawHayopScene } from './puzzleArtHayop';
import { drawBagayScene, drawLugarScene } from './puzzleArtBagayLugar';

const CANVAS_W = 1000;
const CANVAS_H = 750;

function drawArtistaFallbackPortrait(ctx: CanvasRenderingContext2D, item: BuiltInPuzzleItem): void {
  // Dramatic velvet stage portrait backdrop (ZERO text spoiling name!)
  const bg = ctx.createRadialGradient(500, 310, 40, 500, 375, 620);
  bg.addColorStop(0, '#1E3A8A');
  bg.addColorStop(0.55, '#111827');
  bg.addColorStop(1, '#050711');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Ornate gold gallery frame
  ctx.strokeStyle = '#F5B800';
  ctx.lineWidth = 14;
  ctx.strokeRect(42, 42, CANVAS_W - 84, CANVAS_H - 84);

  // Classic shoulders + head silhouette base
  const isHistoric = [
    'artista-rizal',
    'artista-bonifacio',
    'artista-mabini',
    'artista-lincoln',
    'artista-shakespeare',
    'artista-tesla',
  ].includes(item.id);

  ctx.fillStyle = isHistoric ? '#1E293B' : '#0F172A';
  ctx.beginPath();
  ctx.ellipse(500, 690, 235, 195, 0, Math.PI, 0);
  ctx.fill();

  // Signature icon silhouettes & props per legend
  ctx.fillStyle = '#E2E8F0';
  ctx.beginPath();
  ctx.arc(500, 330, 128, 0, Math.PI * 2);
  ctx.fill();

  switch (item.id) {
    case 'artista-pacquiao': {
      // Red boxing gloves + championship belt gold
      ctx.fillStyle = '#E11D48';
      ctx.beginPath();
      ctx.arc(290, 490, 78, 0, Math.PI * 2);
      ctx.arc(710, 490, 78, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(500, 275, 120, Math.PI, 0);
      ctx.fill();
      break;
    }
    case 'artista-einstein': {
      // Wild white hair halo + chalkboard formula glow
      ctx.fillStyle = '#F8FAFC';
      for (let i = 0; i < 12; i++) {
        const ang = Math.PI + (i / 11) * Math.PI;
        ctx.beginPath();
        ctx.arc(500 + Math.cos(ang) * 128, 300 + Math.sin(ang) * 112, 46, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#CBD5E1';
      ctx.beginPath();
      ctx.ellipse(500, 395, 58, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'artista-mj': {
      // Black fedora hat + single sparkling white glove
      ctx.fillStyle = '#090B14';
      ctx.fillRect(340, 225, 320, 24);
      ctx.fillRect(405, 140, 190, 95);
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(700, 485, 56, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'artista-chaplin': {
      // Bowler hat + tiny toothbrush mustache + cane
      ctx.fillStyle = '#090B14';
      ctx.fillRect(375, 225, 250, 22);
      ctx.beginPath();
      ctx.arc(500, 225, 92, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(476, 378, 48, 22);
      break;
    }
    case 'artista-lincoln': {
      // Tall stovepipe hat + beard
      ctx.fillStyle = '#090B14';
      ctx.fillRect(360, 215, 280, 22);
      ctx.fillRect(410, 65, 180, 155);
      ctx.beginPath();
      ctx.arc(500, 395, 96, 0.15, Math.PI - 0.15);
      ctx.fill();
      break;
    }
    case 'artista-bruce-lee': {
      // Iconic yellow jumpsuit collar with black side stripe
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.ellipse(500, 690, 235, 195, 0, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#090B14';
      ctx.fillRect(360, 505, 24, 190);
      ctx.fillRect(616, 505, 24, 190);
      ctx.beginPath();
      ctx.arc(500, 280, 122, Math.PI, 0);
      ctx.fill();
      break;
    }
    case 'artista-tesla': {
      // Electric lightning arcs
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(160, 220);
      ctx.lineTo(240, 270);
      ctx.lineTo(195, 325);
      ctx.lineTo(280, 370);
      ctx.moveTo(840, 220);
      ctx.lineTo(760, 270);
      ctx.lineTo(805, 325);
      ctx.lineTo(720, 370);
      ctx.stroke();
      break;
    }
    case 'artista-bonifacio': {
      // Red Katipunan neckerchief
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.moveTo(410, 480);
      ctx.lineTo(590, 480);
      ctx.lineTo(500, 610);
      ctx.closePath();
      ctx.fill();
      break;
    }
    default: {
      // Classic portrait hair & collar frame
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.arc(500, 285, 126, Math.PI, 0);
      ctx.fill();
      break;
    }
  }

  // Facial eyes/brow hint
  ctx.fillStyle = '#1E293B';
  ctx.beginPath();
  ctx.arc(452, 325, 13, 0, Math.PI * 2);
  ctx.arc(548, 325, 13, 0, Math.PI * 2);
  ctx.fill();
}

function loadCorsImage(url: string, timeoutMs = 4500): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    let settled = false;

    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      reject(new Error('Image load timeout'));
    }, timeoutMs);

    img.onload = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      if ((img.naturalWidth || 0) > 0) {
        resolve(img);
      } else {
        reject(new Error('Empty image'));
      }
    };

    img.onerror = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      reject(new Error('Image failed to load'));
    };

    img.src = url;
  });
}

export async function renderBuiltInPuzzleImage(item: BuiltInPuzzleItem): Promise<string> {
  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  if (item.category === 'Hayop') {
    drawHayopScene(ctx, item.id);
    return canvas.toDataURL('image/jpeg', 0.9);
  }

  if (item.category === 'Bagay') {
    drawBagayScene(ctx, item.id);
    return canvas.toDataURL('image/jpeg', 0.9);
  }

  if (item.category === 'Lugar') {
    drawLugarScene(ctx, item.id);
    return canvas.toDataURL('image/jpeg', 0.9);
  }

  // Artista / Sikat na Tao: try verified public-domain Wikimedia portrait first, fallback cleanly
  if (item.wikimediaUrl) {
    try {
      const img = await loadCorsImage(item.wikimediaUrl, 4800);
      // Dark museum backdrop + cover-crop weighted toward upper portrait face
      ctx.fillStyle = '#090B14';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

      const scale = Math.max(CANVAS_W / img.naturalWidth, CANVAS_H / img.naturalHeight);
      const drawW = img.naturalWidth * scale;
      const drawH = img.naturalHeight * scale;
      const dx = (CANVAS_W - drawW) / 2;
      // Top-biased vertical crop (22% from top) so portraits never clip foreheads
      const dy = Math.min(0, (CANVAS_H - drawH) * 0.22);

      ctx.drawImage(img, dx, dy, drawW, drawH);

      try {
        return canvas.toDataURL('image/jpeg', 0.9);
      } catch {
        // SecurityError fallback if canvas tainted by redirect without CORS
        drawArtistaFallbackPortrait(ctx, item);
        return canvas.toDataURL('image/jpeg', 0.9);
      }
    } catch {
      drawArtistaFallbackPortrait(ctx, item);
      return canvas.toDataURL('image/jpeg', 0.9);
    }
  }

  drawArtistaFallbackPortrait(ctx, item);
  return canvas.toDataURL('image/jpeg', 0.9);
}
