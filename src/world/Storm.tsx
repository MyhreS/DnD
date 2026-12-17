// Two seamless rain fields move at different speeds. Each field is painted
// once and translated by the compositor without a per-frame JS draw loop.
function rainField(count: number, length: number) {
  let seed = 214 + count;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const paths = Array.from({ length: count }, () => {
    const x = Math.floor(random() * 432);
    const y = Math.floor(random() * 432);
    const h = Math.round(length * (0.4 + random() * 0.8));
    return `<path d="M${x} ${y}v${h}" opacity="${(0.09 + random() * 0.26).toFixed(2)}"/>`;
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="432" height="432" stroke="#cbe6ff">${paths.join("")}</svg>`;
  return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")';
}
const drops = [rainField(115, 12), rainField(35, 33)];

export function Storm() {
  return (
    <div className="storm-rain">
      {drops.map((field, i) => (
        <i key={i} style={{ backgroundImage: field }} />
      ))}
    </div>
  );
}
