import AppError from "../../utils/AppError.js";
import User from "../users/user.model.js";
import Team from "./team.model.js";

const populatedMembers = {
  path: "members",
  select: "name email role isActive"
};

export async function listTeams(user) {
  const filter = user.role === "admin"
    ? {}
    : { members: user._id, isActive: true };
  return Team.find(filter)
    .populate(populatedMembers)
    .sort({ name: 1 });
}

export async function createTeam(input) {
  const team = await Team.create(input);
  return Team.findById(team.id).populate(populatedMembers);
}

export async function updateTeam(id, changes) {
  const team = await Team.findByIdAndUpdate(
    id,
    { $set: changes },
    { returnDocument: "after", runValidators: true }
  ).populate(populatedMembers);
  if (!team) throw new AppError(404, "Team not found");
  return team;
}

export async function setTeamActive(id, isActive) {
  const team = await Team.findByIdAndUpdate(
    id,
    { $set: { isActive } },
    { returnDocument: "after" }
  ).populate(populatedMembers);
  if (!team) throw new AppError(404, "Team not found");
  return team;
}

export async function addMember(teamId, userId) {
  const [team, user] = await Promise.all([
    Team.findById(teamId),
    User.findOne({ _id: userId, role: "responder", isActive: true })
  ]);
  if (!team) throw new AppError(404, "Team not found");
  if (!team.isActive) throw new AppError(400, "Cannot manage members of an inactive team");
  if (!user) throw new AppError(400, "Only active responder accounts can join a team");

  await Team.updateOne({ _id: teamId }, { $addToSet: { members: userId } });
  await User.updateOne({ _id: userId }, { $addToSet: { teamIds: teamId } });
  return Team.findById(teamId).populate(populatedMembers);
}

export async function removeMember(teamId, userId) {
  const team = await Team.findById(teamId);
  if (!team) throw new AppError(404, "Team not found");
  if (!team.isActive) throw new AppError(400, "Cannot manage members of an inactive team");

  await Team.updateOne({ _id: teamId }, { $pull: { members: userId } });
  await User.updateOne({ _id: userId }, { $pull: { teamIds: teamId } });
  return Team.findById(teamId).populate(populatedMembers);
}
