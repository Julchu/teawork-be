import cookieParser from "cookie-parser";
import express, { type Express, type NextFunction, type Request, type Response } from "express";
import createError, { type HttpError } from "http-errors";
import logger from "morgan";
import { env } from "./env.ts";
import { userSetter } from "./lib/auth/auth-handlers.ts";
import { ipLimit, refreshLimit, userLimit } from "./lib/auth/rate-limit.ts";
import { cafeRouter } from "./modules/cafe/cafe.routes.ts";
import { geoRouter } from "./modules/geo/geo.routes.ts";
import { userRouter } from "./modules/user/user.routes.ts";

const app: Express = express();

// Proxy hops in front of the API, so req.ip is the visitor's address.
if (env.TRUST_PROXY) app.set("trust proxy", env.TRUST_PROXY === "true" || Number(env.TRUST_PROXY));

app.use(logger("dev"));
app.use(express.json());
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());

// Signed-in routes are limited per user after userSetter.
app.use(["/user/login", "/user/logout"], ipLimit);
app.use("/user/refresh", refreshLimit);

app.get("/health", (_req, res) => {
  res.json({ success: true });
});

app.use("/user", userRouter);

const protectedRoutes = express.Router();
protectedRoutes.use(userSetter, userLimit);
protectedRoutes.use("/geo", geoRouter);
protectedRoutes.use("/cafes", cafeRouter);
app.use("/", protectedRoutes);

app.use((_req: Request, _res: Response, next: NextFunction) => {
  next(createError(404));
});

app.use((err: HttpError, req: Request, res: Response, _next: NextFunction) => {
  res.locals.message = err.message;
  res.locals.error = req.app.get("env") === "development" ? err : {};

  res.status(err.status || 500).json({ message: err.message });
});

export default app;