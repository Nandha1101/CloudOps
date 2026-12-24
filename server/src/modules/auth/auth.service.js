import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import env from "../../config/env.js";
import AppError from "../../utils/AppError.js";
import User from "../users/user.model.js";

const invalidCredentials = () => new AppError(401, "Invalid email or password");
const DUMMY_PASSWORD_HASH = `$2b$12$${".".repeat(53)}`;

export async function login({ email, password }) {
  const user = await User.findOne({ email }).select("+password +tokenVersion");
  const passwordMatches = user
    ? await user.comparePassword(password)
    : await bcrypt.compare(password, DUMMY_PASSWORD_HASH);

  if (!user || !user.isActive || !passwordMatches) {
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
