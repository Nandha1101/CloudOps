import mongoose from "mongoose";
import env from "./env.js";

export default async function connectDatabase() {
  await mongoose.connect(env.MONGODB_URI, {
    serverSelectionTimeoutMS: 5000
  });
  console.log("Connected to MongoDB");
}
