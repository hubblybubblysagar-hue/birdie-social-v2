import {
  users, type User, type InsertUser,
  profiles, type Profile, type InsertProfile,
  courses, type Course, type InsertCourse,
  matches, type Match, type InsertMatch,
  swipes, type Swipe, type InsertSwipe,
  messages, type Message, type InsertMessage,
  teeTimeMessages, type TeeTimeMessage, type InsertTeeTimeMessage,
  teeTimes, type TeeTime, type InsertTeeTime,
  posts, type Post, type InsertPost,
  notifications, type Notification, type InsertNotification,
  comments, type Comment, type InsertComment,
  likes, type Like, type InsertLike,
  notificationPreferences, type NotificationPreferences, type InsertNotificationPreferences,
  pushTokens, type PushToken, type InsertPushToken
} from "@shared/schema";
import session from "express-session";
import createMemoryStore from "memorystore";

const MemoryStore = createMemoryStore(session);

export interface IStorage {
  // User methods
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: number, user: Partial<User>): Promise<User | undefined>;
  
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
  getProfilesForSwiping(userId: number): Promise<User[]>;
  
  // Message methods
  getMessages(matchId: number): Promise<Message[]>;
  createMessage(message: InsertMessage): Promise<Message>;
  
  // Tee time methods
  getTeeTime(id: number): Promise<TeeTime | undefined>;
  getTeeTimes(userId: number): Promise<TeeTime[]>;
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
  sessionStore: session.SessionStore;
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
  
  sessionStore: session.SessionStore;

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
    
    // Seed some courses
    this.seedCourses();
    // Seed test users for swipe demo
    this.seedTestUsers();
    // Seed mock swipes to create matches
    this.seedMockSwipes();
    // Seed mock matches and messages for demo
    this.seedMockMatchesAndMessages();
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
      const user = this.createUser(userData);
      // Create corresponding profile with availability
      this.createProfile({
        userId: user.id,
        preferredCourses: index % 3 === 0 ? ["Pebble Beach Golf Links", "Torrey Pines Golf Course"] : index % 3 === 1 ? ["Augusta National"] : ["Pinehurst No. 2"],
        availability: availabilityOptions[index],
        location: userData.address?.split(',')[1]?.trim() || "San Francisco",
        distancePreference: mockDistances[index]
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
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.username === username,
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = this.currentUserId++;
    const createdAt = new Date();
    const user: User = { 
      ...insertUser, 
      id, 
      createdAt,
      age: insertUser.age ?? null,
      profilePicture: insertUser.profilePicture ?? null,
      profilePhotos: insertUser.profilePhotos ?? null,
      bio: insertUser.bio ?? null,
      handicap: insertUser.handicap ?? null,
      skillLevel: insertUser.skillLevel ?? null,
      occupation: insertUser.occupation ?? null,
      gender: insertUser.gender ?? null,
      address: insertUser.address ?? null,
      clubMembership: insertUser.clubMembership ?? null,
    };
    this.users.set(id, user);
    return user;
  }
  
  async updateUser(id: number, userData: Partial<User>): Promise<User | undefined> {
    const user = await this.getUser(id);
    if (!user) return undefined;
    
    const updatedUser: User = { ...user, ...userData };
    this.users.set(id, updatedUser);
    return updatedUser;
  }
  
  // Profile methods
  async getProfile(userId: number): Promise<Profile | undefined> {
    return Array.from(this.profiles.values()).find(
      (profile) => profile.userId === userId,
    );
  }
  
  async createProfile(profile: InsertProfile): Promise<Profile> {
    const id = this.currentProfileId++;
    const newProfile: Profile = { 
      ...profile, 
      id,
      preferredCourses: profile.preferredCourses ?? null,
      availability: profile.availability ?? null,
      location: profile.location ?? null,
      distancePreference: profile.distancePreference ?? null,
    };
    this.profiles.set(id, newProfile);
    return newProfile;
  }
  
  async updateProfile(userId: number, profileData: Partial<Profile>): Promise<Profile | undefined> {
    const profile = await this.getProfile(userId);
    if (!profile) return undefined;
    
    const updatedProfile: Profile = { ...profile, ...profileData };
    this.profiles.set(profile.id, updatedProfile);
    return updatedProfile;
  }
  
  // Course methods
  async getCourse(id: number): Promise<Course | undefined> {
    return this.courses.get(id);
  }
  
  async getCourses(): Promise<Course[]> {
    return Array.from(this.courses.values());
  }
  
  async createCourse(course: InsertCourse): Promise<Course> {
    const id = this.currentCourseId++;
    const newCourse: Course = { ...course, id };
    this.courses.set(id, newCourse);
    return newCourse;
  }
  
  // Match methods
  async getMatch(id: number): Promise<Match | undefined> {
    return this.matches.get(id);
  }
  
  async getMatches(userId: number): Promise<Match[]> {
    return Array.from(this.matches.values()).filter(
      (match) => match.user1Id === userId || match.user2Id === userId
    );
  }
  
  async createMatch(match: InsertMatch): Promise<Match> {
    const id = this.currentMatchId++;
    const matchedAt = new Date();
    const newMatch: Match = { ...match, id, matchedAt };
    this.matches.set(id, newMatch);
    return newMatch;
  }
  
  // Swipe methods
  async createSwipe(swipe: InsertSwipe): Promise<Swipe> {
    const id = this.currentSwipeId++;
    const createdAt = new Date();
    const newSwipe: Swipe = { ...swipe, id, createdAt };
    this.swipes.set(id, newSwipe);
    return newSwipe;
  }
  
  async checkForMatch(user1Id: number, user2Id: number): Promise<boolean> {
    // Check if user2 has already swiped right on user1
    const existingSwipe = Array.from(this.swipes.values()).find(
      (swipe) => swipe.swiperId === user2Id && swipe.swipeeId === user1Id && swipe.direction === "right"
    );
    
    return !!existingSwipe;
  }
  
  async getSwipedProfiles(userId: number): Promise<number[]> {
    // Get all profiles this user has swiped on (either left or right)
    const swipedProfiles = Array.from(this.swipes.values())
      .filter((swipe) => swipe.swiperId === userId)
      .map((swipe) => swipe.swipeeId);
    
    return swipedProfiles;
  }
  
  async getProfilesWhoLikedMe(userId: number): Promise<number[]> {
    // Get profiles who have swiped right on this user
    const profilesWhoLikedMe = Array.from(this.swipes.values())
      .filter((swipe) => swipe.swipeeId === userId && swipe.direction === "right")
      .map((swipe) => swipe.swiperId);
    
    return profilesWhoLikedMe;
  }
  
  async getProfilesForSwiping(userId: number): Promise<User[]> {
    // Get already swiped profiles to exclude
    const swipedProfileIds = await this.getSwipedProfiles(userId);
    
    // Also exclude the current user
    swipedProfileIds.push(userId);
    
    // Return all users not in the swiped list
    const profilesToSwipe = Array.from(this.users.values())
      .filter((user) => !swipedProfileIds.includes(user.id));
    
    return profilesToSwipe;
  }
  
  // Message methods
  async getMessages(matchId: number): Promise<Message[]> {
    return Array.from(this.messages.values())
      .filter((message) => message.matchId === matchId)
      .sort((a, b) => a.sentAt.getTime() - b.sentAt.getTime());
  }
  
  async createMessage(message: InsertMessage): Promise<Message> {
    const id = this.currentMessageId++;
    const sentAt = new Date();
    const newMessage: Message = { ...message, id, sentAt, isRead: false };
    this.messages.set(id, newMessage);
    return newMessage;
  }

  // Tee time message methods
  async getTeeTimeMessages(teeTimeId: number): Promise<TeeTimeMessage[]> {
    return Array.from(this.teeTimeMessages.values())
      .filter((message) => message.teeTimeId === teeTimeId)
      .sort((a, b) => a.sentAt.getTime() - b.sentAt.getTime());
  }

  async createTeeTimeMessage(message: InsertTeeTimeMessage): Promise<TeeTimeMessage> {
    const id = this.currentTeeTimeMessageId++;
    const sentAt = new Date();
    const newMessage: TeeTimeMessage = { ...message, id, sentAt, isRead: false };
    this.teeTimeMessages.set(id, newMessage);
    return newMessage;
  }

  // Tee time methods
  async getTeeTime(id: number): Promise<TeeTime | undefined> {
    return this.teeTimes.get(id);
  }
  
  async getTeeTimes(userId: number): Promise<TeeTime[]> {
    return Array.from(this.teeTimes.values())
      .filter((teeTime) => 
        teeTime.createdBy === userId || 
        (teeTime.participants && teeTime.participants.includes(userId))
      )
      .sort((a, b) => a.date.getTime() - b.date.getTime());
  }
  
  async createTeeTime(teeTime: InsertTeeTime): Promise<TeeTime> {
    const id = this.currentTeeTimeId++;
    const newTeeTime: TeeTime = { ...teeTime, id };
    this.teeTimes.set(id, newTeeTime);
    return newTeeTime;
  }
  
  // Post methods
  async getPost(id: number): Promise<Post | undefined> {
    return this.posts.get(id);
  }
  
  async getPosts(): Promise<Post[]> {
    return Array.from(this.posts.values())
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }
  
  async getUserPosts(userId: number): Promise<Post[]> {
    return Array.from(this.posts.values())
      .filter((post) => post.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }
  
  async createPost(post: InsertPost): Promise<Post> {
    const id = this.currentPostId++;
    const createdAt = new Date();
    const newPost: Post = { 
      ...post, 
      id, 
      createdAt,
      taggedUserIds: post.taggedUserIds ?? null,
      imageUrls: post.imageUrls ?? null,
    };
    this.posts.set(id, newPost);
    return newPost;
  }
  
  async updatePost(id: number, postUpdate: Partial<Post>): Promise<Post | undefined> {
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
    return Array.from(this.notifications.values())
      .filter((notification) => notification.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }
  
  async createNotification(notification: InsertNotification): Promise<Notification> {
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
    const notification = this.notifications.get(id);
    if (!notification) return undefined;
    
    const updatedNotification: Notification = { ...notification, isRead: true };
    this.notifications.set(id, updatedNotification);
    return updatedNotification;
  }
  
  // Friends (matches) methods - returns users who have matched with the given user
  async getFriends(userId: number): Promise<User[]> {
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
    return Array.from(this.comments.values())
      .filter((comment) => comment.postId === postId)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  }
  
  async createComment(comment: InsertComment): Promise<Comment> {
    const id = this.currentCommentId++;
    const createdAt = new Date();
    const newComment: Comment = { ...comment, id, createdAt };
    this.comments.set(id, newComment);
    return newComment;
  }
  
  async getCommentCount(postId: number): Promise<number> {
    return Array.from(this.comments.values())
      .filter((comment) => comment.postId === postId).length;
  }
  
  // Like methods
  async getLikes(postId: number): Promise<Like[]> {
    return Array.from(this.likes.values())
      .filter((like) => like.postId === postId);
  }
  
  async createLike(like: InsertLike): Promise<Like> {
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
    const like = Array.from(this.likes.values())
      .find((l) => l.postId === postId && l.userId === userId);
    if (like) {
      this.likes.delete(like.id);
      return true;
    }
    return false;
  }
  
  async getLikeCount(postId: number): Promise<number> {
    return Array.from(this.likes.values())
      .filter((like) => like.postId === postId).length;
  }
  
  async hasUserLiked(postId: number, userId: number): Promise<boolean> {
    return Array.from(this.likes.values())
      .some((like) => like.postId === postId && like.userId === userId);
  }
  
  // Notification preferences methods
  async getNotificationPreferences(userId: number): Promise<NotificationPreferences | undefined> {
    return Array.from(this.notificationPreferences.values())
      .find((prefs) => prefs.userId === userId);
  }
  
  async upsertNotificationPreferences(userId: number, prefs: Partial<InsertNotificationPreferences>): Promise<NotificationPreferences> {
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
    return Array.from(this.pushTokens.values())
      .filter((token) => token.userId === userId && token.isActive);
  }
  
  async createPushToken(tokenData: InsertPushToken): Promise<PushToken> {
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
    const existing = Array.from(this.pushTokens.values())
      .find((t) => t.token === token);
    
    if (existing) {
      this.pushTokens.delete(existing.id);
      return true;
    }
    return false;
  }
  
  async deactivatePushToken(token: string): Promise<boolean> {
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
