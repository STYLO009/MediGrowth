/**
 * CSS-only fallback shown when WebGL is unavailable (and as the loading
 * placeholder for the dynamically imported canvas).
 */
export function CssOrb() {
  return (
    <div className="orb-stage" aria-hidden="true">
      <div className="orb-ring orb-ring-b" />
      <div className="orb-ring orb-ring-a" />
      <div className="orb-core" />
    </div>
  );
}
