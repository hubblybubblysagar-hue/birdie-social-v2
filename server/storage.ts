import {
  users, type User, type InsertUser,
  profiles, type Profile, type InsertProfile,
  courses, type Course, type InsertCourse,
  matches, type Match, type InsertMatch,
  swipes, type Swipe, type InsertSwipe,
  messages, type Message, type InsertMessage,
  teeTimeMessages, type TeeTimeMessage, type InsertTeeTimeMessage,
  teeTimes, type TeeTime, type InsertTeeTime, type InvitedParticipant,
  posts, type Post, type InsertPost,
  notifications, type Notification, type InsertNotification,
  comments, type Comment, type InsertComment,
  likes, type Like, type InsertLike,
  notificationPreferences, type NotificationPreferences, type InsertNotificationPreferences,
  pushTokens, type PushToken, type InsertPushToken
} from "@shared/schema";
import session from "express-session";
import createMemoryStore from "memorystore";
import { db } from "./db";
import { and, asc, desc, eq, gte, inArray, ne, or, sql } from "drizzle-orm";
import { normalizeProfileMedia } from "@shared/profile-media";

const MemoryStore = createMemoryStore(session);
const FREE_DAILY_SWIPE_LIMIT = 10;

export interface PremiumStatus {
  isPremium: boolean;
  premiumPlan: "monthly" | "annual" | null;
  premiumActivatedAt: Date | null;
  premiumExpiresAt: Date | null;
}

export interface SwipeAllowance {
  allowed: boolean;
  isPremium: boolean;
  remaining: number | null;
  usedToday: number;
  dailyLimit: number | null;
}

export interface IStorage {
  // User methods
  getUser(id: number): Promise<User | undefined>;
  getUserByAuthUserId(authUserId: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  upsertUserFromAuth(auth: {
    authUserId: string;
    email: string;
    fullName?: string | null;
    phoneNumber?: string | null;
  }): Promise<User>;
  updateUser(id: number, user: Partial<User>): Promise<User | undefined>;
  getPremiumStatus(userId: number): Promise<PremiumStatus | undefined>;
  activatePremium(userId: number, plan: "monthly" | "annual"): Promise<PremiumStatus | undefined>;
  
  // Profile methods
  getProfile(userId: number): Promise<Profile | undefined>;
  createProfile(profile: InsertProfile): Promise<Profile>;
  updateProfile(userId: number, profile: Partial<Profile>): Promise<Profile | undefined>;
  
  // Course methods
  getCourse(id: number): Promise<Course | undefined>;
  getCourses(): Promise<Course[]>;
  createCourse(course: InsertCourse): Promise<Course>;
  
  // Match methods
  getMatch(id: number): Promise<Match | undefined>;
  getMatches(userId: number): Promise<Match[]>;
  createMatch(match: InsertMatch): Promise<Match>;
  
  // Swipe methods
  createSwipe(swipe: InsertSwipe): Promise<Swipe>;
  checkForMatch(user1Id: number, user2Id: number): Promise<boolean>;
  getSwipedProfiles(userId: number): Promise<number[]>;
  getProfilesWhoLikedMe(userId: number): Promise<number[]>;
  getSwipeAllowance(userId: number): Promise<SwipeAllowance>;
  getProfilesForSwiping(userId: number): Promise<User[]>;
  
  // Message methods
  getMessages(matchId: number): Promise<Message[]>;
  createMessage(message: InsertMessage): Promise<Message>;
  
  // Tee time methods
  getTeeTime(id: number): Promise<TeeTime | undefined>;
  getTeeTimes(userId: number): Promise<TeeTime[]>;
  getPendingInvitations(userId: number): Promise<TeeTime[]>;
  respondToTeeTimeInvitation(
    teeTimeId: number,
    inviteeId: string,
    action: "accepted" | "declined"
  ): Promise<TeeTime | undefined>;
  createTeeTime(teeTime: InsertTeeTime): Promise<TeeTime>;

  // Tee time message methods
  getTeeTimeMessages(teeTimeId: number): Promise<TeeTimeMessage[]>;
  createTeeTimeMessage(message: InsertTeeTimeMessage): Promise<TeeTimeMessage>;
  
  // Post methods
  getPost(id: number): Promise<Post | undefined>;
  getPosts(): Promise<Post[]>;
  getUserPosts(userId: number): Promise<Post[]>;
  createPost(post: InsertPost): Promise<Post>;
  updatePost(id: number, post: Partial<Post>): Promise<Post | undefined>;
  deletePost(id: number): Promise<boolean>;
  
  // Notification methods
  getNotifications(userId: number): Promise<Notification[]>;
  createNotification(notification: InsertNotification): Promise<Notification>;
  markNotificationRead(id: number): Promise<Notification | undefined>;
  
  // Friends (matches) methods
  getFriends(userId: number): Promise<User[]>;
  
  // Comment methods
  getComments(postId: number): Promise<Comment[]>;
  createComment(comment: InsertComment): Promise<Comment>;
  getCommentCount(postId: number): Promise<number>;
  
  // Like methods
  getLikes(postId: number): Promise<Like[]>;
  createLike(like: InsertLike): Promise<Like>;
  deleteLike(postId: number, userId: number): Promise<boolean>;
  getLikeCount(postId: number): Promise<number>;
  hasUserLiked(postId: number, userId: number): Promise<boolean>;
  
  // Notification preferences methods
  getNotificationPreferences(userId: number): Promise<NotificationPreferences | undefined>;
  upsertNotificationPreferences(userId: number, prefs: Partial<InsertNotificationPreferences>): Promise<NotificationPreferences>;
  
  // Push token methods
  getPushTokens(userId: number): Promise<PushToken[]>;
  createPushToken(token: InsertPushToken): Promise<PushToken>;
  deletePushToken(token: string): Promise<boolean>;
  deactivatePushToken(token: string): Promise<boolean>;
  
  // Session store
  sessionStore: session.Store;
}

export class MemStorage implements IStorage {
  private users: Map<number, User>;
  private profiles: Map<number, Profile>;
  private courses: Map<number, Course>;
  private matches: Map<number, Match>;
  private swipes: Map<number, Swipe>;
  private messages: Map<number, Message>;
  private teeTimeMessages: Map<number, TeeTimeMessage>;
  private teeTimes: Map<number, TeeTime>;
  private posts: Map<number, Post>;
  private notifications: Map<number, Notification>;
  private comments: Map<number, Comment>;
  private likes: Map<number, Like>;
  private notificationPreferences: Map<number, NotificationPreferences>;
  private pushTokens: Map<number, PushToken>;

  currentUserId: number;
  currentProfileId: number;
  currentCourseId: number;
  currentMatchId: number;
  currentSwipeId: number;
  currentMessageId: number;
  currentTeeTimeMessageId: number;
  currentTeeTimeId: number;
  currentPostId: number;
  currentNotificationId: number;
  currentCommentId: number;
  currentLikeId: number;
  currentNotificationPreferencesId: number;
  currentPushTokenId: number;
  
  sessionStore: session.Store;

  constructor() {
    this.users = new Map();
    this.profiles = new Map();
    this.courses = new Map();
    this.matches = new Map();
    this.swipes = new Map();
    this.messages = new Map();
    this.teeTimeMessages = new Map();
    this.teeTimes = new Map();
    this.posts = new Map();
    this.notifications = new Map();
    this.comments = new Map();
    this.likes = new Map();
    this.notificationPreferences = new Map();
    this.pushTokens = new Map();

    this.currentUserId = 1;
    this.currentProfileId = 1;
    this.currentCourseId = 1;
    this.currentMatchId = 1;
    this.currentSwipeId = 1;
    this.currentMessageId = 1;
    this.currentTeeTimeMessageId = 1;
    this.currentTeeTimeId = 1;
    this.currentPostId = 1;
    this.currentNotificationId = 1;
    this.currentCommentId = 1;
    this.currentLikeId = 1;
    this.currentNotificationPreferencesId = 1;
    this.currentPushTokenId = 1;
    
    this.sessionStore = new MemoryStore({
      checkPeriod: 86400000, // 24 hours
    });
    
    if (!db) {
      // Only seed in-memory mode for local demo workflows.
      this.seedCourses();
      this.seedTestUsers();
      this.seedMockSwipes();
      this.seedMockMatchesAndMessages();
    }
  }

  private isPremiumActive(user: User): boolean {
    if (!user.isPremium) return false;
    if (!user.premiumExpiresAt) return true;
    return user.premiumExpiresAt.getTime() > Date.now();
  }

  private getStartOfToday(): Date {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }

  private normalizeStringArray(value: unknown): string[] | null {
    if (!Array.isArray(value)) return null;
    return value.filter((item): item is string => typeof item === "string");
  }

  private normalizeProfileMediaArray(value: unknown) {
    const media = normalizeProfileMedia(value);
    return media.length > 0 ? media : null;
  }

  private normalizeNumberArray(value: unknown): number[] | null {
    if (!Array.isArray(value)) return null;
    return value.filter((item): item is number => typeof item === "number");
  }

  private seedCourses() {
    const sampleCourses = [
      {
        name: "Pebble Beach Golf Links",
        location: "Pebble Beach, CA",
        description: "One of the most beautiful courses in the world along the Monterey Peninsula.",
        imageUrl: "https://images.unsplash.com/photo-1587174486073-ae5e5cff23aa",
        priceRange: "$$$$",
        rating: 5
      },
      {
        name: "Torrey Pines Golf Course",
        location: "La Jolla, CA",
        description: "A beautiful coastal municipal course that hosts the Farmers Insurance Open.",
        imageUrl: "https://images.unsplash.com/photo-1600166898405-da9535204843",
        priceRange: "$$$",
        rating: 4
      },
      {
        name: "Augusta National",
        location: "Augusta, GA",
        description: "Home of the Masters Tournament and one of the most prestigious golf clubs.",
        imageUrl: "https://images.unsplash.com/photo-1610148354090-c0c759100c6a",
        priceRange: "$$$$$",
        rating: 5
      },
      {
        name: "Pinehurst No. 2",
        location: "Pinehurst, NC",
        description: "A historic championship course that has hosted multiple U.S. Opens.",
        imageUrl: "https://images.unsplash.com/photo-1599460546755-ec4920c20cf9",
        priceRange: "$$$$",
        rating: 5
      }
    ];
    
    sampleCourses.forEach(course => {
      this.createCourse(course);
    });
  }

  private seedTestUsers() {
    const testUsers = [
      {
        username: "sarah_golf",
        password: "demo123",
        fullName: "Sarah Johnson",
        age: 28,
        profilePicture: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=400",
        profilePhotos: ["https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=400"],
        bio: "Weekend golfer who loves the outdoors. Looking for someone to share rounds with and maybe grab drinks after!",
        handicap: 15,
        skillLevel: "Intermediate",
        occupation: "Marketing Manager",
        gender: "female",
        address: "123 Oak St, San Francisco, CA",
        clubMembership: "Bay Area Golf Club"
      },
      {
        username: "mike_pro",
        password: "demo123",
        fullName: "Mike Chen",
        age: 32,
        profilePicture: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400",
        profilePhotos: ["https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400"],
        bio: "Former college golfer. Love the competition and improving my game. Always up for early morning rounds.",
        handicap: 5,
        skillLevel: "Advanced",
        occupation: "Software Engineer",
        gender: "male",
        address: "456 Pine Ave, San Jose, CA",
        clubMembership: "Silicon Valley Golf Club"
      },
      {
        username: "emma_beginner",
        password: "demo123",
        fullName: "Emma Davis",
        age: 25,
        profilePicture: "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=400",
        profilePhotos: ["https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=400"],
        bio: "New to golf but totally hooked! Looking for patient players to learn from and have fun with.",
        handicap: 28,
        skillLevel: "Beginner",
        occupation: "Teacher",
        gender: "female",
        address: "789 Maple Dr, Oakland, CA",
        clubMembership: null
      },
      {
        username: "james_casual",
        password: "demo123",
        fullName: "James Wilson",
        age: 35,
        profilePicture: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400",
        profilePhotos: ["https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400"],
        bio: "Golf is my meditation. Not about the score, just enjoying the game and good company.",
        handicap: 18,
        skillLevel: "Intermediate",
        occupation: "Architect",
        gender: "male",
        address: "321 Elm St, Berkeley, CA",
        clubMembership: "East Bay Golf Club"
      },
      {
        username: "lisa_competitive",
        password: "demo123",
        fullName: "Lisa Rodriguez",
        age: 29,
        profilePicture: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400",
        profilePhotos: ["https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400"],
        bio: "Competitive player who loves tournaments. If you can keep up, let's tee it up!",
        handicap: 8,
        skillLevel: "Advanced",
        occupation: "Financial Analyst",
        gender: "female",
        address: "654 Birch Ln, Palo Alto, CA",
        clubMembership: "Peninsula Golf Club"
      },
      {
        username: "david_weekend",
        password: "demo123",
        fullName: "David Park",
        age: 41,
        profilePicture: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=400",
        profilePhotos: ["https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=400"],
        bio: "Weekend warrior trying to break 90. Love a good 19th hole discussion!",
        handicap: 22,
        skillLevel: "Intermediate",
        occupation: "Business Consultant",
        gender: "male",
        address: "987 Cedar Rd, Sunnyvale, CA",
        clubMembership: null
      },
      {
        username: "rachel_pro",
        password: "demo123",
        fullName: "Rachel Kim",
        age: 27,
        profilePicture: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=400",
        profilePhotos: ["https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=400"],
        bio: "Teaching pro looking to play socially. Happy to give tips if you're interested!",
        handicap: 2,
        skillLevel: "Pro",
        occupation: "Golf Instructor",
        gender: "female",
        address: "147 Willow Way, Mountain View, CA",
        clubMembership: "Baylands Golf Links"
      },
      {
        username: "tom_senior",
        password: "demo123",
        fullName: "Tom Anderson",
        age: 52,
        profilePicture: "https://images.unsplash.com/photo-1557862921-37829c790f19?w=400",
        profilePhotos: ["https://images.unsplash.com/photo-1557862921-37829c790f19?w=400"],
        bio: "Retired and playing more golf than ever. Looking for regular playing partners for weekday rounds.",
        handicap: 12,
        skillLevel: "Intermediate",
        occupation: "Retired Executive",
        gender: "male",
        address: "258 Spruce St, Redwood City, CA",
        clubMembership: "Redwood Golf Club"
      },
      {
        username: "jessica_social",
        password: "demo123",
        fullName: "Jessica Martinez",
        age: 31,
        profilePicture: "https://images.unsplash.com/photo-1489424731084-a5d8b219a5bb?w=400",
        profilePhotos: ["https://images.unsplash.com/photo-1489424731084-a5d8b219a5bb?w=400"],
        bio: "More about the social aspect than the score. Let's make it a fun round!",
        handicap: 25,
        skillLevel: "Beginner",
        occupation: "Event Planner",
        gender: "female",
        address: "369 Ash Ave, San Mateo, CA",
        clubMembership: null
      },
      {
        username: "kevin_scratch",
        password: "demo123",
        fullName: "Kevin Thompson",
        age: 38,
        profilePicture: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=400",
        profilePhotos: ["https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=400"],
        bio: "Scratch golfer who still loves the game after 25 years. Always looking for a challenging match.",
        handicap: 0,
        skillLevel: "Pro",
        occupation: "Physical Therapist",
        gender: "male",
        address: "741 Poplar Pl, Fremont, CA",
        clubMembership: "Fremont Hills Golf Club"
      },
      {
        username: "amanda_fitness",
        password: "demo123",
        fullName: "Amanda Brooks",
        age: 26,
        profilePicture: "https://images.unsplash.com/photo-1487412720507-e7ab37603c6f?w=400",
        profilePhotos: ["https://images.unsplash.com/photo-1487412720507-e7ab37603c6f?w=400"],
        bio: "Fitness enthusiast who walks the course. Golf is my cardio and my passion!",
        handicap: 20,
        skillLevel: "Intermediate",
        occupation: "Personal Trainer",
        gender: "female",
        address: "852 Dogwood Dr, Santa Clara, CA",
        clubMembership: "Santa Clara Golf & Tennis Club"
      },
      {
        username: "ryan_tech",
        password: "demo123",
        fullName: "Ryan Foster",
        age: 30,
        profilePicture: "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=400",
        profilePhotos: ["https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?w=400"],
        bio: "Tech guy who loves golf tech. Always testing new clubs and gadgets on the course.",
        handicap: 16,
        skillLevel: "Intermediate",
        occupation: "Product Manager",
        gender: "male",
        address: "963 Hickory Ct, Cupertino, CA",
        clubMembership: "DeAnza Golf Course"
      }
    ];

    const mockDistances = [1, 3, 3, 7, 7, 7, 12, 12, 15, 18, 20, 25];
    const availabilityOptions = [
      ["Mon", "Tue", "Wed"],
      ["Thu", "Fri", "Sat", "Sun"],
      ["Sat", "Sun"],
      ["Mon", "Wed", "Fri"],
      ["Tue", "Thu", "Sat"],
      ["Wed", "Thu", "Fri", "Sat"],
      ["Mon", "Tue", "Wed", "Thu", "Fri"],
      ["Sat", "Sun"],
      ["Fri", "Sat", "Sun"],
      ["Mon", "Tue", "Thu"],
      ["Wed", "Sat", "Sun"],
      ["Tue", "Wed", "Thu", "Fri"]
    ];

    testUsers.forEach((userData, index) => {
      void this.createUser(userData).then((user) => {
        void this.createProfile({
          userId: user.id,
          preferredCourses:
            index % 3 === 0
              ? ["Pebble Beach Golf Links", "Torrey Pines Golf Course"]
              : index % 3 === 1
                ? ["Augusta National"]
                : ["Pinehurst No. 2"],
          availability: availabilityOptions[index],
          location: userData.address?.split(",")[1]?.trim() || "San Francisco",
          distancePreference: mockDistances[index],
        });
      });
    });
  }

  private seedMockSwipes() {
    // Create mutual right swipes that would result in matches
    const mutualSwipes = [
      // Sarah (1) and Mike (2) - mutual right swipes
      { swiperId: 1, swipeeId: 2, direction: "right" },
      { swiperId: 2, swipeeId: 1, direction: "right" },

      // Sarah (1) and James (5) - mutual right swipes
      { swiperId: 1, swipeeId: 5, direction: "right" },
      { swiperId: 5, swipeeId: 1, direction: "right" },

      // Mike (2) and Lisa (6) - mutual right swipes
      { swiperId: 2, swipeeId: 6, direction: "right" },
      { swiperId: 6, swipeeId: 2, direction: "right" },

      // Emma (3) and David (7) - mutual right swipes
      { swiperId: 3, swipeeId: 7, direction: "right" },
      { swiperId: 7, swipeeId: 3, direction: "right" },

      // James (5) and Rachel (8) - mutual right swipes
      { swiperId: 5, swipeeId: 8, direction: "right" },
      { swiperId: 8, swipeeId: 5, direction: "right" },

      // Lisa (6) and Kevin (11) - mutual right swipes
      { swiperId: 6, swipeeId: 11, direction: "right" },
      { swiperId: 11, swipeeId: 6, direction: "right" },

      // David (7) and Amanda (12) - mutual right swipes
      { swiperId: 7, swipeeId: 12, direction: "right" },
      { swiperId: 12, swipeeId: 7, direction: "right" },

      // Rachel (8) and Tom (9) - mutual right swipes
      { swiperId: 8, swipeeId: 9, direction: "right" },
      { swiperId: 9, swipeeId: 8, direction: "right" },

      // Add some left swipes to make it realistic
      { swiperId: 1, swipeeId: 3, direction: "left" },
      { swiperId: 1, swipeeId: 4, direction: "left" },
      { swiperId: 2, swipeeId: 3, direction: "left" },
      { swiperId: 2, swipeeId: 4, direction: "left" },
      { swiperId: 3, swipeeId: 4, direction: "left" },
      { swiperId: 3, swipeeId: 5, direction: "left" },
      { swiperId: 4, swipeeId: 1, direction: "left" },
      { swiperId: 4, swipeeId: 2, direction: "left" },
      { swiperId: 4, swipeeId: 3, direction: "left" },
      { swiperId: 5, swipeeId: 6, direction: "left" },
      { swiperId: 6, swipeeId: 7, direction: "left" },
      { swiperId: 7, swipeeId: 8, direction: "left" },
      { swiperId: 8, swipeeId: 10, direction: "left" },
      { swiperId: 9, swipeeId: 10, direction: "left" },
      { swiperId: 10, swipeeId: 11, direction: "left" },
      { swiperId: 11, swipeeId: 12, direction: "left" },
      { swiperId: 12, swipeeId: 1, direction: "left" }
    ];

    mutualSwipes.forEach(swipeData => {
      this.createSwipe(swipeData);
    });

    console.log(`Seeded ${mutualSwipes.length} swipes for demo`);
  }

  private seedMockMatchesAndMessages() {
    // Create some matches between test users
    const matchesToCreate = [
      // Sarah (user 1) matched with Mike (user 2)
      { user1Id: 1, user2Id: 2, status: "active" },
      // Sarah (user 1) matched with James (user 5)
      { user1Id: 1, user2Id: 5, status: "active" },
      // Mike (user 2) matched with Lisa (user 6)
      { user1Id: 2, user2Id: 6, status: "active" },
      // Emma (user 3) matched with David (user 7)
      { user1Id: 3, user2Id: 7, status: "active" },
      // James (user 5) matched with Rachel (user 8)
      { user1Id: 5, user2Id: 8, status: "active" },
      // Lisa (user 6) matched with Kevin (user 11)
      { user1Id: 6, user2Id: 11, status: "active" },
      // David (user 7) matched with Amanda (user 12)
      { user1Id: 7, user2Id: 12, status: "active" },
      // Rachel (user 8) matched with Tom (user 9)
      { user1Id: 8, user2Id: 9, status: "active" }
    ];

    const createdMatches = matchesToCreate.map(matchData => {
      return this.createMatch(matchData);
    });

    // Create mock messages for these matches
    const mockMessages = [
      // Messages for Sarah (1) and Mike (2) match
      { matchId: 1, senderId: 1, receiverId: 2, content: "Hey Mike! Loved your profile. I'm also a weekend golfer who enjoys being outdoors. Want to play a round sometime?" },
      { matchId: 1, senderId: 2, receiverId: 1, content: "Hi Sarah! Thanks for reaching out. I'd love to play a round with you. I'm usually free on weekends. What courses do you like?" },
      { matchId: 1, senderId: 1, receiverId: 2, content: "I love Pebble Beach and Torrey Pines. Those are my favorites! Are you up for a round this Saturday?" },
      { matchId: 1, senderId: 2, receiverId: 1, content: "Saturday works for me! Pebble Beach sounds amazing. I'll book a tee time for 10 AM. See you then! ⛳" },

      // Messages for Sarah (1) and James (5) match
      { matchId: 2, senderId: 1, receiverId: 5, content: "Hi James! I see you're also into golf and love the social aspect. I'm looking for regular playing partners. Interested?" },
      { matchId: 2, senderId: 5, receiverId: 1, content: "Absolutely Sarah! I love your approach to golf - it's all about the enjoyment and company. I'm free most evenings if you're interested in twilight rounds." },
      { matchId: 2, senderId: 1, receiverId: 5, content: "That sounds perfect! I'm usually done with work by 5 PM, so evening rounds work great for me. Let's plan for next week!" },

      // Messages for Mike (2) and Lisa (6) match
      { matchId: 3, senderId: 2, receiverId: 6, content: "Hey Lisa! I see you're a competitive player with a great handicap. I'm always looking to improve my game. Want to be practice partners?" },
      { matchId: 3, senderId: 6, receiverId: 2, content: "Hi Mike! I'd love that. I take my golf seriously too. What's your typical practice routine like? Maybe we can hit the range together." },
      { matchId: 3, senderId: 2, receiverId: 6, content: "I usually do short game practice during the week and play full rounds on weekends. I'm at the range at least 3 times a week. You?" },

      // Messages for Emma (3) and David (7) match
      { matchId: 4, senderId: 3, receiverId: 7, content: "Hi David! I'm pretty new to golf but really enjoying learning. I see you're also an intermediate player. Maybe you could show me some tips?" },
      { matchId: 4, senderId: 7, receiverId: 3, content: "Hi Emma! I'd be happy to help. Golf is all about having fun and learning at your own pace. What's your biggest challenge right now?" },
      { matchId: 4, senderId: 3, receiverId: 7, content: "My putting is terrible! I can drive decent but always 3-putt. Any advice?" },
      { matchId: 4, senderId: 7, receiverId: 3, content: "Let's work on your putting together! I can show you some drills that helped me. How about we meet at the practice green this weekend?" },

      // Messages for James (5) and Rachel (8) match
      { matchId: 5, senderId: 5, receiverId: 8, content: "Hi Rachel! I see you're a teaching pro - that's amazing! I'm always looking to improve my game. Any chance you'd be interested in playing a casual round?" },
      { matchId: 5, senderId: 8, receiverId: 5, content: "Hi James! I'd love to play a casual round. Teaching is my passion, but I also love just playing for fun. What's your skill level?" },
      { matchId: 5, senderId: 5, receiverId: 8, content: "I'm intermediate with a 18 handicap. I love the game but definitely have room for improvement. Looking forward to learning from you!" },

      // Messages for Lisa (6) and Kevin (11) match
      { matchId: 6, senderId: 6, receiverId: 11, content: "Hi Kevin! I see you're a scratch golfer - that's impressive! I'm pretty competitive too. Want to play a match?" },
      { matchId: 6, senderId: 11, receiverId: 6, content: "Hi Lisa! I'd love a competitive match. What's your handicap? I'm always looking for good competition to stay sharp." },
      { matchId: 6, senderId: 6, receiverId: 11, content: "I'm at 8 right now, but working hard to get lower. I love the challenge of playing against better players. Let's tee it up!" },

      // Messages for David (7) and Amanda (12) match
      { matchId: 7, senderId: 7, receiverId: 12, content: "Hi Amanda! I see you love golf as your cardio - that's a great way to look at it! I'm also about enjoying the walk and the game." },
      { matchId: 7, senderId: 12, receiverId: 7, content: "Hi David! Exactly - golf is my favorite way to stay active while having fun. Are you a walker or do you use a cart?" },
      { matchId: 7, senderId: 7, receiverId: 12, content: "I'm a walker all the way! Nothing beats being out in nature for 4+ hours. How about you?" },
      { matchId: 7, senderId: 12, receiverId: 7, content: "Same here! Walking rounds are the best. Let's plan a walking round soon - maybe 9 holes to start?" },

      // Messages for Rachel (8) and Tom (9) match
      { matchId: 8, senderId: 8, receiverId: 9, content: "Hi Tom! I see you're retired and playing lots of golf. As a teaching pro, I love seeing people enjoy retirement golf. Want to play together?" },
      { matchId: 8, senderId: 9, receiverId: 8, content: "Hi Rachel! I'd love that. Retirement has given me so much time for golf. I usually play weekday mornings if that works for you." },
      { matchId: 8, senderId: 8, receiverId: 9, content: "Weekday mornings are perfect! I can adjust my schedule. What's your favorite course around here?" },
      { matchId: 8, senderId: 9, receiverId: 8, content: "I love Augusta National, but for regular play I enjoy Pinehurst. Let's start with 9 holes and see how it goes!" }
    ];

    mockMessages.forEach(messageData => {
      this.createMessage(messageData);
    });

    console.log(`Seeded ${createdMatches.length} matches and ${mockMessages.length} messages for demo`);
  }

  // User methods
  async getUser(id: number): Promise<User | undefined> {
    if (db) {
      const [user] = await db.select().from(users).where(eq(users.id, id)).limit(1);
      return user;
    }
    return this.users.get(id);
  }

  async getUserByAuthUserId(authUserId: string): Promise<User | undefined> {
    if (db) {
      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.authUserId, authUserId as any))
        .limit(1);
      return user;
    }
    return Array.from(this.users.values()).find((user) => user.authUserId === authUserId);
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    if (db) {
      const [user] = await db
        .select()
        .from(users)
        .where(sql`lower(${users.email}) = lower(${email})`)
        .limit(1);
      return user;
    }
    return Array.from(this.users.values()).find((user) => user.email?.toLowerCase() === email.toLowerCase());
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    if (db) {
      const [user] = await db.select().from(users).where(eq(users.username, username)).limit(1);
      return user;
    }
    return Array.from(this.users.values()).find(
      (user) => user.username === username,
    );
  }

  async upsertUserFromAuth(auth: {
    authUserId: string;
    email: string;
    fullName?: string | null;
    phoneNumber?: string | null;
  }): Promise<User> {
    if (db) {
      const existingByAuthId = await this.getUserByAuthUserId(auth.authUserId);
      if (existingByAuthId) {
        const [updated] = await db
          .update(users)
          .set({
            email: auth.email || existingByAuthId.email,
            fullName: auth.fullName ?? existingByAuthId.fullName,
            phoneNumber: auth.phoneNumber ?? existingByAuthId.phoneNumber,
          })
          .where(eq(users.id, existingByAuthId.id))
          .returning();
        return updated;
      }

      const existingByEmail = await this.getUserByEmail(auth.email);
      if (existingByEmail) {
        const [updated] = await db
          .update(users)
          .set({
            authUserId: auth.authUserId as any,
            phoneNumber: auth.phoneNumber ?? existingByEmail.phoneNumber,
          })
          .where(eq(users.id, existingByEmail.id))
          .returning();
        return updated;
      }

      const usernameBase = auth.email.split("@")[0] || "user";
      const username = `${usernameBase}_${Math.random().toString(36).slice(2, 7)}`;
      return this.createUser({
        authUserId: auth.authUserId as any,
        email: auth.email,
        username,
        password: "supabase-managed",
        fullName: auth.fullName ?? usernameBase,
        phoneNumber: auth.phoneNumber ?? undefined,
      });
    }

    const existingByAuthId = await this.getUserByAuthUserId(auth.authUserId);
    if (existingByAuthId) {
      const updated: User = {
        ...existingByAuthId,
        email: auth.email || existingByAuthId.email,
        fullName: auth.fullName ?? existingByAuthId.fullName,
        phoneNumber: auth.phoneNumber ?? existingByAuthId.phoneNumber,
      };
      this.users.set(updated.id, updated);
      return updated;
    }

    const existingByEmail = await this.getUserByEmail(auth.email);
    if (existingByEmail) {
      const updated: User = {
        ...existingByEmail,
        authUserId: auth.authUserId,
        phoneNumber: auth.phoneNumber ?? existingByEmail.phoneNumber,
      };
      this.users.set(updated.id, updated);
      return updated;
    }

    const usernameBase = auth.email.split("@")[0] || "user";
    const username = `${usernameBase}_${Math.random().toString(36).slice(2, 7)}`;
    return this.createUser({
      authUserId: auth.authUserId,
      email: auth.email,
      username,
      password: "supabase-managed",
      fullName: auth.fullName ?? usernameBase,
      phoneNumber: auth.phoneNumber ?? undefined,
    });
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    if (db) {
      const [user] = await db
        .insert(users)
        .values({
          ...insertUser,
          authUserId: (insertUser.authUserId ?? null) as any,
          email: insertUser.email ?? null,
          age: insertUser.age ?? null,
          phoneNumber: insertUser.phoneNumber ?? null,
          phoneVerifiedAt: insertUser.phoneVerifiedAt ?? null,
          phoneVerificationRequired: true,
          profilePicture: insertUser.profilePicture ?? null,
          profilePhotos: this.normalizeStringArray(insertUser.profilePhotos),
          profileMedia: this.normalizeProfileMediaArray(insertUser.profileMedia),
          bio: insertUser.bio ?? null,
          handicap: insertUser.handicap ?? null,
          skillLevel: insertUser.skillLevel ?? null,
          occupation: insertUser.occupation ?? null,
          gender: insertUser.gender ?? null,
          location: insertUser.location ?? null,
          address: insertUser.address ?? null,
          timezone: insertUser.timezone ?? null,
          clubMembership: insertUser.clubMembership ?? null,
        })
        .returning();
      return user;
    }

    const id = this.currentUserId++;
    const createdAt = new Date();
    const user: User = { 
      ...insertUser, 
      id, 
      createdAt,
      authUserId: insertUser.authUserId ?? null,
      email: insertUser.email ?? null,
      age: insertUser.age ?? null,
      phoneNumber: insertUser.phoneNumber ?? null,
      phoneVerifiedAt: insertUser.phoneVerifiedAt ?? null,
      phoneVerificationRequired: true,
      profilePicture: insertUser.profilePicture ?? null,
      profilePhotos: this.normalizeStringArray(insertUser.profilePhotos),
      profileMedia: this.normalizeProfileMediaArray(insertUser.profileMedia),
      bio: insertUser.bio ?? null,
      handicap: insertUser.handicap ?? null,
      skillLevel: insertUser.skillLevel ?? null,
      occupation: insertUser.occupation ?? null,
      gender: insertUser.gender ?? null,
      location: insertUser.location ?? null,
      address: insertUser.address ?? null,
      timezone: insertUser.timezone ?? null,
      clubMembership: insertUser.clubMembership ?? null,
      isPremium: false,
      premiumPlan: null,
      premiumActivatedAt: null,
      premiumExpiresAt: null,
    };
    this.users.set(id, user);
    return user;
  }
  
  async updateUser(id: number, userData: Partial<User>): Promise<User | undefined> {
    if (db) {
      const [updated] = await db
        .update(users)
        .set(userData as any)
        .where(eq(users.id, id))
        .returning();
      return updated;
    }

    const user = await this.getUser(id);
    if (!user) return undefined;
    
    const updatedUser: User = { ...user, ...userData };
    this.users.set(id, updatedUser);
    return updatedUser;
  }

  async getPremiumStatus(userId: number): Promise<PremiumStatus | undefined> {
    const user = await this.getUser(userId);
    if (!user) return undefined;

    return {
      isPremium: this.isPremiumActive(user),
      premiumPlan: (user.premiumPlan as "monthly" | "annual" | null) ?? null,
      premiumActivatedAt: user.premiumActivatedAt ?? null,
      premiumExpiresAt: user.premiumExpiresAt ?? null,
    };
  }

  async activatePremium(userId: number, plan: "monthly" | "annual"): Promise<PremiumStatus | undefined> {
    const user = await this.getUser(userId);
    if (!user) return undefined;

    const premiumActivatedAt = new Date();
    const premiumExpiresAt = new Date(premiumActivatedAt);
    premiumExpiresAt.setDate(premiumExpiresAt.getDate() + (plan === "annual" ? 365 : 30));

    if (db) {
      await db
        .update(users)
        .set({
          isPremium: true,
          premiumPlan: plan,
          premiumActivatedAt,
          premiumExpiresAt,
        })
        .where(eq(users.id, userId));
    } else {
      const updatedUser: User = {
        ...user,
        isPremium: true,
        premiumPlan: plan,
        premiumActivatedAt,
        premiumExpiresAt,
      };
      this.users.set(userId, updatedUser);
    }
    return this.getPremiumStatus(userId);
  }
  
  // Profile methods
  async getProfile(userId: number): Promise<Profile | undefined> {
    if (db) {
      const [profile] = await db.select().from(profiles).where(eq(profiles.userId, userId)).limit(1);
      return profile;
    }
    return Array.from(this.profiles.values()).find(
      (profile) => profile.userId === userId,
    );
  }
  
  async createProfile(profile: InsertProfile): Promise<Profile> {
    if (db) {
      const [created] = await db
        .insert(profiles)
        .values({
          ...profile,
          preferredCourses: this.normalizeStringArray(profile.preferredCourses),
          availability: this.normalizeStringArray(profile.availability),
          location: profile.location ?? null,
          distancePreference: profile.distancePreference ?? null,
        })
        .returning();
      return created;
    }

    const id = this.currentProfileId++;
    const newProfile: Profile = { 
      ...profile, 
      id,
      preferredCourses: this.normalizeStringArray(profile.preferredCourses),
      availability: this.normalizeStringArray(profile.availability),
      location: profile.location ?? null,
      distancePreference: profile.distancePreference ?? null,
    };
    this.profiles.set(id, newProfile);
    return newProfile;
  }
  
  async updateProfile(userId: number, profileData: Partial<Profile>): Promise<Profile | undefined> {
    if (db) {
      const [updated] = await db
        .update(profiles)
        .set(profileData as any)
        .where(eq(profiles.userId, userId))
        .returning();
      return updated;
    }

    const profile = await this.getProfile(userId);
    if (!profile) return undefined;
    
    const updatedProfile: Profile = { ...profile, ...profileData };
    this.profiles.set(profile.id, updatedProfile);
    return updatedProfile;
  }
  
  // Course methods
  async getCourse(id: number): Promise<Course | undefined> {
    if (db) {
      const [course] = await db.select().from(courses).where(eq(courses.id, id)).limit(1);
      return course;
    }
    return this.courses.get(id);
  }
  
  async getCourses(): Promise<Course[]> {
    if (db) {
      return db.select().from(courses);
    }
    return Array.from(this.courses.values());
  }
  
  async createCourse(course: InsertCourse): Promise<Course> {
    if (db) {
      const [created] = await db
        .insert(courses)
        .values({
          name: course.name,
          location: course.location,
          description: course.description ?? null,
          imageUrl: course.imageUrl ?? null,
          priceRange: course.priceRange ?? null,
          rating: course.rating ?? null,
        })
        .returning();
      return created;
    }

    const id = this.currentCourseId++;
    const newCourse: Course = {
      id,
      name: course.name,
      location: course.location,
      description: course.description ?? null,
      imageUrl: course.imageUrl ?? null,
      priceRange: course.priceRange ?? null,
      rating: course.rating ?? null,
    };
    this.courses.set(id, newCourse);
    return newCourse;
  }
  
  // Match methods
  async getMatch(id: number): Promise<Match | undefined> {
    if (db) {
      const [match] = await db.select().from(matches).where(eq(matches.id, id)).limit(1);
      return match;
    }
    return this.matches.get(id);
  }
  
  async getMatches(userId: number): Promise<Match[]> {
    if (db) {
      return db
        .select()
        .from(matches)
        .where(or(eq(matches.user1Id, userId), eq(matches.user2Id, userId)))
        .orderBy(desc(matches.matchedAt));
    }
    return Array.from(this.matches.values()).filter(
      (match) => match.user1Id === userId || match.user2Id === userId
    );
  }
  
  async createMatch(match: InsertMatch): Promise<Match> {
    if (db) {
      const [created] = await db
        .insert(matches)
        .values({
          ...match,
          matchedAt: new Date(),
        })
        .returning();
      return created;
    }

    const id = this.currentMatchId++;
    const matchedAt = new Date();
    const newMatch: Match = { ...match, id, matchedAt };
    this.matches.set(id, newMatch);
    return newMatch;
  }
  
  // Swipe methods
  async createSwipe(swipe: InsertSwipe): Promise<Swipe> {
    if (db) {
      const [created] = await db
        .insert(swipes)
        .values({
          ...swipe,
          createdAt: new Date(),
        })
        .returning();
      return created;
    }

    const id = this.currentSwipeId++;
    const createdAt = new Date();
    const newSwipe: Swipe = { ...swipe, id, createdAt };
    this.swipes.set(id, newSwipe);
    return newSwipe;
  }
  
  async checkForMatch(user1Id: number, user2Id: number): Promise<boolean> {
    if (db) {
      const [existingSwipe] = await db
        .select({ id: swipes.id })
        .from(swipes)
        .where(
          and(
            eq(swipes.swiperId, user2Id),
            eq(swipes.swipeeId, user1Id),
            eq(swipes.direction, "right"),
          ),
        )
        .limit(1);
      return Boolean(existingSwipe);
    }

    // Check if user2 has already swiped right on user1
    const existingSwipe = Array.from(this.swipes.values()).find(
      (swipe) => swipe.swiperId === user2Id && swipe.swipeeId === user1Id && swipe.direction === "right"
    );
    
    return !!existingSwipe;
  }
  
  async getSwipedProfiles(userId: number): Promise<number[]> {
    if (db) {
      const rows = await db
        .select({ swipeeId: swipes.swipeeId })
        .from(swipes)
        .where(eq(swipes.swiperId, userId));
      return rows.map((row) => row.swipeeId);
    }

    // Get all profiles this user has swiped on (either left or right)
    const swipedProfiles = Array.from(this.swipes.values())
      .filter((swipe) => swipe.swiperId === userId)
      .map((swipe) => swipe.swipeeId);
    
    return swipedProfiles;
  }
  
  async getProfilesWhoLikedMe(userId: number): Promise<number[]> {
    if (db) {
      const activeMatches = await db
        .select({ user1Id: matches.user1Id, user2Id: matches.user2Id })
        .from(matches)
        .where(
          and(
            eq(matches.status, "active"),
            or(eq(matches.user1Id, userId), eq(matches.user2Id, userId)),
          ),
        );
      const matchedUserIds = new Set(
        activeMatches.map((match) => (match.user1Id === userId ? match.user2Id : match.user1Id)),
      );

      const rows = await db
        .select({ swiperId: swipes.swiperId })
        .from(swipes)
        .where(and(eq(swipes.swipeeId, userId), eq(swipes.direction, "right")));
      return rows
        .map((row) => row.swiperId)
        .filter((swiperId) => !matchedUserIds.has(swiperId));
    }

    // Get profiles who have swiped right on this user
    const matchedUserIds = new Set(
      Array.from(this.matches.values())
        .filter((match) => match.status === "active" && (match.user1Id === userId || match.user2Id === userId))
        .map((match) => (match.user1Id === userId ? match.user2Id : match.user1Id)),
    );

    const profilesWhoLikedMe = Array.from(this.swipes.values())
      .filter((swipe) => swipe.swipeeId === userId && swipe.direction === "right" && !matchedUserIds.has(swipe.swiperId))
      .map((swipe) => swipe.swiperId);
    
    return profilesWhoLikedMe;
  }

  async getSwipeAllowance(userId: number): Promise<SwipeAllowance> {
    const user = await this.getUser(userId);
    if (!user) {
      return {
        allowed: false,
        isPremium: false,
        remaining: 0,
        usedToday: 0,
        dailyLimit: FREE_DAILY_SWIPE_LIMIT,
      };
    }

    const isPremium = this.isPremiumActive(user);
    if (isPremium) {
      return {
        allowed: true,
        isPremium: true,
        remaining: null,
        usedToday: 0,
        dailyLimit: null,
      };
    }

    let usedToday = 0;
    if (db) {
      const startOfToday = this.getStartOfToday();
      const [result] = await db
        .select({ count: sql<number>`count(*)` })
        .from(swipes)
        .where(and(eq(swipes.swiperId, userId), gte(swipes.createdAt, startOfToday)));
      usedToday = Number(result?.count ?? 0);
    } else {
      const startOfToday = this.getStartOfToday().getTime();
      usedToday = Array.from(this.swipes.values()).filter(
        (swipe) => swipe.swiperId === userId && (swipe.createdAt?.getTime() ?? 0) >= startOfToday,
      ).length;
    }

    const remaining = Math.max(0, FREE_DAILY_SWIPE_LIMIT - usedToday);
    return {
      allowed: remaining > 0,
      isPremium: false,
      remaining,
      usedToday,
      dailyLimit: FREE_DAILY_SWIPE_LIMIT,
    };
  }
  
  async getProfilesForSwiping(userId: number): Promise<User[]> {
    const currentUser = await this.getUser(userId);
    const currentUserAge = currentUser?.age;
    const currentUserLocation = currentUser?.location ?? currentUser?.address ?? null;

    // Get already swiped profiles to exclude
    const swipedProfileIds = await this.getSwipedProfiles(userId);
    
    // Also exclude the current user
    swipedProfileIds.push(userId);
    
    const candidateUsers = db
      ? await db.select().from(users).where(ne(users.id, userId))
      : Array.from(this.users.values());

    // Return all users not in the swiped list
    const filteredProfiles = candidateUsers
      .filter((user) => !swipedProfileIds.includes(user.id))
      .filter((user) => {
        // If current user's age is missing, keep legacy behavior.
        if (currentUserAge == null) return true;
        // If candidate age is missing, exclude them from age-gated results.
        if (user.age == null) return false;

        const currentUserIsAdult = currentUserAge >= 18;
        const candidateIsAdult = user.age >= 18;

        // Adults see adults; minors see minors.
        return currentUserIsAdult === candidateIsAdult;
      });

    const nearProfiles: User[] = [];
    const midProfiles: User[] = [];
    const farProfiles: User[] = [];

    for (const user of filteredProfiles) {
      const bucket = this.proximityBucket(
        currentUserLocation,
        user.location ?? user.address ?? null,
      );
      if (bucket === "near") nearProfiles.push(user);
      else if (bucket === "mid") midProfiles.push(user);
      else farProfiles.push(user);
    }

    // Progressive expansion:
    // 1) near radius first, 2) same-region expansion, 3) global fallback.
    const targetPoolSize = 12;
    if (nearProfiles.length >= targetPoolSize) {
      return nearProfiles;
    }

    const nearPlusMid = [...nearProfiles, ...midProfiles];
    if (nearPlusMid.length >= targetPoolSize) {
      return nearPlusMid;
    }

    return [...nearPlusMid, ...farProfiles];
  }
  
  // Message methods
  async getMessages(matchId: number): Promise<Message[]> {
    if (db) {
      return db
        .select()
        .from(messages)
        .where(eq(messages.matchId, matchId))
        .orderBy(asc(messages.sentAt));
    }

    return Array.from(this.messages.values())
      .filter((message) => message.matchId === matchId)
      .sort((a, b) => (a.sentAt?.getTime() ?? 0) - (b.sentAt?.getTime() ?? 0));
  }
  
  async createMessage(message: InsertMessage): Promise<Message> {
    if (db) {
      const [created] = await db
        .insert(messages)
        .values({
          ...message,
          sentAt: new Date(),
          isRead: false,
        })
        .returning();
      return created;
    }

    const id = this.currentMessageId++;
    const sentAt = new Date();
    const newMessage: Message = { ...message, id, sentAt, isRead: false };
    this.messages.set(id, newMessage);
    return newMessage;
  }

  // Tee time message methods
  async getTeeTimeMessages(teeTimeId: number): Promise<TeeTimeMessage[]> {
    if (db) {
      return db
        .select()
        .from(teeTimeMessages)
        .where(eq(teeTimeMessages.teeTimeId, teeTimeId))
        .orderBy(asc(teeTimeMessages.sentAt));
    }

    return Array.from(this.teeTimeMessages.values())
      .filter((message) => message.teeTimeId === teeTimeId)
      .sort((a, b) => (a.sentAt?.getTime() ?? 0) - (b.sentAt?.getTime() ?? 0));
  }

  async createTeeTimeMessage(message: InsertTeeTimeMessage): Promise<TeeTimeMessage> {
    if (db) {
      const [created] = await db
        .insert(teeTimeMessages)
        .values({
          ...message,
          sentAt: new Date(),
          isRead: false,
        })
        .returning();
      return created;
    }

    const id = this.currentTeeTimeMessageId++;
    const sentAt = new Date();
    const newMessage: TeeTimeMessage = { ...message, id, sentAt, isRead: false };
    this.teeTimeMessages.set(id, newMessage);
    return newMessage;
  }

  // Tee time methods
  async getTeeTime(id: number): Promise<TeeTime | undefined> {
    if (db) {
      const [teeTime] = await db.select().from(teeTimes).where(eq(teeTimes.id, id)).limit(1);
      if (!teeTime) return undefined;
      return {
        ...teeTime,
        participants: this.normalizeParticipants(teeTime.participants),
        invitedParticipants: this.normalizeInvitedParticipants(teeTime.invitedParticipants),
      };
    }
    return this.teeTimes.get(id);
  }

  private normalizeInvitedParticipants(
    invitedParticipants?: InvitedParticipant[] | null
  ): InvitedParticipant[] {
    return (invitedParticipants ?? []).map((invited) => ({
      ...invited,
      status: invited.status ?? "pending",
    }));
  }

  private normalizeParticipants(participants?: unknown): number[] | null {
    return this.normalizeNumberArray(participants);
  }

  private normalizeLocationParts(value?: string | null): { city: string; region: string } {
    if (!value) return { city: "", region: "" };
    const parts = value
      .split(",")
      .map((part) => part.trim().toLowerCase())
      .filter(Boolean);
    return {
      city: parts[0] ?? "",
      region: parts[1] ?? "",
    };
  }

  private proximityBucket(
    currentLocation?: string | null,
    candidateLocation?: string | null,
  ): "near" | "mid" | "far" {
    const current = this.normalizeLocationParts(currentLocation);
    const candidate = this.normalizeLocationParts(candidateLocation);

    if (!current.city || !candidate.city) return "far";
    if (current.city === candidate.city) return "near";
    if (current.region && candidate.region && current.region === candidate.region) return "mid";
    return "far";
  }
  
  async getTeeTimes(userId: number): Promise<TeeTime[]> {
    if (db) {
      const allTeeTimes = await db.select().from(teeTimes);
      return allTeeTimes
        .filter(
          (teeTime) =>
            teeTime.createdBy === userId ||
            (this.normalizeParticipants(teeTime.participants)?.includes(userId) ?? false),
        )
        .map((teeTime) => ({
          ...teeTime,
          participants: this.normalizeParticipants(teeTime.participants),
          invitedParticipants: this.normalizeInvitedParticipants(teeTime.invitedParticipants),
        }))
        .sort((a, b) => a.date.getTime() - b.date.getTime());
    }

    return Array.from(this.teeTimes.values())
      .filter((teeTime) => 
        teeTime.createdBy === userId || 
        (teeTime.participants && teeTime.participants.includes(userId))
      )
      .map((teeTime) => ({
        ...teeTime,
        participants: this.normalizeParticipants(teeTime.participants),
        invitedParticipants: this.normalizeInvitedParticipants(teeTime.invitedParticipants),
      }))
      .sort((a, b) => a.date.getTime() - b.date.getTime());
  }

  async getPendingInvitations(userId: number): Promise<TeeTime[]> {
    if (db) {
      const inviteeId = String(userId);
      const allTeeTimes = await db.select().from(teeTimes);
      return allTeeTimes
        .filter((teeTime) => {
          const invitedParticipants = this.normalizeInvitedParticipants(teeTime.invitedParticipants);
          return invitedParticipants.some(
            (invited) => invited.id === inviteeId && invited.status === "pending"
          );
        })
        .map((teeTime) => ({
          ...teeTime,
          participants: this.normalizeParticipants(teeTime.participants),
          invitedParticipants: this.normalizeInvitedParticipants(teeTime.invitedParticipants),
        }))
        .sort((a, b) => a.date.getTime() - b.date.getTime());
    }

    const inviteeId = String(userId);
    return Array.from(this.teeTimes.values())
      .filter((teeTime) => {
        const invitedParticipants = this.normalizeInvitedParticipants(teeTime.invitedParticipants);
        return invitedParticipants.some(
          (invited) => invited.id === inviteeId && invited.status === "pending"
        );
      })
      .map((teeTime) => ({
        ...teeTime,
        participants: this.normalizeParticipants(teeTime.participants),
        invitedParticipants: this.normalizeInvitedParticipants(teeTime.invitedParticipants),
      }))
      .sort((a, b) => a.date.getTime() - b.date.getTime());
  }

  async respondToTeeTimeInvitation(
    teeTimeId: number,
    inviteeId: string,
    action: "accepted" | "declined"
  ): Promise<TeeTime | undefined> {
    const teeTime = await this.getTeeTime(teeTimeId);
    if (!teeTime) return undefined;

    const normalizedInviteeId = String(inviteeId);
    const invitedParticipants = this.normalizeInvitedParticipants(teeTime.invitedParticipants);
    const invitedIndex = invitedParticipants.findIndex(
      (invited) => invited.id === normalizedInviteeId
    );

    if (invitedIndex === -1) return undefined;

    const currentStatus = invitedParticipants[invitedIndex].status ?? "pending";
    if (currentStatus !== "pending") {
      return {
        ...teeTime,
        invitedParticipants,
      };
    }

    invitedParticipants[invitedIndex] = {
      ...invitedParticipants[invitedIndex],
      status: action,
    };

    const participants = new Set<number>(teeTime.participants ?? []);
    if (action === "accepted") {
      const parsedId = parseInt(normalizedInviteeId, 10);
      if (!Number.isNaN(parsedId)) {
        participants.add(parsedId);
      }
    }

    const updatedTeeTime: TeeTime = {
      ...teeTime,
      participants: Array.from(participants),
      invitedParticipants,
    };

    if (db) {
      const [updated] = await db
        .update(teeTimes)
        .set({
          participants: this.normalizeParticipants(updatedTeeTime.participants),
          invitedParticipants: this.normalizeInvitedParticipants(updatedTeeTime.invitedParticipants),
        })
        .where(eq(teeTimes.id, teeTimeId))
        .returning();
      if (!updated) return undefined;
      return {
        ...updated,
        participants: this.normalizeParticipants(updated.participants),
        invitedParticipants: this.normalizeInvitedParticipants(updated.invitedParticipants),
      };
    }

    this.teeTimes.set(teeTimeId, updatedTeeTime);
    return updatedTeeTime;
  }
  
  async createTeeTime(teeTime: InsertTeeTime): Promise<TeeTime> {
    if (db) {
      const [created] = await db
        .insert(teeTimes)
        .values({
          ...teeTime,
          participants: this.normalizeParticipants(teeTime.participants),
          invitedParticipants: this.normalizeInvitedParticipants(teeTime.invitedParticipants),
        })
        .returning();
      return {
        ...created,
        participants: this.normalizeParticipants(created.participants),
        invitedParticipants: this.normalizeInvitedParticipants(created.invitedParticipants),
      };
    }

    const id = this.currentTeeTimeId++;
    const newTeeTime: TeeTime = {
      ...teeTime,
      id,
      participants: this.normalizeParticipants(teeTime.participants),
      invitedParticipants: this.normalizeInvitedParticipants(teeTime.invitedParticipants),
    };
    this.teeTimes.set(id, newTeeTime);
    return newTeeTime;
  }
  
  // Post methods
  async getPost(id: number): Promise<Post | undefined> {
    if (db) {
      const [post] = await db.select().from(posts).where(eq(posts.id, id)).limit(1);
      return post;
    }
    return this.posts.get(id);
  }
  
  async getPosts(): Promise<Post[]> {
    if (db) {
      return db.select().from(posts).orderBy(desc(posts.createdAt));
    }
    return Array.from(this.posts.values())
      .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
  }
  
  async getUserPosts(userId: number): Promise<Post[]> {
    if (db) {
      return db
        .select()
        .from(posts)
        .where(eq(posts.userId, userId))
        .orderBy(desc(posts.createdAt));
    }
    return Array.from(this.posts.values())
      .filter((post) => post.userId === userId)
      .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
  }
  
  async createPost(post: InsertPost): Promise<Post> {
    if (db) {
      const [created] = await db
        .insert(posts)
        .values({
          content: post.content,
          userId: post.userId,
          imageUrl: post.imageUrl ?? null,
          courseId: post.courseId ?? null,
          score: post.score ?? null,
          playedDate: post.playedDate ?? null,
          taggedUserIds: this.normalizeNumberArray(post.taggedUserIds),
          imageUrls: this.normalizeStringArray(post.imageUrls),
          createdAt: new Date(),
        })
        .returning();
      return created;
    }

    const id = this.currentPostId++;
    const createdAt = new Date();
    const newPost: Post = { 
      content: post.content,
      userId: post.userId,
      id, 
      createdAt,
      imageUrl: post.imageUrl ?? null,
      courseId: post.courseId ?? null,
      score: post.score ?? null,
      playedDate: post.playedDate ?? null,
      taggedUserIds: this.normalizeNumberArray(post.taggedUserIds),
      imageUrls: this.normalizeStringArray(post.imageUrls),
    };
    this.posts.set(id, newPost);
    return newPost;
  }
  
  async updatePost(id: number, postUpdate: Partial<Post>): Promise<Post | undefined> {
    if (db) {
      const [updated] = await db
        .update(posts)
        .set({
          ...postUpdate,
          id: undefined,
          userId: undefined,
          createdAt: undefined,
        })
        .where(eq(posts.id, id))
        .returning();
      return updated;
    }

    const existingPost = this.posts.get(id);
    if (!existingPost) return undefined;
    
    const updatedPost: Post = {
      ...existingPost,
      ...postUpdate,
      id, // Ensure id doesn't change
      createdAt: existingPost.createdAt, // Preserve creation date
    };
    this.posts.set(id, updatedPost);
    return updatedPost;
  }
  
  async deletePost(id: number): Promise<boolean> {
    if (db) {
      const deletedComments = await db.delete(comments).where(eq(comments.postId, id)).returning({ id: comments.id });
      const deletedLikes = await db.delete(likes).where(eq(likes.postId, id)).returning({ id: likes.id });
      const deletedPosts = await db.delete(posts).where(eq(posts.id, id)).returning({ id: posts.id });
      return deletedPosts.length > 0 || deletedComments.length > 0 || deletedLikes.length > 0;
    }

    const existed = this.posts.has(id);
    this.posts.delete(id);
    // Also delete associated comments and likes
    for (const [commentId, comment] of this.comments) {
      if (comment.postId === id) {
        this.comments.delete(commentId);
      }
    }
    for (const [likeId, like] of this.likes) {
      if (like.postId === id) {
        this.likes.delete(likeId);
      }
    }
    return existed;
  }
  
  // Notification methods
  async getNotifications(userId: number): Promise<Notification[]> {
    if (db) {
      return db
        .select()
        .from(notifications)
        .where(eq(notifications.userId, userId))
        .orderBy(desc(notifications.createdAt));
    }

    return Array.from(this.notifications.values())
      .filter((notification) => notification.userId === userId)
      .sort((a, b) => (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0));
  }
  
  async createNotification(notification: InsertNotification): Promise<Notification> {
    if (db) {
      const [created] = await db
        .insert(notifications)
        .values({
          ...notification,
          createdAt: new Date(),
          isRead: false,
          postId: notification.postId ?? null,
          fromUserId: notification.fromUserId ?? null,
        })
        .returning();
      return created;
    }

    const id = this.currentNotificationId++;
    const createdAt = new Date();
    const newNotification: Notification = { 
      ...notification, 
      id, 
      createdAt,
      isRead: false,
      postId: notification.postId ?? null,
      fromUserId: notification.fromUserId ?? null,
    };
    this.notifications.set(id, newNotification);
    return newNotification;
  }
  
  async markNotificationRead(id: number): Promise<Notification | undefined> {
    if (db) {
      const [updated] = await db
        .update(notifications)
        .set({ isRead: true })
        .where(eq(notifications.id, id))
        .returning();
      return updated;
    }

    const notification = this.notifications.get(id);
    if (!notification) return undefined;
    
    const updatedNotification: Notification = { ...notification, isRead: true };
    this.notifications.set(id, updatedNotification);
    return updatedNotification;
  }
  
  // Friends (matches) methods - returns users who have matched with the given user
  async getFriends(userId: number): Promise<User[]> {
    if (db) {
      const userMatches = await db
        .select({ user1Id: matches.user1Id, user2Id: matches.user2Id })
        .from(matches)
        .where(
          and(
            eq(matches.status, "active"),
            or(eq(matches.user1Id, userId), eq(matches.user2Id, userId)),
          ),
        );
      const friendIds = userMatches.map((match) => (match.user1Id === userId ? match.user2Id : match.user1Id));
      if (friendIds.length === 0) return [];
      return db.select().from(users).where(inArray(users.id, friendIds));
    }

    const userMatches = await this.getMatches(userId);
    const friendIds = userMatches
      .filter(match => match.status === "active")
      .map(match => match.user1Id === userId ? match.user2Id : match.user1Id);
    
    const friends: User[] = [];
    for (const friendId of friendIds) {
      const user = await this.getUser(friendId);
      if (user) {
        friends.push(user);
      }
    }
    return friends;
  }
  
  // Comment methods
  async getComments(postId: number): Promise<Comment[]> {
    if (db) {
      return db
        .select()
        .from(comments)
        .where(eq(comments.postId, postId))
        .orderBy(asc(comments.createdAt));
    }

    return Array.from(this.comments.values())
      .filter((comment) => comment.postId === postId)
      .sort((a, b) => (a.createdAt?.getTime() ?? 0) - (b.createdAt?.getTime() ?? 0));
  }
  
  async createComment(comment: InsertComment): Promise<Comment> {
    if (db) {
      const [created] = await db
        .insert(comments)
        .values({
          ...comment,
          createdAt: new Date(),
        })
        .returning();
      return created;
    }

    const id = this.currentCommentId++;
    const createdAt = new Date();
    const newComment: Comment = { ...comment, id, createdAt };
    this.comments.set(id, newComment);
    return newComment;
  }
  
  async getCommentCount(postId: number): Promise<number> {
    if (db) {
      const [result] = await db
        .select({ count: sql<number>`count(*)` })
        .from(comments)
        .where(eq(comments.postId, postId));
      return Number(result?.count ?? 0);
    }

    return Array.from(this.comments.values())
      .filter((comment) => comment.postId === postId).length;
  }
  
  // Like methods
  async getLikes(postId: number): Promise<Like[]> {
    if (db) {
      return db.select().from(likes).where(eq(likes.postId, postId));
    }

    return Array.from(this.likes.values())
      .filter((like) => like.postId === postId);
  }
  
  async createLike(like: InsertLike): Promise<Like> {
    if (db) {
      const [existing] = await db
        .select()
        .from(likes)
        .where(and(eq(likes.postId, like.postId), eq(likes.userId, like.userId)))
        .limit(1);
      if (existing) return existing;

      const [created] = await db
        .insert(likes)
        .values({
          ...like,
          createdAt: new Date(),
        })
        .returning();
      return created;
    }

    // Check if already liked
    const existing = Array.from(this.likes.values())
      .find((l) => l.postId === like.postId && l.userId === like.userId);
    if (existing) {
      return existing;
    }
    
    const id = this.currentLikeId++;
    const createdAt = new Date();
    const newLike: Like = { ...like, id, createdAt };
    this.likes.set(id, newLike);
    return newLike;
  }
  
  async deleteLike(postId: number, userId: number): Promise<boolean> {
    if (db) {
      const deleted = await db
        .delete(likes)
        .where(and(eq(likes.postId, postId), eq(likes.userId, userId)))
        .returning({ id: likes.id });
      return deleted.length > 0;
    }

    const like = Array.from(this.likes.values())
      .find((l) => l.postId === postId && l.userId === userId);
    if (like) {
      this.likes.delete(like.id);
      return true;
    }
    return false;
  }
  
  async getLikeCount(postId: number): Promise<number> {
    if (db) {
      const [result] = await db
        .select({ count: sql<number>`count(*)` })
        .from(likes)
        .where(eq(likes.postId, postId));
      return Number(result?.count ?? 0);
    }

    return Array.from(this.likes.values())
      .filter((like) => like.postId === postId).length;
  }
  
  async hasUserLiked(postId: number, userId: number): Promise<boolean> {
    if (db) {
      const [existing] = await db
        .select({ id: likes.id })
        .from(likes)
        .where(and(eq(likes.postId, postId), eq(likes.userId, userId)))
        .limit(1);
      return Boolean(existing);
    }

    return Array.from(this.likes.values())
      .some((like) => like.postId === postId && like.userId === userId);
  }
  
  // Notification preferences methods
  async getNotificationPreferences(userId: number): Promise<NotificationPreferences | undefined> {
    if (db) {
      const [prefs] = await db
        .select()
        .from(notificationPreferences)
        .where(eq(notificationPreferences.userId, userId))
        .limit(1);
      return prefs;
    }

    return Array.from(this.notificationPreferences.values())
      .find((prefs) => prefs.userId === userId);
  }
  
  async upsertNotificationPreferences(userId: number, prefs: Partial<InsertNotificationPreferences>): Promise<NotificationPreferences> {
    if (db) {
      const [existing] = await db
        .select()
        .from(notificationPreferences)
        .where(eq(notificationPreferences.userId, userId))
        .limit(1);

      if (existing) {
        const [updated] = await db
          .update(notificationPreferences)
          .set({
            ...prefs,
            userId: undefined,
            updatedAt: new Date(),
          })
          .where(eq(notificationPreferences.userId, userId))
          .returning();
        return updated;
      }

      const [created] = await db
        .insert(notificationPreferences)
        .values({
          userId,
          newMatches: prefs.newMatches ?? true,
          newMessages: prefs.newMessages ?? true,
          teeTimeInvitations: prefs.teeTimeInvitations ?? true,
          profileInteractions: prefs.profileInteractions ?? true,
          appNotifications: prefs.appNotifications ?? false,
          updatedAt: new Date(),
        })
        .returning();
      return created;
    }

    const existing = await this.getNotificationPreferences(userId);
    
    if (existing) {
      // Update existing preferences
      const updated: NotificationPreferences = {
        ...existing,
        ...prefs,
        userId, // Ensure userId stays the same
        updatedAt: new Date(),
      };
      this.notificationPreferences.set(existing.id, updated);
      return updated;
    }
    
    // Create new preferences
    const id = this.currentNotificationPreferencesId++;
    const newPrefs: NotificationPreferences = {
      id,
      userId,
      newMatches: prefs.newMatches ?? true,
      newMessages: prefs.newMessages ?? true,
      teeTimeInvitations: prefs.teeTimeInvitations ?? true,
      profileInteractions: prefs.profileInteractions ?? true,
      appNotifications: prefs.appNotifications ?? false,
      updatedAt: new Date(),
    };
    this.notificationPreferences.set(id, newPrefs);
    return newPrefs;
  }
  
  // Push token methods
  async getPushTokens(userId: number): Promise<PushToken[]> {
    if (db) {
      return db
        .select()
        .from(pushTokens)
        .where(and(eq(pushTokens.userId, userId), eq(pushTokens.isActive, true)))
        .orderBy(desc(pushTokens.lastUsedAt));
    }

    return Array.from(this.pushTokens.values())
      .filter((token) => token.userId === userId && token.isActive);
  }
  
  async createPushToken(tokenData: InsertPushToken): Promise<PushToken> {
    if (db) {
      const [existing] = await db
        .select()
        .from(pushTokens)
        .where(eq(pushTokens.token, tokenData.token))
        .limit(1);

      if (existing) {
        const [updated] = await db
          .update(pushTokens)
          .set({
            userId: tokenData.userId,
            platform: tokenData.platform,
            deviceInfo: tokenData.deviceInfo ?? null,
            isActive: true,
            lastUsedAt: new Date(),
          })
          .where(eq(pushTokens.id, existing.id))
          .returning();
        return updated;
      }

      const [created] = await db
        .insert(pushTokens)
        .values({
          userId: tokenData.userId,
          token: tokenData.token,
          platform: tokenData.platform,
          deviceInfo: tokenData.deviceInfo ?? null,
          isActive: true,
          createdAt: new Date(),
          lastUsedAt: new Date(),
        })
        .returning();
      return created;
    }

    // Check if token already exists
    const existing = Array.from(this.pushTokens.values())
      .find((t) => t.token === tokenData.token);
    
    if (existing) {
      // Update existing token with new user and mark as active
      const updated: PushToken = {
        ...existing,
        userId: tokenData.userId,
        isActive: true,
        lastUsedAt: new Date(),
      };
      this.pushTokens.set(existing.id, updated);
      return updated;
    }
    
    // Create new token
    const id = this.currentPushTokenId++;
    const newToken: PushToken = {
      id,
      userId: tokenData.userId,
      token: tokenData.token,
      platform: tokenData.platform,
      deviceInfo: tokenData.deviceInfo ?? null,
      isActive: true,
      createdAt: new Date(),
      lastUsedAt: new Date(),
    };
    this.pushTokens.set(id, newToken);
    return newToken;
  }
  
  async deletePushToken(token: string): Promise<boolean> {
    if (db) {
      const deleted = await db
        .delete(pushTokens)
        .where(eq(pushTokens.token, token))
        .returning({ id: pushTokens.id });
      return deleted.length > 0;
    }

    const existing = Array.from(this.pushTokens.values())
      .find((t) => t.token === token);
    
    if (existing) {
      this.pushTokens.delete(existing.id);
      return true;
    }
    return false;
  }
  
  async deactivatePushToken(token: string): Promise<boolean> {
    if (db) {
      const updated = await db
        .update(pushTokens)
        .set({ isActive: false })
        .where(eq(pushTokens.token, token))
        .returning({ id: pushTokens.id });
      return updated.length > 0;
    }

    const existing = Array.from(this.pushTokens.values())
      .find((t) => t.token === token);
    
    if (existing) {
      const updated: PushToken = { ...existing, isActive: false };
      this.pushTokens.set(existing.id, updated);
      return true;
    }
    return false;
  }
}

export const storage = new MemStorage();
