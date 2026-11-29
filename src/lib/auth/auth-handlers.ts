import { createHash, randomUUID, timingSafeEqual } from "node:crypto";
import type { NextFunction, Response } from "express";
import { env } from "../../env.ts";
import {
  getUserByEmail,
  getUserByGoogleSub,
  insertGoogleUser,
} from "../../modules/user/user.service.ts";
import type { AuthRequest } from "../../types";
import { verifyGoogleCode } from "./google.ts";
import {
  endSession,
  extendSession,
  isSessionCurrent,
  pruneSessions,
  storeSession,
} from "./sessions.ts";
import { bearerToken, REFRESH_MAX_AGE_MS, signTokens, verifyToken } from "./tokens.ts";

const sha256 = (value: string) => createHash("sha256").update(value).digest();

const masterKey =
  env.NODE_ENV === "development" && env.MASTER_KEY ? sha256(env.MASTER_KEY) : undefined;

// Equal-length digests, so any token length compares in constant time.
export const allowsDevMasterKey = (token?: string) =>
  !!token && !!masterKey && timingSafeEqual(sha256(token), masterKey);

const sessionExpiry = () => new Date(Date.now() + REFRESH_MAX_AGE_MS);

const startSession = async (userId: number) => {
  const sessionId = randomUUID();
  await Promise.all([pruneSessions(userId), storeSession(userId, sessionId, sessionExpiry())]);
  return signTokens({ userId, sessionId });
};

/** The user behind an access token, while its session hasn't been revoked. */
const authenticate = async (token: string) => {
  if (allowsDevMasterKey(token)) return (await getUserByEmail(env.MASTER_TEST_EMAIL))?.id;

  const session = await verifyToken("access", token);
  if (session && (await isSessionCurrent(session))) return session.userId;
};

export const loginWithGoogle = async (code: string, codeVerifier: string) => {
  const account = await verifyGoogleCode(code, codeVerifier);
  if (!account) return;

  const user = (await getUserByGoogleSub(account.googleSub)) ?? (await insertGoogleUser(account));
  // No user: the email belongs to an account already linked to another Google ID.
  if (user) return startSession(user.id);
};

/** Slides the session: new tokens for the same session ID. Never revokes, since the FE refreshes in parallel. */
export const refreshSession = async (refreshToken?: string) => {
  const session = await verifyToken("refresh", refreshToken);
  if (session && (await extendSession(session, sessionExpiry()))) return signTokens(session);
};

/** Ends this device's session, named by the refresh token or else the access token. */
export const logoutSession = async (accessToken?: string, refreshToken?: string) => {
  const session =
    (await verifyToken("refresh", refreshToken)) ?? (await verifyToken("access", accessToken));
  if (session) await endSession(session);
};

export const userSetter = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const token = bearerToken(req.header("Authorization"));
  if (!token) {
    res.status(401).json({ success: false, error: "Missing access token" });
    return;
  }

  try {
    const userId = await authenticate(token);
    if (!userId) {
      res.status(401).json({ success: false, error: "Unauthorized" });
      return;
    }

    req.userId = userId;
    next();
  } catch (error) {
    console.error("Auth failed", error instanceof Error ? error.name : "unknown");
    res.status(500).json({ success: false, error: "Internal Server Error" });
  }
};
