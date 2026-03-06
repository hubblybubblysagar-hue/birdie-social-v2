import type { User as AppUser } from "@shared/schema";

declare global {
  namespace Express {
    interface Request {
      user?: AppUser;
      isAuthenticated: () => boolean;
    }
  }
}

export {};
