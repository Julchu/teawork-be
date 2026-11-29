import { type Response, type Router, Router as createRouter } from "express";
import { getUserById, updateUser } from "./user.service.ts";
import type { AuthRequest } from "../../types";
import type { InsertPublicUser } from "../../db/schemas/user.schema.ts";
import {
  loginWithGoogle,
  logoutSession,
  refreshSession,
  userSetter,
} from "../../lib/auth/auth-handlers.ts";
import { clearAuthCookies, setAuthCookies } from "../../lib/auth/cookies.ts";
import { userLimit } from "../../lib/auth/rate-limit.ts";
import { bearerToken } from "../../lib/auth/tokens.ts";

export const userRouter: Router = createRouter();

userRouter.get("/", userSetter, userLimit, async (req: AuthRequest, res) => {
  if (!req.userId) {
    res.status(401).json({ success: false, error: "Invalid user ID" });
    return;
  }

  try {
    const user = await getUserById(req.userId);
    res.json({ success: true, data: user ?? null });
  } catch (error) {
    console.error("Failed to get user", error);
    res.status(500).json({ success: false, error: "Internal Server Error" });
  }
});

userRouter.patch(
  "/update",
  userSetter,
  userLimit,
  async (req: AuthRequest<unknown, unknown, { user: InsertPublicUser }>, res: Response) => {
    if (!req.userId) {
      res.status(401).json({ success: false, error: "Invalid user ID" });
      return;
    }

    try {
      const updatedUser = await updateUser(req.userId, req.body.user);
      res.status(200).json({
        success: true,
        data: updatedUser,
      });
    } catch (error) {
      console.error("Failed to update user", error);
      res.status(500).json({ success: false, error: "Internal Server Error" });
    }
  },
);

userRouter.post("/login/google", async (req, res) => {
  const code = req.body?.code;
  const codeVerifier = req.body?.codeVerifier;

  if (typeof code !== "string" || !code || typeof codeVerifier !== "string" || !codeVerifier) {
    res.status(400).json({ success: false, error: "Missing authorization code" });
    return;
  }

  try {
    const tokens = await loginWithGoogle(code, codeVerifier);
    if (!tokens) {
      res.status(401).json({ success: false, error: "Unauthorized" });
      return;
    }

    setAuthCookies(res, tokens);
    res.status(200).json({ success: true });
  } catch (error) {
    console.error("Failed to login", error instanceof Error ? error.name : "unknown");
    res.status(500).json({ success: false, error: "Internal Server Error" });
  }
});

userRouter.post("/refresh", async (req, res) => {
  try {
    const tokens = await refreshSession(bearerToken(req.header("Authorization")));
    if (!tokens) {
      clearAuthCookies(res);
      res.status(401).json({ success: false, error: "Unauthorized" });
      return;
    }

    setAuthCookies(res, tokens);
    res.status(200).json({ success: true });
  } catch (error) {
    console.error("Failed to refresh session", error instanceof Error ? error.name : "unknown");
    res.status(500).json({ success: false, error: "Internal Server Error" });
  }
});

userRouter.post("/logout", async (req, res) => {
  clearAuthCookies(res);
  try {
    await logoutSession(
      bearerToken(req.header("Authorization")),
      req.header("x-refresh-token")?.trim(),
    );
    res.status(200).json({ success: true, data: null });
  } catch (error) {
    console.error("Failed to revoke session", error instanceof Error ? error.name : "unknown");
    res.status(500).json({ success: false, error: "Internal Server Error" });
  }
});
