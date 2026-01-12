interface DeckProgressProps {
  total: number;
  current: number;
}

export function DeckProgress({ total, current }: DeckProgressProps) {
  if (total === 0) return null;
  
  const percentage = ((current + 1) / total) * 100;
  
  return (
    <div className="w-full mb-4">
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-medium text-gray-600">
          {current + 1} of {total}
        </span>
        <span className="text-xs text-gray-500">
          {total - current - 1} remaining
        </span>
      </div>
      <div className="w-full h-1.5 bg-gray-200 rounded-full overflow-hidden">
        <div 
          className="h-full bg-primary transition-all duration-300 ease-out rounded-full"
          style={{ width: `${percentage}%` }}
          role="progressbar"
          aria-valuenow={current + 1}
          aria-valuemin={0}
          aria-valuemax={total}
          aria-label={`Profile ${current + 1} of ${total}`}
        />
      </div>
    </div>
  );
}

