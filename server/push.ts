import { storage } from "./storage";

const EXPO_PUSH_ENDPOINT = "https://exp.host/--/api/v2/push/send";
const MAX_RETRIES = 3;

type PushPayload = {
  title: string;
  body: string;
  data?: Record<string, unknown>;
};

type ExpoPushMessage = {
  to: string;
  sound: "default";
  title: string;
  body: string;
  data?: Record<string, unknown>;
};

function isExpoPushToken(token: string): boolean {
  return token.startsWith("ExpoPushToken[") || token.startsWith("ExponentPushToken[");
}

async function postExpoMessages(messages: ExpoPushMessage[]) {
  if (messages.length === 0) return [];

  const response = await fetch(EXPO_PUSH_ENDPOINT, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(messages),
  });

  if (!response.ok) {
    throw new Error(`Expo push request failed with status ${response.status}`);
  }

  const payload = await response.json() as { data?: any[] };
  return payload.data ?? [];
}

async function dispatchWithRetry(messages: ExpoPushMessage[]) {
  let attempt = 0;
  while (attempt < MAX_RETRIES) {
    try {
      return await postExpoMessages(messages);
    } catch (error) {
      attempt += 1;
      if (attempt >= MAX_RETRIES) throw error;
      await new Promise((resolve) => setTimeout(resolve, 500 * attempt));
    }
  }
  return [];
}

export async function sendPushToUsers(userIds: number[], payload: PushPayload): Promise<void> {
  const uniqueUserIds = Array.from(new Set(userIds.filter((id) => Number.isInteger(id) && id > 0)));
  if (uniqueUserIds.length === 0) return;

  const allTokens = await Promise.all(uniqueUserIds.map((userId) => storage.getPushTokens(userId)));
  const tokenToUserId = new Map<string, number>();
  for (let i = 0; i < uniqueUserIds.length; i += 1) {
    for (const token of allTokens[i]) {
      if (token.isActive) {
        tokenToUserId.set(token.token, uniqueUserIds[i]);
      }
    }
  }

  const expoTokens = Array.from(tokenToUserId.keys()).filter(isExpoPushToken);
  if (expoTokens.length === 0) return;

  const messages: ExpoPushMessage[] = expoTokens.map((token) => ({
    to: token,
    sound: "default",
    title: payload.title,
    body: payload.body,
    data: payload.data,
  }));

  const receipts = await dispatchWithRetry(messages);
  for (let i = 0; i < receipts.length; i += 1) {
    const receipt = receipts[i];
    if (receipt?.status !== "error") continue;

    const detailsError = receipt?.details?.error as string | undefined;
    if (detailsError !== "DeviceNotRegistered") continue;

    const token = expoTokens[i];
    if (token) {
      await storage.deactivatePushToken(token);
    }
  }
}
