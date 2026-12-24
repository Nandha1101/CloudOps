import AppError from "../../utils/AppError.js";
import Team from "../teams/team.model.js";
import User from "./user.model.js";

const publicFields = "name email role isActive createdAt updatedAt";

export async function createResponder(input) {
  const user = new User({
    ...input,
    role: "responder"
  });
  await user.save();
  return User.findById(user.id).select(publicFields);
}

export function listUsers() {
  return User.find().select(publicFields).sort({ createdAt: -1 });
}

export async function getUser(id) {
  const user = await User.findById(id).select(publicFields);
  if (!user) {
    throw new AppError(404, "User not found");
  }
  return user;
}

export async function updateUserStatus(id, isActive, actorId) {
  if (id === actorId && !isActive) {
    throw new AppError(400, "You cannot deactivate your own account");
  }

  if (!isActive) {
    await Team.updateMany(
      { members: id },
      { $pull: { members: id } }
    );
  }

  const user = await User.findByIdAndUpdate(
    id,
    {
      $set: { isActive, ...(!isActive ? { teamIds: [] } : {}) },
      $inc: { tokenVersion: 1 }
    },
    { returnDocument: "after", runValidators: true, select: publicFields }
  );
  if (!user) {
    throw new AppError(404, "User not found");
  }
  return user;
}
