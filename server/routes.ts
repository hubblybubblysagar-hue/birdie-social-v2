import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { setupAuth } from "./auth";
import { insertProfileSchema, insertSwipeSchema, insertMatchSchema, insertMessageSchema, insertTeeTimeMessageSchema, insertTeeTimeSchema, insertPostSchema, insertNotificationSchema, insertCourseSchema, insertCommentSchema, insertLikeSchema } from "@shared/schema";
import { z } from "zod";

export async function registerRoutes(app: Express): Promise<Server> {
  // set up authentication routes
  setupAuth(app);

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
      const updatedUser = await storage.updateUser(userId, req.body);
      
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
        }
      }
      
      res.json({ swipe, match });
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid swipe data", errors: error.errors });
      }
      throw error;
    }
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
        return { ...match, otherUser };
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
  
  app.post("/api/tee-times", async (req, res) => {
    if (!req.isAuthenticated()) return res.sendStatus(401);

    try {
      const createdBy = req.user!.id;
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

      console.log('Creating tee time with courseId:', courseId);
      const teeTimeData = insertTeeTimeSchema.parse({
        courseId: courseId,
        date: new Date(req.body.date),
        status: req.body.status || 'pending',
        createdBy,
        participants: req.body.participants || [],
        invitedParticipants: req.body.invitedParticipants || [],
      });

      const teeTime = await storage.createTeeTime(teeTimeData);
      res.status(201).json(teeTime);
    } catch (error) {
      if (error instanceof z.ZodError) {
        return res.status(400).json({ message: "Invalid tee time data", errors: error.errors });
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
    const uniqueParticipantIds = [...new Set(participantIds)]; // Remove duplicates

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
              return await storage.getUser(taggedUserId);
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
        
        return { ...post, user, course, taggedUsers, likeCount, commentCount, hasLiked };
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
        
        return { ...post, user, course };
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
      if (postData.taggedUserIds && postData.taggedUserIds.length > 0) {
        // Verify that all tagged users are friends (have an active match)
        const friends = await storage.getFriends(userId);
        const friendIds = friends.map(f => f.id);
        
        for (const taggedUserId of postData.taggedUserIds) {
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
          fromUser = await storage.getUser(notification.fromUserId);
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
        return { ...comment, user };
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
      
      res.status(201).json({ ...comment, user });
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
