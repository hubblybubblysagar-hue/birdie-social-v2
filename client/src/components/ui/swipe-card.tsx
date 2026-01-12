import { useState, useRef, useEffect } from 'react';
import { User } from '@shared/schema';
import { useMutation } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { Star, MapPin, Info } from 'lucide-react';
import { UserWithProfile } from '@/types';

interface SwipeCardProps {
  profile: UserWithProfile;
  onSwipe: (direction: 'left' | 'right', profile: UserWithProfile) => void;
  onInfoClick?: (profile: UserWithProfile) => void;
  isActive: boolean;
}

export function SwipeCard({ profile, onSwipe, onInfoClick, isActive }: SwipeCardProps) {
  const [direction, setDirection] = useState<'left' | 'right' | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const startX = useRef<number>(0);
  const currentX = useRef<number>(0);
  
  const swipeMutation = useMutation({
    mutationFn: async (data: { swipeeId: number, direction: 'left' | 'right' }) => {
      const res = await apiRequest('POST', '/api/swipe', data);
      return res.json();
    },
    onSuccess: (data) => {
      return data;
    }
  });

  const handleSwipe = (dir: 'left' | 'right') => {
    if (!isActive || direction) return;
    
    setDirection(dir);
    
    // Call the API to record the swipe
    swipeMutation.mutate({
      swipeeId: profile.id,
      direction: dir
    });
    
    // Notify parent component
    setTimeout(() => {
      onSwipe(dir, profile);
      setDirection(null);
    }, 300);
  };

  // Touch/mouse event handlers
  const handleTouchStart = (e: React.TouchEvent | React.MouseEvent) => {
    if (!isActive || direction) return;
    
    startX.current = 'touches' in e 
      ? e.touches[0].clientX 
      : e.clientX;
    
    document.addEventListener('touchmove', handleTouchMove as any);
    document.addEventListener('touchend', handleTouchEnd as any);
    document.addEventListener('mousemove', handleMouseMove as any);
    document.addEventListener('mouseup', handleMouseUp as any);
  };

  const handleTouchMove = (e: TouchEvent) => {
    if (!cardRef.current) return;
    
    currentX.current = e.touches[0].clientX;
    const deltaX = currentX.current - startX.current;
    
    cardRef.current.style.transform = `translateX(${deltaX}px) rotate(${deltaX * 0.03}deg)`;
    
    // Change opacity of yes/no indicators based on direction
    if (deltaX > 0) {
      cardRef.current.style.boxShadow = '0 0 10px rgba(0, 255, 0, 0.2)';
    } else if (deltaX < 0) {
      cardRef.current.style.boxShadow = '0 0 10px rgba(255, 0, 0, 0.2)';
    }
  };

  const handleMouseMove = (e: MouseEvent) => {
    if (!cardRef.current) return;
    
    currentX.current = e.clientX;
    const deltaX = currentX.current - startX.current;
    
    cardRef.current.style.transform = `translateX(${deltaX}px) rotate(${deltaX * 0.03}deg)`;
    
    // Change opacity of yes/no indicators based on direction
    if (deltaX > 0) {
      cardRef.current.style.boxShadow = '0 0 10px rgba(0, 255, 0, 0.2)';
    } else if (deltaX < 0) {
      cardRef.current.style.boxShadow = '0 0 10px rgba(255, 0, 0, 0.2)';
    }
  };

  const handleTouchEnd = () => {
    if (!cardRef.current) return;
    
    document.removeEventListener('touchmove', handleTouchMove as any);
    document.removeEventListener('touchend', handleTouchEnd as any);
    document.removeEventListener('mousemove', handleMouseMove as any);
    document.removeEventListener('mouseup', handleMouseUp as any);
    
    const deltaX = currentX.current - startX.current;
    
    // If swiped far enough, complete the swipe
    if (Math.abs(deltaX) > 100) {
      const swipeDirection = deltaX > 0 ? 'right' : 'left';
      handleSwipe(swipeDirection);
    } else {
      // Reset card position
      cardRef.current.style.transform = '';
      cardRef.current.style.boxShadow = '';
    }
  };

  const handleMouseUp = handleTouchEnd;

  // Reset on unmount
  useEffect(() => {
    return () => {
      document.removeEventListener('touchmove', handleTouchMove as any);
      document.removeEventListener('touchend', handleTouchEnd as any);
      document.removeEventListener('mousemove', handleMouseMove as any);
      document.removeEventListener('mouseup', handleMouseUp as any);
    };
  }, []);

  const handleInfoClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onInfoClick) {
      onInfoClick(profile);
    }
  };

  const handleBottomClick = (e: React.MouseEvent) => {
    // Calculate if click is in bottom third
    const card = cardRef.current;
    if (!card) return;
    
    const rect = card.getBoundingClientRect();
    const clickY = e.clientY - rect.top;
    const bottomThirdStart = rect.height * 0.67;
    
    if (clickY > bottomThirdStart && onInfoClick) {
      e.stopPropagation();
      onInfoClick(profile);
    }
  };

  return (
    <div
      ref={cardRef}
      className={`absolute w-full max-w-sm bg-white rounded-xl shadow-lg overflow-hidden transition-transform duration-300 ${
        direction === 'left' ? 'swipe-left' : direction === 'right' ? 'swipe-right' : ''
      }`}
      style={{
        zIndex: isActive ? 10 : 1,
        transform: direction === 'left' 
          ? 'translateX(-150%) rotate(-15deg)' 
          : direction === 'right' 
          ? 'translateX(150%) rotate(15deg)' 
          : ''
      }}
      onTouchStart={handleTouchStart}
      onMouseDown={handleTouchStart}
      onClick={handleBottomClick}
    >
      <div className="relative h-[500px]">
        <img 
          src={profile.profilePicture || `https://ui-avatars.com/api/?name=${profile.fullName}&background=random`} 
          alt={`${profile.fullName}'s profile`} 
          className="w-full h-full object-cover"
        />
        
        {/* Gradient overlay for text readability */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
        
        {/* Info button */}
        <button
          onClick={handleInfoClick}
          aria-label="Open profile details"
          className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/90 backdrop-blur-sm flex items-center justify-center shadow-lg hover:bg-white transition-colors z-20"
        >
          <Info className="h-5 w-5 text-primary" />
        </button>
        
        {/* Pro badge */}
        {profile.handicap !== undefined && profile.handicap <= 10 && (
          <div className="absolute top-4 left-4 bg-white/90 backdrop-blur-sm rounded-full px-3 py-1 text-sm font-medium text-primary shadow-lg">
            <Star className="h-4 w-4 inline-block text-yellow-500 mr-1" /> Pro
          </div>
        )}
        
        {/* Bottom info overlay */}
        <div className="absolute bottom-0 left-0 right-0 p-5 text-white">
          <div className="flex justify-between items-end mb-3">
            <div className="flex-1">
              <h3 className="text-2xl font-montserrat font-bold mb-1">
                {profile.fullName}{profile.age && `, ${profile.age}`}
              </h3>
              {profile.occupation && (
                <p className="text-base font-medium text-white/95 flex items-center gap-1">
                  <Star className="h-4 w-4" />
                  {profile.occupation}
                </p>
              )}
            </div>
            
            {profile.distanceMiles !== undefined && (
              <div className="bg-white/20 backdrop-blur-sm rounded-full px-3 py-1.5 ml-2">
                <span className="text-sm font-medium whitespace-nowrap">
                  {profile.distanceMiles} mi
                </span>
              </div>
            )}
          </div>
          
          {/* Badges */}
          <div className="flex flex-wrap gap-2">
            {profile.skillLevel && (
              <span className="inline-block bg-white/20 backdrop-blur-sm text-white text-xs px-2.5 py-1 rounded-full">
                {profile.skillLevel}
              </span>
            )}
            {profile.handicap !== undefined && (
              <span className="inline-block bg-white/20 backdrop-blur-sm text-white text-xs px-2.5 py-1 rounded-full">
                {profile.handicap} Handicap
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
