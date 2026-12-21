export const refundColor = '#fda4af';

export function refundHint(count: number) {
  return count === 1 ? 'Right-click to refund (+1 pt)' : `Right-click to refund ${count} nodes (+${count} pts)`;
}

// Use the current world transform (including the Ascendancy annex offset), then draw at screen size.
export function drawPointBadge(ctx: CanvasRenderingContext2D, node: { x:number, y:number }, radius: number,
  count: number, available: number, refund = false, locked = false) {
  if (!count) return;
  const amount = `${count} pt${count === 1 ? '' : 's'}`;
  const label = refund ? '+' + amount : locked ? '\uE103 ' + amount : count <= available ? amount : `${count}/${available} pts`;
  const affordable = !refund && !locked && count <= available;
  const transform = ctx.getTransform();
  const anchor = transform.transformPoint({ x:node.x, y:node.y-radius });
  ctx.save();
  ctx.resetTransform();
  ctx.font = 'bold 11px AtlasSigils, sans-serif';
  const w = ctx.measureText(label).width + 14;
  const x = Math.max(w/2+8, Math.min(ctx.canvas.width-w/2-8,anchor.x));
  const y = Math.max(18, Math.min(ctx.canvas.height-18,anchor.y-16));
  ctx.fillStyle = 'rgba(6, 10, 20, 0.94)';
  ctx.strokeStyle = affordable ? '#22d3ee' : '#fb7185';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x-w/2,y-10,w,20,6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = affordable ? '#67e8f9' : refundColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label,x,y+0.5);
  ctx.restore();
}

export function drawRefundEdges<Id extends string | number, Node extends { links: Id[]; pair?:boolean }>(
  ctx: CanvasRenderingContext2D, refund: Set<Id>, allocated: Set<Id>,
  nodes: Record<Id, Node>, stroke: (ctx: CanvasRenderingContext2D, a: Node, b: Node) => void,
) {
  if (!refund.size) return;
  ctx.save();
  ctx.lineWidth = 5;
  ctx.strokeStyle = '#fb7185';
  ctx.shadowColor = '#f43f5e';
  ctx.shadowBlur = 6;
  for (const id of refund) {
    for (const next of nodes[id].links) {
      if ((nodes[id].pair && nodes[next].pair) || !allocated.has(next) || (refund.has(next) && next < id)) continue;
      stroke(ctx,nodes[id],nodes[next]);
    }
  }
  ctx.restore();
}
