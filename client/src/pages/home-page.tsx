import { useState, useEffect, useMemo } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { User } from '@shared/schema';
import { UserWithProfile } from '@/types';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { AppHeader } from '@/components/ui/app-header';
import { BottomNav } from '@/components/ui/bottom-nav';
import { ProfileCard } from '@/components/ui/profile-card';
import { ActionBar } from '@/components/ui/action-bar';
import { MatchNotification } from '@/components/ui/match-notification';
import { ProfileDetailSheet } from '@/components/ui/profile-detail-sheet';
import { NotificationSettingsSheet } from '@/components/ui/notification-settings-sheet';
import { FilterButton, FilterOptions } from '@/components/ui/filter-button';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAuth } from '@/hooks/use-auth';
import { useNotifications } from '@/hooks/use-notifications';
import { useToast } from '@/hooks/use-toast';
import { usePremium } from '@/hooks/use-premium';
import { useLocation } from 'wouter';
import { Crown, Heart, Lock } from 'lucide-react';

export default function HomePage() {
  const { user } = useAuth();
  const { isPremium, swipeAllowance } = usePremium();
  const { notifyNewMatch } = useNotifications();
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const [activeTab, setActiveTab] = useState<'feed' | 'likes'>('feed');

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

  const { data: allProfiles = [] } = useQuery<UserWithProfile[]>({
    queryKey: ['/api/profiles'],
    enabled: !!user,
  });

  const { data: likedProfilesData = [] } = useQuery<UserWithProfile[]>({
    queryKey: ['/api/likes/received'],
    enabled: !!user && isPremium,
  });

  const { data: matchesData = [] } = useQuery<Array<{ id: number; user1Id: number; user2Id: number }>>({
    queryKey: ['/api/matches'],
    enabled: !!user,
  });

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

  const matchedProfileIds = useMemo(() => {
    return new Set(
      matchesData.map((match) => {
        return match.user1Id === user?.id ? match.user2Id : match.user1Id;
      }),
    );
  }, [matchesData, user?.id]);

  const likedProfiles = useMemo(() => {
    return likedProfilesData.filter((profile) => !matchedProfileIds.has(profile.id));
  }, [likedProfilesData, matchedProfileIds]);

  // Swipe mutation (now creates mock matches)
  const swipeMutation = useMutation({
    mutationFn: async (data: { swipeeId: number, direction: 'left' | 'right' }) => {
      const res = await apiRequest('POST', '/api/swipe', data);
      return await res.json();
    },
    onSuccess: (data) => {
      // If match occurred
      if (data.match) {
        // Find the matched user
        const otherUserId = data.match.user1Id === user?.id ? data.match.user2Id : data.match.user1Id;
        const matchedProfile = profiles.find(profile => profile.id === otherUserId);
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
      queryClient.invalidateQueries({ queryKey: ['/api/premium/status'] });
      queryClient.invalidateQueries({ queryKey: ['/api/likes/received'] });
      queryClient.invalidateQueries({ queryKey: ['/api/matches'] });
      setCurrentIndex((prevIndex) => {
        if (prevIndex < profiles.length - 1) {
          return prevIndex + 1;
        }
        return 0;
      });
    },
    onError: (error: Error) => {
      if (error.message.includes('429')) {
        toast({
          title: 'Daily swipe limit reached',
          description: 'Free users can swipe 10 times per day. Upgrade to Premium for unlimited swipes.',
        });
        navigate('/premium');
        return;
      }
      toast({
        title: 'Swipe failed',
        description: 'We could not process your swipe. Please try again.',
      });
    },
  });

  const handleSwipe = (direction: 'left' | 'right', profile: UserWithProfile) => {
    if (!isPremium && swipeAllowance && !swipeAllowance.allowed) {
      toast({
        title: 'Daily swipe limit reached',
        description: 'You have used your 10 free swipes for today. Upgrade to Premium for unlimited swipes.',
      });
      navigate('/premium');
      return;
    }

    swipeMutation.mutate({
      swipeeId: profile.id,
      direction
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
    if (!isPremium) {
      toast({
        title: 'Instant Connections is Premium',
        description: 'Upgrade to Premium to use SuperSwipes.',
      });
      navigate('/premium');
      return;
    }

    // First pass: super-like uses the same swipe endpoint and UI flow.
    handleLike();
  };

  const handleFiltersChange = (newFilters: FilterOptions) => {
    if (!isPremium && Object.keys(newFilters).length > 0) {
      toast({
        title: 'Filters are a Premium feature',
        description: 'Upgrade to Premium to access match filters.',
      });
      navigate('/premium');
      return;
    }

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

  const handlePremiumFilterRequest = () => {
    toast({
      title: 'Premium required',
      description: 'Upgrade to Premium to filter your matches.',
    });
    navigate('/premium');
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

    try {
      const res = await apiRequest('POST', '/api/swipe', {
        swipeeId: profile.id,
        direction: 'right',
      });
      const data = await res.json();
      if (data.match) {
        setMatchedUser(profile);
        setShowMatch(true);
        notifyNewMatch(profile.fullName || profile.username, data.match.id);
      }
      queryClient.invalidateQueries({ queryKey: ['/api/likes/received'] });
      queryClient.invalidateQueries({ queryKey: ['/api/premium/status'] });
      queryClient.invalidateQueries({ queryKey: ['/api/matches'] });
    } catch {
      toast({
        title: 'Unable to match',
        description: 'Please try again in a moment.',
      });
    }
  };

  const hasProfiles = profiles.length > 0;

  return (
    <div className="relative min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <AppHeader onNotificationsClick={handleNotificationsClick} />
      <div className="pt-20 pb-28 px-4">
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

          {!isPremium && swipeAllowance && (
            <div className="max-w-md mx-auto mb-3 rounded-lg border border-yellow-200 bg-yellow-50 px-3 py-2 text-sm text-yellow-900">
              {swipeAllowance.remaining === 0
                ? 'You used 10/10 free swipes today. Upgrade to Premium for unlimited swipes.'
                : `${swipeAllowance.remaining} free swipe${swipeAllowance.remaining === 1 ? '' : 's'} remaining today.`}
            </div>
          )}

          <TabsContent value="feed">
            {/* Filter button - positioned between header and content */}
            <div className="pb-4">
              <FilterButton
                currentFilters={filters}
                onFiltersChange={handleFiltersChange}
                isPremium={isPremium}
                onPremiumRequired={handlePremiumFilterRequest}
              />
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
