/** The EveryCoo dove on its cream circle, drawn in the current accent colours (the logo's own with Coo). */
export function Logo({ size = 96, class: cls = '', label = 'EveryCoo' }) {
  return (
    <span class={`logo ${cls}`} style={{ '--logo-s': `${size}px` }} role="img" aria-label={label}>
      {['a', 'b', 'c'].map((k) => <span key={k} class={`logo-l ${k}`} style={{ WebkitMaskImage: `url(./logo/line-${k}.png)`, maskImage: `url(./logo/line-${k}.png)` }} />)}
    </span>
  );
}
