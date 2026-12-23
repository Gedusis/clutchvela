import type { CSSProperties } from 'react';
import './premier-rating.css';

// Presentation only: rating thresholds do not influence checkout pricing.
export const premierRatingColor = (rating: number) => rating >= 30000 ? '#f4c252' : rating >= 25000 ? '#ef626b' : rating >= 20000 ? '#ed78cf' : rating >= 15000 ? '#b495f9' : rating >= 10000 ? '#709aff' : rating >= 5000 ? '#82c7ef' : '#afb8c5';

export function PremierRating({rating,language='en-US'}: {rating: number;language?:string}) {
  return <span className="premier-rating" style={{'--rating-color':premierRatingColor(rating)} as CSSProperties}>
    <span className="premier-rating-stripes" aria-hidden="true"><i/><i/></span>
    <b className="premier-rating-value">{rating.toLocaleString(language)}</b>
    <span className="premier-rating-end" aria-hidden="true"/>
  </span>;
}
