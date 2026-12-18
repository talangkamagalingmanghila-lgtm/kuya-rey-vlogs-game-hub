const W = 1000;
const H = 750;

function fillBackdrop(ctx: CanvasRenderingContext2D, top: string, bot: string) {
  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, top);
  grad.addColorStop(1, bot);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
}

function drawSunOrMoon(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, col = '#FEF08A') {
  const glow = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 2.5);
  glow.addColorStop(0, 'rgba(254,240,138,0.8)');
  glow.addColorStop(1, 'rgba(254,240,138,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, r * 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

export function drawBagayScene(ctx: CanvasRenderingContext2D, id: string): void {
  switch (id) {
    case 'bagay-jeepney': {
      fillBackdrop(ctx, '#0284C7', '#BAE6FD');
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, 560, W, 190);
      // Colorful Filipino Jeepney Front/Side 3/4 View
      ctx.fillStyle = '#E11D48';
      ctx.beginPath();
      ctx.roundRect(180, 235, 640, 315, 36);
      ctx.fill();
      // Rainbow stripes
      ['#FACC15', '#22C55E', '#06B6D4'].forEach((c, idx) => {
        ctx.fillStyle = c;
        ctx.fillRect(180, 385 + idx * 24, 640, 18);
      });
      // Windshield & Roof
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.roundRect(220, 210, 560, 44, 18);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.roundRect(245, 265, 510, 110, 16);
      ctx.fill();
      // Chrome grille, headlights & bumper
      ctx.fillStyle = '#CBD5E1';
      ctx.beginPath();
      ctx.roundRect(350, 440, 300, 70, 12);
      ctx.fill();
      ctx.fillStyle = '#FEF08A';
      [255, 745].forEach((hx) => {
        ctx.beginPath();
        ctx.arc(hx, 470, 32, 0, Math.PI * 2);
        ctx.fill();
      });
      // Tires
      ctx.fillStyle = '#090B14';
      ctx.fillRect(225, 540, 95, 75);
      ctx.fillRect(680, 540, 95, 75);
      return;
    }

    case 'bagay-bahay-kubo': {
      fillBackdrop(ctx, '#0EA5E9', '#E0F2FE');
      drawSunOrMoon(ctx, 820, 130, 58);
      ctx.fillStyle = '#15803D';
      ctx.fillRect(0, 520, W, 230);
      // Bamboo stilts
      ctx.fillStyle = '#92400E';
      [290, 410, 580, 690].forEach((sx) => ctx.fillRect(sx, 450, 24, 150));
      // Bamboo woven body
      ctx.fillStyle = '#D97706';
      ctx.fillRect(280, 310, 440, 185);
      // Thatched Nipa pyramid roof
      ctx.fillStyle = '#78350F';
      ctx.beginPath();
      ctx.moveTo(205, 330);
      ctx.lineTo(500, 125);
      ctx.lineTo(795, 330);
      ctx.closePath();
      ctx.fill();
      // Capiz windows & ladder
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(350, 360, 100, 85);
      ctx.fillRect(550, 360, 100, 85);
      return;
    }

    case 'bagay-gitara': {
      fillBackdrop(ctx, '#1E1B4B', '#312E81');
      ctx.save();
      ctx.translate(500, 385);
      ctx.rotate(-0.48);
      // Neck & headstock
      ctx.fillStyle = '#78350F';
      ctx.fillRect(-26, -340, 52, 290);
      ctx.fillStyle = '#451A03';
      ctx.beginPath();
      ctx.roundRect(-40, -400, 80, 75, 14);
      ctx.fill();
      // Sunburst Acoustic Body
      ctx.fillStyle = '#D97706';
      ctx.beginPath();
      ctx.arc(0, 115, 150, 0, Math.PI * 2);
      ctx.arc(0, -15, 112, 0, Math.PI * 2);
      ctx.fill();
      // Soundhole & strings
      ctx.fillStyle = '#090B14';
      ctx.beginPath();
      ctx.arc(0, 25, 52, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#E2E8F0';
      ctx.lineWidth = 3;
      [-15, -9, -3, 3, 9, 15].forEach((sx) => {
        ctx.beginPath();
        ctx.moveTo(sx, -330);
        ctx.lineTo(sx, 145);
        ctx.stroke();
      });
      ctx.restore();
      return;
    }

    case 'bagay-kamera': {
      fillBackdrop(ctx, '#0F172A', '#1E293B');
      // Silver-Black DSLR Camera
      ctx.fillStyle = '#CBD5E1';
      ctx.beginPath();
      ctx.roundRect(195, 225, 610, 345, 34);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(195, 305, 610, 210);
      // Viewfinder hump & shutter button
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.roundRect(375, 155, 250, 85, 20);
      ctx.fill();
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(265, 195, 58, 30);
      // Big glass lens
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.arc(500, 410, 150, 0, Math.PI * 2);
      ctx.fill();
      const glass = ctx.createRadialGradient(470, 380, 15, 500, 410, 110);
      glass.addColorStop(0, '#38BDF8');
      glass.addColorStop(0.6, '#1E3A8A');
      glass.addColorStop(1, '#020617');
      ctx.fillStyle = glass;
      ctx.beginPath();
      ctx.arc(500, 410, 110, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    case 'bagay-bisikleta': {
      fillBackdrop(ctx, '#0284C7', '#E0F2FE');
      ctx.fillStyle = '#64748B';
      ctx.fillRect(0, 560, W, 190);
      // Two spoked wheels
      ctx.strokeStyle = '#0F172A';
      ctx.lineWidth = 22;
      [285, 715].forEach((wx) => {
        ctx.beginPath();
        ctx.arc(wx, 470, 125, 0, Math.PI * 2);
        ctx.stroke();
      });
      // Crimson red frame
      ctx.strokeStyle = '#E11D48';
      ctx.lineWidth = 18;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(285, 470);
      ctx.lineTo(445, 300);
      ctx.lineTo(655, 300);
      ctx.lineTo(475, 470);
      ctx.closePath();
      ctx.moveTo(655, 300);
      ctx.lineTo(715, 470);
      ctx.moveTo(475, 470);
      ctx.lineTo(415, 245);
      ctx.stroke();
      // Saddle & handlebars
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(380, 235, 85, 22);
      ctx.fillRect(625, 245, 75, 20);
      return;
    }

    case 'bagay-eroplano': {
      fillBackdrop(ctx, '#0369A1', '#F97316');
      drawSunOrMoon(ctx, 210, 190, 72, '#FEF08A');
      ctx.save();
      ctx.translate(500, 385);
      ctx.rotate(-0.22);
      // Swept wings
      ctx.fillStyle = '#CBD5E1';
      ctx.beginPath();
      ctx.moveTo(-40, -15);
      ctx.lineTo(-140, -230);
      ctx.lineTo(-50, -230);
      ctx.lineTo(95, -15);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-40, 25);
      ctx.lineTo(-140, 230);
      ctx.lineTo(-50, 230);
      ctx.lineTo(95, 25);
      ctx.closePath();
      ctx.fill();
      // Tail fin
      ctx.fillStyle = '#2563EB';
      ctx.beginPath();
      ctx.moveTo(-250, 0);
      ctx.lineTo(-330, -135);
      ctx.lineTo(-240, -135);
      ctx.lineTo(-175, 0);
      ctx.fill();
      // White fuselage + cockpit windows
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.ellipse(0, 0, 290, 52, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.beginPath();
      ctx.ellipse(230, -14, 34, 14, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    case 'bagay-barko': {
      fillBackdrop(ctx, '#0284C7', '#BAE6FD');
      ctx.fillStyle = '#0369A1';
      ctx.fillRect(0, 495, W, 255);
      // Ocean ship hull
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.moveTo(155, 455);
      ctx.lineTo(845, 455);
      ctx.lineTo(755, 575);
      ctx.lineTo(225, 575);
      ctx.closePath();
      ctx.fill();
      // White decks & funnels
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(255, 365, 490, 90);
      ctx.fillRect(320, 295, 355, 70);
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(390, 210, 58, 85);
      ctx.fillRect(520, 210, 58, 85);
      return;
    }

    case 'bagay-relo': {
      fillBackdrop(ctx, '#090B14', '#1E293B');
      // Wristwatch strap
      ctx.fillStyle = '#78350F';
      ctx.fillRect(425, 45, 150, 660);
      // Gold bezel + cream dial
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(500, 375, 195, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FEFCE8';
      ctx.beginPath();
      ctx.arc(500, 375, 165, 0, Math.PI * 2);
      ctx.fill();
      // Hour markers & clock hands (10:10)
      ctx.strokeStyle = '#0F172A';
      ctx.lineCap = 'round';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(500, 375);
      ctx.lineTo(425, 295);
      ctx.moveTo(500, 375);
      ctx.lineTo(605, 305);
      ctx.stroke();
      return;
    }

    case 'bagay-salamin': {
      fillBackdrop(ctx, '#0F172A', '#312E81');
      // Classic Eyeglasses
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 24;
      ctx.fillStyle = 'rgba(56,189,248,0.35)';
      [335, 665].forEach((lx) => {
        ctx.beginPath();
        ctx.arc(lx, 385, 132, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
      // Bridge & temples
      ctx.beginPath();
      ctx.moveTo(465, 370);
      ctx.quadraticCurveTo(500, 340, 535, 370);
      ctx.moveTo(205, 360);
      ctx.lineTo(120, 290);
      ctx.moveTo(795, 360);
      ctx.lineTo(880, 290);
      ctx.stroke();
      return;
    }

    case 'bagay-payong': {
      fillBackdrop(ctx, '#1E293B', '#334155');
      // Raindrops
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 5;
      for (let i = 0; i < 14; i++) {
        const rx = 90 + (i * 68) % 860;
        const ry = 70 + (i * 95) % 210;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 10, ry + 32);
        ctx.stroke();
      }
      // Handle
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 18;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(500, 175);
      ctx.lineTo(500, 575);
      ctx.arc(535, 575, 35, Math.PI, 0, true);
      ctx.stroke();
      // Rainbow Canopy
      const segColors = ['#E11D48', '#F59E0B', '#10B981', '#2563EB'];
      segColors.forEach((c, idx) => {
        ctx.fillStyle = c;
        ctx.beginPath();
        ctx.moveTo(500, 180);
        const a0 = Math.PI + (idx * Math.PI) / 4;
        const a1 = Math.PI + ((idx + 1) * Math.PI) / 4;
        ctx.arc(500, 420, 285, a0, a1);
        ctx.closePath();
        ctx.fill();
      });
      return;
    }

    case 'bagay-sapatos': {
      fillBackdrop(ctx, '#090B14', '#1E3A8A');
      // Red/White High-Top Sneaker
      ctx.fillStyle = '#E11D48';
      ctx.beginPath();
      ctx.moveTo(240, 260);
      ctx.lineTo(435, 240);
      ctx.lineTo(510, 405);
      ctx.quadraticCurveTo(755, 420, 770, 515);
      ctx.lineTo(235, 515);
      ctx.closePath();
      ctx.fill();
      // White rubber sole & toe cap
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(230, 510, 545, 52);
      ctx.beginPath();
      ctx.arc(730, 510, 52, Math.PI, 0);
      ctx.fill();
      // Laces
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 10;
      [330, 370, 410].forEach((ly, i) => {
        ctx.beginPath();
        ctx.moveTo(415 + i * 24, ly);
        ctx.lineTo(475 + i * 24, ly - 15);
        ctx.stroke();
      });
      return;
    }

    case 'bagay-telepono': {
      fillBackdrop(ctx, '#0F172A', '#312E81');
      // Sleek Smartphone
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.roundRect(330, 90, 340, 570, 46);
      ctx.fill();
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 8;
      ctx.stroke();
      // Bright screen with app tiles
      const scr = ctx.createLinearGradient(350, 120, 650, 620);
      scr.addColorStop(0, '#06B6D4');
      scr.addColorStop(1, '#2563EB');
      ctx.fillStyle = scr;
      ctx.beginPath();
      ctx.roundRect(352, 120, 296, 510, 28);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) {
          ctx.beginPath();
          ctx.roundRect(386 + c * 80, 195 + r * 85, 58, 58, 14);
          ctx.fill();
        }
      }
      return;
    }

    case 'bagay-korona': {
      fillBackdrop(ctx, '#1E1B4B', '#4C1D95');
      // Royal Gold Crown with Ruby/Emerald Jewels
      ctx.fillStyle = '#F5B800';
      ctx.beginPath();
      ctx.moveTo(220, 520);
      ctx.lineTo(185, 225);
      ctx.lineTo(350, 360);
      ctx.lineTo(500, 155);
      ctx.lineTo(650, 360);
      ctx.lineTo(815, 225);
      ctx.lineTo(780, 520);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#B45309';
      ctx.fillRect(220, 495, 560, 55);
      // Gems
      ctx.fillStyle = '#E11D48';
      ctx.beginPath();
      ctx.arc(500, 415, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#06B6D4';
      ctx.beginPath();
      ctx.arc(335, 435, 22, 0, Math.PI * 2);
      ctx.arc(665, 435, 22, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    case 'bagay-tropeo': {
      fillBackdrop(ctx, '#090B14', '#1E3A8A');
      drawSunOrMoon(ctx, 500, 290, 120, 'rgba(250,204,21,0.35)');
      // Pedestal
      ctx.fillStyle = '#78350F';
      ctx.fillRect(365, 565, 270, 90);
      ctx.fillStyle = '#F5B800';
      ctx.fillRect(455, 440, 90, 125);
      // Cup & Handles
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 26;
      ctx.beginPath();
      ctx.arc(330, 255, 85, Math.PI * 0.5, Math.PI * 1.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(670, 255, 85, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.stroke();
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.moveTo(315, 130);
      ctx.lineTo(685, 130);
      ctx.quadraticCurveTo(660, 440, 500, 455);
      ctx.quadraticCurveTo(340, 440, 315, 130);
      ctx.fill();
      return;
    }

    case 'bagay-bulkan':
    default: {
      fillBackdrop(ctx, '#1E1B4B', '#7C2D12');
      // Smoke plume & lava sparks
      ctx.fillStyle = '#64748B';
      [
        [500, 185, 76],
        [445, 120, 62],
        [565, 115, 68],
      ].forEach(([cx, cy, cr]) => {
        ctx.beginPath();
        ctx.arc(cx, cy, cr, 0, Math.PI * 2);
        ctx.fill();
      });
      // Glowing lava eruption
      ctx.fillStyle = '#F97316';
      ctx.beginPath();
      ctx.moveTo(430, 260);
      ctx.lineTo(500, 175);
      ctx.lineTo(570, 260);
      ctx.fill();
      // Cone mountain
      ctx.fillStyle = '#451A03';
      ctx.beginPath();
      ctx.moveTo(110, H);
      ctx.lineTo(425, 250);
      ctx.lineTo(575, 250);
      ctx.lineTo(890, H);
      ctx.closePath();
      ctx.fill();
      // Flowing lava streams
      ctx.strokeStyle = '#EF4444';
      ctx.lineWidth = 22;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(485, 255);
      ctx.quadraticCurveTo(455, 420, 410, 560);
      ctx.moveTo(520, 255);
      ctx.quadraticCurveTo(560, 410, 610, 540);
      ctx.stroke();
      return;
    }
  }
}

export function drawLugarScene(ctx: CanvasRenderingContext2D, id: string): void {
  switch (id) {
    case 'lugar-mayon': {
      fillBackdrop(ctx, '#0284C7', '#BAE6FD');
      drawSunOrMoon(ctx, 815, 130, 58);
      // Green Albay base + Perfect Symmetrical Volcano Cone
      ctx.fillStyle = '#15803D';
      ctx.fillRect(0, 580, W, 170);
      const cone = ctx.createLinearGradient(500, 165, 500, 620);
      cone.addColorStop(0, '#334155');
      cone.addColorStop(0.45, '#166534');
      cone.addColorStop(1, '#14532D');
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(75, 620);
      ctx.quadraticCurveTo(375, 410, 472, 165);
      ctx.lineTo(528, 165);
      ctx.quadraticCurveTo(625, 410, 925, 620);
      ctx.closePath();
      ctx.fill();
      // Wispy crater cloud ring
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.ellipse(500, 150, 92, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    case 'lugar-chocolate-hills': {
      fillBackdrop(ctx, '#0284C7', '#E0F2FE');
      drawSunOrMoon(ctx, 180, 125, 55);
      ctx.fillStyle = '#15803D';
      ctx.fillRect(0, 460, W, 290);
      // Iconic Bohol Dome Hills in layered rows
      const hills = [
        [120, 490, 170, '#78350F'],
        [360, 480, 185, '#92400E'],
        [630, 485, 180, '#78350F'],
        [875, 495, 175, '#92400E'],
        [230, 610, 210, '#B45309'],
        [520, 615, 225, '#92400E'],
        [810, 625, 215, '#B45309'],
      ] as const;
      hills.forEach(([hx, hy, hr, col]) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(hx, hy, hr, Math.PI, 0);
        ctx.fill();
      });
      return;
    }

    case 'lugar-banaue': {
      fillBackdrop(ctx, '#38BDF8', '#FEF08A');
      // Layered emerald stepped mountain terraces
      const greens = ['#14532D', '#166534', '#15803D', '#16A34A', '#22C55E'];
      greens.forEach((col, i) => {
        ctx.fillStyle = col;
        ctx.beginPath();
        const yBase = 215 + i * 95;
        ctx.moveTo(0, yBase);
        ctx.quadraticCurveTo(320, yBase - 65, 560, yBase + 25);
        ctx.quadraticCurveTo(800, yBase + 95, W, yBase - 20);
        ctx.lineTo(W, H);
        ctx.lineTo(0, H);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#86EFAC';
        ctx.lineWidth = 6;
        ctx.stroke();
      });
      return;
    }

    case 'lugar-eiffel': {
      fillBackdrop(ctx, '#FB923C', '#FEF08A');
      drawSunOrMoon(ctx, 220, 210, 68);
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(0, 635, W, 115);
      // Iconic Iron Lattice Tower
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.moveTo(335, 640);
      ctx.quadraticCurveTo(465, 420, 488, 95);
      ctx.lineTo(512, 95);
      ctx.quadraticCurveTo(535, 420, 665, 640);
      ctx.lineTo(585, 640);
      ctx.arc(500, 640, 85, 0, Math.PI, true);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(390, 485, 220, 24);
      ctx.fillRect(438, 345, 124, 20);
      return;
    }

    case 'lugar-taj-mahal': {
      fillBackdrop(ctx, '#0284C7', '#FDE68A');
      ctx.fillStyle = '#0E7490';
      ctx.fillRect(0, 565, W, 185);
      // White Marble Mausoleum & Dome
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(300, 355, 400, 210);
      ctx.beginPath();
      ctx.arc(500, 325, 115, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(492, 165, 16, 65);
      // 4 Minarets
      [215, 270, 730, 785].forEach((mx) => {
        ctx.fillStyle = '#E2E8F0';
        ctx.fillRect(mx - 12, 270, 24, 295);
      });
      // Center Archway
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.arc(500, 470, 58, Math.PI, 0);
      ctx.lineTo(558, 565);
      ctx.lineTo(442, 565);
      ctx.fill();
      return;
    }

    case 'lugar-liberty': {
      fillBackdrop(ctx, '#0284C7', '#BAE6FD');
      ctx.fillStyle = '#0369A1';
      ctx.fillRect(0, 610, W, 140);
      // Pedestal
      ctx.fillStyle = '#94A3B8';
      ctx.fillRect(390, 515, 220, 125);
      // Lady Liberty oxidized copper-green body + raised torch
      ctx.fillStyle = '#2DD4BF';
      ctx.beginPath();
      ctx.moveTo(420, 515);
      ctx.lineTo(455, 275);
      ctx.lineTo(545, 275);
      ctx.lineTo(580, 515);
      ctx.closePath();
      ctx.fill();
      // Raised arm + golden torch flame
      ctx.fillRect(540, 130, 32, 175);
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(556, 105, 32, 0, Math.PI * 2);
      ctx.fill();
      // Crown spikes
      ctx.fillStyle = '#2DD4BF';
      ctx.beginPath();
      ctx.arc(500, 245, 42, 0, Math.PI * 2);
      ctx.fill();
      for (let s = -3; s <= 3; s++) {
        ctx.save();
        ctx.translate(500, 230);
        ctx.rotate(s * 0.35);
        ctx.fillRect(-5, -80, 10, 45);
        ctx.restore();
      }
      return;
    }

    case 'lugar-great-wall': {
      fillBackdrop(ctx, '#0369A1', '#FDE68A');
      ctx.fillStyle = '#15803D';
      ctx.beginPath();
      ctx.moveTo(0, 440);
      ctx.quadraticCurveTo(320, 240, 650, 430);
      ctx.quadraticCurveTo(850, 530, W, 380);
      ctx.lineTo(W, H);
      ctx.lineTo(0, H);
      ctx.fill();
      // Winding stone wall & watchtower
      ctx.strokeStyle = '#D6D3D1';
      ctx.lineWidth = 44;
      ctx.beginPath();
      ctx.moveTo(75, 680);
      ctx.bezierCurveTo(280, 420, 520, 520, 825, 260);
      ctx.stroke();
      ctx.fillStyle = '#A8A29E';
      ctx.fillRect(765, 190, 95, 115);
      return;
    }

    case 'lugar-pyramids': {
      fillBackdrop(ctx, '#F97316', '#FEF08A');
      drawSunOrMoon(ctx, 210, 165, 68);
      // Golden desert dunes
      ctx.fillStyle = '#D97706';
      ctx.fillRect(0, 520, W, 230);
      // Three Great Pyramids
      const pyrs = [
        [150, 540, 340, 250, '#F59E0B', '#B45309'],
        [430, 560, 450, 355, '#FBBF24', '#92400E'],
        [690, 550, 260, 195, '#F59E0B', '#B45309'],
      ] as const;
      pyrs.forEach(([px, py, pw, ph, lit, shade]) => {
        ctx.fillStyle = lit;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px + pw * 0.55, py - ph);
        ctx.lineTo(px + pw * 0.65, py);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = shade;
        ctx.beginPath();
        ctx.moveTo(px + pw * 0.55, py - ph);
        ctx.lineTo(px + pw, py);
        ctx.lineTo(px + pw * 0.65, py);
        ctx.closePath();
        ctx.fill();
      });
      return;
    }

    case 'lugar-fuji': {
      fillBackdrop(ctx, '#0284C7', '#FBCFE8');
      drawSunOrMoon(ctx, 790, 145, 58, '#EF4444');
      // Snow-capped Mt Fuji
      ctx.fillStyle = '#1E3A8A';
      ctx.beginPath();
      ctx.moveTo(110, 620);
      ctx.quadraticCurveTo(380, 440, 460, 215);
      ctx.lineTo(540, 215);
      ctx.quadraticCurveTo(620, 440, 890, 620);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(395, 320);
      ctx.lineTo(460, 215);
      ctx.lineTo(540, 215);
      ctx.lineTo(605, 320);
      ctx.lineTo(535, 295);
      ctx.lineTo(490, 330);
      ctx.lineTo(445, 295);
      ctx.closePath();
      ctx.fill();
      // Foreground red torii gate
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(360, 480, 28, 220);
      ctx.fillRect(612, 480, 28, 220);
      ctx.fillRect(320, 475, 360, 28);
      ctx.fillRect(345, 535, 310, 20);
      return;
    }

    case 'lugar-boracay': {
      fillBackdrop(ctx, '#0284C7', '#BAE6FD');
      drawSunOrMoon(ctx, 790, 130, 56);
      // Turquoise sea + white sand beach
      ctx.fillStyle = '#06B6D4';
      ctx.fillRect(0, 410, W, 190);
      ctx.fillStyle = '#FEF3C7';
      ctx.fillRect(0, 580, W, 170);
      // Paraw Sailboat
      ctx.fillStyle = '#2563EB';
      ctx.beginPath();
      ctx.moveTo(570, 445);
      ctx.lineTo(600, 240);
      ctx.lineTo(745, 420);
      ctx.closePath();
      ctx.fill();
      // Palm tree on left
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 28;
      ctx.beginPath();
      ctx.moveTo(155, 650);
      ctx.quadraticCurveTo(185, 400, 250, 225);
      ctx.stroke();
      ctx.fillStyle = '#16A34A';
      for (let a = 0; a < 5; a++) {
        ctx.save();
        ctx.translate(250, 225);
        ctx.rotate(-1.2 + a * 0.65);
        ctx.beginPath();
        ctx.ellipse(75, 0, 82, 22, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      return;
    }

    case 'lugar-luneta': {
      fillBackdrop(ctx, '#0284C7', '#E0F2FE');
      ctx.fillStyle = '#16A34A';
      ctx.fillRect(0, 575, W, 175);
      // Rizal Monument Obelisk
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(365, 515, 270, 85);
      ctx.fillStyle = '#CBD5E1';
      ctx.beginPath();
      ctx.moveTo(455, 515);
      ctx.lineTo(480, 145);
      ctx.lineTo(520, 145);
      ctx.lineTo(545, 515);
      ctx.closePath();
      ctx.fill();
      // Philippine Flag beside obelisk
      ctx.fillStyle = '#64748B';
      ctx.fillRect(695, 195, 12, 400);
      ctx.fillStyle = '#2563EB';
      ctx.fillRect(707, 195, 140, 44);
      ctx.fillStyle = '#E11D48';
      ctx.fillRect(707, 239, 140, 44);
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(707, 195);
      ctx.lineTo(765, 239);
      ctx.lineTo(707, 283);
      ctx.fill();
      return;
    }

    case 'lugar-sydney': {
      fillBackdrop(ctx, '#0284C7', '#E0F2FE');
      ctx.fillStyle = '#0369A1';
      ctx.fillRect(0, 540, W, 210);
      ctx.fillStyle = '#334155';
      ctx.fillRect(140, 495, 720, 50);
      // White Opera Shell Roofs
      ctx.fillStyle = '#F8FAFC';
      [
        [240, 495, 230],
        [435, 495, 280],
        [635, 495, 200],
      ].forEach(([sx, sy, sh]) => {
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(sx + 60, sy - sh, sx + 175, sy - sh * 0.85);
        ctx.quadraticCurveTo(sx + 135, sy - 40, sx + 210, sy);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#94A3B8';
        ctx.lineWidth = 4;
        ctx.stroke();
      });
      return;
    }

    case 'lugar-colosseum': {
      fillBackdrop(ctx, '#0284C7', '#FDE68A');
      ctx.fillStyle = '#78716C';
      ctx.fillRect(0, 595, W, 155);
      // Arched Roman Stone Amphitheater
      ctx.fillStyle = '#D6D3D1';
      ctx.beginPath();
      ctx.moveTo(155, 595);
      ctx.lineTo(155, 260);
      ctx.lineTo(540, 260);
      ctx.lineTo(660, 350);
      ctx.lineTo(845, 350);
      ctx.lineTo(845, 595);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#292524';
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 7; col++) {
          if (row === 0 && col > 3) continue;
          const ax = 205 + col * 92;
          const ay = 345 + row * 120;
          ctx.beginPath();
          ctx.arc(ax, ay, 24, Math.PI, 0);
          ctx.lineTo(ax + 24, ay + 55);
          ctx.lineTo(ax - 24, ay + 55);
          ctx.fill();
        }
      }
      return;
    }

    case 'lugar-pisa': {
      fillBackdrop(ctx, '#0EA5E9', '#E0F2FE');
      ctx.fillStyle = '#16A34A';
      ctx.fillRect(0, 590, W, 160);
      // Tilted White Marble Bell Tower
      ctx.save();
      ctx.translate(480, 610);
      ctx.rotate(0.14);
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(-85, -455, 170, 455);
      ctx.fillRect(-62, -525, 124, 70);
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 4;
      for (let tier = 0; tier < 6; tier++) {
        ctx.strokeRect(-85, -455 + tier * 75, 170, 75);
      }
      ctx.restore();
      return;
    }

    case 'lugar-golden-gate':
    default: {
      fillBackdrop(ctx, '#F97316', '#FEF08A');
      ctx.fillStyle = '#0369A1';
      ctx.fillRect(0, 560, W, 190);
      // International Orange Suspension Towers & Cables
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(0, 290);
      ctx.quadraticCurveTo(140, 435, 290, 170);
      ctx.quadraticCurveTo(500, 445, 710, 170);
      ctx.quadraticCurveTo(860, 435, W, 290);
      ctx.stroke();
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(272, 160, 36, 420);
      ctx.fillRect(692, 160, 36, 420);
      ctx.fillRect(0, 445, W, 26);
      return;
    }
  }
}
