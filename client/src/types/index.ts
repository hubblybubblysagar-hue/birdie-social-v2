import { User, Profile, Course, Match, Message, TeeTime, Post, TeeTimeMessage, Notification, Comment } from "@shared/schema";

export interface MatchWithUser extends Match {
  otherUser?: User;
}

export interface MessageWithUser extends Message {
  sender?: User;
}

export interface TeeTimeWithCourse extends TeeTime {
  course?: Course;
}

export interface TeeTimeMessageWithUser extends TeeTimeMessage {
  sender?: User;
}

export interface PostWithUserAndCourse extends Post {
  user?: User;
  course?: Course;
  taggedUsers?: User[];
  likeCount?: number;
  commentCount?: number;
  hasLiked?: boolean;
  imageUrls?: string[];
}

export interface CommentWithUser extends Comment {
  user?: User;
}

export interface UserWithProfile extends User {
  profile?: Profile;
  distanceMiles?: number;
}

export interface NotificationWithData extends Notification {
  fromUser?: User;
  post?: Post;
}