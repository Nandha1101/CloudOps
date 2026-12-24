import * as teamService from "./team.service.js";

export async function listTeams(req, res) {
  const teams = await teamService.listTeams(req.user);
  res.json({ success: true, data: { teams } });
}

export async function createTeam(req, res) {
  const team = await teamService.createTeam(req.body);
  res.status(201).json({ success: true, data: { team } });
}

export async function updateTeam(req, res) {
  const team = await teamService.updateTeam(req.params.id, req.body);
  res.json({ success: true, data: { team } });
}

export async function setTeamActive(req, res) {
  const team = await teamService.setTeamActive(req.params.id, req.body.isActive);
  res.json({ success: true, data: { team } });
}

export async function addMember(req, res) {
  const team = await teamService.addMember(req.params.id, req.body.userId);
  res.json({ success: true, data: { team } });
}

export async function removeMember(req, res) {
  const team = await teamService.removeMember(req.params.id, req.params.userId);
  res.json({ success: true, data: { team } });
}
