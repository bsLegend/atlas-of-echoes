// Reuse the same star geometry across both trees, including at low zoom.
function starPath(points: number): Path2D {
  const path = new Path2D();
  for (let i = 0; i < points * 2; i++) {
    const angle = Math.PI * i / points;
    const r = i % 2 ? .27 : i % 4 ? .68 : 1;
    path.lineTo(r * Math.cos(angle), r * Math.sin(angle));
  }
  path.closePath();
  return path;
}

let smallStar: Path2D;
let compass: Path2D;

export function drawNodeStar(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, allocated: boolean, available: boolean) {
  smallStar ??= starPath(4);
  compass ??= starPath(8);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(radius, radius);
  ctx.fillStyle = allocated ? '#fff5c8' : available ? '#a4edff' : '#cbb68c';
  if (allocated) {
    ctx.shadowColor = '#ffdb86';
    ctx.shadowBlur = 10;
  }
  ctx.fill(radius > 12 ? compass : smallStar);
  if (radius > 12) {
    ctx.beginPath();
    ctx.arc(0, 0, .74, 0, 2 * Math.PI);
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = .055;
    ctx.stroke();
  }
  ctx.restore();
}

export function drawStarfield(ctx: CanvasRenderingContext2D) {
  const { width, height } = ctx.canvas;
  const sky = ctx.createRadialGradient(width / 2, height / 2, 0, width / 2, height / 2, width * .62);
  sky.addColorStop(0, '#131f34');
  sky.addColorStop(1, '#040714');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#e6ecff55';
  for (let i = 1; i < 340; i++) {
    ctx.fillRect(i * 839 % width, i * i * 271 % (height + 1), 1, 1);
  }
}
