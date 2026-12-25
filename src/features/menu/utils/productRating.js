// Product cards must only show a real product rating, never a vendor rating.
export function displayProductRating(value) {
  if (value == null || String(value).trim() === '') return null;
  const rating = Number(value);
  return Number.isFinite(rating) && rating > 0 && rating <= 5 ? rating.toFixed(1) : null;
}
