/**
 * React hook for using the notification service
 */

import { useEffect, useCallback, useState } from 'react';
import {
  initializeNotifications,
  getPermissionState,
  requestNotificationPermission,
  NotificationHelpers,
  type NotificationPermissionState,
} from '@/lib/notifications';

export function useNotifications() {
  const [permissionState, setPermissionState] = useState<NotificationPermissionState | null>(null);

  // Initialize notifications on mount
  useEffect(() => {
    const cleanup = initializeNotifications();
    setPermissionState(getPermissionState());
    return cleanup;
  }, []);

  // Request permission
  const requestPermission = useCallback(async () => {
    const result = await requestNotificationPermission();
    setPermissionState(getPermissionState());
    return result;
  }, []);

  // Notification sending functions
  const notifyNewMatch = useCallback((matchName: string, matchId?: string) => {
    return NotificationHelpers.newMatch(matchName, matchId);
  }, []);

  const notifyNewMessage = useCallback((senderName: string, preview: string, matchId?: string) => {
    return NotificationHelpers.newMessage(senderName, preview, matchId);
  }, []);

  const notifyTeeTimeInvitation = useCallback((inviterName: string, courseName: string, date: string, teeTimeId?: number) => {
    return NotificationHelpers.teeTimeInvitation(inviterName, courseName, date, teeTimeId);
  }, []);

  const notifyTeeTimeConfirmed = useCallback((courseName: string, date: string, teeTimeId?: number) => {
    return NotificationHelpers.teeTimeConfirmed(courseName, date, teeTimeId);
  }, []);

  const notifyProfileLike = useCallback((likerName: string) => {
    return NotificationHelpers.profileLike(likerName);
  }, []);

  const notifyProfileView = useCallback((viewerName: string) => {
    return NotificationHelpers.profileView(viewerName);
  }, []);

  const notifyPostTag = useCallback((taggerName: string, postId?: number) => {
    return NotificationHelpers.postTag(taggerName, postId);
  }, []);

  const notifyPostLike = useCallback((likerName: string, postId?: number) => {
    return NotificationHelpers.postLike(likerName, postId);
  }, []);

  const notifyPostComment = useCallback((commenterName: string, preview: string, postId?: number) => {
    return NotificationHelpers.postComment(commenterName, preview, postId);
  }, []);

  return {
    permissionState,
    requestPermission,
    notifyNewMatch,
    notifyNewMessage,
    notifyTeeTimeInvitation,
    notifyTeeTimeConfirmed,
    notifyProfileLike,
    notifyProfileView,
    notifyPostTag,
    notifyPostLike,
    notifyPostComment,
  };
}





