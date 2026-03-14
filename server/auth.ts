import { Express } from "express";
import type { Request, Response, NextFunction } from "express";
import rateLimit from "express-rate-limit";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "crypto";
import { storage } from "./storage";
import { User as SelectUser } from "@shared/schema";

declare global {
  namespace Express {
    interface User extends SelectUser {}
  }
}

type SafeUser = Omit<SelectUser, "password">;

function toSafeUser(user: SelectUser): SafeUser {
  const { password, ...safeUser } = user;
  return safeUser;
}

const supabaseUrl = process.env.SUPABASE_URL ?? "";
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const hasSupabaseConfig = Boolean(supabaseUrl && supabaseServiceRoleKey);
const e2eBypassAuthEnabled = process.env.NODE_ENV !== "production" && process.env.E2E_BYPASS_AUTH === "true";
const localUiAuthBypassEnabled =
  process.env.NODE_ENV !== "production" && process.env.LOCAL_UI_AUTH_BYPASS === "true";
const e2eTestSecret = process.env.E2E_TEST_SECRET ?? "";
const supabaseAdmin = hasSupabaseConfig
  ? createClient(supabaseUrl, supabaseServiceRoleKey, { auth: { persistSession: false } })
  : null;
const localUiSessions = new Map<string, number>();
const localUiPhoneChallenges = new Map<
  number,
  { phoneNumber: string; code: string; expiresAt: number; attemptsRemaining: number }
>();

function createLocalUiSessionToken(userId: number): string {
  const token = `local-ui-${randomUUID()}`;
  localUiSessions.set(token, userId);
  return token;
}

function generateOtpCode(): string {
  return Math.floor(100000 + Math.random() * 900000).toString();
}

export function setupAuth(app: Express) {
  const authLimiter = rateLimit({
    windowMs: Number(process.env.AUTH_RATE_LIMIT_WINDOW_MS ?? 15 * 60 * 1000),
    max: Number(process.env.AUTH_RATE_LIMIT_MAX ?? 30),
    standardHeaders: true,
    legacyHeaders: false,
  });

  app.use((req: Request, _res: Response, next: NextFunction) => {
    if (!req.isAuthenticated) {
      req.isAuthenticated = () => Boolean(req.user);
    }
    next();
  });

  app.use(async (req: Request, _res: Response, next: NextFunction) => {
    if (!localUiAuthBypassEnabled) return next();
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) return next();

    const token = authHeader.slice("Bearer ".length).trim();
    const userId = localUiSessions.get(token);
    if (!userId) return next();

    const user = await storage.getUser(userId);
    if (user) req.user = user;
    next();
  });

  if (e2eBypassAuthEnabled) {
    app.use(async (req: Request, _res: Response, next: NextFunction) => {
      const e2eUserIdRaw = req.headers["x-e2e-user-id"];
      const e2eUserId = typeof e2eUserIdRaw === "string" ? parseInt(e2eUserIdRaw, 10) : NaN;
      if (!Number.isInteger(e2eUserId) || e2eUserId <= 0) return next();

      const user = await storage.getUser(e2eUserId);
      if (user) {
        req.user = user;
      }
      next();
    });

    app.post("/api/e2e/users", async (req, res) => {
      const requestSecret = req.headers["x-e2e-secret"];
      if (!e2eTestSecret || requestSecret !== e2eTestSecret) {
        return res.status(401).json({ message: "Invalid E2E secret" });
      }

      const suffix = Math.random().toString(36).slice(2, 8);
      const fullName = req.body?.fullName ? String(req.body.fullName) : `E2E User ${suffix}`;
      const username = req.body?.username ? String(req.body.username) : `e2e_${suffix}`;
      const email = req.body?.email ? String(req.body.email) : `e2e_${suffix}@example.com`;

      const created = await storage.createUser({
        username,
        email,
        password: "e2e-only",
        fullName,
        phoneVerificationRequired: false,
        phoneVerifiedAt: new Date(),
      } as any);

      const updated = await storage.updateUser(created.id, {
        phoneVerificationRequired: false,
        phoneVerifiedAt: new Date(),
      });

      res.status(201).json(toSafeUser(updated ?? created));
    });
  }

  app.use(async (req: Request, _res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization;
    if (!supabaseAdmin || !authHeader || !authHeader.startsWith("Bearer ")) {
      return next();
    }

    const token = authHeader.slice("Bearer ".length).trim();
    if (!token) return next();

    const { data, error } = await supabaseAdmin.auth.getUser(token);
    if (error || !data.user) return next();

    const authUser = data.user;
    const appUser = await storage.upsertUserFromAuth({
      authUserId: authUser.id,
      email: authUser.email ?? `user_${authUser.id}@example.com`,
      fullName: (authUser.user_metadata?.full_name as string | undefined) ?? null,
      phoneNumber: authUser.phone ?? null,
    });

    req.user = appUser;
    next();
  });

  app.post("/api/auth/register", authLimiter, async (req, res) => {
    try {
      if (!supabaseAdmin) {
        if (!localUiAuthBypassEnabled) {
          return res.status(500).json({
            message: "Supabase is not configured (set LOCAL_UI_AUTH_BYPASS=true for local UI testing)",
          });
        }

        const { email, password, fullName, username } = req.body ?? {};
        if (!email || !password || !fullName || !username) {
          return res.status(400).json({ message: "Email, password, full name, and username are required" });
        }

        const existingEmail = await storage.getUserByEmail(email);
        if (existingEmail) {
          return res.status(400).json({ message: "Email already exists" });
        }
        const existingUsername = await storage.getUserByUsername(username);
        if (existingUsername) {
          return res.status(400).json({ message: "Username already exists" });
        }

        const user = await storage.createUser({
          email,
          password,
          fullName,
          username,
        } as any);

        return res.status(201).json(toSafeUser(user));
      }

      const { email, password, fullName, username } = req.body ?? {};
      if (!email || !password || !fullName || !username) {
        return res.status(400).json({ message: "Email, password, full name, and username are required" });
      }

      const existingUsername = await storage.getUserByUsername(username);
      if (existingUsername) {
        return res.status(400).json({ message: "Username already exists" });
      }

      const { data, error } = await supabaseAdmin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { full_name: fullName },
      });

      if (error || !data.user) {
        return res.status(400).json({ message: error?.message ?? "Unable to create account" });
      }

      const user = await storage.createUser({
        authUserId: data.user.id,
        email,
        username,
        password: "supabase-managed",
        fullName,
        phoneNumber: data.user.phone ?? undefined,
      });

      res.status(201).json(toSafeUser(user));
    } catch (err) {
      const message = err instanceof Error ? err.message : "Registration failed";
      console.error("[auth] register error:", message, err instanceof Error ? err.stack : "");
      res.status(500).json({ message: "Registration failed. Please try again." });
    }
  });

  app.post("/api/auth/login", authLimiter, async (req, res) => {
    if (!supabaseAdmin) {
      if (!localUiAuthBypassEnabled) {
        return res.status(500).json({
          message: "Supabase is not configured (set LOCAL_UI_AUTH_BYPASS=true for local UI testing)",
        });
      }
      const { email, password } = req.body ?? {};
      if (!email || !password) {
        return res.status(400).json({ message: "Email and password are required" });
      }

      const user = await storage.getUserByEmail(email);
      if (!user || user.password !== password) {
        return res.status(401).json({ message: "Invalid credentials" });
      }

      const accessToken = createLocalUiSessionToken(user.id);
      return res.json({
        user: toSafeUser(user),
        session: {
          accessToken,
          refreshToken: null,
          expiresAt: null,
        },
      });
    }
    const { email, password } = req.body ?? {};
    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const { data, error } = await supabaseAdmin.auth.signInWithPassword({ email, password });
    if (error || !data.user || !data.session) {
      return res.status(401).json({ message: error?.message ?? "Invalid credentials" });
    }

    const appUser = await storage.upsertUserFromAuth({
      authUserId: data.user.id,
      email: data.user.email ?? email,
      fullName: (data.user.user_metadata?.full_name as string | undefined) ?? null,
      phoneNumber: data.user.phone ?? null,
    });

    res.json({
      user: toSafeUser(appUser),
      session: {
        accessToken: data.session.access_token,
        refreshToken: data.session.refresh_token,
        expiresAt: data.session.expires_at,
      },
    });
  });

  app.post("/api/auth/logout", (_req, res) => {
    if (localUiAuthBypassEnabled) {
      const authHeader = _req.headers.authorization;
      if (authHeader?.startsWith("Bearer ")) {
        const token = authHeader.slice("Bearer ".length).trim();
        localUiSessions.delete(token);
      }
    }
    // Supabase tokens are revoked from client side.
    res.sendStatus(200);
  });

  app.get("/api/auth/session", (req, res) => {
    if (!req.user) return res.sendStatus(401);
    res.json({ user: toSafeUser(req.user) });
  });

  app.post("/api/auth/phone/send", authLimiter, async (req, res) => {
    if (!supabaseAdmin) {
      if (!localUiAuthBypassEnabled) {
        return res.status(500).json({ message: "Supabase is not configured" });
      }
      if (!req.user) return res.sendStatus(401);
      const { phoneNumber } = req.body ?? {};
      if (!phoneNumber) {
        return res.status(400).json({ message: "Phone number is required" });
      }
      await storage.updateUser(req.user.id, { phoneNumber });
      const code = generateOtpCode();
      localUiPhoneChallenges.set(req.user.id, {
        phoneNumber,
        code,
        expiresAt: Date.now() + 10 * 60 * 1000,
        attemptsRemaining: 5,
      });
      console.log(`[LOCAL_UI_AUTH_BYPASS] OTP for user ${req.user.id} (${phoneNumber}): ${code}`);
      return res.json({ success: true, bypass: true, devCode: code });
    }
    if (!req.user) return res.sendStatus(401);

    const { phoneNumber } = req.body ?? {};
    if (!phoneNumber) {
      return res.status(400).json({ message: "Phone number is required" });
    }

    if (!req.user.authUserId) {
      return res.status(400).json({ message: "Missing linked auth identity for this account" });
    }

    const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(req.user.authUserId, {
      phone: phoneNumber,
      phone_confirm: false,
    });
    if (updateError) {
      return res.status(400).json({ message: updateError.message });
    }

    const { error } = await supabaseAdmin.auth.signInWithOtp({
      phone: phoneNumber,
      options: {
        shouldCreateUser: false,
      },
    });

    if (error) {
      return res.status(400).json({ message: error.message });
    }

    await storage.updateUser(req.user.id, { phoneNumber });
    res.json({ success: true });
  });

  app.post("/api/auth/phone/verify", authLimiter, async (req, res) => {
    if (!supabaseAdmin) {
      if (!localUiAuthBypassEnabled) {
        return res.status(500).json({ message: "Supabase is not configured" });
      }
      if (!req.user) return res.sendStatus(401);
      const { phoneNumber, code } = req.body ?? {};
      if (!phoneNumber || !code) {
        return res.status(400).json({ message: "Phone number and code are required" });
      }

      const challenge = localUiPhoneChallenges.get(req.user.id);
      if (!challenge || challenge.phoneNumber !== phoneNumber) {
        return res.status(400).json({ message: "No verification code requested for this phone number" });
      }
      if (Date.now() > challenge.expiresAt) {
        localUiPhoneChallenges.delete(req.user.id);
        return res.status(400).json({ message: "Verification code expired. Please request a new one." });
      }
      if (challenge.code !== code) {
        challenge.attemptsRemaining -= 1;
        if (challenge.attemptsRemaining <= 0) {
          localUiPhoneChallenges.delete(req.user.id);
          return res.status(400).json({ message: "Too many invalid attempts. Request a new code." });
        }
        localUiPhoneChallenges.set(req.user.id, challenge);
        return res.status(400).json({
          message: `Invalid verification code. ${challenge.attemptsRemaining} attempts remaining.`,
        });
      }

      const updated = await storage.updateUser(req.user.id, {
        phoneNumber,
        phoneVerifiedAt: new Date(),
        phoneVerificationRequired: false,
      });

      localUiPhoneChallenges.delete(req.user.id);

      return res.json({ success: true, user: updated ? toSafeUser(updated) : null, bypass: true });
    }
    if (!req.user) return res.sendStatus(401);

    const { phoneNumber, code } = req.body ?? {};
    if (!phoneNumber || !code) {
      return res.status(400).json({ message: "Phone number and code are required" });
    }

    const { error } = await supabaseAdmin.auth.verifyOtp({
      phone: phoneNumber,
      token: code,
      type: "sms",
    });

    if (error) {
      return res.status(400).json({ message: error.message });
    }

    const updated = await storage.updateUser(req.user.id, {
      phoneNumber,
      phoneVerifiedAt: new Date(),
      phoneVerificationRequired: false,
    });

    res.json({ success: true, user: updated ? toSafeUser(updated) : null });
  });

  app.get("/api/user", (req, res) => {
    if (!req.user) return res.sendStatus(401);
    res.json(toSafeUser(req.user));
  });
  
  app.get("/api/check-auth", (req, res) => {
    if (req.user) {
      res.json({ authenticated: true, user: toSafeUser(req.user) });
    } else {
      res.json({ authenticated: false });
    }
  });
}
