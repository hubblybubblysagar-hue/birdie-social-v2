import {
  pgTable,
  text,
  serial,
  integer,
  boolean,
  timestamp,
  jsonb,
  uuid,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import type { ProfileMediaItem } from "./profile-media";

// User model
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  authUserId: uuid("auth_user_id").unique(),
  email: text("email").unique(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
  fullName: text("full_name").notNull(),
  phoneNumber: text("phone_number"), // E.164 for OTP verification
  phoneVerifiedAt: timestamp("phone_verified_at"),
  phoneVerificationRequired: boolean("phone_verification_required").notNull().default(true),
  age: integer("age"),
  profilePicture: text("profile_picture"),
  profilePhotos: jsonb("profile_photos").$type<string[]>(), // Multiple photos/videos
  profileMedia: jsonb("profile_media").$type<ProfileMediaItem[]>(),
  bio: text("bio"),
  handicap: integer("handicap"),
  skillLevel: text("skill_level"), // "Beginner", "Intermediate", "Advanced"
  occupation: text("occupation"),
  gender: text("gender"), // "male", "female", "other"
  location: text("location"),
  address: text("address"),
  timezone: text("timezone"),
  clubMembership: text("club_membership"),
  isPremium: boolean("is_premium").notNull().default(false),
  premiumPlan: text("premium_plan"), // "monthly" | "annual"
  premiumActivatedAt: timestamp("premium_activated_at"),
  premiumExpiresAt: timestamp("premium_expires_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Insert schema for users
export const insertUserSchema = createInsertSchema(users).pick({
  authUserId: true,
  email: true,
  username: true,
  password: true,
  fullName: true,
  phoneNumber: true,
  phoneVerifiedAt: true,
  age: true,
  profilePicture: true,
  profilePhotos: true,
  profileMedia: true,
  bio: true,
  handicap: true,
  skillLevel: true,
  occupation: true,
  gender: true,
  location: true,
  address: true,
  timezone: true,
  clubMembership: true,
});

// User profile
export const profiles = pgTable("profiles", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  preferredCourses: jsonb("preferred_courses").$type<string[]>(),
  availability: jsonb("availability").$type<string[]>(), // Array of days ("Mon", "Tue", etc.)
  location: text("location"),
  distancePreference: integer("distance_preference"), // in miles
});

// Insert schema for profiles
export const insertProfileSchema = createInsertSchema(profiles).pick({
  userId: true,
  preferredCourses: true,
  availability: true,
  location: true,
  distancePreference: true,
});

// Golf Courses
export const courses = pgTable("courses", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  location: text("location").notNull(),
  description: text("description"),
  imageUrl: text("image_url"),
  priceRange: text("price_range"),
  rating: integer("rating"),
});

// Insert schema for courses
export const insertCourseSchema = createInsertSchema(courses).pick({
  name: true,
  location: true,
  description: true,
  imageUrl: true,
  priceRange: true,
  rating: true,
});

// Matches between users
export const matches = pgTable("matches", {
  id: serial("id").primaryKey(),
  user1Id: integer("user1_id").notNull().references(() => users.id),
  user2Id: integer("user2_id").notNull().references(() => users.id),
  matchedAt: timestamp("matched_at").defaultNow(),
  status: text("status").notNull(), // "active", "inactive"
});

// Insert schema for matches
export const insertMatchSchema = createInsertSchema(matches).pick({
  user1Id: true,
  user2Id: true,
  status: true,
});

// User Swipes
export const swipes = pgTable("swipes", {
  id: serial("id").primaryKey(),
  swiperId: integer("swiper_id").notNull().references(() => users.id),
  swipeeId: integer("swipee_id").notNull().references(() => users.id),
  direction: text("direction").notNull(), // "left" or "right"
  createdAt: timestamp("created_at").defaultNow(),
});

export const swipeUsageDaily = pgTable(
  "swipe_usage_daily",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull().references(() => users.id),
    usageDate: text("usage_date").notNull(), // YYYY-MM-DD UTC bucket
    usedCount: integer("used_count").notNull().default(0),
    updatedAt: timestamp("updated_at").defaultNow(),
  },
  (table) => ({
    userDateUnique: uniqueIndex("swipe_usage_daily_user_date_idx").on(table.userId, table.usageDate),
  }),
);

// Insert schema for swipes
export const insertSwipeSchema = createInsertSchema(swipes).pick({
  swiperId: true,
  swipeeId: true,
  direction: true,
});

export const insertSwipeUsageDailySchema = createInsertSchema(swipeUsageDaily).pick({
  userId: true,
  usageDate: true,
  usedCount: true,
});

// Messages
export const messages = pgTable("messages", {
  id: serial("id").primaryKey(),
  matchId: integer("match_id").notNull().references(() => matches.id),
  senderId: integer("sender_id").notNull().references(() => users.id),
  receiverId: integer("receiver_id").notNull().references(() => users.id),
  content: text("content").notNull(),
  sentAt: timestamp("sent_at").defaultNow(),
  isRead: boolean("is_read").default(false),
});

// Insert schema for messages
export const insertMessageSchema = createInsertSchema(messages).pick({
  matchId: true,
  senderId: true,
  receiverId: true,
  content: true,
});

// Type for invited participants (non-database users like mock chat profiles)
export type InvitedParticipant = {
  id: string;           // Original profile ID (for reference)
  name: string;         // Display name
  photo?: string;       // Profile photo URL
  handicap?: number;    // Golf handicap
  skillLevel?: string;  // Skill level
  status?: "pending" | "accepted" | "declined"; // Per-invitee response state
};

// Tee Times - MUST be defined before teeTimeMessages due to reference
export const teeTimes = pgTable("tee_times", {
  id: serial("id").primaryKey(),
  courseId: integer("course_id").notNull().references(() => courses.id),
  date: timestamp("date").notNull(),
  status: text("status").notNull(), // "pending", "confirmed", "cancelled"
  createdBy: integer("created_by").notNull().references(() => users.id),
  participants: jsonb("participants").$type<number[]>(), // Array of real user IDs
  invitedParticipants: jsonb("invited_participants").$type<InvitedParticipant[]>(), // Non-database participants
});

export const teeTimeParticipants = pgTable(
  "tee_time_participants",
  {
    id: serial("id").primaryKey(),
    teeTimeId: integer("tee_time_id").notNull().references(() => teeTimes.id),
    userId: integer("user_id").notNull().references(() => users.id),
    role: text("role").notNull().default("participant"), // creator | participant | invitee
    invitationStatus: text("invitation_status").notNull().default("accepted"), // pending | accepted | declined
    createdAt: timestamp("created_at").defaultNow(),
    respondedAt: timestamp("responded_at"),
  },
  (table) => ({
    uniqueInvite: uniqueIndex("tee_time_participants_unique_idx").on(table.teeTimeId, table.userId),
    teeTimeIdx: index("tee_time_participants_tee_time_idx").on(table.teeTimeId),
  }),
);

// Insert schema for tee times
export const insertTeeTimeSchema = createInsertSchema(teeTimes).pick({
  courseId: true,
  date: true,
  status: true,
  createdBy: true,
  participants: true,
}).extend({
  invitedParticipants: z.array(z.object({
    id: z.string(),
    name: z.string(),
    photo: z.string().optional(),
    handicap: z.number().optional(),
    skillLevel: z.string().optional(),
    status: z.enum(["pending", "accepted", "declined"]).optional(),
  })).optional(),
});

export const insertTeeTimeParticipantSchema = createInsertSchema(teeTimeParticipants).pick({
  teeTimeId: true,
  userId: true,
  role: true,
  invitationStatus: true,
  respondedAt: true,
});

// Tee Time Messages - defined after teeTimes since it references teeTimes.id
export const teeTimeMessages = pgTable("tee_time_messages", {
  id: serial("id").primaryKey(),
  teeTimeId: integer("tee_time_id").notNull().references(() => teeTimes.id),
  senderId: integer("sender_id").notNull().references(() => users.id),
  content: text("content").notNull(),
  sentAt: timestamp("sent_at").defaultNow(),
  isRead: boolean("is_read").default(false),
});

// Insert schema for tee time messages - manual schema to avoid drizzle-zod issues
export const insertTeeTimeMessageSchema = z.object({
  teeTimeId: z.number(),
  senderId: z.number(),
  content: z.string().min(1, "Message cannot be empty"),
});

// Feed Posts
export const posts = pgTable("posts", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  content: text("content").notNull(),
  imageUrl: text("image_url"), // Single image (backward compatibility)
  imageUrls: jsonb("image_urls").$type<string[]>(), // Multiple photos/videos
  courseId: integer("course_id").references(() => courses.id),
  score: integer("score"),
  playedDate: timestamp("played_date"),
  taggedUserIds: jsonb("tagged_user_ids").$type<number[]>(), // Array of user IDs tagged in post
  createdAt: timestamp("created_at").defaultNow(),
});

export const postTags = pgTable(
  "post_tags",
  {
    id: serial("id").primaryKey(),
    postId: integer("post_id").notNull().references(() => posts.id),
    taggedUserId: integer("tagged_user_id").notNull().references(() => users.id),
    taggedByUserId: integer("tagged_by_user_id").notNull().references(() => users.id),
    createdAt: timestamp("created_at").defaultNow(),
  },
  (table) => ({
    uniqueTag: uniqueIndex("post_tags_unique_idx").on(table.postId, table.taggedUserId),
    taggedUserIdx: index("post_tags_tagged_user_idx").on(table.taggedUserId),
  }),
);

// Insert schema for posts
export const insertPostSchema = createInsertSchema(posts).pick({
  userId: true,
  content: true,
  imageUrl: true,
  imageUrls: true,
  courseId: true,
  score: true,
  playedDate: true,
  taggedUserIds: true,
});

export const insertPostTagSchema = createInsertSchema(postTags).pick({
  postId: true,
  taggedUserId: true,
  taggedByUserId: true,
});

// Notifications for tagged users
export const notifications = pgTable("notifications", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id), // User who receives the notification
  type: text("type").notNull(), // "post_tag", "match", etc.
  postId: integer("post_id").references(() => posts.id), // Reference to post if tag notification
  fromUserId: integer("from_user_id").references(() => users.id), // User who triggered notification
  message: text("message").notNull(),
  isRead: boolean("is_read").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

// Insert schema for notifications
export const insertNotificationSchema = createInsertSchema(notifications).pick({
  userId: true,
  type: true,
  postId: true,
  fromUserId: true,
  message: true,
});

// Comments on posts
export const comments = pgTable("comments", {
  id: serial("id").primaryKey(),
  postId: integer("post_id").notNull().references(() => posts.id),
  userId: integer("user_id").notNull().references(() => users.id),
  content: text("content").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Insert schema for comments
export const insertCommentSchema = createInsertSchema(comments).pick({
  postId: true,
  userId: true,
  content: true,
});

// Likes on posts
export const likes = pgTable("likes", {
  id: serial("id").primaryKey(),
  postId: integer("post_id").notNull().references(() => posts.id),
  userId: integer("user_id").notNull().references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
});

// Insert schema for likes
export const insertLikeSchema = createInsertSchema(likes).pick({
  postId: true,
  userId: true,
});

// User notification preferences
export const notificationPreferences = pgTable("notification_preferences", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id).unique(),
  newMatches: boolean("new_matches").default(true),
  newMessages: boolean("new_messages").default(true),
  teeTimeInvitations: boolean("tee_time_invitations").default(true),
  profileInteractions: boolean("profile_interactions").default(true),
  appNotifications: boolean("app_notifications").default(false),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Insert schema for notification preferences
export const insertNotificationPreferencesSchema = createInsertSchema(notificationPreferences).pick({
  userId: true,
  newMatches: true,
  newMessages: true,
  teeTimeInvitations: true,
  profileInteractions: true,
  appNotifications: true,
});

// Push notification tokens
export const pushTokens = pgTable("push_tokens", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  token: text("token").notNull().unique(),
  platform: text("platform").notNull(), // "web", "ios", "android", "mobile"
  deviceInfo: text("device_info"), // Optional device identifier
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  lastUsedAt: timestamp("last_used_at").defaultNow(),
});

export const subscriptions = pgTable("subscriptions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").notNull().references(() => users.id),
  platform: text("platform").notNull(), // ios | android
  productId: text("product_id").notNull(),
  originalTransactionId: text("original_transaction_id"),
  status: text("status").notNull(), // active | grace | expired | revoked
  startsAt: timestamp("starts_at"),
  expiresAt: timestamp("expires_at"),
  autoRenew: boolean("auto_renew").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const subscriptionEvents = pgTable("subscription_events", {
  id: serial("id").primaryKey(),
  subscriptionId: integer("subscription_id").references(() => subscriptions.id),
  userId: integer("user_id").notNull().references(() => users.id),
  eventType: text("event_type").notNull(),
  eventId: text("event_id"),
  payload: jsonb("payload"),
  occurredAt: timestamp("occurred_at").defaultNow(),
});

export const iapReceipts = pgTable(
  "iap_receipts",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull().references(() => users.id),
    platform: text("platform").notNull(), // ios | android
    receiptToken: text("receipt_token").notNull(),
    productId: text("product_id"),
    transactionId: text("transaction_id"),
    purchaseAt: timestamp("purchase_at"),
    expiresAt: timestamp("expires_at"),
    status: text("status").notNull().default("pending"),
    rawPayload: jsonb("raw_payload"),
    createdAt: timestamp("created_at").defaultNow(),
  },
  (table) => ({
    receiptUnique: uniqueIndex("iap_receipts_unique_token_idx").on(table.platform, table.receiptToken),
  }),
);

export const webhookEvents = pgTable(
  "webhook_events",
  {
    id: serial("id").primaryKey(),
    provider: text("provider").notNull(), // app_store | play_store
    eventId: text("event_id").notNull(),
    eventType: text("event_type").notNull(),
    payload: jsonb("payload").notNull(),
    processed: boolean("processed").notNull().default(false),
    processedAt: timestamp("processed_at"),
    createdAt: timestamp("created_at").defaultNow(),
  },
  (table) => ({
    providerEventUnique: uniqueIndex("webhook_events_provider_event_idx").on(table.provider, table.eventId),
  }),
);

export const phoneVerificationEvents = pgTable("phone_verification_events", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id),
  phoneNumber: text("phone_number").notNull(),
  eventType: text("event_type").notNull(), // send | verify_success | verify_failed | rate_limited
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Insert schema for push tokens
export const insertPushTokenSchema = createInsertSchema(pushTokens).pick({
  userId: true,
  token: true,
  platform: true,
  deviceInfo: true,
});

export const insertSubscriptionSchema = createInsertSchema(subscriptions).pick({
  userId: true,
  platform: true,
  productId: true,
  originalTransactionId: true,
  status: true,
  startsAt: true,
  expiresAt: true,
  autoRenew: true,
});

export const insertSubscriptionEventSchema = createInsertSchema(subscriptionEvents).pick({
  subscriptionId: true,
  userId: true,
  eventType: true,
  eventId: true,
  payload: true,
});

export const insertIapReceiptSchema = createInsertSchema(iapReceipts).pick({
  userId: true,
  platform: true,
  receiptToken: true,
  productId: true,
  transactionId: true,
  purchaseAt: true,
  expiresAt: true,
  status: true,
  rawPayload: true,
});

export const insertWebhookEventSchema = createInsertSchema(webhookEvents).pick({
  provider: true,
  eventId: true,
  eventType: true,
  payload: true,
  processed: true,
  processedAt: true,
});

export const insertPhoneVerificationEventSchema = createInsertSchema(phoneVerificationEvents).pick({
  userId: true,
  phoneNumber: true,
  eventType: true,
  ipAddress: true,
  userAgent: true,
  metadata: true,
});

// Define types
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

export type InsertProfile = z.infer<typeof insertProfileSchema>;
export type Profile = typeof profiles.$inferSelect;

export type InsertCourse = z.infer<typeof insertCourseSchema>;
export type Course = typeof courses.$inferSelect;

export type InsertMatch = z.infer<typeof insertMatchSchema>;
export type Match = typeof matches.$inferSelect;

export type InsertSwipe = z.infer<typeof insertSwipeSchema>;
export type Swipe = typeof swipes.$inferSelect;

export type InsertSwipeUsageDaily = z.infer<typeof insertSwipeUsageDailySchema>;
export type SwipeUsageDaily = typeof swipeUsageDaily.$inferSelect;

export type InsertMessage = z.infer<typeof insertMessageSchema>;
export type Message = typeof messages.$inferSelect;

export type InsertTeeTimeMessage = z.infer<typeof insertTeeTimeMessageSchema>;
export type TeeTimeMessage = typeof teeTimeMessages.$inferSelect;

export type InsertTeeTime = z.infer<typeof insertTeeTimeSchema>;
export type TeeTime = typeof teeTimes.$inferSelect;

export type InsertTeeTimeParticipant = z.infer<typeof insertTeeTimeParticipantSchema>;
export type TeeTimeParticipant = typeof teeTimeParticipants.$inferSelect;

export type InsertPost = z.infer<typeof insertPostSchema>;
export type Post = typeof posts.$inferSelect;

export type InsertPostTag = z.infer<typeof insertPostTagSchema>;
export type PostTag = typeof postTags.$inferSelect;

export type InsertNotification = z.infer<typeof insertNotificationSchema>;
export type Notification = typeof notifications.$inferSelect;

export type InsertComment = z.infer<typeof insertCommentSchema>;
export type Comment = typeof comments.$inferSelect;

export type InsertLike = z.infer<typeof insertLikeSchema>;
export type Like = typeof likes.$inferSelect;

export type InsertNotificationPreferences = z.infer<typeof insertNotificationPreferencesSchema>;
export type NotificationPreferences = typeof notificationPreferences.$inferSelect;

export type InsertPushToken = z.infer<typeof insertPushTokenSchema>;
export type PushToken = typeof pushTokens.$inferSelect;

export type InsertSubscription = z.infer<typeof insertSubscriptionSchema>;
export type Subscription = typeof subscriptions.$inferSelect;

export type InsertSubscriptionEvent = z.infer<typeof insertSubscriptionEventSchema>;
export type SubscriptionEvent = typeof subscriptionEvents.$inferSelect;

export type InsertIapReceipt = z.infer<typeof insertIapReceiptSchema>;
export type IapReceipt = typeof iapReceipts.$inferSelect;

export type InsertWebhookEvent = z.infer<typeof insertWebhookEventSchema>;
export type WebhookEvent = typeof webhookEvents.$inferSelect;

export type InsertPhoneVerificationEvent = z.infer<typeof insertPhoneVerificationEventSchema>;
export type PhoneVerificationEvent = typeof phoneVerificationEvents.$inferSelect;
