/** A fragmented network: service panels deliberately stop short of the brand.
 * Extra service pairs extend the composition rather than shrinking its labels. */
export default function createProblemNetwork(services) {
  const height = 600 + Math.max(0, Math.ceil((services.length - 6) / 2)) * 150;
  const hub = { x: 300, y: height / 2 };
  const positions = [[123, 78, -7], [452, 114, 5], [94, 291, -3], [495, 335, 7], [174, 493, 5], [427, 522, -5]];
  const nodes = services.map((service, index) => {
    const [x, y, turn] = positions[index] || [index % 2 ? 450 : 130, 650 + Math.floor((index - 6) / 2) * 150, index % 2 ? 4 : -4];
    const dx = hub.x - x, dy = hub.y - y;
    const length = Math.hypot(dx, dy) || 1;
    const boundary = Math.min(84 / Math.max(Math.abs(dx), 1), 48 / Math.max(Math.abs(dy), 1));
    const start = { x: x + dx * boundary, y: y + dy * boundary };
    // Leave a generous empty perimeter around the brand, with a visible break in each path.
    const reach = Math.max(12, length - 84 - 108);
    const point = amount => ({ x: start.x + dx / length * reach * amount, y: start.y + dy / length * reach * amount });
    const a = point(.42), b = point(.62), end = point(1);
    return { ...service, x, y, turn, fraction: index / Math.max(1, services.length - 1),
      left: `${(x - 84) / 6}%`, top: `${(y - 48) / height * 100}%`,
      path: `M${start.x} ${start.y}L${a.x} ${a.y}M${b.x} ${b.y}L${end.x} ${end.y}`,
      start, end };
  });
  return { height, nodes };
}
