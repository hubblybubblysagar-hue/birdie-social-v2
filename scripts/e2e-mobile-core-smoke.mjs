const baseUrl = process.env.E2E_BASE_URL ?? "http://127.0.0.1:5000";
const e2eSecret = process.env.E2E_TEST_SECRET ?? "dev-e2e-secret";

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

async function request(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, options);
  let body = null;
  const text = await response.text();
  try {
    body = text ? JSON.parse(text) : null;
  } catch {
    body = text;
  }
  if (!response.ok) {
    throw new Error(`${options.method ?? "GET"} ${path} failed: ${response.status} ${JSON.stringify(body)}`);
  }
  return body;
}

async function createE2eUser(label) {
  return request("/api/e2e/users", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-e2e-secret": e2eSecret,
    },
    body: JSON.stringify({
      fullName: `${label} User`,
    }),
  });
}

function authHeaders(userId) {
  return {
    "Content-Type": "application/json",
    "x-e2e-user-id": String(userId),
  };
}

async function run() {
  const health = await request("/api/health");
  assert(health?.ok === true, "Health check failed");

  const userA = await createE2eUser("Alpha");
  const userB = await createE2eUser("Bravo");
  assert(userA?.id && userB?.id, "Failed to create E2E users");

  await request("/api/user", {
    method: "PUT",
    headers: authHeaders(userA.id),
    body: JSON.stringify({
      age: 29,
      location: "Austin, TX",
      bio: "Alpha test user",
    }),
  });
  await request("/api/user", {
    method: "PUT",
    headers: authHeaders(userB.id),
    body: JSON.stringify({
      age: 30,
      location: "Austin, TX",
      bio: "Bravo test user",
    }),
  });

  await request("/api/profile", {
    method: "POST",
    headers: authHeaders(userA.id),
    body: JSON.stringify({
      preferredCourses: ["Austin CC"],
      availability: ["Sat"],
      location: "Austin, TX",
      distancePreference: 10,
    }),
  });
  await request("/api/profile", {
    method: "POST",
    headers: authHeaders(userB.id),
    body: JSON.stringify({
      preferredCourses: ["Austin CC"],
      availability: ["Sun"],
      location: "Austin, TX",
      distancePreference: 15,
    }),
  });

  const deck = await request("/api/profiles", {
    method: "GET",
    headers: {
      "x-e2e-user-id": String(userA.id),
    },
  });
  assert(Array.isArray(deck), "Profiles response is not an array");
  assert(deck.some((candidate) => candidate.id === userB.id), "Expected userB in userA swipe deck");

  await request("/api/swipe", {
    method: "POST",
    headers: authHeaders(userA.id),
    body: JSON.stringify({ swipeeId: userB.id, direction: "right" }),
  });
  const swipeBack = await request("/api/swipe", {
    method: "POST",
    headers: authHeaders(userB.id),
    body: JSON.stringify({ swipeeId: userA.id, direction: "right" }),
  });
  assert(swipeBack?.match?.id, "Expected reciprocal swipe to create match");

  const matches = await request("/api/matches", {
    method: "GET",
    headers: {
      "x-e2e-user-id": String(userA.id),
    },
  });
  assert(Array.isArray(matches) && matches.length > 0, "Expected at least one match for userA");
  const matchId = matches[0].id;

  await request(`/api/matches/${matchId}/messages`, {
    method: "POST",
    headers: authHeaders(userA.id),
    body: JSON.stringify({ content: "E2E hello from Alpha" }),
  });
  const messages = await request(`/api/matches/${matchId}/messages`, {
    method: "GET",
    headers: {
      "x-e2e-user-id": String(userB.id),
    },
  });
  assert(Array.isArray(messages) && messages.length > 0, "Expected match messages to be persisted");

  const teeTime = await request("/api/tee-times", {
    method: "POST",
    headers: authHeaders(userA.id),
    body: JSON.stringify({
      date: new Date(Date.now() + 86400000).toISOString(),
      status: "pending",
      courseName: "E2E Golf Club",
      invitedFriendIds: [String(userB.id)],
    }),
  });
  assert(teeTime?.id, "Expected tee time creation");

  const invitations = await request("/api/tee-times/invitations", {
    method: "GET",
    headers: {
      "x-e2e-user-id": String(userB.id),
    },
  });
  assert(Array.isArray(invitations) && invitations.some((item) => item.id === teeTime.id), "Expected pending invitation for userB");

  await request(`/api/tee-times/${teeTime.id}/invitations/respond`, {
    method: "POST",
    headers: authHeaders(userB.id),
    body: JSON.stringify({ action: "accepted" }),
  });

  const userBTeeTimes = await request("/api/tee-times", {
    method: "GET",
    headers: {
      "x-e2e-user-id": String(userB.id),
    },
  });
  assert(Array.isArray(userBTeeTimes) && userBTeeTimes.some((item) => item.id === teeTime.id), "Expected accepted tee time to appear for invitee");

  console.log("E2E mobile core smoke test passed.");
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
