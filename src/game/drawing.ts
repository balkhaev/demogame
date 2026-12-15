export function polygon(ctx: CanvasRenderingContext2D, points: readonly (readonly [number, number])[], fill: string, stroke?: string): void {
  ctx.beginPath();
  points.forEach(([x, y], i) => { if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

export function line(ctx: CanvasRenderingContext2D, points: readonly (readonly [number, number])[], color: string, width = 1): void {
  ctx.beginPath();
  points.forEach(([x, y], i) => { if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); });
  ctx.lineWidth = width;
  ctx.strokeStyle = color;
  ctx.stroke();
}

export function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, color: string): void {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

export function coilOver(ctx: CanvasRenderingContext2D, mountX: number, mountY: number, hubX: number, hubY: number): void {
  const dx = hubX - mountX;
  const dy = hubY - mountY;
  const length = Math.hypot(dx, dy) || 1;
  const normalX = dy / length;
  const normalY = -dx / length;
  line(ctx, [[mountX, mountY], [hubX, hubY]], '#2b2023', .20);
  line(ctx, [[mountX, mountY], [hubX, hubY]], '#f0d0a6', .077);
  const coils: [number, number][] = [];
  for (let turn = 0; turn <= 10; turn++) {
    const along = .22 + turn * .058;
    const across = turn % 2 ? -.10 : .10;
    coils.push([mountX + dx * along + normalX * across, mountY + dy * along + normalY * across]);
  }
  line(ctx, coils, '#35252a', .112);
  line(ctx, coils, '#dbad83', .046);
}
