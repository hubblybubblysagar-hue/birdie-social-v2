import { MatchCard } from './match-card';
import { Match, Message, PublicProfile } from '@/types/chat';
import { Button } from './button';
import { User } from 'lucide-react';

interface MatchGridProps {
  matches: Match[];
  profiles: Record<string, PublicProfile>;
  messagesByMatch: Record<string, Message[]>;
  isLoading: boolean;
  onOpenChat: (match: Match) => void;
  onTeeTime: (match: Match) => void;
  onProfileClick?: (profile: PublicProfile) => void;
  currentUserId: string;
}

interface MatchGridProps {
  matches: Match[];
  profiles: Record<string, PublicProfile>;
  messagesByMatch: Record<string, Message[]>;
  isLoading: boolean;
  onOpenChat: (match: Match) => void;
  onTeeTime: (match: Match) => void;
  currentUserId: string;
}

interface MatchViewModel {
  match: Match;
  profile: PublicProfile | null;
  lastMessage?: Message;
  unreadCount: number;
}

// Skeleton card component for loading states
function MatchCardSkeleton() {
  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-100 animate-pulse mx-4 mb-2">
      <div className="flex items-center p-3">
        {/* Profile Picture Skeleton */}
        <div className="flex-shrink-0 mr-3">
          <div className="w-12 h-12 rounded-full bg-gray-200"></div>
        </div>

        {/* Content Skeleton */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between mb-2">
            <div className="min-w-0 flex-1">
              <div className="h-4 bg-gray-200 rounded w-3/4 mb-1"></div>
            </div>
            <div className="ml-2 flex-shrink-0">
              <div className="h-5 w-16 bg-gray-200 rounded-full"></div>
            </div>
          </div>
          <div className="h-3 bg-gray-200 rounded w-2/3"></div>
        </div>
      </div>
    </div>
  );
}

// Empty state component
function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
      <div className="w-16 h-16 rounded-full bg-gray-100 flex items-center justify-center mb-4">
        <User className="h-8 w-8 text-gray-400" />
      </div>
      <h3 className="text-lg font-medium text-gray-700 mb-1">No matches yet</h3>
      <p className="text-gray-500 mb-6 max-w-sm">Start swiping to find golf partners and build connections!</p>
      <Button
        onClick={() => window.location.href = '/'}
        className="bg-emerald-700 hover:bg-emerald-800 text-white"
      >
        Start Swiping
      </Button>
    </div>
  );
}

export function MatchGrid({
  matches,
  profiles,
  messagesByMatch,
  isLoading,
  onOpenChat,
  onTeeTime,
  onProfileClick,
  currentUserId,
}: MatchGridProps) {
  // Transform matches data for the grid
  const matchViewModels: MatchViewModel[] = matches.map(match => {
    const otherUserId = match.userA === currentUserId ? match.userB : match.userA;
    const profile = profiles[otherUserId] || null;
    const messages = messagesByMatch[match.id] || [];
    const lastMessage = messages[messages.length - 1];
    const unreadCount = match.userA === currentUserId
      ? match.unreadForA || 0
      : match.unreadForB || 0;

    return {
      match,
      profile,
      lastMessage,
      unreadCount
    };
  });

  // Sort by last message time (most recent first)
  const sortedMatches = matchViewModels.sort((a, b) => {
    const aTime = a.lastMessage?.createdAt || a.match.createdAt;
    const bTime = b.lastMessage?.createdAt || b.match.createdAt;
    return new Date(bTime).getTime() - new Date(aTime).getTime();
  });

  if (isLoading) {
    return (
      <div className="flex flex-col gap-2 max-w-lg mx-auto mt-6">
        {Array.from({ length: 8 }).map((_, index) => (
          <MatchCardSkeleton key={index} />
        ))}
      </div>
    );
  }

  if (sortedMatches.length === 0) {
    return (
      <div className="max-w-lg mx-auto mt-6">
        <EmptyState />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2 max-w-lg mx-auto mt-6">
      {sortedMatches.map(({ match, profile, lastMessage, unreadCount }) => (
        <MatchCard
          key={match.id}
          match={match}
          profile={profile}
          lastMessage={lastMessage}
          unreadCount={unreadCount}
          onOpen={() => onOpenChat(match)}
          onTeeTime={() => onTeeTime(match)}
          onProfileClick={onProfileClick}
        />
      ))}
    </div>
  );
}
