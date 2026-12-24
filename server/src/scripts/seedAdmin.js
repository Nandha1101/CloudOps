import mongoose from "mongoose";
import env from "../config/env.js";
import connectDatabase from "../config/database.js";
import User from "../modules/users/user.model.js";

if (!env.ADMIN_NAME || !env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) {
  console.error("Set ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD to seed the initial admin.");
  process.exit(1);
}

try {
  await connectDatabase();

  const existingAdmin = await User.findOne({ role: "admin" }).select("_id");
  if (existingAdmin) {
    console.log("An admin account already exists; no account was created.");
  } else {
    const admin = new User({
      name: env.ADMIN_NAME,
      email: env.ADMIN_EMAIL,
      password: env.ADMIN_PASSWORD,
      role: "admin"
    });
    await admin.save();
    console.log(`Created initial admin account: ${admin.email}`);
  }
} catch (error) {
  console.error("Failed to seed the initial admin.");
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
