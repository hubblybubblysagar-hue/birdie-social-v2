import { useState, useEffect } from 'react';
import { PublicProfile, Match, Message } from '@/types/chat';
import {
  setCurrentUserId,
  getMockProfiles,
  createMockMatch,
  listMatches,
  listMessages,
  sendMessage,
  proposeTeeTime,
  respondToTeeTime,
  markMessagesAsRead,
  simulateReply
} from '@/mocks/chat.mock';

// Simple React state management for chat (instead of Zustand)
export function useChatStore(userId: string) {
  const [currentUserId, setCurrentUserIdState] = useState(userId);
  const [matches, setMatches] = useState<Match[]>([]);
  const [messagesByMatch, setMessagesByMatch] = useState<Record<string, Message[]>>({});
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Initialize store
  useEffect(() => {
    setCurrentUserIdState(userId);
    setCurrentUserId(userId);
    loadMatches();
  }, [userId]);

  const loadMatches = async () => {
    setIsLoading(true);
    try {
      const nextMatches = await listMatches(currentUserId);
      setMatches(nextMatches);

      // Hydrate messages for each match so previews render correctly
      const messagesEntries = await Promise.all(
        nextMatches.map(async (match) => {
          const msgs = await listMessages(match.id);
          return [match.id, msgs] as const;
        })
      );

      setMessagesByMatch((prev) => ({
        ...prev,
        ...Object.fromEntries(messagesEntries),
      }));
    } catch (error) {
      console.error('Failed to load matches:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const ensureMatchForProfile = async (profile: PublicProfile): Promise<Match> => {
    const match = await createMockMatch(currentUserId, profile);
    await loadMatches();
    return match;
  };

  const openConversation = async (matchId: string) => {
    setActiveChatId(matchId);

    // Mark messages as read for current user
    await markMessagesAsRead(matchId, currentUserId);

    // Reload matches to update unread counts
    await loadMatches();
  };

  const sendMessageToChat = async (matchId: string, text: string): Promise<Message> => {
    const message = await sendMessage(matchId, currentUserId, text);

    // Update local state
    setMessagesByMatch(prev => ({
      ...prev,
      [matchId]: [...(prev[matchId] || []), message]
    }));

    // Reload matches to update lastMessageAt
    await loadMatches();

    return message;
  };

  const proposeTeeTimeForChat = async (
    matchId: string,
    data: { courseId?: number; courseName: string; date: string; note?: string }
  ): Promise<Message> => {
    const message = await proposeTeeTime(matchId, currentUserId, data);

    setMessagesByMatch(prev => ({
      ...prev,
      [matchId]: [...(prev[matchId] || []), message]
    }));

    await loadMatches();
    return message;
  };

  const respondToTeeTimeForChat = async (
    matchId: string,
    proposalId: string,
    action: 'accepted' | 'declined' | 'countered',
    counterData?: { courseId?: number; courseName: string; date: string; note?: string }
  ) => {
    const { updatedMessage, counterMessage } = await respondToTeeTime(
      matchId,
      proposalId,
      currentUserId,
      action,
      counterData
    );

    if (updatedMessage) {
      setMessagesByMatch(prev => {
        const existing = prev[matchId] || [];
        const next = existing.map(m => m.id === updatedMessage.id ? { ...updatedMessage } : m);
        if (counterMessage) {
          next.push(counterMessage);
        }
        return {
          ...prev,
          [matchId]: next
        };
      });
    }

    await loadMatches();
  };

  const simulateAutoReplyForChat = async (matchId: string, delayMs: number = 2000) => {
    await simulateReply(matchId, delayMs);

    // Update local messages state
    const messages = await listMessages(matchId);
    setMessagesByMatch(prev => ({
      ...prev,
      [matchId]: messages
    }));

    // Reload matches to update unread counts
    await loadMatches();
  };

  const getUnreadCount = () => {
    return matches.reduce((total, match) => {
      if (match.userA === currentUserId) {
        return total + (match.unreadForA || 0);
      } else {
        return total + (match.unreadForB || 0);
      }
    }, 0);
  };

  return {
    currentUserId,
    matches,
    messagesByMatch,
    activeChatId,
    isLoading,
    ensureMatchForProfile,
    loadMatches,
    openConversation,
    sendMessage: sendMessageToChat,
    proposeTeeTime: proposeTeeTimeForChat,
    respondToTeeTime: respondToTeeTimeForChat,
    simulateAutoReply: simulateAutoReplyForChat,
    getUnreadCount,
    simulateIncomingTeeTime: async (
      matchId: string,
      data?: { courseId?: number; courseName?: string; date?: string; note?: string }
    ) => {
      const match = matches.find((m) => m.id === matchId);
      if (!match) return;
      const otherUserId = match.userA === currentUserId ? match.userB : match.userA;
      const payload = {
        courseId: data?.courseId,
        courseName: data?.courseName || 'Pebble Beach Golf Links',
        date: data?.date || new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
        note: data?.note || 'Want to play this weekend?',
      };

      const message = await proposeTeeTime(matchId, otherUserId, payload);

      setMessagesByMatch(prev => ({
        ...prev,
        [matchId]: [...(prev[matchId] || []), message]
      }));

      await loadMatches();
    },
  };
}

// Helper hook for getting match profile data
export function useMatchProfile(match: Match): PublicProfile | null {
  const profiles = getMockProfiles();
  const currentUserId = 'current-user'; // This would come from auth context in real usage
  const otherUserId = match.userA === currentUserId ? match.userB : match.userA;
  return profiles.find(profile => profile.id === otherUserId) || null;
}
