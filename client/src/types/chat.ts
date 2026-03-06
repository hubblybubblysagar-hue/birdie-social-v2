export interface PublicProfile {
  id: string;
  name: string;
  age?: number;
  photos: string[];
  occupation?: string;
  location?: string;
  distanceMiles?: number;
  bio?: string;
  handicap?: number;
  skillLevel?: string;
  profilePicture?: string;
  fullName?: string;
  gender?: string;
  clubMembership?: string;
  preferredCourses?: string[];
  availability?: string[];
}

export interface Match {
  id: string;
  userA: string;  // currentUserId
  userB: string;  // matched profile id
  createdAt: string;
  lastMessageAt?: string;
  unreadForA?: number; // unread count for current user
  unreadForB?: number;
}

export interface Message {
  id: string;
  matchId: string;
  senderId: string;
  body: string;
  createdAt: string;
  status: 'sent' | 'delivered'; // UI only
  teeTimeProposal?: {
    id: string;
    courseId?: number;
    courseName: string;
    date: string;
    note?: string;
    serverTeeTimeId?: number;
    status: 'pending' | 'accepted' | 'declined' | 'countered';
    proposedBy: string;
  };
  friendRequest?: {
    id: string;
    requesterId: string;
    requesterName: string;
    status: 'pending' | 'accepted' | 'declined';
  };
}
