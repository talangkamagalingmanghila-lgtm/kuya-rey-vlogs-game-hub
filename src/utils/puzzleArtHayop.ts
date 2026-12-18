const W = 1000;
const H = 750;

function fillSkyAndGround(
  ctx: CanvasRenderingContext2D,
  skyTop: string,
  skyBot: string,
  groundTop: string,
  groundBot: string,
  horizonY = 470
) {
  const sky = ctx.createLinearGradient(0, 0, 0, horizonY);
  sky.addColorStop(0, skyTop);
  sky.addColorStop(1, skyBot);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, horizonY);

  const gnd = ctx.createLinearGradient(0, horizonY, 0, H);
  gnd.addColorStop(0, groundTop);
  gnd.addColorStop(1, groundBot);
  ctx.fillStyle = gnd;
  ctx.fillRect(0, horizonY, W, H - horizonY);
}

function drawSun(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color = '#FEF08A') {
  const glow = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 2.4);
  glow.addColorStop(0, 'rgba(254,240,138,0.85)');
  glow.addColorStop(1, 'rgba(254,240,138,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r * 2.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number, s = 1, alpha = 0.85) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(x, y, 34 * s, 0, Math.PI * 2);
  ctx.arc(x + 38 * s, y - 10 * s, 42 * s, 0, Math.PI * 2);
  ctx.arc(x + 80 * s, y, 34 * s, 0, Math.PI * 2);
  ctx.arc(x + 40 * s, y + 12 * s, 32 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawHayopScene(ctx: CanvasRenderingContext2D, id: string): void {
  switch (id) {
    case 'hayop-tamaraw':
    case 'hayop-kalabaw': {
      const isTamaraw = id === 'hayop-tamaraw';
      fillSkyAndGround(
        ctx,
        isTamaraw ? '#0284C7' : '#0369A1',
        '#BAE6FD',
        isTamaraw ? '#15803D' : '#16A34A',
        '#064E3B',
        470
      );
      drawSun(ctx, 820, 120, 56);
      drawCloud(ctx, 140, 120, 1.1);

      // Mindoro mountains / rice paddies
      ctx.fillStyle = isTamaraw ? '#166534' : '#22C55E';
      ctx.beginPath();
      ctx.moveTo(0, 470);
      ctx.quadraticCurveTo(220, 320, 480, 470);
      ctx.quadraticCurveTo(760, 340, 1000, 470);
      ctx.fill();

      // Buffalo / Tamaraw body
      const bodyCol = isTamaraw ? '#1E1B18' : '#334155';
      const darkCol = isTamaraw ? '#0F0E0D' : '#1E293B';
      ctx.fillStyle = bodyCol;
      ctx.beginPath();
      ctx.ellipse(520, 440, 185, 105, 0, 0, Math.PI * 2);
      ctx.fill();
      // Legs
      [390, 450, 580, 645].forEach((lx) => {
        ctx.fillStyle = darkCol;
        ctx.beginPath();
        ctx.roundRect(lx, 495, 36, 130, 14);
        ctx.fill();
      });
      // Head & Snout
      ctx.fillStyle = bodyCol;
      ctx.beginPath();
      ctx.ellipse(320, 375, 86, 68, -0.18, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.ellipse(260, 405, 42, 32, 0, 0, Math.PI * 2);
      ctx.fill();
      // Signature Horns (V-shape straight for Tamaraw, wide sweeping crescent for Kalabaw)
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineCap = 'round';
      ctx.lineWidth = 22;
      if (isTamaraw) {
        ctx.beginPath();
        ctx.moveTo(295, 330);
        ctx.quadraticCurveTo(265, 215, 300, 170);
        ctx.moveTo(355, 325);
        ctx.quadraticCurveTo(385, 210, 355, 165);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(295, 325);
        ctx.bezierCurveTo(205, 265, 180, 180, 260, 155);
        ctx.moveTo(355, 325);
        ctx.bezierCurveTo(445, 265, 470, 180, 390, 155);
        ctx.stroke();
      }
      // Eye & Nostrils
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(298, 362, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.arc(296, 362, 6, 0, Math.PI * 2);
      ctx.arc(245, 404, 5, 0, Math.PI * 2);
      ctx.arc(268, 408, 5, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    case 'hayop-tarsier': {
      // Bohol forest green background
      const bg = ctx.createRadialGradient(500, 375, 40, 500, 375, 650);
      bg.addColorStop(0, '#166534');
      bg.addColorStop(1, '#052E16');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Diagonal wooden branch
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 46;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(120, 680);
      ctx.lineTo(860, 220);
      ctx.stroke();

      // Leaves
      ctx.fillStyle = '#22C55E';
      [
        [200, 200, 0.4],
        [780, 180, -0.5],
        [820, 480, 0.3],
      ].forEach(([lx, ly, rot]) => {
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, 85, 30, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

      // Tail
      ctx.strokeStyle = '#A16207';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(560, 500);
      ctx.bezierCurveTo(720, 590, 840, 460, 880, 630);
      ctx.stroke();

      // Fuzzy gray-brown body clinging to branch
      ctx.fillStyle = '#A88B6D';
      ctx.beginPath();
      ctx.ellipse(515, 420, 95, 130, 0.3, 0, Math.PI * 2);
      ctx.fill();
      // Ears
      ctx.fillStyle = '#856A4E';
      ctx.beginPath();
      ctx.ellipse(380, 210, 46, 58, -0.5, 0, Math.PI * 2);
      ctx.ellipse(600, 210, 46, 58, 0.5, 0, Math.PI * 2);
      ctx.fill();
      // Big round head
      ctx.fillStyle = '#B89B7C';
      ctx.beginPath();
      ctx.arc(490, 285, 128, 0, Math.PI * 2);
      ctx.fill();
      // ENORMOUS signature Tarsier eyes
      [430, 550].forEach((ex) => {
        ctx.fillStyle = '#D97706';
        ctx.beginPath();
        ctx.arc(ex, 282, 48, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#090B14';
        ctx.beginPath();
        ctx.arc(ex, 282, 30, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(ex - 12, 268, 11, 0, Math.PI * 2);
        ctx.fill();
      });
      // Cute fingers on branch
      ctx.fillStyle = '#D6C0A8';
      [420, 442, 465].forEach((fx) => {
        ctx.beginPath();
        ctx.ellipse(fx, 445, 11, 28, -0.3, 0, Math.PI * 2);
        ctx.fill();
      });
      return;
    }

    case 'hayop-agila': {
      fillSkyAndGround(ctx, '#0284C7', '#E0F2FE', '#15803D', '#065F46', 540);
      drawSun(ctx, 180, 120, 62);
      drawCloud(ctx, 640, 110, 1.3);
      // Huge outstretched brown wings
      ctx.fillStyle = '#451A03';
      ctx.beginPath();
      ctx.moveTo(500, 320);
      ctx.quadraticCurveTo(220, 120, 75, 290);
      ctx.quadraticCurveTo(210, 395, 500, 410);
      ctx.quadraticCurveTo(790, 395, 925, 290);
      ctx.quadraticCurveTo(780, 120, 500, 320);
      ctx.fill();
      // White chest
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.ellipse(500, 395, 76, 118, 0, 0, Math.PI * 2);
      ctx.fill();
      // Shaggy crown feathers (Philippine Eagle crest)
      ctx.fillStyle = '#92400E';
      for (let i = -3; i <= 3; i++) {
        ctx.save();
        ctx.translate(500, 240);
        ctx.rotate(i * 0.22);
        ctx.beginPath();
        ctx.ellipse(0, -68, 12, 44, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      // Head
      ctx.fillStyle = '#F1F5F9';
      ctx.beginPath();
      ctx.arc(500, 265, 58, 0, Math.PI * 2);
      ctx.fill();
      // Hooked bluish-gray beak
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(530, 255);
      ctx.quadraticCurveTo(598, 265, 584, 308);
      ctx.quadraticCurveTo(556, 286, 526, 290);
      ctx.closePath();
      ctx.fill();
      // Sharp eye
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(518, 258, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#090B14';
      ctx.beginPath();
      ctx.arc(519, 258, 5, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    case 'hayop-pawikan':
    case 'hayop-butanding':
    case 'hayop-pating': {
      // Deep tropical ocean underwater gradient + light rays
      const ocean = ctx.createLinearGradient(0, 0, 0, H);
      ocean.addColorStop(0, '#0284C7');
      ocean.addColorStop(0.55, '#0369A1');
      ocean.addColorStop(1, '#082F49');
      ctx.fillStyle = ocean;
      ctx.fillRect(0, 0, W, H);
      ctx.save();
      ctx.fillStyle = 'rgba(186,230,253,0.14)';
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.moveTo(140 + i * 170, 0);
        ctx.lineTo(240 + i * 170, 0);
        ctx.lineTo(380 + i * 150, H);
        ctx.lineTo(210 + i * 150, H);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      if (id === 'hayop-pawikan') {
        // Coral floor
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.ellipse(200, 720, 260, 70, 0, 0, Math.PI * 2);
        ctx.fill();
        // Sea Turtle flippers
        ctx.fillStyle = '#15803D';
        ctx.beginPath();
        ctx.ellipse(390, 290, 120, 44, -0.7, 0, Math.PI * 2);
        ctx.ellipse(420, 470, 120, 44, 0.7, 0, Math.PI * 2);
        ctx.ellipse(670, 340, 68, 28, 0.5, 0, Math.PI * 2);
        ctx.ellipse(670, 430, 68, 28, -0.5, 0, Math.PI * 2);
        ctx.fill();
        // Turtle head
        ctx.fillStyle = '#22C55E';
        ctx.beginPath();
        ctx.ellipse(255, 375, 76, 52, 0, 0, Math.PI * 2);
        ctx.fill();
        // Domed hexagonal shell
        ctx.fillStyle = '#78350F';
        ctx.beginPath();
        ctx.ellipse(505, 380, 185, 132, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#F59E0B';
        ctx.lineWidth = 8;
        ctx.stroke();
        // Scute pattern
        ctx.fillStyle = '#B45309';
        [
          [440, 380],
          [515, 330],
          [515, 430],
          [590, 380],
        ].forEach(([sx, sy]) => {
          ctx.beginPath();
          ctx.arc(sx, sy, 36, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.fillStyle = '#090B14';
        ctx.beginPath();
        ctx.arc(225, 362, 9, 0, Math.PI * 2);
        ctx.fill();
      } else if (id === 'hayop-butanding') {
        // Whale shark silhouette with white polka dots
        ctx.fillStyle = '#1E3A8A';
        ctx.beginPath();
        ctx.moveTo(140, 380);
        ctx.quadraticCurveTo(320, 240, 680, 330);
        ctx.lineTo(890, 220);
        ctx.lineTo(820, 385);
        ctx.lineTo(900, 510);
        ctx.lineTo(680, 425);
        ctx.quadraticCurveTo(320, 500, 140, 380);
        ctx.fill();
        // Dorsal & pectoral fins
        ctx.beginPath();
        ctx.moveTo(470, 290);
        ctx.lineTo(540, 185);
        ctx.lineTo(590, 315);
        ctx.fill();
        // White polka dots
        ctx.fillStyle = '#E0F2FE';
        for (let row = 0; row < 4; row++) {
          for (let col = 0; col < 10; col++) {
            ctx.beginPath();
            ctx.arc(250 + col * 48, 315 + row * 36, 6 + ((row + col) % 2) * 2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.fillStyle = '#F8FAFC';
        ctx.beginPath();
        ctx.arc(195, 365, 9, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Great White Shark (Pating)
        ctx.fillStyle = '#475569';
        ctx.beginPath();
        ctx.moveTo(130, 395);
        ctx.quadraticCurveTo(380, 240, 720, 345);
        ctx.lineTo(890, 220);
        ctx.lineTo(815, 385);
        ctx.lineTo(885, 520);
        ctx.lineTo(705, 425);
        ctx.quadraticCurveTo(370, 495, 130, 395);
        ctx.fill();
        // White belly
        ctx.fillStyle = '#F1F5F9';
        ctx.beginPath();
        ctx.moveTo(135, 398);
        ctx.quadraticCurveTo(420, 480, 690, 418);
        ctx.quadraticCurveTo(420, 410, 135, 398);
        ctx.fill();
        // Iconic shark dorsal fin
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.moveTo(430, 290);
        ctx.quadraticCurveTo(495, 155, 555, 145);
        ctx.lineTo(545, 305);
        ctx.closePath();
        ctx.fill();
        // Sharp teeth grin
        ctx.fillStyle = '#FFFFFF';
        for (let t = 0; t < 5; t++) {
          ctx.beginPath();
          ctx.moveTo(215 + t * 18, 410);
          ctx.lineTo(224 + t * 18, 430);
          ctx.lineTo(233 + t * 18, 412);
          ctx.fill();
        }
        ctx.fillStyle = '#090B14';
        ctx.beginPath();
        ctx.arc(220, 365, 10, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    case 'hayop-buwaya': {
      fillSkyAndGround(ctx, '#0EA5E9', '#BAE6FD', '#047857', '#064E3B', 420);
      // Muddy river water strip
      ctx.fillStyle = '#0E7490';
      ctx.fillRect(0, 420, W, 210);
      // Crocodile snout & ridged back
      ctx.fillStyle = '#15803D';
      ctx.beginPath();
      ctx.ellipse(610, 445, 250, 72, 0, 0, Math.PI * 2);
      ctx.fill();
      // Long bumpy snout + jaw
      ctx.beginPath();
      ctx.roundRect(140, 410, 310, 68, 28);
      ctx.fill();
      // Sawtooth back ridges
      ctx.fillStyle = '#14532D';
      for (let i = 0; i < 8; i++) {
        ctx.beginPath();
        ctx.moveTo(430 + i * 52, 385);
        ctx.lineTo(454 + i * 52, 345);
        ctx.lineTo(478 + i * 52, 385);
        ctx.fill();
      }
      // Yellow eye bump & protruding white teeth
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(375, 395, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#090B14';
      ctx.beginPath();
      ctx.ellipse(375, 395, 4, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      for (let t = 0; t < 6; t++) {
        ctx.beginPath();
        ctx.moveTo(165 + t * 38, 448);
        ctx.lineTo(177 + t * 38, 474);
        ctx.lineTo(189 + t * 38, 448);
        ctx.fill();
      }
      return;
    }

    case 'hayop-leon':
    case 'hayop-tigre': {
      fillSkyAndGround(ctx, '#EA580C', '#FDE047', '#A16207', '#713F12', 490);
      drawSun(ctx, 780, 230, 82, '#FEF08A');
      if (id === 'hayop-leon') {
        // Lion golden body
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.ellipse(595, 475, 165, 95, 0, 0, Math.PI * 2);
        ctx.fill();
        // Legs
        [465, 520, 665, 720].forEach((lx) => {
          ctx.fillStyle = '#D97706';
          ctx.beginPath();
          ctx.roundRect(lx, 515, 34, 120, 14);
          ctx.fill();
        });
        // Fluffy dark-amber mane
        ctx.fillStyle = '#92400E';
        for (let a = 0; a < 16; a++) {
          const ang = (a / 16) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(370 + Math.cos(ang) * 95, 365 + Math.sin(ang) * 95, 48, 0, Math.PI * 2);
          ctx.fill();
        }
        // Lion face
        ctx.fillStyle = '#FBBF24';
        ctx.beginPath();
        ctx.arc(370, 365, 86, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#78350F';
        ctx.beginPath();
        ctx.moveTo(350, 378);
        ctx.lineTo(390, 378);
        ctx.lineTo(370, 400);
        ctx.fill();
        ctx.fillStyle = '#090B14';
        ctx.beginPath();
        ctx.arc(340, 342, 10, 0, Math.PI * 2);
        ctx.arc(400, 342, 10, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Tiger head & bold stripes
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.ellipse(570, 485, 180, 105, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(355, 370, 112, 0, Math.PI * 2);
        ctx.fill();
        // White muzzle cheeks
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.ellipse(320, 405, 44, 34, 0, 0, Math.PI * 2);
        ctx.ellipse(390, 405, 44, 34, 0, 0, Math.PI * 2);
        ctx.fill();
        // Black tiger stripes
        ctx.strokeStyle = '#0F172A';
        ctx.lineWidth = 14;
        ctx.lineCap = 'round';
        for (let s = 0; s < 5; s++) {
          ctx.beginPath();
          ctx.moveTo(475 + s * 46, 390);
          ctx.quadraticCurveTo(490 + s * 46, 460, 470 + s * 46, 520);
          ctx.stroke();
        }
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.arc(325, 345, 11, 0, Math.PI * 2);
        ctx.arc(385, 345, 11, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    case 'hayop-elepante': {
      fillSkyAndGround(ctx, '#0284C7', '#FDE68A', '#65A30D', '#3F6212', 490);
      drawSun(ctx, 180, 140, 62);
      // Giant gray body & thick legs
      ctx.fillStyle = '#64748B';
      ctx.beginPath();
      ctx.ellipse(570, 420, 210, 145, 0, 0, Math.PI * 2);
      ctx.fill();
      [410, 480, 635, 705].forEach((lx) => {
        ctx.fillStyle = '#475569';
        ctx.beginPath();
        ctx.roundRect(lx, 505, 58, 150, 18);
        ctx.fill();
      });
      // Huge fan ear
      ctx.fillStyle = '#94A3B8';
      ctx.beginPath();
      ctx.ellipse(425, 335, 86, 115, -0.15, 0, Math.PI * 2);
      ctx.fill();
      // Head & long curling trunk
      ctx.fillStyle = '#64748B';
      ctx.beginPath();
      ctx.arc(315, 335, 98, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 42;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(255, 375);
      ctx.bezierCurveTo(185, 480, 150, 575, 225, 560);
      ctx.stroke();
      // Ivory tusks
      ctx.strokeStyle = '#FEF9C3';
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.moveTo(265, 395);
      ctx.quadraticCurveTo(185, 445, 165, 395);
      ctx.stroke();
      ctx.fillStyle = '#090B14';
      ctx.beginPath();
      ctx.arc(285, 315, 10, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    case 'hayop-giraffe': {
      fillSkyAndGround(ctx, '#F97316', '#FEF08A', '#84CC16', '#4D7C0F', 530);
      drawSun(ctx, 810, 160, 74);
      // Acacia tree silhouette on right
      ctx.fillStyle = '#14532D';
      ctx.fillRect(790, 290, 28, 250);
      ctx.beginPath();
      ctx.ellipse(805, 270, 145, 38, 0, 0, Math.PI * 2);
      ctx.fill();
      // Giraffe body + long legs + tall neck
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.ellipse(425, 470, 128, 76, -0.1, 0, Math.PI * 2);
      ctx.fill();
      [330, 380, 485, 530].forEach((lx) => {
        ctx.fillRect(lx, 500, 24, 175);
      });
      // Long neck up to canopy
      ctx.beginPath();
      ctx.moveTo(470, 435);
      ctx.lineTo(545, 150);
      ctx.lineTo(595, 162);
      ctx.lineTo(525, 470);
      ctx.closePath();
      ctx.fill();
      // Head & ossicones
      ctx.beginPath();
      ctx.ellipse(585, 155, 52, 28, 0.15, 0, Math.PI * 2);
      ctx.fill();
      // Brown spots
      ctx.fillStyle = '#92400E';
      [
        [375, 460, 22],
        [435, 450, 26],
        [485, 475, 20],
        [515, 340, 18],
        [538, 265, 16],
        [556, 205, 14],
      ].forEach(([sx, sy, sr]) => {
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      });
      return;
    }

    case 'hayop-panda': {
      fillSkyAndGround(ctx, '#86EFAC', '#DCFCE7', '#16A34A', '#14532D', 530);
      // Bamboo stalks left & right
      ctx.strokeStyle = '#15803D';
      ctx.lineWidth = 24;
      [140, 205, 815, 875].forEach((bx) => {
        ctx.beginPath();
        ctx.moveTo(bx, 40);
        ctx.lineTo(bx + 12, 650);
        ctx.stroke();
      });
      // Giant Panda sitting
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(500, 495, 165, 150, 0, 0, Math.PI * 2);
      ctx.fill();
      // Black shoulder band & limbs
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.ellipse(365, 575, 62, 54, -0.3, 0, Math.PI * 2);
      ctx.ellipse(635, 575, 62, 54, 0.3, 0, Math.PI * 2);
      ctx.ellipse(385, 430, 52, 85, 0.5, 0, Math.PI * 2);
      ctx.ellipse(615, 430, 52, 85, -0.5, 0, Math.PI * 2);
      ctx.fill();
      // Round white head + black ears + black eye patches
      ctx.beginPath();
      ctx.arc(385, 185, 54, 0, Math.PI * 2);
      ctx.arc(615, 185, 54, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(500, 285, 136, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.ellipse(440, 275, 36, 44, -0.3, 0, Math.PI * 2);
      ctx.ellipse(560, 275, 36, 44, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(445, 272, 10, 0, Math.PI * 2);
      ctx.arc(555, 272, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.ellipse(500, 325, 22, 15, 0, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    case 'hayop-zebra': {
      fillSkyAndGround(ctx, '#0EA5E9', '#BAE6FD', '#84CC16', '#3F6212', 490);
      // White Zebra silhouette
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.ellipse(550, 440, 175, 95, 0, 0, Math.PI * 2);
      ctx.fill();
      [410, 465, 620, 675].forEach((lx) => {
        ctx.fillRect(lx, 490, 30, 155);
      });
      // Neck & head
      ctx.beginPath();
      ctx.moveTo(410, 415);
      ctx.lineTo(315, 225);
      ctx.lineTo(385, 200);
      ctx.lineTo(485, 380);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(295, 240, 74, 38, -0.45, 0, Math.PI * 2);
      ctx.fill();
      // Bold black zebra stripes
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 18;
      ctx.lineCap = 'round';
      for (let i = 0; i < 7; i++) {
        ctx.beginPath();
        ctx.moveTo(430 + i * 42, 355);
        ctx.lineTo(415 + i * 42, 520);
        ctx.stroke();
      }
      for (let j = 0; j < 4; j++) {
        ctx.beginPath();
        ctx.moveTo(335 + j * 24, 240 + j * 34);
        ctx.lineTo(395 + j * 24, 220 + j * 34);
        ctx.stroke();
      }
      return;
    }

    case 'hayop-kuwago':
    default: {
      // Moonlit starry night owl on branch
      const night = ctx.createLinearGradient(0, 0, 0, H);
      night.addColorStop(0, '#090D24');
      night.addColorStop(1, '#1E1B4B');
      ctx.fillStyle = night;
      ctx.fillRect(0, 0, W, H);
      // Full glowing moon
      drawSun(ctx, 790, 145, 76, '#FEF9C3');
      // Branch
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 38;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(80, 585);
      ctx.lineTo(920, 540);
      ctx.stroke();
      // Owl body
      ctx.fillStyle = '#92400E';
      ctx.beginPath();
      ctx.ellipse(500, 390, 145, 175, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FDE68A';
      ctx.beginPath();
      ctx.ellipse(500, 435, 92, 110, 0, 0, Math.PI * 2);
      ctx.fill();
      // Ear tufts
      ctx.fillStyle = '#78350F';
      ctx.beginPath();
      ctx.moveTo(385, 250);
      ctx.lineTo(345, 150);
      ctx.lineTo(445, 215);
      ctx.moveTo(615, 250);
      ctx.lineTo(655, 150);
      ctx.lineTo(555, 215);
      ctx.fill();
      // Giant golden eyes + orange beak
      [438, 562].forEach((ex) => {
        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(ex, 280, 54, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.arc(ex, 280, 40, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#090B14';
        ctx.beginPath();
        ctx.arc(ex, 280, 20, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.moveTo(478, 315);
      ctx.lineTo(522, 315);
      ctx.lineTo(500, 365);
      ctx.closePath();
      ctx.fill();
      return;
    }
  }
}
