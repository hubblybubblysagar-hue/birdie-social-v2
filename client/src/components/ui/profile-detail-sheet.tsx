import { useEffect, useMemo, useRef, useState } from 'react';
import { UserWithProfile } from '@/types';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { MapPin, Briefcase, Award, Calendar, MessageCircle, Clock, Info, ChevronLeft, ChevronRight, X, Volume2, VolumeX } from 'lucide-react';
import { mergeLegacyMedia } from '@shared/profile-media';

interface ProfileDetailSheetProps {
  profile: UserWithProfile | null;
  isOpen: boolean;
  onClose: () => void;
  isMatched?: boolean;
  onStartChat?: () => void;
  onInviteToTeeTime?: () => void;
}

export function ProfileDetailSheet({ profile, isOpen, onClose, isMatched = false, onStartChat, onInviteToTeeTime }: ProfileDetailSheetProps) {
  const [currentPhotoIndex, setCurrentPhotoIndex] = useState(0);
  const [isVideoMuted, setIsVideoMuted] = useState(true);
  const videoRefs = useRef<Record<number, HTMLVideoElement | null>>({});
  
  if (!profile) return null;

  const daysOfWeek = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  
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
      if (index === currentPhotoIndex && isOpen) {
        void video.play().catch(() => undefined);
      } else {
        video.pause();
      }
    });
  }, [currentPhotoIndex, isOpen, profileMedia]);

  const goToPrevPhoto = () => {
    setCurrentPhotoIndex((prev) => (prev > 0 ? prev - 1 : prev));
  };

  const goToNextPhoto = () => {
    setCurrentPhotoIndex((prev) => (prev < totalPhotos - 1 ? prev + 1 : prev));
  };

  const handlePhotoClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const width = rect.width;
    
    if (clickX < width * 0.4 && currentPhotoIndex > 0) {
      goToPrevPhoto();
    } else if (clickX > width * 0.6 && currentPhotoIndex < totalPhotos - 1) {
      goToNextPhoto();
    }
  };

  return (
    <Sheet open={isOpen} onOpenChange={onClose}>
      <SheetContent side="bottom" className="h-[90vh] overflow-y-auto p-0 [&>button]:hidden">
        <SheetHeader className="sr-only">
          <SheetTitle>Profile Details</SheetTitle>
        </SheetHeader>
        
        <div className="pb-6">
          {/* Profile Image Carousel */}
          <div className="relative w-full h-[60vh] mb-6" onClick={handlePhotoClick}>
            {/* Images */}
            {profileMedia.map((item, index) => (
              item.type === 'video' ? (
                <video
                  key={index}
                  ref={(element) => {
                    videoRefs.current[index] = element;
                  }}
                  src={item.url}
                  poster={item.posterUrl ?? undefined}
                  className="absolute inset-0 w-full h-full object-cover transition-opacity duration-300"
                  style={{
                    opacity: index === currentPhotoIndex ? 1 : 0,
                  }}
                  playsInline
                  loop
                  muted={isVideoMuted}
                  autoPlay={index === currentPhotoIndex && isOpen}
                  preload="metadata"
                />
              ) : (
                <img
                  key={index}
                  src={item.url}
                  alt={`${profile.fullName}'s photo ${index + 1}`}
                  className="absolute inset-0 w-full h-full object-cover transition-opacity duration-300"
                  style={{
                    opacity: index === currentPhotoIndex ? 1 : 0,
                  }}
                />
              )
            ))}
            
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />

            {/* Close Button - overlaid on image */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                onClose();
              }}
              className="absolute right-4 top-4 w-10 h-10 rounded-full bg-black/50 backdrop-blur-sm flex items-center justify-center text-white hover:bg-black/70 transition-colors z-30"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>

            {/* Photo Indicators */}
            {totalPhotos > 1 && (
              <div className="absolute top-3 left-0 right-0 flex justify-center gap-1 px-4 z-10">
                {profileMedia.map((_, index) => (
                  <div
                    key={index}
                    onClick={(e) => {
                      e.stopPropagation();
                      setCurrentPhotoIndex(index);
                    }}
                    style={{
                      width: '6px',
                      height: '6px',
                      minWidth: '6px',
                      minHeight: '6px',
                      maxWidth: '6px',
                      maxHeight: '6px',
                    }}
                    className={`rounded-full transition-all duration-300 cursor-pointer ${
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
                onClick={(e) => {
                  e.stopPropagation();
                  setIsVideoMuted((prev) => !prev);
                }}
                className="absolute left-4 top-4 w-10 h-10 rounded-full bg-black/50 backdrop-blur-sm flex items-center justify-center text-white hover:bg-black/70 transition-colors z-30"
                aria-label={isVideoMuted ? "Unmute video" : "Mute video"}
              >
                {isVideoMuted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
              </button>
            )}

            {/* Navigation Arrows (desktop) */}
            {totalPhotos > 1 && (
              <>
                {currentPhotoIndex > 0 && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      goToPrevPhoto();
                    }}
                    className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/50 backdrop-blur-sm flex items-center justify-center text-white hover:bg-black/70 transition-colors z-10"
                    aria-label="Previous photo"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                )}
                {currentPhotoIndex < totalPhotos - 1 && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      goToNextPhoto();
                    }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/50 backdrop-blur-sm flex items-center justify-center text-white hover:bg-black/70 transition-colors z-10"
                    aria-label="Next photo"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                )}
              </>
            )}
            
            {/* Name overlay */}
            <div className="absolute bottom-4 left-6 right-6 text-white">
              <h2 className="text-3xl font-montserrat font-bold mb-1">
                {profile.fullName}{profile.age && `, ${profile.age}`}
              </h2>
              <div className="flex items-center gap-2 text-sm">
                {profile.distanceMiles !== undefined && (
                  <div className="flex items-center gap-1">
                    <MapPin className="h-4 w-4" />
                    <span>{profile.distanceMiles} mi away</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Content sections with padding and width constraint */}
          <div className="w-full max-w-md mx-auto px-6">
          {/* Golf Stats */}
          <div className="grid grid-cols-3 gap-3 mb-6">
            {profile.handicap !== null && profile.handicap !== undefined && (
              <div className="bg-gray-50 rounded-lg p-3 text-center">
                <div className="text-2xl font-bold text-primary">{profile.handicap}</div>
                <div className="text-xs text-gray-600">Handicap</div>
              </div>
            )}
            {profile.skillLevel && (
              <div className="bg-gray-50 rounded-lg p-3 text-center">
                <div className="text-sm font-bold text-primary">{profile.skillLevel}</div>
                <div className="text-xs text-gray-600">Skill Level</div>
              </div>
            )}
            {profile.clubMembership ? (
              <div className="bg-gray-50 rounded-lg p-3 text-center">
                <Award className="h-5 w-5 mx-auto text-primary mb-1" />
                <div className="text-xs text-gray-600">Member</div>
              </div>
            ) : profile.gender ? (
              <div className="bg-gray-50 rounded-lg p-3 text-center">
                <div className="text-sm font-bold text-primary capitalize">{profile.gender}</div>
                <div className="text-xs text-gray-600">Gender</div>
              </div>
            ) : null}
          </div>

          {/* Bio */}
          {profile.bio && (
            <div className="mb-6">
              <h3 className="text-lg font-montserrat font-bold mb-2 flex items-center gap-2">
                <Info className="h-5 w-5 text-primary" />
                About
              </h3>
              <p className="text-gray-700 leading-relaxed">{profile.bio}</p>
            </div>
          )}

          {/* Occupation */}
          {profile.occupation && (
            <div className="mb-6">
              <h3 className="text-lg font-montserrat font-bold mb-2 flex items-center gap-2">
                <Briefcase className="h-5 w-5 text-primary" />
                Occupation
              </h3>
              <Badge variant="secondary" className="bg-primary/10 text-primary">
                {profile.occupation}
              </Badge>
            </div>
          )}

          {/* Gender */}
          {profile.gender && !profile.clubMembership && (
            <div className="mb-6">
              <h3 className="text-lg font-montserrat font-bold mb-2 flex items-center gap-2">
                <div className="h-5 w-5 rounded-full bg-primary flex items-center justify-center text-white text-xs font-bold">
                  {profile.gender.charAt(0).toUpperCase()}
                </div>
                Gender
              </h3>
              <Badge variant="secondary" className="bg-primary/10 text-primary capitalize">
                {profile.gender}
              </Badge>
            </div>
          )}

          {/* Club Membership */}
          {profile.clubMembership && (
            <div className="mb-6">
              <h3 className="text-lg font-montserrat font-bold mb-2 flex items-center gap-2">
                <Award className="h-5 w-5 text-primary" />
                Club Membership
              </h3>
              <Badge variant="secondary" className="bg-primary/10 text-primary">
                {profile.clubMembership}
              </Badge>
            </div>
          )}

          {/* Availability */}
          {profile.profile?.availability && Array.isArray(profile.profile.availability) && profile.profile.availability.length > 0 && (
            <div className="mb-6">
              <h3 className="text-lg font-montserrat font-bold mb-2 flex items-center gap-2">
                <Calendar className="h-5 w-5 text-primary" />
                Availability
              </h3>
              <div className="flex flex-wrap gap-2">
                {daysOfWeek.map(day => (
                  <Badge
                    key={day}
                    variant={profile.profile?.availability?.includes(day) ? "default" : "outline"}
                    className={profile.profile?.availability?.includes(day) 
                      ? "bg-primary text-white" 
                      : "text-gray-400 border-gray-300"
                    }
                  >
                    {day}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {/* Preferred Courses */}
          {profile.profile?.preferredCourses && Array.isArray(profile.profile.preferredCourses) && profile.profile.preferredCourses.length > 0 && (
            <div className="mb-6">
              <h3 className="text-lg font-montserrat font-bold mb-2 flex items-center gap-2">
                <MapPin className="h-5 w-5 text-primary" />
                Preferred Courses
              </h3>
              <div className="space-y-2">
                {profile.profile.preferredCourses.map((course, index) => (
                  <Badge key={index} variant="secondary" className="mr-2 mb-2">
                    {course}
                  </Badge>
                ))}
              </div>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex gap-3 pt-4 border-t">
            <Button
              className="flex-1 bg-primary text-white hover:bg-primary/90"
              disabled={!isMatched || !onStartChat}
              onClick={onStartChat}
            >
              <MessageCircle className="h-5 w-5 mr-2" />
              Start Chat
            </Button>
            <Button
              variant="outline"
              className="flex-1 border-primary text-primary hover:bg-primary/5"
              disabled={!isMatched || !onInviteToTeeTime}
              onClick={onInviteToTeeTime}
            >
              <Clock className="h-5 w-5 mr-2" />
              Invite to Tee Time
            </Button>
          </div>

          {!isMatched && (
            <p className="text-xs text-gray-500 text-center mt-3">
              Match with this golfer to unlock messaging
            </p>
          )}
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}

