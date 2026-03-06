import { PublicProfile, Match, Message } from '@/types/chat';

// Mock profiles for swiping - reuse these from existing profile data if available
const MOCK_PROFILES: PublicProfile[] = [
  {
    id: '1',
    name: 'Sarah Johnson',
    age: 28,
    photos: [
      'https://images.unsplash.com/photo-1494790108755-2616b612b5bc?w=400&h=400&fit=crop&crop=face',
      'https://images.unsplash.com/photo-1587174486073-ae3f4e39a4b5?w=400&h=400&fit=crop',
      'https://images.unsplash.com/photo-1535131749006-b7f58c99034b?w=400&h=400&fit=crop',
      'https://images.unsplash.com/photo-1551698618-1dfe5d97d256?w=400&h=400&fit=crop'
    ],
    occupation: 'Marketing Manager',
    location: 'New York, NY',
    distanceMiles: 3,
    bio: 'Love golf and hiking on weekends! Looking for someone to join me for early morning rounds.',
    handicap: 18,
    skillLevel: 'Intermediate',
    profilePicture: 'https://images.unsplash.com/photo-1494790108755-2616b612b5bc?w=400&h=400&fit=crop&crop=face',
    fullName: 'Sarah Johnson',
    gender: 'female',
    clubMembership: 'Pine Valley Golf Club',
    preferredCourses: ['Pine Valley Golf Club', 'Bethpage Black Course'],
    availability: ['Sat', 'Sun']
  },
  {
    id: '2',
    name: 'Mike Chen',
    age: 32,
    photos: [
      'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&h=400&fit=crop&crop=face',
      'https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=400&h=400&fit=crop',
      'https://images.unsplash.com/photo-1587174486073-ae3f4e39a4b5?w=400&h=400&fit=crop'
    ],
    occupation: 'Software Engineer',
    location: 'San Francisco, CA',
    distanceMiles: 7,
    bio: 'Tech by day, golf by weekend. Always up for a friendly match!',
    handicap: 12,
    skillLevel: 'Advanced',
    profilePicture: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&h=400&fit=crop&crop=face',
    fullName: 'Mike Chen',
    gender: 'male',
    preferredCourses: ['Augusta National', 'Pebble Beach Golf Links'],
    availability: ['Fri', 'Sat', 'Sun']
  },
  {
    id: '3',
    name: 'Emma Rodriguez',
    age: 26,
    photos: [
      'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=400&h=400&fit=crop&crop=face',
      'https://images.unsplash.com/photo-1535131749006-b7f58c99034b?w=400&h=400&fit=crop',
      'https://images.unsplash.com/photo-1551698618-1dfe5d97d256?w=400&h=400&fit=crop',
      'https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=400&h=400&fit=crop'
    ],
    occupation: 'Physical Therapist',
    location: 'Austin, TX',
    distanceMiles: 2,
    bio: 'Golf helps me unwind after long days helping patients. Love the mental game!',
    handicap: 15,
    skillLevel: 'Intermediate',
    profilePicture: 'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=400&h=400&fit=crop&crop=face',
    fullName: 'Emma Rodriguez',
    gender: 'female',
    clubMembership: 'Oakmont Country Club',
    preferredCourses: ['Oakmont Country Club', 'Winged Foot Golf Club'],
    availability: ['Wed', 'Sat', 'Sun']
  },
  {
    id: '4',
    name: 'David Park',
    age: 35,
    photos: [
      'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=400&h=400&fit=crop&crop=face',
      'https://images.unsplash.com/photo-1587174486073-ae3f4e39a4b5?w=400&h=400&fit=crop',
      'https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=400&h=400&fit=crop',
      'https://images.unsplash.com/photo-1551698618-1dfe5d97d256?w=400&h=400&fit=crop'
    ],
    occupation: 'Golf Instructor',
    location: 'Chicago, IL',
    distanceMiles: 5,
    bio: 'Teaching golf is my passion! Always looking for new students and playing partners.',
    handicap: 8,
    skillLevel: 'Advanced',
    profilePicture: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=400&h=400&fit=crop&crop=face',
    fullName: 'David Park',
    gender: 'male',
    preferredCourses: ['Shinnecock Hills Golf Club', 'National Golf Links of America'],
    availability: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
  },
  {
    id: '5',
    name: 'Lisa Thompson',
    age: 29,
    photos: ['https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=400&h=400&fit=crop&crop=face'],
    occupation: 'Event Planner',
    location: 'Los Angeles, CA',
    distanceMiles: 4,
    bio: 'Planning perfect events and perfect golf swings. Let\'s organize a foursome!',
    handicap: 22,
    skillLevel: 'Beginner',
    profilePicture: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=400&h=400&fit=crop&crop=face',
    fullName: 'Lisa Thompson',
    gender: 'female',
    clubMembership: 'Cypress Point Club',
    preferredCourses: ['Cypress Point Club', 'Spyglass Hill Golf Course'],
    availability: ['Fri', 'Sat']
  },
  {
    id: '6',
    name: 'Alex Kim',
    age: 31,
    photos: [
      'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400&h=400&fit=crop&crop=face',
      'https://images.unsplash.com/photo-1587174486073-ae3f4e39a4b5?w=400&h=400&fit=crop',
      'https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=400&h=400&fit=crop'
    ],
    occupation: 'Financial Advisor',
    location: 'Boston, MA',
    distanceMiles: 6,
    bio: 'Golf teaches patience and strategy - perfect for my line of work!',
    handicap: 10,
    skillLevel: 'Advanced',
    profilePicture: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400&h=400&fit=crop&crop=face',
    fullName: 'Alex Kim',
    gender: 'male',
    preferredCourses: ['Merion Golf Club', 'Aronimink Golf Club'],
    availability: ['Sat', 'Sun']
  },
  {
    id: '7',
    name: 'Rachel Green',
    age: 27,
    photos: ['https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&h=400&fit=crop&crop=face'],
    occupation: 'Graphic Designer',
    location: 'Miami, FL',
    distanceMiles: 8,
    bio: 'Creative mind with a competitive golf swing. Let\'s play 18!',
    handicap: 16,
    skillLevel: 'Intermediate',
    profilePicture: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&h=400&fit=crop&crop=face',
    fullName: 'Rachel Green',
    gender: 'female',
    clubMembership: 'Seminole Golf Club',
    preferredCourses: ['Seminole Golf Club', 'Boca Raton Resort & Club'],
    availability: ['Thu', 'Fri', 'Sat', 'Sun']
  },
  {
    id: '8',
    name: 'Tom Wilson',
    age: 33,
    photos: ['https://images.unsplash.com/photo-1560250097-0b93528c311a?w=400&h=400&fit=crop&crop=face'],
    occupation: 'Restaurant Owner',
    location: 'Seattle, WA',
    distanceMiles: 9,
    bio: 'After a long day in the kitchen, nothing beats a relaxing round of golf.',
    handicap: 14,
    skillLevel: 'Intermediate',
    profilePicture: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?w=400&h=400&fit=crop&crop=face',
    fullName: 'Tom Wilson',
    gender: 'male',
    preferredCourses: ['The Country Club', 'Myopia Hunt Club'],
    availability: ['Mon', 'Wed', 'Fri', 'Sat']
  },
  {
    id: '9',
    name: 'Jessica Liu',
    age: 30,
    photos: ['https://images.unsplash.com/photo-1531123897727-8f129e1688ce?w=400&h=400&fit=crop&crop=face'],
    occupation: 'UX Researcher',
    location: 'Denver, CO',
    distanceMiles: 12,
    bio: 'User research by day, golf research by night. Let\'s analyze our putting techniques!',
    handicap: 6,
    skillLevel: 'Advanced',
    profilePicture: 'https://images.unsplash.com/photo-1531123897727-8f129e1688ce?w=400&h=400&fit=crop&crop=face',
    fullName: 'Jessica Liu',
    gender: 'female',
    preferredCourses: ['Cherry Hills Country Club', 'Arrowhead Golf Club'],
    availability: ['Sat', 'Sun']
  },
  {
    id: '10',
    name: 'Carlos Martinez',
    age: 34,
    photos: ['https://images.unsplash.com/photo-1556157382-97eda2f9e2bf?w=400&h=400&fit=crop&crop=face'],
    occupation: 'Data Scientist',
    location: 'Portland, OR',
    distanceMiles: 15,
    bio: 'Data drives my work and my golf game. Who\'s up for some statistical analysis on the course?',
    handicap: 9,
    skillLevel: 'Advanced',
    profilePicture: 'https://images.unsplash.com/photo-1556157382-97eda2f9e2bf?w=400&h=400&fit=crop&crop=face',
    fullName: 'Carlos Martinez',
    gender: 'male',
    preferredCourses: ['Portland Golf Club', 'Waverley Country Club'],
    availability: ['Fri', 'Sat', 'Sun']
  },
  {
    id: '11',
    name: 'Amanda Foster',
    age: 25,
    photos: ['https://images.unsplash.com/photo-1580489944761-15a19d654956?w=400&h=400&fit=crop&crop=face'],
    occupation: 'Environmental Consultant',
    location: 'Nashville, TN',
    distanceMiles: 20,
    bio: 'Passionate about sustainability and sustainable golf scores. Let\'s go green on the course!',
    handicap: 25,
    skillLevel: 'Beginner',
    profilePicture: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=400&h=400&fit=crop&crop=face',
    fullName: 'Amanda Foster',
    gender: 'female',
    preferredCourses: ['Belle Meade Country Club', 'The Grove at Champions Golf Club'],
    availability: ['Wed', 'Sat', 'Sun']
  },
  {
    id: '12',
    name: 'Marcus Johnson',
    age: 29,
    photos: ['https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=400&h=400&fit=crop&crop=face'],
    occupation: 'Product Manager',
    location: 'Atlanta, GA',
    distanceMiles: 18,
    bio: 'Building products by day, building golf swings by night. MVP on and off the course!',
    handicap: 11,
    skillLevel: 'Intermediate',
    profilePicture: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=400&h=400&fit=crop&crop=face',
    fullName: 'Marcus Johnson',
    gender: 'male',
    preferredCourses: ['Augusta National Golf Club', 'Revere Golf Club'],
    availability: ['Fri', 'Sat']
  },
  {
    id: '13',
    name: 'Sophie Williams',
    age: 31,
    photos: [
      'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&h=400&fit=crop&crop=face',
      'https://images.unsplash.com/photo-1587174486073-ae3f4e39a4b5?w=400&h=400&fit=crop',
      'https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=400&h=400&fit=crop',
      'https://images.unsplash.com/photo-1551698618-1dfe5d97d256?w=400&h=400&fit=crop',
      'https://images.unsplash.com/photo-1535131749006-b7f58c99034b?w=400&h=400&fit=crop'
    ],
    occupation: 'Professional Golfer',
    location: 'Scottsdale, AZ',
    distanceMiles: 25,
    bio: 'LPGA Tour professional with a passion for teaching. Let\'s work on your swing!',
    handicap: 2,
    skillLevel: 'Professional',
    profilePicture: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=400&h=400&fit=crop&crop=face',
    fullName: 'Sophie Williams',
    gender: 'female',
    clubMembership: 'Troon North Golf Club',
    preferredCourses: ['Troon North Golf Club', 'Wickenburg Country Club'],
    availability: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
  },
  {
    id: '14',
    name: 'Ryan Mitchell',
    age: 28,
    photos: [
      'https://images.unsplash.com/photo-1566492031773-4f4e44671d66?w=400&h=400&fit=crop&crop=face',
      'https://images.unsplash.com/photo-1587174486073-ae3f4e39a4b5?w=400&h=400&fit=crop',
      'https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=400&h=400&fit=crop',
      'https://images.unsplash.com/photo-1551698618-1dfe5d97d256?w=400&h=400&fit=crop',
      'https://images.unsplash.com/photo-1535131749006-b7f58c99034b?w=400&h=400&fit=crop',
      'https://images.unsplash.com/photo-1587174486073-ae3f4e39a4b5?w=400&h=400&fit=crop'
    ],
    occupation: 'Golf Course Architect',
    location: 'Orlando, FL',
    distanceMiles: 30,
    bio: 'Designing dream courses by day, playing them by night. Always up for a round!',
    handicap: 5,
    skillLevel: 'Professional',
    profilePicture: 'https://images.unsplash.com/photo-1566492031773-4f4e44671d66?w=400&h=400&fit=crop&crop=face',
    fullName: 'Ryan Mitchell',
    gender: 'male',
    clubMembership: 'Bay Hill Club & Lodge',
    preferredCourses: ['Bay Hill Club & Lodge', 'The Country Club of Orlando'],
    availability: ['Sat', 'Sun']
  },
  {
    id: '15',
    name: 'Isabella Costa',
    age: 26,
    photos: [
      'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=400&h=400&fit=crop&crop=face',
      'https://images.unsplash.com/photo-1587174486073-ae3f4e39a4b5?w=400&h=400&fit=crop',
      'https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=400&h=400&fit=crop',
      'https://images.unsplash.com/photo-1551698618-1dfe5d97d256?w=400&h=400&fit=crop',
      'https://images.unsplash.com/photo-1535131749006-b7f58c99034b?w=400&h=400&fit=crop'
    ],
    occupation: 'Sports Photographer',
    location: 'Phoenix, AZ',
    distanceMiles: 22,
    bio: 'Capturing the perfect swing one photo at a time. Let\'s combine our passions!',
    handicap: 8,
    skillLevel: 'Advanced',
    profilePicture: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?w=400&h=400&fit=crop&crop=face',
    fullName: 'Isabella Costa',
    gender: 'female',
    clubMembership: 'Desert Mountain Club',
    preferredCourses: ['Desert Mountain Club', 'Troon North Golf Club'],
    availability: ['Fri', 'Sat', 'Sun']
  }
];

// Mock welcome messages for new matches
const WELCOME_MESSAGES = [
  "Hey! Great to match with you! 😊",
  "Hi there! Love your profile. Ready for a round?",
  "Hello! Your bio caught my attention. Let's chat!",
  "Hey! Looks like we might be a good match. How's your golf game?",
  "Hi! Excited to meet another golfer. What's your favorite course?"
];

// In-memory storage (will be replaced with localStorage persistence)
let matches: Record<string, Match> = {};
let messagesByMatch: Record<string, Message[]> = {};
let currentUserId = 'current-user';

// Load from localStorage on initialization
const loadFromStorage = () => {
  try {
    const storedMatches = localStorage.getItem('birdie-mock-matches');
    const storedMessages = localStorage.getItem('birdie-mock-messages');
    const storedUserId = localStorage.getItem('birdie-current-user-id');

    if (storedMatches) {
      matches = JSON.parse(storedMatches);
    }
    if (storedMessages) {
      messagesByMatch = JSON.parse(storedMessages);
    }
    if (storedUserId) {
      currentUserId = storedUserId;
    }
  } catch (error) {
    console.warn('Failed to load mock data from localStorage:', error);
  }
};

// Save to localStorage
const saveToStorage = () => {
  try {
    localStorage.setItem('birdie-mock-matches', JSON.stringify(matches));
    localStorage.setItem('birdie-mock-messages', JSON.stringify(messagesByMatch));
    localStorage.setItem('birdie-current-user-id', currentUserId);
  } catch (error) {
    console.warn('Failed to save mock data to localStorage:', error);
  }
};

// Initialize storage
loadFromStorage();

// Utility functions
const generateId = () => Math.random().toString(36).substr(2, 9);
const getRandomWelcomeMessage = () => WELCOME_MESSAGES[Math.floor(Math.random() * WELCOME_MESSAGES.length)];

// Mock API functions
export function setCurrentUserId(userId: string) {
  currentUserId = userId;
  saveToStorage();
}

export function getMockProfiles(): PublicProfile[] {
  return [...MOCK_PROFILES];
}

export async function createMockMatch(currentUserId: string, other: PublicProfile): Promise<Match> {
  // Check if match already exists
  const existingMatch = Object.values(matches).find(
    match => match.userA === currentUserId && match.userB === other.id
  );

  if (existingMatch) {
    return existingMatch;
  }

  // Create new match
  const matchId = generateId();
  const newMatch: Match = {
    id: matchId,
    userA: currentUserId,
    userB: other.id,
    createdAt: new Date().toISOString(),
    unreadForA: 0,
    unreadForB: 1 // Other user has unread count for our initial message
  };

  matches[matchId] = newMatch;

  // Pre-seed welcome message from other user
  const welcomeMessage: Message = {
    id: generateId(),
    matchId,
    senderId: other.id,
    body: getRandomWelcomeMessage(),
    createdAt: new Date().toISOString(),
    status: 'delivered'
  };

  if (!messagesByMatch[matchId]) {
    messagesByMatch[matchId] = [];
  }
  messagesByMatch[matchId].push(welcomeMessage);

  saveToStorage();
  return newMatch;
}

export async function listMatches(currentUserId: string): Promise<Match[]> {
  return Object.values(matches)
    .filter(match => match.userA === currentUserId || match.userB === currentUserId)
    .sort((a, b) => {
      const aTime = a.lastMessageAt || a.createdAt;
      const bTime = b.lastMessageAt || b.createdAt;
      return new Date(bTime).getTime() - new Date(aTime).getTime();
    });
}

export async function listMessages(matchId: string): Promise<Message[]> {
  return messagesByMatch[matchId] || [];
}

export async function sendMessage(matchId: string, senderId: string, body: string): Promise<Message> {
  const newMessage: Message = {
    id: generateId(),
    matchId,
    senderId,
    body,
    createdAt: new Date().toISOString(),
    status: 'sent'
  };

  if (!messagesByMatch[matchId]) {
    messagesByMatch[matchId] = [];
  }
  messagesByMatch[matchId].push(newMessage);

  // Update match's lastMessageAt and unread count
  const match = matches[matchId];
  if (match) {
    match.lastMessageAt = newMessage.createdAt;
    // Increment unread count for the other user
    if (senderId === match.userA) {
      match.unreadForB = (match.unreadForB || 0) + 1;
    } else {
      match.unreadForA = (match.unreadForA || 0) + 1;
    }
  }

  saveToStorage();
  return newMessage;
}

export async function proposeTeeTime(
  matchId: string,
  senderId: string,
  data: { courseId?: number; courseName: string; date: string; note?: string; serverTeeTimeId?: number }
): Promise<Message> {
  const newMessage: Message = {
    id: generateId(),
    matchId,
    senderId,
    body: `Proposed tee time at ${data.courseName} on ${new Date(data.date).toLocaleString()}`,
    createdAt: new Date().toISOString(),
    status: 'sent',
    teeTimeProposal: {
      id: generateId(),
      courseId: data.courseId,
      courseName: data.courseName,
      date: data.date,
      note: data.note,
      serverTeeTimeId: data.serverTeeTimeId,
      status: 'pending',
      proposedBy: senderId,
    },
  };

  if (!messagesByMatch[matchId]) {
    messagesByMatch[matchId] = [];
  }
  messagesByMatch[matchId].push(newMessage);

  const match = matches[matchId];
  if (match) {
    match.lastMessageAt = newMessage.createdAt;
    if (senderId === match.userA) {
      match.unreadForB = (match.unreadForB || 0) + 1;
    } else {
      match.unreadForA = (match.unreadForA || 0) + 1;
    }
  }

  saveToStorage();
  return newMessage;
}

export async function respondToTeeTime(
  matchId: string,
  proposalId: string,
  responderId: string,
  action: 'accepted' | 'declined' | 'countered',
  counterData?: { courseId?: number; courseName: string; date: string; note?: string }
): Promise<{ updatedMessage: Message | null; counterMessage?: Message }> {
  const msgs = messagesByMatch[matchId] || [];
  const target = msgs.find((m) => m.teeTimeProposal?.id === proposalId);

  if (!target || !target.teeTimeProposal) {
    return { updatedMessage: null };
  }

  target.teeTimeProposal.status = action === 'countered' ? 'countered' : action;
  target.body = `Tee time ${action}`;

  let counterMessage: Message | undefined;

  if (action === 'countered' && counterData) {
    counterMessage = await proposeTeeTime(matchId, responderId, counterData);
  } else {
    // Increment unread for proposer when responded
    const match = matches[matchId];
    if (match) {
      if (responderId === match.userA) {
        match.unreadForB = (match.unreadForB || 0) + 1;
      } else {
        match.unreadForA = (match.unreadForA || 0) + 1;
      }
      match.lastMessageAt = new Date().toISOString();
    }
  }

  saveToStorage();

  return { updatedMessage: target, counterMessage };
}

export async function markMessagesAsRead(matchId: string, userId: string): Promise<void> {
  const match = matches[matchId];
  if (match) {
    if (userId === match.userA) {
      match.unreadForA = 0;
    } else {
      match.unreadForB = 0;
    }
    saveToStorage();
  }
}

// Simulate auto-reply for demo purposes
export async function simulateReply(matchId: string, delayMs: number = 2000): Promise<Message> {
  return new Promise((resolve) => {
    setTimeout(async () => {
      const replyMessages = [
        "That sounds great!",
        "I love that idea!",
        "Tell me more!",
        "When are you free to play?",
        "What's your handicap?",
        "That course is awesome!",
        "I'm in! Let's do it!",
        "Perfect! I'm excited!"
      ];

      const randomReply = replyMessages[Math.floor(Math.random() * replyMessages.length)];
      const reply = await sendMessage(matchId, matches[matchId]?.userB || 'other-user', randomReply);
      resolve(reply);
    }, delayMs);
  });
}
