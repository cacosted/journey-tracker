// Pixel icons for the encounter actions (16 × 16 grid, drawn with the current colour).

// A skull: fainted.
export function SkullIcon() {
  return (
    <svg className="action-icon" viewBox="0 0 16 16" width="18" height="18" aria-hidden="true" shapeRendering="crispEdges">
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M4 1h8v1h2v2h1v6h-1v2h-2v3H4v-3H2v-2H1V4h1V2h2zM4 6h3v3H4zM9 6h3v3H9zM7 9h2v2H7zM6 13h1v2H6zM9 13h1v2H9z"
      />
    </svg>
  );
}

// Two chevrons going up: evolve.
export function EvolveIcon() {
  return (
    <svg className="action-icon" viewBox="0 0 16 16" width="18" height="18" aria-hidden="true" shapeRendering="crispEdges">
      <path
        fill="currentColor"
        d="M7 1h2v1h1v1h1v1h1v1h1v1h1v2h-2V7h-1V6h-1V5H9V4H7v1H6v1H5v1H4v1H2V6h1V5h1V4h1V3h1V2h1zM7 8h2v1h1v1h1v1h1v1h1v1h1v2h-2v-1h-1v-1h-1v-1H9v-1H7v1H6v1H5v1H4v1H2v-2h1v-1h1v-1h1v-1h1V9h1z"
      />
    </svg>
  );
}

// The six party slots, as in the team bar; in the team, one of them is filled.
export function TeamIcon({ inTeam }: { inTeam: boolean }) {
  // Each slot 5 × 5 pixels with a 2-pixel gap: 3 across, 2 down.
  const slots = [
    [0.5, 0.5], [7.5, 0.5], [14.5, 0.5],
    [0.5, 7.5], [7.5, 7.5], [14.5, 7.5],
  ];
  return (
    <svg className="action-icon" viewBox="0 0 19 12" width="22" height="14" aria-hidden="true">
      {slots.map(([x, y], index) => (
        <rect key={index} x={x} y={y} width="4" height="4" fill={inTeam && index === 0 ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1" />
      ))}
    </svg>
  );
}
