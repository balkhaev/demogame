import { FINISH, INITIAL_X } from './config';
import { ellipse, line, polygon } from './drawing';
import { noise, terrainHeight } from './terrain';

export interface View {
  width: number;
  height: number;
  scale: number;
  camera: number;
  left: number;
  right: number;
  baseline: number;
  x: (x: number) => number;
  y: (y: number) => number;
}

const mesa = [
  [-0.06, .65], [.03, .59], [.09, .54], [.13, .52], [.15, .41], [.19, .39], [.25, .39], [.27, .42],
  [.29, .42], [.31, .49], [.34, .58], [.43, .64], [.49, .62], [.55, .55], [.58, .48],
  [.60, .46], [.64, .46], [.65, .44], [.69, .44], [.70, .48], [.73, .49], [.75, .59],
  [.83, .62], [.88, .58], [.91, .50], [.93, .49], [.96, .50], [.98, .58], [1.06, .64],
] as const;

export class Backdrop {
  private texture: HTMLCanvasElement;
  private tile?: CanvasPattern;

  constructor() {
    this.texture = document.createElement('canvas');
    this.texture.width = this.texture.height = 144;
    const context = this.texture.getContext('2d');
    if (!context) return;
    const pixels = context.createImageData(144, 144);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const value = noise(i + 151);
      pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = value > .51 ? 251 : 42;
      pixels.data[i + 3] = 4 + Math.floor(noise(i + 43) * 16);
    }
    context.putImageData(pixels, 0, 0);
  }

  grain(ctx: CanvasRenderingContext2D, { width, height }: View): void {
    this.tile ??= ctx.createPattern(this.texture, 'repeat') ?? undefined;
    if (!this.tile) return;
    ctx.fillStyle = this.tile;
    ctx.fillRect(0, 0, width, height);
  }

  sky(ctx: CanvasRenderingContext2D, view: View, time: number): void {
    const { width, height, camera } = view;
    const sky = ctx.createLinearGradient(0, 0, 0, height * .77);
    sky.addColorStop(0, '#553c44');
    sky.addColorStop(.35, '#a4605a');
    sky.addColorStop(.71, '#dc946b');
    sky.addColorStop(1, '#efb77d');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    const r = Math.min(height * .139, width * .23);
    const sx = width * .756 - Math.sin(camera * .001) * width * .07;
    const sy = height * .399;
    const glow = ctx.createRadialGradient(sx, sy, r * .27, sx, sy, r * 2.85);
    glow.addColorStop(0, '#ffe2a39e');
    glow.addColorStop(.44, '#ffc47750');
    glow.addColorStop(1, '#ffc47700');
    ctx.fillStyle = glow;
    ctx.fillRect(sx - r * 3, sy - r * 3, r * 6, r * 6);
    ellipse(ctx, sx, sy, r, r, '#ffcb82');

    for (let i = 0; i < 17; i++) {
      const x = ((noise(i * 35 + 17) * (width + 260) - camera * 1.05 - time * (0.8 + noise(i) * 1.7)) % (width + 260) + width + 260) % (width + 260) - 130;
      const y = height * (.15 + noise(i * 9 + 1) * .5);
      const span = 15 + noise(i * 45 + 8) * (width * .2);
      const cloud = ctx.createLinearGradient(x - span, 0, x + span, 0);
      cloud.addColorStop(0, '#f4b77a00');
      cloud.addColorStop(.48, i % 4 === 0 ? '#6e4b535e' : '#f4b77a3b');
      cloud.addColorStop(1, '#f4b77a00');
      ctx.fillStyle = cloud;
      ctx.fillRect(x - span, y, span * 2, i % 4 === 0 ? 2 : 1);
    }

    this.mesas(ctx, view, 1, 0, .35, '#ad695f', '#cb8367', '#efa36e');
    this.mesas(ctx, view, .82, .13, 1.1, '#7c5056', '#9d625c', '#ce8565');
    this.pylons(ctx, view);
    this.mesas(ctx, view, .70, .24, 2.05, '#5e4048', '#785051', '#ad6c59');

    const haze = ctx.createLinearGradient(0, height * .62, 0, height * .79);
    haze.addColorStop(0, '#eda56a00');
    haze.addColorStop(.55, '#eda56a30');
    haze.addColorStop(1, '#eda56a00');
    ctx.fillStyle = haze;
    ctx.fillRect(0, height * .62, width, height * .17);
  }

  private mesas(ctx: CanvasRenderingContext2D, view: View, size: number, vertical: number, parallax: number, shadow: string, lit: string, rim: string): void {
    const { width, height, camera } = view;
    const span = Math.max(850, width * 1.19);
    const offset = camera * parallax + parallax * 170;
    const first = Math.floor(offset / span) - 1;
    const last = Math.ceil((width + offset) / span) + 1;
    for (let tile = first; tile <= last; tile++) {
      const start = tile * span - offset;
      const variation = noise(tile + parallax * 33);
      const points = mesa.map(([x, y], i): [number, number] => [
        start + x * span,
        height * (y * size + vertical + variation * .027 + (noise(i + tile * 4) - .5) * .028),
      ]);
      const color = ctx.createLinearGradient(0, height * .35, 0, height * .82);
      color.addColorStop(0, lit);
      color.addColorStop(1, shadow);
      ctx.beginPath();
      points.forEach(([x, y], i) => { if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
      ctx.lineTo(points[points.length - 1][0], height);
      ctx.lineTo(points[0][0], height);
      ctx.fillStyle = color;
      ctx.fill();

      for (let i = 1; i < points.length - 1; i += 2) {
        const [x, y] = points[i];
        const [nextX, nextY] = points[i + 1];
        const rise = nextY < y;
        polygon(ctx, [[x, y], [nextX, nextY], [nextX + 25 + noise(i + tile) * 38, height * .79], [x + 26, height * .75]], rise ? '#f5ae742f' : '#412e402d');
      }
      line(ctx, points, rim, 1.15);
    }
  }

  private pylons(ctx: CanvasRenderingContext2D, { width, height, camera }: View): void {
    const spacing = Math.max(145, width * .247);
    const scroll = camera * 1.65;
    const poles: [number, number][] = [];
    for (let index = Math.floor(scroll / spacing) - 1; index < Math.ceil((scroll + width) / spacing) + 2; index++) {
      const x = index * spacing - scroll + width * .10;
      const y = height * (.55 + noise(index * 17 + 10) * .07);
      poles.push([x, y]);
      const ink = '#523746b5';
      line(ctx, [[x - 3, height * .74], [x, y - 10], [x + 3, height * .74]], ink, 2.8);
      line(ctx, [[x - 14, y], [x + 16, y]], ink, 3.2);
      line(ctx, [[x - 11, y - 4], [x - 11, y + 3]], ink, 2.2);
      line(ctx, [[x + 12, y - 4], [x + 12, y + 3]], ink, 2.2);
      if (index % 3 === 1) {
        line(ctx, [[x - 29, height * .71], [x - 19, y + 5], [x - 9, height * .71]], ink, 2.1);
        line(ctx, [[x - 25, y + 30], [x - 14, y + 44], [x - 22, y + 53], [x - 11, y + 65]], ink);
      }
    }
    for (let index = 1; index < poles.length; index++) {
      const [x, y] = poles[index - 1];
      const [toX, toY] = poles[index];
      ctx.strokeStyle = '#533c4b8c';
      ctx.lineWidth = .9;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo((x + toX) / 2, Math.max(y, toY) + 19, toX, toY);
      ctx.stroke();
    }
  }
}

export function drawTerrain(ctx: CanvasRenderingContext2D, view: View): void {
  const { width, height, x, y, left, right, baseline, scale } = view;
  const step = Math.max(.22, 4 / scale);
  const surface: [number, number][] = [];
  for (let wx = left - 0.5; wx <= right + step; wx += step) surface.push([x(wx), y(terrainHeight(wx))]);
  const earth = ctx.createLinearGradient(0, baseline - 105, 0, height);
  earth.addColorStop(0, '#996549');
  earth.addColorStop(.49, '#73463a');
  earth.addColorStop(1, '#3a2829');
  ctx.beginPath();
  surface.forEach(([px, py], i) => { if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); });
  ctx.lineTo(width + 10, height);
  ctx.lineTo(-10, height);
  ctx.closePath();
  ctx.fillStyle = earth;
  ctx.fill();
  ctx.save();
  ctx.clip();

  const colors = ['#e7a57566', '#bb745550', '#361f2b49', '#d8916350', '#271f2c5e', '#d891632b'];
  colors.forEach((color, band) => {
    const offset = (band + 1) ** 1.35 * 9;
    const points = surface.map(([px, py]): [number, number] => [
      px, py + offset + Math.sin((left + px / scale) * .52 + band * 1.4) * (2 + band * 1.4)
        + Math.sin((left + px / scale) * .14 + band * 3) * band * 1.8,
    ]);
    line(ctx, points, color, 3 + band * 2.2);
  });

  for (let i = Math.floor(left * 3); i <= Math.ceil(right * 3); i++) {
    const wx = (i + noise(i + 207)) / 3;
    const py = y(terrainHeight(wx)) + noise(i * 5 + 310) ** 2 * height * .29;
    const px = x(wx);
    const span = 2 + noise(i + 84) * (5 + scale * .45);
    polygon(ctx, [[px, py], [px + span * .32, py - span * .23], [px + span, py - .3], [px + span * .63, py + span * .24]], i % 3 === 0 ? '#ecb0856c' : '#38253075');
  }
  ctx.restore();
  line(ctx, surface, '#382727', Math.max(3, scale * .17));
  line(ctx, surface, '#ffd39a', Math.max(1.5, scale * .073));
}

function yucca(ctx: CanvasRenderingContext2D, px: number, py: number, scale: number, variant: number): void {
  const size = scale * (.34 + variant * .84);
  ctx.save();
  ctx.translate(px, py);
  ctx.scale(size, size);
  for (let i = 0; i < 7; i++) {
    const dx = (i - 3) * .22;
    const dy = -.24 - (1 - Math.abs(dx)) * (.44 + noise(i + variant) * .3);
    polygon(ctx, [[-.04, 0], [dx * .72 - .05, dy * .66], [dx, dy], [dx * .86 + .05, dy * .58], [.05, 0]], i % 2 ? '#ad8059' : '#4e4b3b');
  }
  ctx.restore();
}

export function drawRoadside(ctx: CanvasRenderingContext2D, view: View, time: number): void {
  const { x, y, left, right, scale } = view;
  for (let i = Math.floor(left / 2.5); i <= Math.ceil(right / 2.5); i++) {
    const wx = (i + noise(i + 19)) * 2.5;
    const py = y(terrainHeight(wx));
    if (noise(i + 691) > .72) yucca(ctx, x(wx), py - 1, scale, noise(i + 771));
    if (noise(i + 924) > .78) {
      const px = x(wx);
      const s = scale * (.11 + noise(i * 15) * .20);
      polygon(ctx, [[px - s, py], [px - s * .55, py - s * .58], [px + s * .34, py - s * .66], [px + s, py]], '#65473c', '#ad7757');
    }
  }

  for (let meters = 0; meters < FINISH; meters += 200) {
    const wx = meters + INITIAL_X;
    if (wx < left - 5 || wx > right + 5) continue;
    const px = x(wx);
    const py = y(terrainHeight(wx));
    ctx.save();
    ctx.translate(px - scale * 1.5, py);
    const s = scale * .60;
    ctx.fillStyle = '#573f37';
    ctx.fillRect(-s * .1, -s * 2.6, s * .2, s * 2.6);
    ctx.fillStyle = '#362826';
    ctx.fillRect(-s * 1.08, -s * 2.65, s * 2.16, s * .66);
    ctx.strokeStyle = '#ddaa71';
    ctx.lineWidth = 1;
    ctx.strokeRect(-s * 1.08, -s * 2.65, s * 2.16, s * .66);
    ctx.fillStyle = '#ffe1a5';
    ctx.font = 'bold ' + Math.round(s * .37) + 'px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(meters ? meters + ' М' : 'СТАРТ', 0, -s * 2.31);
    ctx.restore();
  }

  if (left < FINISH + 11 && right > FINISH - 10) {
    drawGate(ctx, x(FINISH + INITIAL_X), y(0), scale, time);
  }
}

function drawGate(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, time: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.lineWidth = .05;
  for (const side of [-1, 1]) {
    const px = side * 4.65;
    ctx.fillStyle = '#392d2b';
    ctx.fillRect(px - .34, -6.5, .68, 6.5);
    ctx.fillStyle = '#cc9461';
    ctx.fillRect(px - .28, -6.55, .12, 6.55);
    for (let bar = 0; bar < 8; bar++) {
      const top = -.25 - bar * .56;
      polygon(ctx, [[px - .34, top - .38], [px + .34, top - .14], [px + .34, top + .09], [px - .34, top - .14]], '#d4a25e');
    }
    line(ctx, [[px, -6.5], [px, -8.7]], '#ffe2a4', .07);
    polygon(ctx, [[px, -8.62], [px + side * 1.6, -8.44 + Math.sin(time * 5 + side) * .2], [px + side * 1.37, -7.89], [px, -8]], '#ed9b52');
    ellipse(ctx, px, -5.34, .18, .18, '#ffe5a0');
  }
  ctx.fillStyle = '#3a2828';
  ctx.fillRect(-5.09, -6.9, 10.18, 1.63);
  ctx.strokeStyle = '#ecb979';
  ctx.lineWidth = .09;
  ctx.strokeRect(-5.09, -6.9, 10.18, 1.63);
  ctx.fillStyle = '#ffe6ad';
  ctx.font = 'bold .72px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ЗАСТАВА-7', 0, -6.30);
  ctx.font = '.29px monospace';
  ctx.fillStyle = '#e7aa68';
  ctx.fillText('ФИНИШ   /   1 200 М', 0, -5.76);
  ctx.restore();
}
