// Renders a food's icon: an emoji, or a cached cartoon SVG fetched from the web.
export function FoodIcon({ food, size = 28 }) {
  const ic = food?.icon || '🍽️';
  if (typeof ic === 'string' && (ic.startsWith('data:') || ic.startsWith('http'))) {
    return <img src={ic} alt="" class="food-img" style={{ width: `${size}px`, height: `${size}px` }} />;
  }
  return <span class="food-emoji" style={{ fontSize: `${Math.round(size * 0.9)}px` }}>{ic}</span>;
}
