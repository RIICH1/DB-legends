import { Star } from 'lucide-react';
import { computeStarLabel } from '../utils/coach';

interface StarRatingProps {
  stars: number;
  compact?: boolean;
}

export function StarRating({ stars, compact = false }: StarRatingProps) {
  const { yellow, red } = computeStarLabel(stars);

  if (compact) {
    return (
      <span className="inline-flex items-center gap-1 font-mono-num text-xs font-bold">
        <Star
          className={`h-3.5 w-3.5 ${
            red > 0 ? 'fill-[#FF453A] text-[#FF453A]' : 'fill-[#FFD60A] text-[#FFD60A]'
          }`}
        />
        <span className={red > 0 ? 'text-[#FF8A80]' : 'text-[#FFD60A]'}>{stars}</span>
      </span>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-0.5" aria-label={`${stars} estrellas`}>
      {Array.from({ length: red }).map((_, i) => (
        <Star
          key={`r-${i}`}
          className="h-3.5 w-3.5 fill-[#FF453A] text-[#FF453A]"
        />
      ))}
      {Array.from({ length: yellow }).map((_, i) => (
        <Star
          key={`y-${i}`}
          className="h-3.5 w-3.5 fill-[#FFD60A] text-[#FFD60A]"
        />
      ))}
    </div>
  );
}
