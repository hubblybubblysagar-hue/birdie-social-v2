import { useState, useEffect, useMemo } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { User } from '@shared/schema';
import { UserWithProfile } from '@/types';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { AppHeader } from '@/components/ui/app-header';
import { BottomNav } from '@/components/ui/bottom-nav';
import { ProfileCard } from '@/components/ui/profile-card';
import { DeckProgress } from '@/components/ui/deck-progress';
import { ActionBar } from '@/components/ui/action-bar';
import { MatchNotification } from '@/components/ui/match-notification';
import { ProfileDetailSheet } from '@/components/ui/profile-detail-sheet';
import { NotificationSettingsSheet } from '@/components/ui/notification-settings-sheet';
import { FilterButton, FilterOptions } from '@/components/ui/filter-button';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/hooks/use-auth';
import { useNotifications } from '@/hooks/use-notifications';
import { useChatStore } from '@/stores/chatStore';
import { getMockProfiles } from '@/mocks/chat.mock';
import { useToast } from '@/hooks/use-toast';
import { useLocation } from 'wouter';
import { Crown, Heart, Lock } from 'lucide-react';

const BIRDIE_PREMIUM_KEY = 'birdie-premium-enabled';

export default function HomePage() {
  const { user } = useAuth();
  const { notifyNewMatch } = useNotifications();
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const [activeTab, setActiveTab] = useState<'feed' | 'likes'>('feed');
  const [isPremium, setIsPremium] = useState(() => {
    try {
      return localStorage.getItem(BIRDIE_PREMIUM_KEY) === 'true';
    } catch {
      return false;
    }
  });

  // Load initial index from localStorage
  const [currentIndex, setCurrentIndex] = useState(() => {
    try {
      const saved = localStorage.getItem('birdie-current-index');
      return saved ? Math.max(0, parseInt(saved, 10) || 0) : 0;
    } catch {
      return 0;
    }
  });

  const [matchedUser, setMatchedUser] = useState<User | null>(null);
  const [showMatch, setShowMatch] = useState(false);
  const [selectedProfile, setSelectedProfile] = useState<UserWithProfile | null>(null);
  const [showDetail, setShowDetail] = useState(false);
  const [showNotificationSettings, setShowNotificationSettings] = useState(false);
  const likesStorageKey = `birdie-liked-profile-ids-${user?.id || 'guest'}`;
  const [likedProfileIds, setLikedProfileIds] = useState<number[]>([]);

  useEffect(() => {
    const syncPremiumState = () => {
      try {
        setIsPremium(localStorage.getItem(BIRDIE_PREMIUM_KEY) === 'true');
      } catch {
        setIsPremium(false);
      }
    };

    window.addEventListener('storage', syncPremiumState);
    window.addEventListener('focus', syncPremiumState);
    return () => {
      window.removeEventListener('storage', syncPremiumState);
      window.removeEventListener('focus', syncPremiumState);
    };
  }, []);

  // Save currentIndex to localStorage whenever it changes
  useEffect(() => {
    try {
      localStorage.setItem('birdie-current-index', currentIndex.toString());
    } catch (error) {
      console.warn('Failed to save current index to localStorage:', error);
    }
  }, [currentIndex]);

  const [filters, setFilters] = useState<FilterOptions>(() => {
    // Load saved filters from localStorage
    try {
      const savedFilters = localStorage.getItem('birdie-filters');
      return savedFilters ? JSON.parse(savedFilters) : {};
    } catch {
      return {};
    }
  });

  // Use mock data for profiles (for demo purposes)
  const mockProfiles = getMockProfiles();
  const [allProfiles] = useState<UserWithProfile[]>(mockProfiles.map(profile => ({
    id: parseInt(profile.id),
    username: profile.name.toLowerCase().replace(' ', ''),
    fullName: profile.fullName || profile.name,
    age: profile.age,
    profilePicture: profile.profilePicture,
    profilePhotos: profile.photos,
    bio: profile.bio,
    handicap: profile.handicap,
    skillLevel: profile.skillLevel,
    occupation: profile.occupation,
    gender: profile.gender,
    location: '',
    clubMembership: profile.clubMembership,
    distanceMiles: profile.distanceMiles,
    profile: {
      preferredCourses: profile.preferredCourses || [],
      availability: profile.availability || [],
    },
  })) as UserWithProfile[]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(likesStorageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setLikedProfileIds(parsed.filter((id): id is number => typeof id === 'number'));
          return;
        }
      }
    } catch {
      // Fall back to default likes list if storage is unavailable/corrupt.
    }

    const defaultLikes = allProfiles
      .filter((profile) => profile.id !== user?.id)
      .slice(0, 8)
      .map((profile) => profile.id);
    setLikedProfileIds(defaultLikes);
  }, [allProfiles, likesStorageKey, user?.id]);

  useEffect(() => {
    try {
      localStorage.setItem(likesStorageKey, JSON.stringify(likedProfileIds));
    } catch (error) {
      console.warn('Failed to save likes to localStorage:', error);
    }
  }, [likedProfileIds, likesStorageKey]);

  // Fuzzy matching utility for occupations
  const fuzzyMatchOccupation = (searchTerm: string, occupation: string): boolean => {
    const search = searchTerm.toLowerCase().trim();
    const occ = occupation.toLowerCase().trim();

    // Exact match
    if (occ.includes(search)) return true;

    // Split into words and check each word
    const searchWords = search.split(/\s+/);
    const occupationWords = occ.split(/\s+/);

    // Check if any search word is contained in any occupation word
    for (const searchWord of searchWords) {
      for (const occupationWord of occupationWords) {
        if (occupationWord.includes(searchWord) || searchWord.includes(occupationWord)) {
          return true;
        }
      }
    }

    // Check for common synonyms and related terms
    const synonyms: Record<string, string[]> = {
      'developer': ['programmer', 'coder', 'engineer', 'tech'],
      'engineer': ['developer', 'programmer', 'coder', 'tech'],
      'programmer': ['developer', 'coder', 'engineer', 'tech'],
      'coder': ['developer', 'programmer', 'engineer', 'tech'],
      'designer': ['creative', 'artist', 'ux', 'ui'],
      'therapist': ['therapist', 'physical', 'therapy', 'healthcare'],
      'doctor': ['physician', 'medical', 'healthcare', 'dr'],
      'teacher': ['educator', 'instructor', 'professor', 'coach'],
      'manager': ['director', 'lead', 'supervisor', 'head'],
      'owner': ['founder', 'ceo', 'entrepreneur', 'business'],
      'consultant': ['advisor', 'specialist', 'expert'],
      'analyst': ['researcher', 'specialist', 'advisor']
    };

    for (const searchWord of searchWords) {
      if (synonyms[searchWord]) {
        for (const synonym of synonyms[searchWord]) {
          if (occ.includes(synonym)) return true;
        }
      }
    }

    return false;
  };

  // Apply filters to profiles
  const profiles = allProfiles.filter(profile => {
    // City filter - check location field
    if (filters.city && filters.city.trim()) {
      if (!profile.location?.toLowerCase().includes(filters.city.toLowerCase().trim())) {
        return false;
      }
    }

    // Skill Level filter - only apply if explicitly set and not 'any'
    if (filters.skillLevel && filters.skillLevel !== 'any') {
      if (profile.skillLevel !== filters.skillLevel) {
        return false;
      }
    }

    // Gender filter - only apply if explicitly set and not 'any'
    if (filters.gender && filters.gender !== 'any') {
      if (profile.gender !== filters.gender) {
        return false;
      }
    }

    // Occupation filter with fuzzy matching - only apply if explicitly set and not 'any'
    if (filters.occupation && filters.occupation !== 'any') {
      if (!fuzzyMatchOccupation(filters.occupation, profile.occupation || '')) {
        return false;
      }
    }

    return true;
  });

  // Ensure currentIndex stays within bounds when profiles change
  useEffect(() => {
    if (profiles.length > 0 && currentIndex >= profiles.length) {
      setCurrentIndex(0);
    }
  }, [profiles.length, currentIndex]);

  // Chat store for mock matches
  const chatStore = useChatStore(user?.id?.toString() || 'current-user');
  const matchedProfileIds = useMemo(() => {
    return new Set(
      chatStore.matches.map((match) => {
        const currentUserId = chatStore.currentUserId;
        return match.userA === currentUserId ? parseInt(match.userB, 10) : parseInt(match.userA, 10);
      }),
    );
  }, [chatStore.matches, chatStore.currentUserId]);

  const likedProfiles = useMemo(() => {
    return likedProfileIds
      .map((id) => allProfiles.find((profile) => profile.id === id))
      .filter((profile): profile is UserWithProfile => !!profile)
      .filter((profile) => !matchedProfileIds.has(profile.id));
  }, [allProfiles, likedProfileIds, matchedProfileIds]);

  // Swipe mutation (now creates mock matches)
  const swipeMutation = useMutation({
    mutationFn: async (data: { swipeeId: number, direction: 'left' | 'right' }) => {
      // For demo purposes, always create a mock match on right swipe
      if (data.direction === 'right') {
        const profile = profiles.find(p => p.id === data.swipeeId);
        if (profile) {
          const mockMatch = await chatStore.ensureMatchForProfile({
            id: profile.id.toString(),
            name: profile.fullName || profile.username,
            age: profile.age ?? undefined,
            photos: profile.profilePhotos || [profile.profilePicture || ''],
            occupation: profile.occupation ?? undefined,
            distanceMiles: profile.distanceMiles,
            bio: profile.bio ?? undefined,
            handicap: profile.handicap ?? undefined,
            skillLevel: profile.skillLevel ?? undefined,
            profilePicture: profile.profilePicture ?? undefined,
            fullName: profile.fullName ?? undefined,
          });

          return { match: mockMatch };
        }
      }
      return { match: null };
    },
    onSuccess: (data) => {
      // If match occurred
      if (data.match) {
        // Find the matched user
        const matchedProfile = profiles.find(profile => profile.id === parseInt(data.match.userB));
        if (matchedProfile) {
          setMatchedUser(matchedProfile);
          setShowMatch(true);
          
          // Send push notification for the new match
          notifyNewMatch(
            matchedProfile.fullName || matchedProfile.username,
            data.match.id
          );
        }
      }
      queryClient.invalidateQueries({ queryKey: ['mock-matches'] });
    }
  });

  const handleSwipe = (direction: 'left' | 'right', profile: UserWithProfile) => {
    swipeMutation.mutate({
      swipeeId: profile.id,
      direction
    });

    // Move to next profile
    setCurrentIndex((prevIndex) => {
      if (prevIndex < profiles.length - 1) {
        return prevIndex + 1;
      }
      // If we've swiped through all profiles, return to the start
      return 0;
    });
  };

  const handleInfoClick = (profile: UserWithProfile) => {
    setSelectedProfile(profile);
    setShowDetail(true);
  };

  const handlePass = () => {
    if (profiles.length > 0 && profiles[currentIndex]) {
      handleSwipe('left', profiles[currentIndex]);
    }
  };

  const handleLike = () => {
    if (profiles.length > 0 && profiles[currentIndex]) {
      handleSwipe('right', profiles[currentIndex]);
    }
  };

  const handleSuperLike = () => {
    // Optional: implement super like functionality
    // For now, just treat as regular like
    handleLike();
  };

  const handleFiltersChange = (newFilters: FilterOptions) => {
    setFilters(newFilters);
    // Save filters to localStorage
    try {
      localStorage.setItem('birdie-filters', JSON.stringify(newFilters));
    } catch (error) {
      console.warn('Failed to save filters to localStorage:', error);
    }
    // Reset to first profile when filters change
    setCurrentIndex(0);
  };

  const handleNotificationsClick = () => {
    setShowNotificationSettings(true);
  };

  const handleTabChange = (value: string) => {
    const nextTab = value as 'feed' | 'likes';
    setActiveTab(nextTab);
    if (nextTab === 'likes' && !isPremium) {
      toast({
        title: 'Likes are a Premium feature',
        description: "Upgrade to Premium to see who's liked you and match instantly.",
      });
    }
  };

  const getPublicProfileFromUser = (profile: UserWithProfile) => ({
    id: profile.id.toString(),
    name: profile.fullName || profile.username,
    age: profile.age ?? undefined,
    photos: profile.profilePhotos || [profile.profilePicture || ''],
    occupation: profile.occupation ?? undefined,
    distanceMiles: profile.distanceMiles,
    bio: profile.bio ?? undefined,
    handicap: profile.handicap ?? undefined,
    skillLevel: profile.skillLevel ?? undefined,
    profilePicture: profile.profilePicture ?? undefined,
    fullName: profile.fullName,
  });

  const handleLikeCardClick = (profile: UserWithProfile) => {
    if (!isPremium) {
      toast({
        title: 'Upgrade to unlock likes',
        description: 'Get Premium to view full profiles and start matching from likes.',
      });
      return;
    }
    handleInfoClick(profile);
  };

  const handleMatchFromLikes = async (profile: UserWithProfile) => {
    if (!isPremium) {
      toast({
        title: 'Premium required',
        description: 'Upgrade to Premium to match directly from your Likes tab.',
      });
      navigate('/premium');
      return;
    }

    const match = await chatStore.ensureMatchForProfile(getPublicProfileFromUser(profile));
    setLikedProfileIds((prev) => prev.filter((id) => id !== profile.id));
    setMatchedUser(profile);
    setShowMatch(true);
    notifyNewMatch(profile.fullName || profile.username, match.id);
    queryClient.invalidateQueries({ queryKey: ['mock-matches'] });
  };

  const hasProfiles = profiles.length > 0;

  return (
    <div className="relative min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <AppHeader onNotificationsClick={handleNotificationsClick} />
      <div className="pt-16 pb-28 px-4">
        <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
          <TabsList className="grid w-full max-w-md mx-auto grid-cols-2 mb-4">
            <TabsTrigger value="feed" className="flex items-center gap-2">
              <Heart className="h-4 w-4" />
              Feed
            </TabsTrigger>
            <TabsTrigger value="likes" className="flex items-center gap-2">
              <Crown className="h-4 w-4" />
              Likes
            </TabsTrigger>
          </TabsList>

          <TabsContent value="feed">
            {/* Filter button - positioned between header and content */}
            <div className="pb-4">
              <FilterButton currentFilters={filters} onFiltersChange={handleFiltersChange} />
            </div>

            {/* Progress indicator - centered column */}
            <div className="mx-auto w-full max-w-[440px] px-4 pt-2">
              <DeckProgress total={profiles.length} current={currentIndex} />
            </div>

            {/* Main swipe interface - shifted down with more space for filter button */}
            <div className="mx-auto w-full max-w-[480px] px-4 mt-12 pb-4">
              <div className="relative">
                {/* Card Stack Container - larger cards */}
                <div
                  className="relative w-full mb-10"
                  style={{
                    paddingTop: '125%',
                  }}
                >
                  {/* Render only the active card */}
                  {profiles[currentIndex] && (
                    <div key={`${profiles[currentIndex].id}-${currentIndex}`} className="absolute inset-0">
                      <ProfileCard
                        profile={profiles[currentIndex]}
                        onSwipe={handleSwipe}
                        onInfoClick={handleInfoClick}
                        isActive={true}
                        zIndex={20}
                      />
                    </div>
                  )}
                </div>

                {/* ActionBar - positioned with perfect spacing */}
                <div className="flex justify-center">
                  <ActionBar
                    onPass={handlePass}
                    onLike={handleLike}
                    onSuperLike={handleSuperLike}
                    disabled={!hasProfiles}
                  />
                </div>

                {/* Keyboard hint - subtle and informative */}
                <div className="flex justify-center mt-4">
                  <p className="text-center text-gray-500 text-sm select-none bg-white/80 backdrop-blur-sm px-4 py-2 rounded-full">
                    Use arrow keys: ← pass • ↑ super-like • → like
                  </p>
                </div>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="likes">
            <div className="max-w-lg mx-auto space-y-4">
              {!isPremium && (
                <div className="rounded-xl bg-yellow-50 border border-yellow-200 p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h3 className="text-sm font-semibold text-yellow-900">Unlock your Likes</h3>
                      <p className="text-sm text-yellow-800 mt-1">
                        See everyone who liked you and match instantly with Premium.
                      </p>
                    </div>
                    <Button size="sm" className="bg-yellow-500 hover:bg-yellow-600" onClick={() => navigate('/premium')}>
                      Upgrade
                    </Button>
                  </div>
                </div>
              )}

              {likedProfiles.length === 0 ? (
                <div className="bg-white rounded-xl border border-gray-200 p-8 text-center text-gray-600">
                  No new likes right now. Keep swiping to get more attention.
                </div>
              ) : (
                likedProfiles.map((profile) => (
                  <div
                    key={profile.id}
                    className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden cursor-pointer"
                    onClick={() => handleLikeCardClick(profile)}
                  >
                    <div className="relative">
                      <img
                        src={profile.profilePhotos?.[0] || profile.profilePicture || ''}
                        alt={profile.fullName || profile.username}
                        className={`w-full h-72 object-cover ${!isPremium ? 'blur-md' : ''}`}
                      />
                      {!isPremium && (
                        <div className="absolute inset-0 bg-black/30 flex flex-col items-center justify-center text-white px-4 text-center">
                          <Lock className="h-6 w-6 mb-2" />
                          <p className="font-semibold">Hidden like</p>
                          <p className="text-sm text-white/90">Upgrade to reveal this profile</p>
                        </div>
                      )}
                    </div>
                    <div className={`${!isPremium ? 'blur-sm' : ''} p-4`}>
                      <h3 className="text-lg font-semibold text-gray-900">
                        {profile.fullName || profile.username}
                        {profile.age ? <span className="text-gray-500">, {profile.age}</span> : null}
                      </h3>
                      <p className="text-sm text-gray-600 mt-1">
                        {profile.occupation || 'Golfer'} • {profile.distanceMiles ?? 0} mi away
                      </p>
                      <p className="text-sm text-gray-700 mt-2 line-clamp-2">{profile.bio}</p>
                    </div>
                    <div className="px-4 pb-4">
                      {isPremium ? (
                        <Button
                          className="w-full"
                          onClick={(event) => {
                            event.stopPropagation();
                            handleMatchFromLikes(profile);
                          }}
                        >
                          Match Now
                        </Button>
                      ) : (
                        <Button
                          variant="outline"
                          className="w-full"
                          onClick={(event) => {
                            event.stopPropagation();
                            navigate('/premium');
                          }}
                        >
                          See Who Liked You
                        </Button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </TabsContent>
        </Tabs>
      </div>

      {/* Match notification dialog */}
      <MatchNotification
        isOpen={showMatch}
        onClose={() => setShowMatch(false)}
        matchedUser={matchedUser}
      />

      {/* Profile detail sheet */}
      <ProfileDetailSheet
        profile={selectedProfile}
        isOpen={showDetail}
        onClose={() => setShowDetail(false)}
      />

      {/* Notification settings sheet */}
      <NotificationSettingsSheet
        isOpen={showNotificationSettings}
        onClose={() => setShowNotificationSettings(false)}
      />

      <BottomNav />
    </div>
  );
}
