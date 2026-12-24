import jwt from "jsonwebtoken";
import env from "../config/env.js";
import AppError from "../utils/AppError.js";
import asyncHandler from "../utils/asyncHandler.js";
import User from "../modules/users/user.model.js";

export default asyncHandler(async function authenticate(req, _res, next) {
  const authorization = req.get("authorization");
  if (!authorization?.startsWith("Bearer ")) {
    throw new AppError(401, "Authentication required");
  }

  let payload;
  try {
    payload = jwt.verify(authorization.slice(7), env.JWT_SECRET, {
      algorithms: ["HS256"]
    });
  } catch {
    throw new AppError(401, "Invalid or expired token");
  }

  if (
    typeof payload === "string" ||
    typeof payload.sub !== "string" ||
    !Number.isInteger(payload.tokenVersion)
  ) {
    throw new AppError(401, "Invalid or expired token");
  }

  const user = await User.findById(payload.sub).select("+tokenVersion");
  if (!user || !user.isActive || user.tokenVersion !== payload.tokenVersion) {
    throw new AppError(401, "Invalid or expired token");
  }

  req.user = user;
  next();
});
