import bcrypt from "bcryptjs";
import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254
    },
    password: {
      type: String,
      required: true,
      select: false
    },
    role: {
      type: String,
      enum: ["admin", "responder"],
      required: true,
      default: "responder"
    },
    isActive: {
      type: Boolean,
      default: true,
      required: true
    },
    tokenVersion: {
      type: Number,
      default: 0,
      select: false
    },
    teamIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: "Team" }],
      default: []
    }
  },
  { timestamps: true }
);

userSchema.index(
  { role: 1 },
  { unique: true, partialFilterExpression: { role: "admin" } }
);

userSchema.pre("save", async function hashPassword() {
  if (this.isModified("password")) {
    this.password = await bcrypt.hash(this.password, 12);
  }
});

userSchema.methods.comparePassword = function comparePassword(password) {
  return bcrypt.compare(password, this.password);
};

userSchema.set("toJSON", {
  transform(_document, returned) {
    delete returned.password;
    delete returned.tokenVersion;
    delete returned.__v;
    return returned;
  }
});

const User =
  mongoose.models.User || mongoose.model("User", userSchema);

export default User;
