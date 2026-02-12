import { useState, useEffect } from 'react';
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
import { useAuth } from '@/hooks/use-auth';
import { useNotifications } from '@/hooks/use-notifications';
import { useChatStore } from '@/stores/chatStore';
import { getMockProfiles } from '@/mocks/chat.mock';

export default function HomePage() {
  const { user } = useAuth();
  const { notifyNewMatch } = useNotifications();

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
    location: profile.location, // Add location field!
    clubMembership: profile.clubMembership,
    distanceMiles: profile.distanceMiles,
    profile: {
      preferredCourses: profile.preferredCourses || [],
      availability: profile.availability || [],
    },
  })));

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
            age: profile.age,
            photos: profile.profilePhotos || [profile.profilePicture || ''],
            occupation: profile.occupation,
            distanceMiles: profile.distanceMiles,
            bio: profile.bio,
            handicap: profile.handicap,
            skillLevel: profile.skillLevel,
            profilePicture: profile.profilePicture,
            fullName: profile.fullName,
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

  const hasProfiles = profiles.length > 0;

  return (
    <div className="relative min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <AppHeader onNotificationsClick={handleNotificationsClick} />

      {/* Filter button - positioned between header and content */}
      <div className="pt-28 pb-4 px-4">
        <FilterButton currentFilters={filters} onFiltersChange={handleFiltersChange} />
      </div>

      {/* Progress indicator - centered column */}
      <div className="mx-auto w-full max-w-[440px] px-4 pt-2">
        <DeckProgress total={profiles.length} current={currentIndex} />
      </div>

      {/* Main swipe interface - shifted down with more space for filter button */}
      <div className="mx-auto w-full max-w-[480px] px-4 mt-12 pb-36">
        <div className="relative">
          {/* Card Stack Container - larger cards */}
          <div
            className="relative w-full mb-10"
            style={{
              paddingTop: '125%', // Increased back for larger cards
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
