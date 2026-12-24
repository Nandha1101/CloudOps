import * as incidentService from "./incident.service.js";

export async function createIncident(req, res) {
  const incident = await incidentService.createIncident(req.body, req.user.id);
  res.status(201).json({ success: true, data: { incident } });
}

export async function listIncidents(req, res) {
  const result = await incidentService.listIncidents(req.user, req.query);
  res.json({ success: true, data: result });
}

export async function getIncident(req, res) {
  const incident = await incidentService.getIncident(req.user, req.params.id);
  res.json({ success: true, data: { incident } });
}

export async function updateIncident(req, res) {
  const incident = await incidentService.updateIncident(
    req.user,
    req.params.id,
    req.body
  );
  res.json({ success: true, data: { incident } });
}

export async function updateIncidentStatus(req, res) {
  const incident = await incidentService.updateIncidentStatus(
    req.user,
    req.params.id,
    req.body.status
  );
  res.json({ success: true, data: { incident } });
}

export async function addComment(req, res) {
  const incident = await incidentService.addComment(
    req.user,
    req.params.id,
    req.body.content
  );
  res.status(201).json({ success: true, data: { incident } });
}
