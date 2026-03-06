import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth } from "./auth";
import { sendPushToUsers } from "./push";
import { insertProfileSchema, insertSwipeSchema, insertMatchSchema, insertMessageSchema, insertTeeTimeMessageSchema, insertTeeTimeSchema, insertPostSchema, insertNotificationSchema, insertCourseSchema, insertCommentSchema, insertLikeSchema, webhookEvents, iapReceipts, subscriptions, subscriptionEvents } from "@shared/schema";
import { deriveLegacyProfileFields, mergeLegacyMedia, validateProfileMedia } from "@shared/profile-media";
import { z } from "zod";
import { db } from "./db";
import { and, desc, eq } from "drizzle-orm";
const premiumPlanSchema = z.object({
  plan: z.enum(["monthly", "annual"]),
});
const iapReceiptSchema = z.object({
  platform: z.enum(["ios", "android"]),
  receiptToken: z.string().min(1),
  productId: z.string().min(1),
  expiresAt: z.string().datetime().optional(),
});
function toSafeUser<T extends Record<string, any> | undefined | null>(user: T): T extends null | undefined ? null : Omit<NonNullable<T>, "password"> {
  if (!user) return null as any;
  const { password, ...safeUser } = user;
  return safeUser as any;
}

function getWebhookSecret(provider: "apple" | "google"): string {
  return provider === "apple"
    ? (process.env.APPLE_WEBHOOK_SECRET ?? "")
    : (process.env.GOOGLE_WEBHOOK_SECRET ?? "");
}

function isWebhookAuthorized(req: any, provider: "apple" | "google"): boolean {
  const configured = getWebhookSecret(provider);
  if (!configured) return process.env.NODE_ENV !== "production";
  const presented = req.headers["x-webhook-secret"];
  return typeof presented === "string" && presented === configured;
}

export async function registerRoutes(app: Express): Promise<Server> {
  // set up authentication routes
  setupAuth(app);

  const phoneVerificationExemptPaths = new Set([
    "/api/auth/phone/send",
    "/api/auth/phone/verify",
    "/api/auth/session",
    "/api/check-auth",
    "/api/user",
    "/api/auth/logout",
  ]);

  app.use((req, res, next) => {
    if (!req.user) return next();
    if (phoneVerificationExemptPaths.has(req.path)) return next();

    const isVerified = Boolean(req.user.phoneVerifiedAt) || req.user.phoneVerificationRequired === false;
    if (isVerified) return next();

    return res.status(403).json({
      message: "Phone verification is required before continuing.",
      code: "PHONE_VERIFICATION_REQUIRED",
    });
  });

  // Profile routes
  app.get("/api/profile", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    const userId = req.user!.id;
    const profile = await storage.getProfile(userId);
    
    if (!profile) {
      return res.status(404).json({ message: "Profile not found" });
    }
    
    res.json(profile);
  });
  
  app.post("/api/profile", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    try {
      const userId = req.user!.id;
      const existingProfile = await storage.getProfile(userId);
      
      if (existingProfile) {
        return res.status(400).json({ message: "Profile already exists" });
      }
      
      const profileData = insertProfileSchema.parse({
        ...req.body,
        userId,
      });
      
      const profile = await storage.createProfile(profileData);
      res.status(201).json(profile);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid profile data", errors: error.errors });
      }
      throw error;
    }
  });
  
  app.put("/api/profile", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    try {
      const userId = req.user!.id;
      const profile = await storage.updateProfile(userId, req.body);
      
      if (!profile) {
        return res.status(404).json({ message: "Profile not found" });
      }
      
      res.json(profile);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid profile data", errors: error.errors });
      }
      throw error;
    }
  });
  
  // User update route
  app.put("/api/user", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    try {
      const userId = req.user!.id;
      const nextUserData: Record<string, unknown> = { ...(req.body ?? {}) };

      const includesProfileMediaPayload =
        Object.prototype.hasOwnProperty.call(nextUserData, "profileMedia")
        || Object.prototype.hasOwnProperty.call(nextUserData, "profilePhotos")
        || Object.prototype.hasOwnProperty.call(nextUserData, "profilePicture");

      if (includesProfileMediaPayload) {
        const normalizedMedia = mergeLegacyMedia(
          nextUserData.profileMedia,
          nextUserData.profilePhotos,
          nextUserData.profilePicture,
        );
        const mediaValidation = validateProfileMedia(normalizedMedia);
        if (!mediaValidation.ok) {
          return res.status(400).json({ message: mediaValidation.message });
        }
        const legacyFields = deriveLegacyProfileFields(normalizedMedia);
        nextUserData.profileMedia = normalizedMedia;
        nextUserData.profilePicture = legacyFields.profilePicture;
        nextUserData.profilePhotos = legacyFields.profilePhotos;
      }

      const updatedUser = await storage.updateUser(userId, nextUserData as any);
      
      if (!updatedUser) {
        return res.status(404).json({ message: "User not found" });
      }
      
      res.json(updatedUser);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid user data", errors: error.errors });
      }
      throw error;
    }
  });

  app.get("/api/premium/status", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    const userId = req.user!.id;
    const premium = await storage.getPremiumStatus(userId);
    if (!premium) {
      return res.status(404).json({ message: "User not found" });
    }

    const swipeAllowance = await storage.getSwipeAllowance(userId);
    res.json({
      ...premium,
      swipeAllowance,
    });
  });

  app.post("/api/premium/activate", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    if (process.env.NODE_ENV === "production") {
      return res.status(400).json({ message: "Direct premium activation is disabled in production. Use IAP verification." });
    }

    try {
      const { plan } = premiumPlanSchema.parse(req.body);
      const userId = req.user!.id;
      const premium = await storage.activatePremium(userId, plan);
      if (!premium) {
        return res.status(404).json({ message: "User not found" });
      }

      const swipeAllowance = await storage.getSwipeAllowance(userId);
      res.status(201).json({
        ...premium,
        swipeAllowance,
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid premium plan", errors: error.errors });
      }
      throw error;
    }
  });

  app.post("/api/billing/iap/verify", async (req, res) => {
    if (!req.user) return res.sendStatus(401);
    try {
      if (process.env.NODE_ENV === "production" && process.env.ENABLE_MOCK_IAP_VERIFY !== "true") {
        return res.status(503).json({
          message: "IAP direct verify is disabled until store server verification is configured.",
        });
      }

      if (!db) {
        return res.status(503).json({ message: "DATABASE_URL is required for billing verification" });
      }

      const payload = iapReceiptSchema.parse(req.body);
      if (payload.platform === "android") {
        const expectedPackage = process.env.GOOGLE_PLAY_PACKAGE_NAME ?? "";
        const incomingPackage = String(req.body?.packageName ?? "");
        if (expectedPackage && incomingPackage && expectedPackage !== incomingPackage) {
          return res.status(400).json({ message: "Package mismatch for Android receipt" });
        }
      }

      const expiresAt = payload.expiresAt ? new Date(payload.expiresAt) : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      const now = new Date();
      const status = expiresAt.getTime() > now.getTime() ? "active" : "expired";

      await db
        .insert(iapReceipts)
        .values({
          userId: req.user.id,
          platform: payload.platform,
          receiptToken: payload.receiptToken,
          productId: payload.productId,
          transactionId: req.body?.transactionId ? String(req.body.transactionId) : null,
          purchaseAt: req.body?.purchaseAt ? new Date(String(req.body.purchaseAt)) : now,
          expiresAt,
          status: status === "active" ? "validated" : "expired",
          rawPayload: req.body ?? {},
        })
        .onConflictDoUpdate({
          target: [iapReceipts.platform, iapReceipts.receiptToken],
          set: {
            status: status === "active" ? "validated" : "expired",
            expiresAt,
            rawPayload: req.body ?? {},
          },
        });

      const originalTransactionId = req.body?.originalTransactionId
        ? String(req.body.originalTransactionId)
        : req.body?.transactionId
          ? String(req.body.transactionId)
          : null;
      const [existingSubscription] = await db
        .select()
        .from(subscriptions)
        .where(
          and(
            eq(subscriptions.userId, req.user.id),
            eq(subscriptions.platform, payload.platform),
            eq(subscriptions.productId, payload.productId),
          ),
        )
        .orderBy(desc(subscriptions.updatedAt))
        .limit(1);

      let subscriptionId: number;
      if (existingSubscription) {
        const [updatedSubscription] = await db
          .update(subscriptions)
          .set({
            status,
            startsAt: existingSubscription.startsAt ?? now,
            expiresAt,
            originalTransactionId: originalTransactionId ?? existingSubscription.originalTransactionId,
            updatedAt: now,
          })
          .where(eq(subscriptions.id, existingSubscription.id))
          .returning();
        subscriptionId = updatedSubscription.id;
      } else {
        const [createdSubscription] = await db
          .insert(subscriptions)
          .values({
            userId: req.user.id,
            platform: payload.platform,
            productId: payload.productId,
            originalTransactionId,
            status,
            startsAt: now,
            expiresAt,
            autoRenew: true,
            updatedAt: now,
          })
          .returning();
        subscriptionId = createdSubscription.id;
      }

      await db.insert(subscriptionEvents).values({
        subscriptionId,
        userId: req.user.id,
        eventType: "iap_verify",
        eventId: req.body?.transactionId ? String(req.body.transactionId) : undefined,
        payload: req.body ?? {},
      });

      const updated = await storage.updateUser(req.user.id, {
        isPremium: status === "active",
        premiumPlan: payload.productId.includes("annual") ? "annual" : "monthly",
        premiumActivatedAt: now,
        premiumExpiresAt: expiresAt,
      });

      const swipeAllowance = await storage.getSwipeAllowance(req.user.id);
      res.status(201).json({
        success: true,
        premium: updated ? toSafeUser(updated) : null,
        swipeAllowance,
      });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid IAP payload", errors: error.errors });
      }
      throw error;
    }
  });

  app.post("/api/billing/webhooks/apple", async (req, res) => {
    if (!isWebhookAuthorized(req, "apple")) {
      return res.status(401).json({ message: "Invalid webhook signature" });
    }
    if (!db) {
      return res.status(503).json({ message: "DATABASE_URL is required for webhook idempotency" });
    }
    const eventId = String(req.body?.eventId || req.body?.notificationUUID || "");
    if (!eventId) return res.status(400).json({ message: "Missing event id" });
    const eventType = String(req.body?.eventType || req.body?.notificationType || "unknown");
    const inserted = await db
      .insert(webhookEvents)
      .values({
        provider: "app_store",
        eventId,
        eventType,
        payload: req.body ?? {},
        processed: true,
        processedAt: new Date(),
      })
      .onConflictDoNothing({
        target: [webhookEvents.provider, webhookEvents.eventId],
      })
      .returning({ id: webhookEvents.id });

    if (inserted.length === 0) {
      return res.status(200).json({ success: true, deduped: true });
    }

    const webhookUserId = Number(req.body?.userId ?? req.body?.appAccountTokenUserId);
    if (Number.isInteger(webhookUserId) && webhookUserId > 0) {
      await storage.createNotification({
        userId: webhookUserId,
        type: "billing_event",
        message: "Subscription event processed.",
      });
    }
    res.status(200).json({ success: true });
  });

  app.post("/api/billing/webhooks/google", async (req, res) => {
    if (!isWebhookAuthorized(req, "google")) {
      return res.status(401).json({ message: "Invalid webhook signature" });
    }
    if (!db) {
      return res.status(503).json({ message: "DATABASE_URL is required for webhook idempotency" });
    }
    const eventId = String(req.body?.eventId || req.body?.messageId || "");
    if (!eventId) return res.status(400).json({ message: "Missing event id" });
    const eventType = String(req.body?.eventType || req.body?.messageType || "unknown");
    const inserted = await db
      .insert(webhookEvents)
      .values({
        provider: "play_store",
        eventId,
        eventType,
        payload: req.body ?? {},
        processed: true,
        processedAt: new Date(),
      })
      .onConflictDoNothing({
        target: [webhookEvents.provider, webhookEvents.eventId],
      })
      .returning({ id: webhookEvents.id });

    if (inserted.length === 0) {
      return res.status(200).json({ success: true, deduped: true });
    }

    const webhookUserId = Number(req.body?.userId ?? req.body?.obfuscatedExternalAccountId);
    if (Number.isInteger(webhookUserId) && webhookUserId > 0) {
      await storage.createNotification({
        userId: webhookUserId,
        type: "billing_event",
        message: "Subscription event processed.",
      });
    }
    res.status(200).json({ success: true });
  });
  
  // Swipes and matches
  app.get("/api/profiles", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    const userId = req.user!.id;
    const profiles = await storage.getProfilesForSwiping(userId);
    
    // Augment each profile with their profile data and mock distance
    const profilesWithData = await Promise.all(
      profiles.map(async (user) => {
        const profile = await storage.getProfile(user.id);
        return {
          ...user,
          profile,
          distanceMiles: profile?.distancePreference || Math.floor(Math.random() * 20) + 1
        };
      })
    );
    
    res.json(profilesWithData);
  });
  
  app.post("/api/swipe", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    try {
      const swiperId = req.user!.id;
      const swipeAllowance = await storage.getSwipeAllowance(swiperId);
      if (!swipeAllowance.allowed) {
        return res.status(429).json({
          message: "Daily swipe limit reached. Upgrade to Premium for unlimited swipes.",
          swipeAllowance,
        });
      }

      const swipeData = insertSwipeSchema.parse({
        ...req.body,
        swiperId,
      });
      
      const swipe = await storage.createSwipe(swipeData);
      
      // Check if it's a match (only when swiping right)
      let match = null;
      if (swipeData.direction === "right") {
        const isMatch = await storage.checkForMatch(swiperId, swipeData.swipeeId);
        
        if (isMatch) {
          // Create a match
          const matchData = {
            user1Id: swiperId,
            user2Id: swipeData.swipeeId,
            status: "active",
          };
          
          match = await storage.createMatch(matchData);
          const swiper = await storage.getUser(swiperId);
          await storage.createNotification({
            userId: swipeData.swipeeId,
            type: "match",
            fromUserId: swiperId,
            message: `${swiper?.fullName ?? "Someone"} matched with you!`,
          });
          void sendPushToUsers([swipeData.swipeeId], {
            title: "New Match",
            body: `${swiper?.fullName ?? "Someone"} matched with you.`,
            data: {
              type: "match",
              matchId: match.id,
              fromUserId: swiperId,
            },
          });
        }
      }

      const updatedSwipeAllowance = await storage.getSwipeAllowance(swiperId);
      res.json({ swipe, match, swipeAllowance: updatedSwipeAllowance });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid swipe data", errors: error.errors });
      }
      throw error;
    }
  });

  app.get("/api/likes/received", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    const userId = req.user!.id;
    const premium = await storage.getPremiumStatus(userId);
    if (!premium?.isPremium) {
      return res.status(403).json({
        message: "Likes are a Premium feature.",
      });
    }

    const likerIds = await storage.getProfilesWhoLikedMe(userId);
    const users = await Promise.all(
      likerIds.map(async (likerId) => {
        const liker = await storage.getUser(likerId);
        if (!liker) return null;
        const profile = await storage.getProfile(likerId);
        return {
          ...liker,
          profile,
          distanceMiles: profile?.distancePreference || Math.floor(Math.random() * 20) + 1,
        };
      }),
    );

    res.json(users.filter(Boolean));
  });
  
  app.get("/api/matches", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    const userId = req.user!.id;
    const matches = await storage.getMatches(userId);
    
    // For each match, get the other user's info
    const matchesWithUserInfo = await Promise.all(
      matches.map(async (match) => {
        const otherUserId = match.user1Id === userId ? match.user2Id : match.user1Id;
        const otherUser = await storage.getUser(otherUserId);
        return { ...match, otherUser: toSafeUser(otherUser) };
      })
    );
    
    res.json(matchesWithUserInfo);
  });
  
  // Messages
  app.get("/api/matches/:matchId/messages", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    const userId = req.user!.id;
    const matchId = parseInt(req.params.matchId, 10);
    
    // Verify user is part of this match
    const match = await storage.getMatch(matchId);
    if (!match || (match.user1Id !== userId && match.user2Id !== userId)) {
      return res.status(403).json({ message: "Not authorized to access these messages" });
    }
    
    const messages = await storage.getMessages(matchId);
    res.json(messages);
  });
  
  app.post("/api/matches/:matchId/messages", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    try {
      const senderId = req.user!.id;
      const matchId = parseInt(req.params.matchId, 10);
      
      // Verify user is part of this match
      const match = await storage.getMatch(matchId);
      if (!match || (match.user1Id !== senderId && match.user2Id !== senderId)) {
        return res.status(403).json({ message: "Not authorized to send messages in this match" });
      }
      
      // Determine receiver ID (the other user in the match)
      const receiverId = match.user1Id === senderId ? match.user2Id : match.user1Id;
      
      const messageData = insertMessageSchema.parse({
        ...req.body,
        matchId,
        senderId,
        receiverId,
      });
      
      const message = await storage.createMessage(messageData);
      const sender = await storage.getUser(senderId);
      await storage.createNotification({
        userId: receiverId,
        type: "message",
        fromUserId: senderId,
        message: `${sender?.fullName ?? "Someone"} sent you a message`,
      });
      void sendPushToUsers([receiverId], {
        title: "New Message",
        body: `${sender?.fullName ?? "Someone"}: ${message.content.slice(0, 80)}`,
        data: {
          type: "message",
          matchId,
          fromUserId: senderId,
          messageId: message.id,
        },
      });
      res.status(201).json(message);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid message data", errors: error.errors });
      }
      throw error;
    }
  });

  // Tee Time Messages
  app.get("/api/tee-times/:teeTimeId/messages", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    const userId = req.user!.id;
    const teeTimeId = parseInt(req.params.teeTimeId, 10);

    // Verify user is part of this tee time
    const teeTime = await storage.getTeeTime(teeTimeId);
    if (!teeTime || (teeTime.createdBy !== userId && !teeTime.participants?.includes(userId))) {
      return res.status(403).json({ message: "Not authorized to access these messages" });
    }

    const messages = await storage.getTeeTimeMessages(teeTimeId);

    // Join messages with sender user data
    const messagesWithUsers = await Promise.all(
      messages.map(async (message) => {
        const sender = await storage.getUser(message.senderId);
        return {
          ...message,
          sender,
        };
      })
    );

    res.json(messagesWithUsers);
  });

  app.post("/api/tee-times/:teeTimeId/messages", async (req, res) => {
    console.log('=== POST /api/tee-times/:teeTimeId/messages ===');
    console.log('Params:', req.params);
    console.log('Body:', req.body);
    console.log('User authenticated:', req.isAuthenticated());
    
    if (!req.isAuthenticated()) {
      console.log('User not authenticated, returning 401');
      return res.sendStatus(401);
    }

    try {
      const senderId = req.user!.id;
      const teeTimeId = parseInt(req.params.teeTimeId, 10);
      
      console.log('senderId:', senderId);
      console.log('teeTimeId:', teeTimeId);

      // Validate tee time id
      if (Number.isNaN(teeTimeId)) {
        console.log('Invalid tee time id (NaN)');
        return res.status(400).json({ message: "Invalid tee time id" });
      }

      // Verify user is part of this tee time
      const teeTime = await storage.getTeeTime(teeTimeId);
      console.log('Found tee time:', teeTime);

      if (!teeTime) {
        console.log('Tee time not found');
        return res.status(404).json({ message: "Tee time not found" });
      }

      const isCreator = teeTime.createdBy === senderId;
      const isParticipant = teeTime.participants?.includes(senderId);
      console.log('isCreator:', isCreator, 'isParticipant:', isParticipant);

      if (!isCreator && !isParticipant) {
        console.log('User not authorized for this tee time');
        return res.status(403).json({ message: "Not authorized to send messages in this tee time" });
      }

      // Extract content from body
      const content = req.body.content;
      console.log('Content to save:', content, 'Type:', typeof content);
      
      if (!content || typeof content !== 'string' || content.trim().length === 0) {
        console.log('Content validation failed');
        return res.status(400).json({ message: "Message content is required" });
      }

      // Create message directly without Zod schema (simplify to find the issue)
      const messageData = {
        teeTimeId,
        senderId,
        content: content.trim(),
      };
      console.log('Message data to save:', messageData);

      const message = await storage.createTeeTimeMessage(messageData);
      console.log('Message created:', message);

      // Join with sender user data
      const sender = await storage.getUser(message.senderId);
      const messageWithUser = {
        ...message,
        sender,
      };

      const participantIds = new Set<number>([
        teeTime.createdBy,
        ...(teeTime.participants ?? []),
      ]);
      participantIds.delete(senderId);
      if (participantIds.size > 0) {
        void sendPushToUsers(Array.from(participantIds), {
          title: "Tee Time Chat",
          body: `${sender?.fullName ?? "Someone"} sent a tee time message`,
          data: {
            type: "tee_time_message",
            teeTimeId,
            senderId,
            messageId: message.id,
          },
        });
      }

      console.log('Returning message with user:', messageWithUser);
      res.status(201).json(messageWithUser);
    } catch (error) {
      console.error('Error creating tee time message:', error);
      res.status(500).json({ message: "Internal server error" });
    }
  });

  // Course routes
  app.get("/api/courses", async (_req, res) => {
    const courses = await storage.getCourses();
    res.json(courses);
  });
  
  app.get("/api/courses/:id", async (req, res) => {
    const courseId = parseInt(req.params.id, 10);
    const course = await storage.getCourse(courseId);
    
    if (!course) {
      return res.status(404).json({ message: "Course not found" });
    }
    
    res.json(course);
  });
  
  // Tee time routes
  app.get("/api/tee-times", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    const userId = req.user!.id;
    const teeTimes = await storage.getTeeTimes(userId);

    // Get course info and participant user info for each tee time
    const teeTimesWithInfo = await Promise.all(
      teeTimes.map(async (teeTime) => {
        const course = await storage.getCourse(teeTime.courseId);

        return { ...teeTime, course };
      })
    );

    res.json(teeTimesWithInfo);
  });

  app.get("/api/tee-times/invitations", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    const userId = req.user!.id;
    const pendingInvitations = await storage.getPendingInvitations(userId);
    const invitationsWithInfo = await Promise.all(
      pendingInvitations.map(async (teeTime) => {
        const course = await storage.getCourse(teeTime.courseId);
        return { ...teeTime, course };
      })
    );

    res.json(invitationsWithInfo);
  });
  
  app.post("/api/tee-times", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const requesterId = req.user!.id;
      const createdByOverrideRaw = req.body.createdBy;
      const createdByOverride =
        typeof createdByOverrideRaw === "number"
          ? createdByOverrideRaw
          : typeof createdByOverrideRaw === "string"
            ? parseInt(createdByOverrideRaw, 10)
            : NaN;
      const allowSimulatedCreatorOverride =
        process.env.NODE_ENV !== "production" &&
        req.body.simulateIncoming === true &&
        !Number.isNaN(createdByOverride) &&
        createdByOverride > 0;
      const createdBy = allowSimulatedCreatorOverride ? createdByOverride : requesterId;
      // Handle courseId that could be undefined, null, a number, or a numeric string
      const rawCourseId = req.body.courseId;
      const parsedCourseId =
        typeof rawCourseId === "string" ? parseInt(rawCourseId, 10) : rawCourseId;
      let courseId: number | undefined =
        typeof parsedCourseId === "number" && !isNaN(parsedCourseId) && parsedCourseId > 0
          ? parsedCourseId
          : undefined;

      console.log('Creating tee time - full body:', JSON.stringify(req.body, null, 2));
      console.log('rawCourseId:', rawCourseId, 'processed courseId:', courseId, 'courseName:', req.body.courseName);

      // If no courseId but courseName provided, create a new course
      const trimmedCourseName = typeof req.body.courseName === 'string' ? req.body.courseName.trim() : '';
      if (!courseId && trimmedCourseName && trimmedCourseName.length > 0) {
        console.log('Creating new course for:', trimmedCourseName);
        try {
          const courseData = insertCourseSchema.parse({
            name: trimmedCourseName,
            location: "Custom Location", // Default location for custom courses
          });

          const newCourse = await storage.createCourse(courseData);
          courseId = newCourse.id;
          console.log('Created course with ID:', courseId);
        } catch (courseError: any) {
          console.error('Failed to create course:', courseError);
          return res.status(400).json({ message: "Failed to create custom course", error: courseError.message });
        }
      }

      console.log('Final courseId before tee time creation:', courseId, typeof courseId);

      // Explicit validation that courseId is a valid positive number
      if (courseId === undefined || courseId === null || typeof courseId !== 'number' || isNaN(courseId) || courseId <= 0) {
        console.error('No valid courseId after processing. rawCourseId:', rawCourseId, 'courseName:', req.body.courseName);
        return res.status(400).json({
          message: "Course is required. Please select a course or enter a course name.",
          debug: { originalCourseId: rawCourseId, courseName: req.body.courseName }
        });
      }

      const rawParticipants = Array.isArray(req.body.participants) ? req.body.participants : [];
      const participantIds = rawParticipants
        .map((participantId: unknown) => {
          if (typeof participantId === "number") return participantId;
          if (typeof participantId === "string") return parseInt(participantId, 10);
          return NaN;
        })
        .filter((participantId: number) => !isNaN(participantId));

      const friendIds = Array.isArray(req.body.invitedFriendIds)
        ? req.body.invitedFriendIds.map((id: unknown) => String(id))
        : [];

      const rawInvitedParticipants = Array.isArray(req.body.invitedParticipants)
        ? req.body.invitedParticipants
        : [];

      const invitedParticipantsFromFriendIds = friendIds.map((id: string) => ({
        id,
        name: `Player ${id}`,
        status: "pending" as const,
      }));

      const normalizedInvitedParticipants = [
        ...rawInvitedParticipants,
        ...invitedParticipantsFromFriendIds,
      ]
        .filter((invited: any) => invited && invited.id)
        .map((invited: any) => ({
          id: String(invited.id),
          name: String(invited.name ?? `Player ${String(invited.id)}`),
          photo: invited.photo,
          handicap: invited.handicap,
          skillLevel: invited.skillLevel,
          status: invited.status ?? "pending",
        }))
        .filter(
          (invited: any, index: number, arr: any[]) =>
            arr.findIndex((candidate) => String(candidate.id) === String(invited.id)) === index
        );

      // Invitees should not appear in upcoming until accepted. Keep creator/explicit participants only.
      const normalizedParticipants = Array.from(
        new Set([createdBy, ...participantIds])
      ).filter((participantId) => {
        return !normalizedInvitedParticipants.some(
          (invited) => invited.status === "pending" && invited.id === String(participantId)
        );
      });

      console.log('Creating tee time with courseId:', courseId);
      const teeTimeData = insertTeeTimeSchema.parse({
        courseId: courseId,
        date: new Date(req.body.date),
        status: req.body.status || 'pending',
        createdBy,
        participants: normalizedParticipants,
        invitedParticipants: normalizedInvitedParticipants,
      });

      const teeTime = await storage.createTeeTime(teeTimeData);
      const inviter = await storage.getUser(createdBy);
      const invitedUserIds = normalizedInvitedParticipants
        .map((invited: any) => parseInt(String(invited.id), 10))
        .filter((id: number) => Number.isInteger(id) && id > 0);
      for (const invitedUserId of invitedUserIds) {
        await storage.createNotification({
          userId: invitedUserId,
          type: "tee_time_invitation",
          fromUserId: createdBy,
          message: `${inviter?.fullName ?? "Someone"} invited you to a tee time`,
        });
      }
      if (invitedUserIds.length > 0) {
        void sendPushToUsers(invitedUserIds, {
          title: "Tee Time Invitation",
          body: `${inviter?.fullName ?? "Someone"} invited you to a tee time.`,
          data: {
            type: "tee_time_invitation",
            teeTimeId: teeTime.id,
            fromUserId: createdBy,
          },
        });
      }
      res.status(201).json(teeTime);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid tee time data", errors: error.errors });
      }
      throw error;
    }
  });

  app.post("/api/tee-times/:teeTimeId/invitations/respond", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    const userId = req.user!.id;
    const teeTimeId = parseInt(req.params.teeTimeId, 10);
    const actionSchema = z.object({
      action: z.enum(["accepted", "declined"]),
    });

    if (isNaN(teeTimeId)) {
      return res.status(400).json({ message: "Invalid tee time id" });
    }

    try {
      const { action } = actionSchema.parse(req.body);
      const teeTime = await storage.getTeeTime(teeTimeId);
      if (!teeTime) {
        return res.status(404).json({ message: "Tee time not found" });
      }

      const invitedParticipants = (teeTime.invitedParticipants ?? []).map((invited) => ({
        ...invited,
        status: invited.status ?? "pending",
      }));
      const invitee = invitedParticipants.find(
        (invited) => invited.id === String(userId)
      );

      if (!invitee) {
        return res.status(403).json({ message: "Not authorized to respond to this invitation" });
      }

      const updated = await storage.respondToTeeTimeInvitation(
        teeTimeId,
        String(userId),
        action
      );

      if (!updated) {
        return res.status(404).json({ message: "Invitation not found" });
      }

      const responder = await storage.getUser(userId);
      await storage.createNotification({
        userId: teeTime.createdBy,
        type: "tee_time_invitation_response",
        fromUserId: userId,
        message: `${responder?.fullName ?? "Someone"} ${action} your tee time invitation`,
      });
      void sendPushToUsers([teeTime.createdBy], {
        title: "Tee Time Update",
        body: `${responder?.fullName ?? "Someone"} ${action} your invitation.`,
        data: {
          type: "tee_time_invitation_response",
          teeTimeId,
          fromUserId: userId,
          action,
        },
      });

      const course = await storage.getCourse(updated.courseId);
      res.json({ ...updated, course });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid invitation response", errors: error.errors });
      }
      throw error;
    }
  });

  // Get participants for a tee time
  app.get("/api/tee-times/:teeTimeId/participants", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    const userId = req.user!.id;
    const teeTimeId = parseInt(req.params.teeTimeId, 10);

    // Verify user is part of this tee time
    const teeTime = await storage.getTeeTime(teeTimeId);
    if (!teeTime || (teeTime.createdBy !== userId && !teeTime.participants?.includes(userId))) {
      return res.status(403).json({ message: "Not authorized to view participants" });
    }

    // Get all participant user details (real database users)
    const participantIds = [teeTime.createdBy, ...(teeTime.participants || [])];
    const uniqueParticipantIds = Array.from(new Set(participantIds)); // Remove duplicates

    const realParticipants = await Promise.all(
      uniqueParticipantIds.map(async (participantId) => {
        const user = await storage.getUser(participantId);
        const profile = await storage.getProfile(participantId);
        return {
          ...user,
          profile,
          distanceMiles: profile?.distancePreference || Math.floor(Math.random() * 20) + 1,
          isInvited: false // Flag to distinguish from invited participants
        };
      })
    );

    // Convert invited participants (non-database users) to same format
    const invitedParticipants = (teeTime.invitedParticipants || []).map(invited => ({
      id: invited.id,
      fullName: invited.name,
      profilePicture: invited.photo,
      handicap: invited.handicap,
      skillLevel: invited.skillLevel,
      isInvited: true // Flag to indicate this is an invited/mock participant
    }));

    // Combine both types of participants
    res.json([...realParticipants, ...invitedParticipants]);
  });
  
  // Post routes
  app.get("/api/posts", async (req, res) => {
    const posts = await storage.getPosts();
    
    // Get user info for each post
    const postsWithUserInfo = await Promise.all(
      posts.map(async (post) => {
        const user = await storage.getUser(post.userId);
        
        // Get course info if available
        let course = undefined;
        if (post.courseId) {
          course = await storage.getCourse(post.courseId);
        }
        
        // Get tagged users if available
        let taggedUsers: any[] = [];
        if (post.taggedUserIds && post.taggedUserIds.length > 0) {
          taggedUsers = await Promise.all(
            post.taggedUserIds.map(async (taggedUserId) => {
              return toSafeUser(await storage.getUser(taggedUserId));
            })
          );
          taggedUsers = taggedUsers.filter(u => u !== undefined);
        }
        
        // Get like and comment counts
        const likeCount = await storage.getLikeCount(post.id);
        const commentCount = await storage.getCommentCount(post.id);
        
        // Check if current user has liked (if authenticated)
        let hasLiked = false;
        if (req.isAuthenticated()) {
          hasLiked = await storage.hasUserLiked(post.id, req.user!.id);
        }
        
        return { ...post, user: toSafeUser(user), course, taggedUsers, likeCount, commentCount, hasLiked };
      })
    );
    
    res.json(postsWithUserInfo);
  });
  
  app.get("/api/users/:userId/posts", async (req, res) => {
    const userId = parseInt(req.params.userId, 10);
    const posts = await storage.getUserPosts(userId);
    
    // Get user info
    const user = await storage.getUser(userId);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    
    // Get course info for each post
    const postsWithInfo = await Promise.all(
      posts.map(async (post) => {
        let course = undefined;
        if (post.courseId) {
          course = await storage.getCourse(post.courseId);
        }
        
        return { ...post, user: toSafeUser(user), course };
      })
    );
    
    res.json(postsWithInfo);
  });
  
  app.post("/api/posts", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    try {
      const userId = req.user!.id;
      const currentUser = await storage.getUser(userId);
      
      const postData = insertPostSchema.parse({
        ...req.body,
        userId,
        playedDate: req.body.playedDate ? new Date(req.body.playedDate) : undefined,
        taggedUserIds: req.body.taggedUserIds || undefined,
        imageUrls: req.body.imageUrls || undefined,
      });
      
      const post = await storage.createPost(postData);
      
      // Create notifications for tagged users
      const taggedUserIds = Array.isArray(postData.taggedUserIds)
        ? postData.taggedUserIds.filter((id): id is number => typeof id === "number")
        : [];

      if (taggedUserIds.length > 0) {
        // Verify that all tagged users are friends (have an active match)
        const friends = await storage.getFriends(userId);
        const friendIds = friends.map(f => f.id);
        
        for (const taggedUserId of taggedUserIds) {
          // Only create notification if the tagged user is a friend
          if (friendIds.includes(taggedUserId)) {
            await storage.createNotification({
              userId: taggedUserId,
              type: "post_tag",
              postId: post.id,
              fromUserId: userId,
              message: `${currentUser?.fullName || 'Someone'} tagged you in a post`,
            });
          }
        }
      }
      
      res.status(201).json(post);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid post data", errors: error.errors });
      }
      throw error;
    }
  });
  
  // Friends routes (users who have matched with current user)
  app.get("/api/friends", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    const userId = req.user!.id;
    console.log(`Getting friends for user ${userId}`);
    
    const friends = await storage.getFriends(userId);
    console.log(`Found ${friends.length} friends for user ${userId}:`, friends.map(f => ({ id: f.id, name: f.fullName })));
    
    res.json(friends);
  });
  
  // Notification routes
  app.get("/api/notifications", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    const userId = req.user!.id;
    const notifications = await storage.getNotifications(userId);
    
    // Enrich notifications with user and post data
    const notificationsWithData = await Promise.all(
      notifications.map(async (notification) => {
        let fromUser = undefined;
        let post = undefined;
        
        if (notification.fromUserId) {
          fromUser = toSafeUser(await storage.getUser(notification.fromUserId));
        }
        if (notification.postId) {
          post = await storage.getPost(notification.postId);
        }
        
        return { ...notification, fromUser, post };
      })
    );
    
    res.json(notificationsWithData);
  });
  
  app.put("/api/notifications/:id/read", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    const notificationId = parseInt(req.params.id, 10);
    const notification = await storage.markNotificationRead(notificationId);
    
    if (!notification) {
      return res.status(404).json({ message: "Notification not found" });
    }
    
    res.json(notification);
  });
  
  // Edit post route
  app.put("/api/posts/:postId", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    try {
      const userId = req.user!.id;
      const postId = parseInt(req.params.postId, 10);
      
      // Get the post to verify ownership
      const existingPost = await storage.getPost(postId);
      if (!existingPost) {
        return res.status(404).json({ message: "Post not found" });
      }
      
      if (existingPost.userId !== userId) {
        return res.status(403).json({ message: "You can only edit your own posts" });
      }
      
      const updatedPost = await storage.updatePost(postId, {
        content: req.body.content,
        imageUrl: req.body.imageUrl,
        imageUrls: req.body.imageUrls,
        courseId: req.body.courseId,
        score: req.body.score,
        playedDate: req.body.playedDate ? new Date(req.body.playedDate) : undefined,
        taggedUserIds: req.body.taggedUserIds,
      });
      
      res.json(updatedPost);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid post data", errors: error.errors });
      }
      throw error;
    }
  });
  
  // Delete post route
  app.delete("/api/posts/:postId", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    const userId = req.user!.id;
    const postId = parseInt(req.params.postId, 10);
    
    // Get the post to verify ownership
    const existingPost = await storage.getPost(postId);
    if (!existingPost) {
      return res.status(404).json({ message: "Post not found" });
    }
    
    if (existingPost.userId !== userId) {
      return res.status(403).json({ message: "You can only delete your own posts" });
    }
    
    await storage.deletePost(postId);
    res.json({ success: true, message: "Post deleted" });
  });
  
  // Comment routes
  app.get("/api/posts/:postId/comments", async (req, res) => {
    const postId = parseInt(req.params.postId, 10);
    const comments = await storage.getComments(postId);
    
    // Enrich comments with user data
    const commentsWithUsers = await Promise.all(
      comments.map(async (comment) => {
        const user = await storage.getUser(comment.userId);
        return { ...comment, user: toSafeUser(user) };
      })
    );
    
    res.json(commentsWithUsers);
  });
  
  app.post("/api/posts/:postId/comments", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    try {
      const userId = req.user!.id;
      const postId = parseInt(req.params.postId, 10);
      
      const commentData = insertCommentSchema.parse({
        postId,
        userId,
        content: req.body.content,
      });
      
      const comment = await storage.createComment(commentData);
      const user = await storage.getUser(userId);
      
      res.status(201).json({ ...comment, user: toSafeUser(user) });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid comment data", errors: error.errors });
      }
      throw error;
    }
  });
  
  // Like routes
  app.get("/api/posts/:postId/likes", async (req, res) => {
    const postId = parseInt(req.params.postId, 10);
    const likeCount = await storage.getLikeCount(postId);
    
    let hasLiked = false;
    if (req.isAuthenticated()) {
      hasLiked = await storage.hasUserLiked(postId, req.user!.id);
    }
    
    res.json({ count: likeCount, hasLiked });
  });
  
  app.post("/api/posts/:postId/likes", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    const userId = req.user!.id;
    const postId = parseInt(req.params.postId, 10);
    
    const like = await storage.createLike({ postId, userId });
    const likeCount = await storage.getLikeCount(postId);
    
    res.status(201).json({ like, count: likeCount, hasLiked: true });
  });
  
  app.delete("/api/posts/:postId/likes", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    const userId = req.user!.id;
    const postId = parseInt(req.params.postId, 10);
    
    await storage.deleteLike(postId, userId);
    const likeCount = await storage.getLikeCount(postId);
    
    res.json({ count: likeCount, hasLiked: false });
  });
  
  // Get posts where user is tagged
  app.get("/api/tagged-posts", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    const userId = req.user!.id;
    const posts = await storage.getPosts();
    
    // Filter posts where user is tagged
    const taggedPosts = posts.filter(post => 
      post.taggedUserIds && post.taggedUserIds.includes(userId)
    );
    
    // Get user and course info for each post
    const postsWithInfo = await Promise.all(
      taggedPosts.map(async (post) => {
        const user = await storage.getUser(post.userId);
        let course = undefined;
        if (post.courseId) {
          course = await storage.getCourse(post.courseId);
        }
        return { ...post, user, course };
      })
    );
    
    res.json(postsWithInfo);
  });

  // ==========================================
  // Notification Preferences Routes
  // ==========================================
  
  // Get notification preferences for current user
  app.get("/api/notification-preferences", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    const userId = req.user!.id;
    const prefs = await storage.getNotificationPreferences(userId);
    
    // Return default preferences if none exist
    if (!prefs) {
      return res.json({
        newMatches: true,
        newMessages: true,
        teeTimeInvitations: true,
        profileInteractions: true,
        appNotifications: false,
      });
    }
    
    res.json(prefs);
  });
  
  // Update notification preferences for current user
  app.put("/api/notification-preferences", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    const userId = req.user!.id;
    const { newMatches, newMessages, teeTimeInvitations, profileInteractions, appNotifications } = req.body;
    
    const prefs = await storage.upsertNotificationPreferences(userId, {
      newMatches,
      newMessages,
      teeTimeInvitations,
      profileInteractions,
      appNotifications,
    });
    
    res.json(prefs);
  });
  
  // ==========================================
  // Push Token Routes
  // ==========================================
  
  // Register a push token for the current user
  app.post("/api/push-tokens", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    const userId = req.user!.id;
    const { token, platform, deviceInfo } = req.body;
    
    if (!token || !platform) {
      return res.status(400).json({ message: "Token and platform are required" });
    }
    
    const pushToken = await storage.createPushToken({
      userId,
      token,
      platform,
      deviceInfo,
    });
    
    res.status(201).json(pushToken);
  });
  
  // Remove a push token (e.g., on logout)
  app.delete("/api/push-tokens", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);
    
    const { token } = req.body;
    
    if (!token) {
      return res.status(400).json({ message: "Token is required" });
    }
    
    const deleted = await storage.deletePushToken(token);
    
    if (deleted) {
      res.json({ success: true });
    } else {
      res.status(404).json({ message: "Token not found" });
    }
  });

  const httpServer = createServer(app);

  return httpServer;
}
