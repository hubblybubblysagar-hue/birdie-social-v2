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
  const [friends, setFriends] = useState<PublicProfile[]>(() => {
    // Load friends from localStorage
    try {
      const saved = localStorage.getItem(`birdie-friends-${userId}`);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Initialize store
  useEffect(() => {
    setCurrentUserIdState(userId);
    setCurrentUserId(userId);
    loadMatches();
  }, [userId]);

  // Save friends to localStorage whenever friends change
  useEffect(() => {
    try {
      localStorage.setItem(`birdie-friends-${userId}`, JSON.stringify(friends));
    } catch (error) {
      console.warn('Failed to save friends to localStorage:', error);
    }
  }, [friends, userId]);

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
    data: { courseId?: number; courseName: string; date: string; note?: string; serverTeeTimeId?: number }
  ): Promise<Message> => {
    const message = await proposeTeeTime(matchId, currentUserId, data);

    setMessagesByMatch(prev => {
      const existing = prev[matchId] || [];
      // Avoid duplicate proposal cards when mock storage and React state share object references.
      if (existing.some((m) => m.id === message.id)) {
        return prev;
      }

      return {
        ...prev,
        [matchId]: [...existing, message]
      };
    });

    await loadMatches();
    return message;
  };

  const sendFriendRequestForChat = async (matchId: string, requesterName: string): Promise<Message> => {
    // Create a friend request message that both parties can see
    const friendRequestMessage: Message = {
      id: `friend-request-${Date.now()}`,
      matchId,
      senderId: currentUserId,
      body: `${requesterName} has sent you a friend request. Would you like to add them as a friend?`,
      createdAt: new Date().toISOString(),
      status: 'sent',
      friendRequest: {
        id: `friend-req-${Date.now()}`,
        requesterId: currentUserId,
        requesterName,
        status: 'pending'
      }
    };

    console.log('Sending friend request:', { matchId, requesterName, message: friendRequestMessage });

    // Add the message to the chat so both parties can see it
    setMessagesByMatch(prev => {
      const currentMessages = prev[matchId] || [];
      const updatedMessages = [...currentMessages, friendRequestMessage];
      console.log('Updated messages for match', matchId, ':', updatedMessages);
      console.log('Previous messagesByMatch:', prev);
      console.log('New messagesByMatch:', { ...prev, [matchId]: updatedMessages });
      return {
        ...prev,
        [matchId]: updatedMessages
      };
    });

    // Don't call loadMatches here as it might overwrite our message
    // await loadMatches();
    return friendRequestMessage;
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

  const respondToFriendRequest = async (matchId: string, friendRequestId: string, action: 'accepted' | 'declined') => {
    // Find the friend request message first to get the details
    const messages = messagesByMatch[matchId] || [];
    const friendRequestMessage = messages.find(m => m.friendRequest?.id === friendRequestId);

    if (!friendRequestMessage?.friendRequest) {
      console.error('Friend request message not found');
      return;
    }

    const requesterName = friendRequestMessage.friendRequest.requesterName;
    const isFromCurrentUser = friendRequestMessage.friendRequest.requesterId === currentUserId;

    // Update the friend request message status so both parties can see it
    setMessagesByMatch(prev => ({
      ...prev,
      [matchId]: (prev[matchId] || []).map(message =>
        message.friendRequest?.id === friendRequestId
          ? {
              ...message,
              friendRequest: message.friendRequest ? { ...message.friendRequest, status: action } : undefined
            }
          : message
      )
    }));

    // Create a status message for the chat
    let statusMessage: string;
    if (action === 'accepted') {
      statusMessage = `✅ Friend request accepted! You are now friends.`;
    } else {
      // For declined requests, show who declined whose request
      if (isFromCurrentUser) {
        // Current user declined someone else's request
        statusMessage = `❌ You declined ${requesterName}'s friend request.`;
      } else {
        // Someone else declined current user's request
        statusMessage = `❌ ${requesterName} declined your friend request.`;
      }
    }

    const statusUpdateMessage: Message = {
      id: `friend-status-${Date.now()}`,
      matchId,
      senderId: 'system', // System message
      body: statusMessage,
      createdAt: new Date().toISOString(),
      status: 'sent'
    };

    console.log('Adding status message to chat:', statusMessage);

    // Add the status message to the chat
    setMessagesByMatch(prev => {
      const currentMessages = prev[matchId] || [];
      const updatedMessages = [...currentMessages, statusUpdateMessage];
      console.log('Messages before:', currentMessages.length, 'after:', updatedMessages.length);
      return {
        ...prev,
        [matchId]: updatedMessages
      };
    });

    // If accepted, create mutual friendship (both parties add each other)
    if (action === 'accepted') {
      const requesterId = friendRequestMessage.friendRequest.requesterId;

      // Get both profiles
      const profiles = getMockProfiles();
      const requesterProfile = profiles.find(p => p.id === requesterId);
      const accepterProfile = profiles.find(p => p.id === currentUserId);

      // Add requester to current user's friends (if not already)
      if (requesterProfile && !friends.some(f => f.id === requesterId)) {
        addFriend(requesterProfile);
      }

      // In a real app, the accepter would also be added to the requester's friends list on the server
      // For this demo, we'll just ensure mutual friendship is reflected
    }

    await loadMatches();
  };

  const simulateIncomingFriendRequest = async (matchId: string) => {
    console.log('simulateIncomingFriendRequest called with matchId:', matchId);

    const match = matches.find((m) => m.id === matchId);
    console.log('Found match:', match);
    if (!match) {
      console.log('No match found for id:', matchId);
      return null;
    }

    // Get the other user (the one sending the simulated friend request)
    const otherUserId = match.userA === currentUserId ? match.userB : match.userA;
    console.log('Current user ID:', currentUserId);
    console.log('Other user ID:', otherUserId);

    // Get the other user's profile to get their name
    const profiles = getMockProfiles();
    const otherUserProfile = profiles.find(p => p.id === otherUserId);
    const otherUserName = otherUserProfile?.fullName || otherUserProfile?.name || 'Someone';
    console.log('Other user profile:', otherUserProfile);
    console.log('Other user name:', otherUserName);

    // Create a friend request message from the other user
    const friendRequestMessage: Message = {
      id: `sim-friend-request-${Date.now()}`,
      matchId,
      senderId: otherUserId, // The other user is sending this
      body: `${otherUserName} has sent you a friend request. Would you like to add them as a friend?`,
      createdAt: new Date().toISOString(),
      status: 'sent',
      friendRequest: {
        id: `sim-friend-req-${Date.now()}`,
        requesterId: otherUserId,
        requesterName: otherUserName,
        status: 'pending'
      }
    };

    console.log('Created friend request message:', friendRequestMessage);

    // Add the message to the chat
    setMessagesByMatch(prev => {
      const currentMessages = prev[matchId] || [];
      const updatedMessages = [...currentMessages, friendRequestMessage];
      console.log('Current messages for match:', currentMessages.length, 'messages');
      console.log('Updated messages for match:', updatedMessages.length, 'messages');
      return {
        ...prev,
        [matchId]: updatedMessages
      };
    });

    // Don't call loadMatches here as it might interfere with the state update
    console.log('simulateIncomingFriendRequest completed');
    return friendRequestMessage;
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

  const addFriend = (profile: PublicProfile) => {
    setFriends(prev => {
      // Check if already a friend
      if (prev.some(friend => friend.id === profile.id)) {
        return prev; // Already a friend
      }
      return [...prev, profile];
    });
  };

  const removeFriend = (friendId: string) => {
    setFriends(prev => prev.filter(friend => friend.id !== friendId));
  };

  const isFriend = (friendId: string) => {
    return friends.some(friend => friend.id === friendId);
  };

  return {
    currentUserId,
    matches,
    messagesByMatch,
    activeChatId,
    isLoading,
    friends,
    ensureMatchForProfile,
    loadMatches,
    openConversation,
    sendMessage: sendMessageToChat,
    proposeTeeTime: proposeTeeTimeForChat,
    respondToTeeTime: respondToTeeTimeForChat,
    respondToFriendRequest,
    sendFriendRequest: sendFriendRequestForChat,
    simulateIncomingFriendRequest,
    simulateAutoReply: simulateAutoReplyForChat,
    getUnreadCount,
    addFriend,
    removeFriend,
    isFriend,
    simulateIncomingTeeTime: async (
      matchId: string,
      data?: { courseId?: number; courseName?: string; date?: string; note?: string; serverTeeTimeId?: number }
    ) => {
      const match = matches.find((m) => m.id === matchId);
      if (!match) return;
      const otherUserId = match.userA === currentUserId ? match.userB : match.userA;
      const payload = {
        courseId: data?.courseId,
        courseName: data?.courseName || 'Pebble Beach Golf Links',
        date: data?.date || new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString(),
        note: data?.note || 'Want to play this weekend?',
        serverTeeTimeId: data?.serverTeeTimeId,
      };

      // Add message to mock storage - loadMatches() will sync to React state
      await proposeTeeTime(matchId, otherUserId, payload);

      // Reload matches to sync the new message from mock storage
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
