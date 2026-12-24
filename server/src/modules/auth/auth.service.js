import jwt from "jsonwebtoken";
import env from "../../config/env.js";
import AppError from "../../utils/AppError.js";
import User from "../users/user.model.js";

const invalidCredentials = () => new AppError(401, "Invalid email or password");

export async function login({ email, password }) {
  const user = await User.findOne({ email }).select("+password +tokenVersion");

  if (!user || !user.isActive || !(await user.comparePassword(password))) {
    throw invalidCredentials();
  }

  const token = jwt.sign(
    {
      sub: user.id,
      role: user.role,
      tokenVersion: user.tokenVersion
    },
    env.JWT_SECRET,
    {
      expiresIn: env.JWT_EXPIRES_IN,
      algorithm: "HS256"
    }
  );

  return { token, user };
}

export async function logout(userId) {
  await User.updateOne({ _id: userId }, { $inc: { tokenVersion: 1 } });
}
