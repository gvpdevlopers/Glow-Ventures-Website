/** Container-relative geometry. Extra service pairs add rows, never shrink labels. */
export default function createProblemNetwork(services) {
  const rowCount = Math.max(1, Math.ceil(services.length / 2));
  const height = Math.max(3, rowCount) * 200;
  const hub = { x: 300, y: height / 2 - 8 };
  const boundary = (dx, dy, halfWidth, halfHeight) => 1 / Math.max(Math.abs(dx) / halfWidth, Math.abs(dy) / halfHeight);
  const nodes = services.map((service, index) => {
    const row = Math.floor(index / 2), right = index % 2 === 1;
    const edge = rowCount > 1 ? Math.abs(row / (rowCount - 1) * 2 - 1) : 0;
    const inset = 15 + edge * 11;
    const single = index === services.length - 1 && services.length % 2 === 1;
    const x = single ? 300 : (right ? 100 - inset : inset) * 6;
    const y = single && rowCount === 1 ? height * .83 : rowCount === 1 ? height * .5 : 96 + row / (rowCount - 1) * (height - 192);
    const dx = x - hub.x, dy = y - hub.y;
    const from = boundary(dx, dy, 94, 90), to = boundary(dx, dy, 72, 68);
    const start = { x: hub.x + dx * from, y: hub.y + dy * from };
    const end = { x: x - dx * to, y: y - dy * to };
    return { ...service, x, y, turn: (right ? 1 : -1) * (row % 2 ? 5 : 7),
      fraction: index / Math.max(1, services.length - 1),
      left: `${x / 6 - 12.5}%`, top: `calc(${y / height * 100}% - 11.8cqw)`,
      path: `M${start.x.toFixed(2)} ${start.y.toFixed(2)}L${end.x.toFixed(2)} ${end.y.toFixed(2)}`,
      start, end };
  });
  return { height, nodes };
}
