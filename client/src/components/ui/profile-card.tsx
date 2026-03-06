import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useMotionValue, useTransform, PanInfo } from 'framer-motion';
import { Info, Star, Volume2, VolumeX } from 'lucide-react';
import { UserWithProfile } from '@/types';
import { Badge } from './badge';
import { mergeLegacyMedia } from '@shared/profile-media';

interface ProfileCardProps {
  profile: UserWithProfile;
  onSwipe: (direction: 'left' | 'right', profile: UserWithProfile) => void;
  onInfoClick?: (profile: UserWithProfile) => void;
  isActive: boolean;
  zIndex?: number;
}

export function ProfileCard({ profile, onSwipe, onInfoClick, isActive, zIndex = 10 }: ProfileCardProps) {
  const [exitDirection, setExitDirection] = useState<'left' | 'right' | null>(null);
  const [currentPhotoIndex, setCurrentPhotoIndex] = useState(0);
  const [isVideoMuted, setIsVideoMuted] = useState(true);
  const videoRefs = useRef<Record<number, HTMLVideoElement | null>>({});
  
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-150, 0, 150], [-12, 0, 12]);
  const opacity = useTransform(x, [-150, -80, 0, 80, 150], [0, 1, 0, 1, 0]);
  
  // Like/Nope label visibility
  const likeOpacity = useTransform(x, [0, 80, 150], [0, 0, 1]);
  const nopeOpacity = useTransform(x, [-150, -80, 0], [1, 0, 0]);

  const profileMedia = useMemo(() => {
    const resolved = mergeLegacyMedia(profile.profileMedia, profile.profilePhotos, profile.profilePicture);
    if (resolved.length > 0) return resolved;
    return [{
      url: `https://ui-avatars.com/api/?name=${profile.fullName}&background=random`,
      type: 'image' as const,
      order: 0,
    }];
  }, [profile.fullName, profile.profileMedia, profile.profilePhotos, profile.profilePicture]);
  const totalPhotos = profileMedia.length;
  const activeMedia = profileMedia[currentPhotoIndex];

  useEffect(() => {
    setIsVideoMuted(true);
  }, [currentPhotoIndex]);

  useEffect(() => {
    profileMedia.forEach((item, index) => {
      if (item.type !== 'video') return;
      const video = videoRefs.current[index];
      if (!video) return;

      const shouldPlay = isActive && index === currentPhotoIndex;
      if (shouldPlay) {
        void video.play().catch(() => undefined);
      } else {
        video.pause();
      }
    });
  }, [currentPhotoIndex, isActive, profileMedia]);

  const handleDragEnd = (event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    const threshold = 120;
    const velocity = info.velocity.x;
    const offset = info.offset.x;

    // Determine swipe direction based on offset and velocity
    if (Math.abs(offset) > threshold || Math.abs(velocity) > 500) {
      const direction = offset > 0 ? 'right' : 'left';
      setExitDirection(direction);
      
      // Trigger the swipe callback after animation starts
      setTimeout(() => {
        onSwipe(direction, profile);
        setExitDirection(null);
      }, 200);
    }
  };

  const handleInfoClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onInfoClick) {
      onInfoClick(profile);
    }
  };

  const handleBottomClick = (e: React.MouseEvent<HTMLDivElement>) => {
    // Only trigger if clicking directly on the bottom gradient area
    const target = e.target as HTMLElement;
    if (target.classList.contains('profile-card-clickable') && onInfoClick) {
      onInfoClick(profile);
    }
  };

  const goToNextPhoto = () => {
    if (currentPhotoIndex < totalPhotos - 1) {
      setCurrentPhotoIndex(currentPhotoIndex + 1);
    }
  };

  const goToPrevPhoto = () => {
    if (currentPhotoIndex > 0) {
      setCurrentPhotoIndex(currentPhotoIndex - 1);
    }
  };

  const handlePhotoNavigation = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isActive) return;

    e.stopPropagation();

    const card = e.currentTarget;
    const rect = card.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const cardWidth = rect.width;

    if (activeMedia?.type === 'video' && clickX >= cardWidth * 0.4 && clickX <= cardWidth * 0.6) {
      setIsVideoMuted((prev) => !prev);
      return;
    }

    // Tap left side (left 40%) to go to previous photo
    if (clickX < cardWidth * 0.4 && currentPhotoIndex > 0) {
      goToPrevPhoto();
    }
    // Tap right side (right 40%) to go to next photo
    else if (clickX > cardWidth * 0.6 && currentPhotoIndex < totalPhotos - 1) {
      goToNextPhoto();
    }
  };

  // Keyboard navigation for active card
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!isActive) return;

    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goToPrevPhoto();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      goToNextPhoto();
    }
  };

  return (
    <motion.div
      className="absolute inset-0"
      style={{
        x,
        rotate,
        zIndex,
        cursor: isActive ? 'grab' : 'default',
      }}
      drag={isActive ? 'x' : false}
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.7}
      onDragEnd={handleDragEnd}
      whileDrag={{ cursor: 'grabbing' }}
      animate={exitDirection ? {
        x: exitDirection === 'right' ? 500 : -500,
        opacity: 0,
        transition: { duration: 0.3 }
      } : {
        x: 0,
        opacity: 1,
      }}
      initial={false}
    >
      <div
        className="relative w-full h-full rounded-2xl overflow-hidden"
        style={{
          boxShadow: '0 16px 40px rgba(0, 0, 0, 0.20)',
        }}
        onClick={handlePhotoNavigation}
        onKeyDown={handleKeyDown}
        tabIndex={isActive ? 0 : -1}
      >
        {/* Profile Images with enhanced transitions */}
        <div className="relative w-full h-full group">
          {profileMedia.map((item, index) => (
            <motion.div
              key={index}
              className="absolute inset-0 w-full h-full"
              initial={false}
              animate={{
                opacity: index === currentPhotoIndex ? 1 : 0,
                scale: index === currentPhotoIndex ? 1 : 1.02,
              }}
              transition={{ duration: 0.4, ease: "easeInOut" }}
            >
              {item.type === 'video' ? (
                <video
                  ref={(element) => {
                    videoRefs.current[index] = element;
                  }}
                  src={item.url}
                  poster={item.posterUrl ?? undefined}
                  className="w-full h-full object-cover select-none"
                  playsInline
                  loop
                  muted={isVideoMuted}
                  autoPlay={isActive && index === currentPhotoIndex}
                  preload="metadata"
                />
              ) : (
                <img
                  src={item.url}
                  alt={`${profile.fullName}'s photo ${index + 1}`}
                  className="w-full h-full object-cover select-none"
                  draggable={false}
                />
              )}
            </motion.div>
          ))}

          {/* Photo Navigation Hints - only show on hover for multiple photos */}
          {totalPhotos > 1 && (
            <>
              <div className="absolute left-0 top-0 bottom-0 w-1/3 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none">
                <div className="absolute left-4 top-1/2 -translate-y-1/2 w-8 h-8 bg-black/20 backdrop-blur-sm rounded-full flex items-center justify-center">
                  <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                </div>
              </div>
              <div className="absolute right-0 top-0 bottom-0 w-1/3 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none">
                <div className="absolute right-4 top-1/2 -translate-y-1/2 w-8 h-8 bg-black/20 backdrop-blur-sm rounded-full flex items-center justify-center">
                  <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Enhanced Photo Indicators */}
        {totalPhotos > 1 && (
          <div className="absolute top-3 left-0 right-0 flex justify-center gap-1 px-4 z-20">
            {profileMedia.map((_, index) => (
              <div
                key={index}
                style={{
                  width: '6px',
                  height: '6px',
                  minWidth: '6px',
                  minHeight: '6px',
                  maxWidth: '6px',
                  maxHeight: '6px',
                }}
                className={`rounded-full transition-all duration-300 ${
                  index === currentPhotoIndex
                    ? 'bg-white'
                    : 'bg-white/50'
                }`}
                aria-label={`View photo ${index + 1} of ${totalPhotos}`}
              />
            ))}
          </div>
        )}

        {activeMedia?.type === 'video' && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsVideoMuted((prev) => !prev);
            }}
            className="absolute top-4 left-4 h-10 w-10 rounded-full bg-black/35 backdrop-blur-md flex items-center justify-center text-white hover:bg-black/50 transition-colors z-20"
            aria-label={isVideoMuted ? "Unmute video" : "Mute video"}
          >
            {isVideoMuted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
          </button>
        )}
        
        {/* Gradient Overlay - taller for better readability */}
        <div 
          className="absolute inset-x-0 bottom-0 h-[45%] pointer-events-none"
          style={{
            background: 'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0) 40%, rgba(0,0,0,0.55) 72%, rgba(0,0,0,0.85) 100%)',
          }}
        />

        {/* Info Button - subtle and properly positioned */}
        <button
          onClick={handleInfoClick}
          aria-label="Open profile details"
          className="absolute top-4 right-4 h-10 w-10 rounded-full bg-black/30 backdrop-blur-md flex items-center justify-center text-white hover:bg-black/45 focus:outline-none focus:ring-2 focus:ring-white/60 transition-colors z-20"
          tabIndex={isActive ? 0 : -1}
        >
          <Info className="h-5 w-5" />
        </button>
        
        {/* Pro Badge - only for low handicap players */}
        {profile.handicap != null && profile.handicap <= 10 && activeMedia?.type !== 'video' && (
          <div className="absolute top-4 left-4 bg-white/90 backdrop-blur-sm rounded-full px-3 py-1.5 text-sm font-semibold text-primary shadow-lg flex items-center gap-1">
            <Star className="h-4 w-4 text-yellow-500 fill-yellow-500" />
            Pro
          </div>
        )}
        
        {/* Bottom Content Stack - clickable area for detail view */}
        <div 
          className="profile-card-clickable absolute bottom-0 left-0 right-0 p-5 pb-6 text-white cursor-pointer z-10"
          onClick={handleBottomClick}
        >
          <div className="flex justify-between items-end gap-3 mb-3">
            <div className="flex-1 min-w-0">
              {/* Name & Age - Primary Title */}
              <h3 className="text-[22px] font-semibold leading-tight mb-1 drop-shadow-md">
                {profile.fullName}{profile.age && `, ${profile.age}`}
              </h3>
              
              {/* Occupation - Subtitle */}
              {profile.occupation && (
                <p className="text-[15px] font-normal text-white/80 leading-snug drop-shadow-sm">
                  {profile.occupation}
                </p>
              )}
            </div>
            
            {/* Distance Pill - bottom right */}
            {profile.distanceMiles !== undefined && (
              <div className="shrink-0 bg-black/40 backdrop-blur-md rounded-full px-3 py-1.5 text-sm font-medium text-white/90 shadow-lg">
                {profile.distanceMiles} mi
              </div>
            )}
          </div>
          
          {/* Chips - skill level and handicap */}
          <div className="flex flex-wrap gap-2 mt-2">
            {profile.skillLevel && (
              <Badge 
                variant="secondary" 
                className="bg-white/20 backdrop-blur-md text-white text-xs px-2.5 py-1 rounded-full border-0 hover:bg-white/30 transition-colors"
              >
                {profile.skillLevel}
              </Badge>
            )}
            {profile.handicap != null && (
              <Badge 
                variant="secondary" 
                className="bg-white/20 backdrop-blur-md text-white text-xs px-2.5 py-1 rounded-full border-0 hover:bg-white/30 transition-colors"
              >
                {profile.handicap} Handicap
              </Badge>
            )}
            {profile.clubMembership && (
              <Badge 
                variant="secondary" 
                className="bg-white/20 backdrop-blur-md text-white text-xs px-2.5 py-1 rounded-full border-0 hover:bg-white/30 transition-colors"
              >
                {profile.clubMembership}
              </Badge>
            )}
          </div>
        </div>

        {/* LIKE Label - appears when swiping right */}
        <motion.div
          className="absolute top-12 left-8 pointer-events-none z-30"
          style={{ 
            opacity: likeOpacity,
            rotate: -12,
          }}
        >
          <div className="text-5xl font-black text-green-500 px-6 py-3 border-4 border-green-500 rounded-xl bg-black/10 backdrop-blur-sm shadow-2xl">
            LIKE
          </div>
        </motion.div>

        {/* NOPE Label - appears when swiping left */}
        <motion.div
          className="absolute top-12 right-8 pointer-events-none z-30"
          style={{ 
            opacity: nopeOpacity,
            rotate: 12,
          }}
        >
          <div className="text-5xl font-black text-red-500 px-6 py-3 border-4 border-red-500 rounded-xl bg-black/10 backdrop-blur-sm shadow-2xl">
            NOPE
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
}

