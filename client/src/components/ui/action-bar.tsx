import { useEffect } from 'react';
import { X, Star, Heart } from 'lucide-react';
import { Button } from './button';

interface ActionBarProps {
  onPass: () => void;
  onSuperLike?: () => void;
  onLike: () => void;
  disabled?: boolean;
  className?: string;
}

export function ActionBar({ onPass, onSuperLike, onLike, disabled = false, className = '' }: ActionBarProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (disabled) return;

      // Prevent default for arrow keys to avoid page scrolling
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp'].includes(e.key)) {
        e.preventDefault();
      }

      switch (e.key) {
        case 'ArrowLeft':
          onPass();
          break;
        case 'ArrowUp':
          if (onSuperLike) onSuperLike();
          break;
        case 'ArrowRight':
          onLike();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onPass, onSuperLike, onLike, disabled]);

  return (
    <div className={`flex items-center justify-center gap-6 ${className}`} aria-label="Swipe actions">
      {/* Pass Button */}
      <button
        onClick={onPass}
        disabled={disabled}
        aria-label="Pass (Arrow Left)"
        className={`
          h-16 w-16 rounded-full bg-white shadow-xl border-2 border-gray-200
          flex items-center justify-center transition-all duration-200
          hover:shadow-2xl hover:scale-105 active:scale-95
          disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100
          ${disabled ? 'cursor-not-allowed' : 'cursor-pointer'}
        `}
      >
        <X className="h-7 w-7 text-red-500" />
      </button>

      {/* Super Like Button */}
      {onSuperLike && (
        <button
          onClick={onSuperLike}
          disabled={disabled}
          aria-label="Super Like (Arrow Up)"
          className={`
            h-14 w-14 rounded-full bg-white shadow-xl border-2 border-gray-200
            flex items-center justify-center transition-all duration-200
            hover:shadow-2xl hover:scale-105 active:scale-95
            disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100
            ${disabled ? 'cursor-not-allowed' : 'cursor-pointer'}
          `}
        >
          <Star className="h-6 w-6 text-blue-500" />
        </button>
      )}

      {/* Like Button */}
      <button
        onClick={onLike}
        disabled={disabled}
        aria-label="Like (Arrow Right)"
        className={`
          h-16 w-16 rounded-full shadow-xl border-2 border-[#1f6a3b]
          flex items-center justify-center transition-all duration-200
          hover:shadow-2xl hover:scale-105 active:scale-95
          disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:scale-100
          ${disabled ? 'cursor-not-allowed bg-gray-400 border-gray-400' : 'cursor-pointer bg-[#1f6a3b] text-white'}
        `}
      >
        <Heart className="h-7 w-7" />
      </button>
    </div>
  );
}

