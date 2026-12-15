import { WHEEL_BASE, WHEEL_RADIUS } from './config';
import { coilOver, ellipse, line, polygon } from './drawing';
import type { Car, Levels, Obstacle } from './types';

export function drawVehicle(ctx: CanvasRenderingContext2D, car: Car, levels: Levels, boosting: boolean, powered: boolean, t: number): void {
  ctx.save();
  ctx.rotate(-car.pitch);
  ctx.lineWidth = .045;
  line(ctx, [[-2.20, .30], [-1.4, .45], [1.71, .45], [2.26, .25]], '#201e21', .27);
  line(ctx, [[-2.18, .24], [2.18, .24]], '#a66d46', .11);
  const cos = Math.cos(car.pitch);
  const sin = Math.sin(car.pitch);
  for (const [axle, wheel] of [[-WHEEL_BASE / 2, car.rear], [WHEEL_BASE / 2, car.front]] as const) {
    const dx = wheel.x - car.x;
    const dy = car.y - wheel.y;
    const hubX = dx * cos - dy * sin;
    const hubY = dx * sin + dy * cos;
    coilOver(ctx, axle - .27, -.12, hubX, hubY);
  }

  if (boosting) {
    const length = 1.24 + Math.sin(t * 67) * .27 + Math.cos(t * 42) * .14;
    polygon(ctx, [[-2.02,.16], [-2.7,.43], [-2.33 - length,.27], [-2.73,.02], [-2.08,.04]], '#f18752');
    polygon(ctx, [[-2.06,.14], [-2.53,.29], [-2.33 - length * .82,.18], [-2.63,.07]], '#fff1aa');
  } else if (powered) {
    polygon(ctx, [[-2.17,.23], [-2.52 - Math.sin(t * 28) * .13,.24], [-2.25,.1]], '#f1a760a8');
  }

  if (levels.tank) {
    ctx.fillStyle = '#382c2b';
    ctx.fillRect(-2.2, -.69 - levels.tank * .11, 1.15, .81 + levels.tank * .11);
    const tank = ctx.createLinearGradient(0, -.94, 0, -.18);
    tank.addColorStop(0, '#d9ac73');
    tank.addColorStop(.4, '#a6764e');
    tank.addColorStop(1, '#664434');
    ctx.fillStyle = tank;
    ctx.fillRect(-2.15, -.64 - levels.tank * .11, 1.05, .73 + levels.tank * .11);
    line(ctx, [[-1.94, -.88], [-1.94, -.2]], '#574235', .084);
    line(ctx, [[-1.37, -.88], [-1.37, -.2]], '#574235', .084);
    ctx.fillStyle = '#e5c290';
    ctx.fillRect(-1.73, -.76 - levels.tank * .11, .26, .12);
  }

  const bodyPaint = ctx.createLinearGradient(0, -.89, 0, .35);
  bodyPaint.addColorStop(0, '#e39958');
  bodyPaint.addColorStop(.47, '#bb653e');
  bodyPaint.addColorStop(1, '#733e31');
  ctx.beginPath();
  const body = [[-2.26, .27], [-2.28, -.05], [-1.95, -.29], [-1.33, -.36], [-1.02, -.57], [-.72, -1.26],
    [.09, -1.35], [.61, -1.10], [1.10, -.58], [1.90, -.45], [2.16, -.23], [2.30, .04], [2.24, .26],
    [1.99, .27], [1.87, .04], [1.27, .02], [1.06, .27], [-1.06, .27], [-1.30, .02], [-1.94, .03], [-2.04, .27]];
  body.forEach(([x, y], i) => { if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
  ctx.closePath();
  ctx.fillStyle = bodyPaint;
  ctx.fill();
  ctx.strokeStyle = '#2b2025';
  ctx.lineWidth = .13;
  ctx.stroke();
  line(ctx, [[-2.22, -.04], [-1.96, -.23], [-1.28, -.30], [-1.03, -.49], [-.69, -1.20], [.07, -1.27], [.57, -1.02], [1.07, -.5], [1.88, -.39]], '#f0b37b', .05);

  polygon(ctx, [[-.68, -1.12], [.06, -1.19], [.48, -.98], [.84, -.58], [-.98, -.49]], '#352d30');
  polygon(ctx, [[-.61, -1.04], [-.10, -1.11], [-.12, -.61], [-.87, -.57]], '#6c7974');
  polygon(ctx, [[.01, -1.10], [.40, -.92], [.70, -.65], [-.01, -.61]], '#7d8b7c');
  polygon(ctx, [[.08, -1.04], [.40, -.91], [.58, -.72], [.23, -.76]], '#d5b68b91');
  line(ctx, [[-.82, -.62], [-.31, -.96]], '#acc0ad66', .044);
  line(ctx, [[-.14, -.56], [-.18, .16], [.83, .10], [.9, -.52]], '#63372a', .04);
  line(ctx, [[-1.0, -.42], [.85, -.46], [1.17, -.34], [2.08, -.22]], '#efb983', .047);
  line(ctx, [[.65, -.39], [.81, -.39]], '#402b27', .062);
  polygon(ctx, [[-.05, -.28], [.60, -.31], [.59, .08], [-.05, .12]], '#ead1a0');
  ctx.fillStyle = '#473531';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold .30px monospace';
  ctx.fillText('07', .265, -.08);

  for (let i = 0; i < 4; i++) {
    line(ctx, [[1.13 + i * .13, -.34 + i * .021], [1.18 + i * .13, -.25 + i * .021]], '#684137', .042);
  }

  if (levels.engine) {
    const above = -.69 - levels.engine * .07;
    polygon(ctx, [[1.21, -.47], [1.30, above], [1.76, above], [1.92, -.41]], '#3f3530', '#211e21');
    polygon(ctx, [[1.31, above], [1.76, above], [1.82, above + .10], [1.30, above + .09]], '#cdb18a');
    line(ctx, [[1.41, above + .04], [1.41, above + .19]], '#443833', .043);
    line(ctx, [[1.57, above + .04], [1.57, above + .19]], '#443833', .043);
  }

  if (levels.nitro) {
    line(ctx, [[-2.15, -.15], [-2.15, -.86]], '#372e2d', .11);
    polygon(ctx, [[-2.55, -.89], [-1.92, -.94], [-1.77, -.83], [-2.55, -.75]], '#aab394', '#443d35');
    polygon(ctx, [[-2.48, .00], [-1.95, .04], [-1.90, .22], [-2.52, .28]], '#85816b', '#443d35');
    line(ctx, [[-2.46, .06], [-2.49, .24]], '#e5c18b', .07);
  }

  ellipse(ctx, 2.10, -.12, .17, .11, '#442d2c');
  ellipse(ctx, 2.12, -.13, .11, .067, '#fff0b5');
  line(ctx, [[-2.23,-.025], [-2.20, .06]], '#f18157', .085);
  if (levels.bumper) {
    polygon(ctx, [[1.99, .05], [2.57, -.17], [2.75, -.07], [2.99, .35], [2.83, .50], [2.26, .36]], '#625e51', '#342b29');
    line(ctx, [[2.56, -.13], [2.73, -.05], [2.96, .34]], '#debf92', .065);
    for (let i = 0; i < 3 + levels.bumper; i++) {
      const x = 2.45 + i * .085;
      line(ctx, [[x, .07 + i * .025], [x + .09, .27 + i * .029]], i % 2 ? '#9a6849' : '#f1be72', .066);
    }
  }
  ctx.restore();

  for (const wheel of [car.rear, car.front]) {
    ctx.save();
    ctx.translate(wheel.x - car.x, car.y - wheel.y);
    ctx.rotate(car.rotation);
    ellipse(ctx, 0, 0, WHEEL_RADIUS, WHEEL_RADIUS, '#1e1b21');
    ellipse(ctx, 0, 0, .505, .505, '#9d7961');
    ellipse(ctx, 0, 0, .47, .47, '#373137');
    for (let lug = 0; lug < 12; lug++) {
      ctx.rotate(Math.PI / 6);
      line(ctx, [[-.088,.46],[.083,.54]], '#665453', .063);
    }
    ellipse(ctx, 0, 0, .30, .30, '#1f1d22');
    ellipse(ctx, 0, 0, .24, .24, '#8e725d');
    for (let hole = 0; hole < 5; hole++) {
      ctx.rotate(Math.PI * .4);
      ellipse(ctx, 0, .155, .041, .041, '#432f30');
    }
    ellipse(ctx, 0, 0, .085, .085, '#d3ac79');
    ctx.restore();
  }
}

export const obstacleColor = { crate: '#cd925d', barrel: '#bb6952', scrap: '#c4aa7e', drone: '#a5b398' };

export function drawObstacle(ctx: CanvasRenderingContext2D, obstacle: Obstacle): void {
  const { width, height, kind } = obstacle;
  ctx.lineWidth = .07;
  if (kind === 'crate') {
    ctx.fillStyle = '#8f5537';
    ctx.fillRect(-width / 2, -height, width, height);
    for (let board = 0; board < 5; board++) {
      const y = -height + board * height / 5;
      line(ctx, [[-width / 2, y], [width / 2, y]], board % 2 ? '#6c4638' : '#bb8052', .07);
    }
    ctx.strokeStyle = '#f2bb79';
    ctx.lineWidth = .12;
    ctx.strokeRect(-width / 2, -height, width, height);
    line(ctx, [[-width * .44, -.12], [width * .43, -height + .12]], '#d59a61', .16);
  } else if (kind === 'barrel') {
    const paint = ctx.createLinearGradient(-width / 2, 0, width / 2, 0);
    paint.addColorStop(0, '#633a36');
    paint.addColorStop(.5, '#b0654b');
    paint.addColorStop(1, '#542b30');
    ctx.fillStyle = paint;
    ctx.fillRect(-width / 2, -height + .13, width, height - .16);
    ellipse(ctx, 0, -height + .14, width / 2, .15, '#cf9873');
    ellipse(ctx, .15, -height + .14, .12, .047, '#683e36');
    for (const y of [-.32, -1.34]) line(ctx, [[-width / 2, y], [width / 2, y]], '#432c2e', .075);
    polygon(ctx, [[-.23,-.74], [0,-1.03], [.23,-.74], [0,-.46]], '#ffcf7e', '#48292b');
  } else if (kind === 'drone') {
    polygon(ctx, [[-1.37,-.26], [-.98,-.52], [-.69,-.98], [-.29,-1.29], [.48,-1.35], [.77,-.90], [1.35,-.65], [1.34,-.37], [.43,-.30], [-.23,-.1]], '#686e60', '#372d2b');
    polygon(ctx, [[-.53,-.90], [-.24,-1.19], [.42,-1.2], [.58,-.97]], '#b2bd9b');
    line(ctx, [[-.54,-.58], [.24,-.56], [.63,-.69]], '#443737', .1);
    ellipse(ctx, .70, -.75, .10, .09, '#f2b976');
    line(ctx, [[-.88,-.61], [-1.18,-.93]], '#d9c69a', .11);
    line(ctx, [[-.99,-.53], [-.72,-.9], [-.29,-1.20], [.45,-1.26]], '#d2bd94', .074);
  } else {
    polygon(ctx, [[-1.17, 0], [-.86, -.93], [-.31, -.62], [-.08, -1.91], [.29, -2.04], [.55, -1.15], [.94, -1.29], [1.19, 0]], '#6f6155', '#392d30');
    line(ctx, [[-.91,-.76], [.95,-.30]], '#ae775a', .26);
    line(ctx, [[-.44,-.13], [.20,-1.96]], '#b8a27e', .15);
    line(ctx, [[.45,-1.12], [.97,-1.18]], '#dec398', .14);
    line(ctx, [[-.83,-.12], [.79,-.56]], '#3b3234', .2);
  }
}
