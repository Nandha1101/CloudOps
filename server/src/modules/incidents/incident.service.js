import AppError from "../../utils/AppError.js";
import Team from "../teams/team.model.js";
import User from "../users/user.model.js";
import Incident from "./incident.model.js";

const populatedIncident = (query) =>
  query
    .populate("reporter", "name email role")
    .populate("assignedTeam", "name isActive")
    .populate("assignedResponder", "name email role isActive")
    .populate("comments.author", "name")
    .populate("activities.actor", "name");

function incidentFilterFor(user, id) {
  const filter = { _id: id };
  if (user.role !== "admin") filter.assignedResponder = user._id;
  return filter;
}

async function validateAssignments({ assignedTeamId, assignedResponderId }) {
  let team = null;
  let responder = null;
  if (assignedTeamId) {
    team = await Team.findOne({ _id: assignedTeamId, isActive: true });
    if (!team) throw new AppError(400, "Assigned team must be active");
  }

  if (assignedResponderId) {
    if (!team) {
      throw new AppError(400, "An active team is required for responder assignment");
    }
    responder = await User.findOne({
      _id: assignedResponderId,
      role: "responder",
      isActive: true,
      teamIds: team._id
    });
    if (!responder) {
      throw new AppError(400, "Responder must be active and belong to the assigned team");
    }
  }
  return { team, responder };
}

function buildAssignmentActivity({
  incidentId,
  actorId,
  entityLabel,
  actionPrefix,
  fromId,
  fromName,
  toId,
  toName
}) {
  const action = !fromId
    ? `${actionPrefix}_assigned`
    : !toId
      ? `${actionPrefix}_unassigned`
      : `${actionPrefix}_reassigned`;
  const description = action === `${actionPrefix}_assigned`
    ? `${entityLabel} assigned: ${toName}`
    : action === `${actionPrefix}_unassigned`
      ? `${entityLabel} unassigned: ${fromName}`
      : `${entityLabel} reassigned from ${fromName} to ${toName}`;

  const metadata = fromId === undefined
    ? { to: toId, toName }
    : {
        from: fromId,
        to: toId,
        ...(fromName ? { fromName } : {}),
        ...(toName ? { toName } : {})
      };

  return {
    incident: incidentId,
    actor: actorId,
    action,
    description,
    metadata
  };
}

export async function createIncident(input, reporterId) {
  const assignedTeamId = input.assignedTeam ?? null;
  const assignedResponderId = input.assignedResponder ?? null;
  const { team, responder } = await validateAssignments({
    assignedTeamId,
    assignedResponderId
  });

  const incidentId = new Incident()._id;
  const activities = [{
    incident: incidentId,
    actor: reporterId,
    action: "incident_created",
    description: "Incident created",
    metadata: {}
  }];
  if (team) {
    activities.push(
      buildAssignmentActivity({
        incidentId,
        actorId: reporterId,
        entityLabel: "Team",
        actionPrefix: "team",
        toId: assignedTeamId,
        toName: team.name
      })
    );
  }
  if (responder) {
    activities.push(
      buildAssignmentActivity({
        incidentId,
        actorId: reporterId,
        entityLabel: "Responder",
        actionPrefix: "responder",
        toId: assignedResponderId,
        toName: responder.name
      })
    );
  }
  await Incident.create({
    _id: incidentId,
    ...input,
    reporter: reporterId,
    assignedTeam: assignedTeamId,
    assignedResponder: assignedResponderId,
    activities
  });
  return populatedIncident(Incident.findById(incidentId));
}

export async function listIncidents(user, { search, status, priority, page, limit }) {
  const filter = {};
  if (user.role !== "admin") filter.assignedResponder = user._id;
  if (status) filter.status = status;
  if (priority) filter.priority = priority;
  if (search) {
    const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { title: { $regex: escapedSearch, $options: "i" } },
      { description: { $regex: escapedSearch, $options: "i" } }
    ];
  }

  const [incidents, total] = await Promise.all([
    populatedIncident(
      Incident.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
    ),
    Incident.countDocuments(filter)
  ]);
  return { incidents, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
}

export async function getIncident(user, id) {
  const incident = await populatedIncident(
    Incident.findOne(incidentFilterFor(user, id))
  );
  if (!incident) throw new AppError(404, "Incident not found");
  return incident;
}

export async function updateIncident(user, id, changes) {
  const incident = await Incident.findOne(incidentFilterFor(user, id));
  if (!incident) throw new AppError(404, "Incident not found");

  const assignedTeamId = Object.hasOwn(changes, "assignedTeam")
    ? changes.assignedTeam
    : incident.assignedTeam?.toString() ?? null;
  const assignedResponderId = Object.hasOwn(changes, "assignedResponder")
    ? changes.assignedResponder
    : incident.assignedResponder?.toString() ?? null;
  const { team, responder } = await validateAssignments({
    assignedTeamId,
    assignedResponderId
  });

  const teamChanged = Object.hasOwn(changes, "assignedTeam") &&
    String(incident.assignedTeam ?? "") !== String(assignedTeamId ?? "");
  const responderChanged = Object.hasOwn(changes, "assignedResponder") &&
    String(incident.assignedResponder ?? "") !== String(assignedResponderId ?? "");

  const [previousTeam, previousResponder] = await Promise.all([
    teamChanged && incident.assignedTeam
      ? Team.findById(incident.assignedTeam).select("name")
      : null,
    responderChanged && incident.assignedResponder
      ? User.findById(incident.assignedResponder).select("name")
      : null
  ]);

  const activities = [];
  if (teamChanged) {
    activities.push(
      buildAssignmentActivity({
        incidentId: incident._id,
        actorId: user._id,
        entityLabel: "Team",
        actionPrefix: "team",
        fromId: incident.assignedTeam ?? null,
        fromName: incident.assignedTeam ? (previousTeam?.name ?? "Unknown") : null,
        toId: assignedTeamId,
        toName: team?.name ?? null
      })
    );
  }
  if (responderChanged) {
    activities.push(
      buildAssignmentActivity({
        incidentId: incident._id,
        actorId: user._id,
        entityLabel: "Responder",
        actionPrefix: "responder",
        fromId: incident.assignedResponder ?? null,
        fromName: incident.assignedResponder ? (previousResponder?.name ?? "Unknown") : null,
        toId: assignedResponderId,
        toName: responder?.name ?? null
      })
    );
  }
  if (Object.hasOwn(changes, "status") && changes.status !== incident.status) {
    activities.push({
      incident: incident._id,
      actor: user._id,
      action: "status_changed",
      description: `Status changed from ${incident.status} to ${changes.status}`,
      metadata: { from: incident.status, to: changes.status }
    });
  }

  Object.assign(incident, changes);
  incident.assignedTeam = assignedTeamId;
  incident.assignedResponder = assignedResponderId;
  incident.activities.push(...activities);
  await incident.save();
  return populatedIncident(Incident.findById(incident.id));
}

export async function updateIncidentStatus(user, id, status) {
  const incident = await Incident.findOne(incidentFilterFor(user, id));
  if (!incident) throw new AppError(404, "Incident not found");
  if (incident.status !== status) {
    incident.activities.push({
      incident: incident._id,
      actor: user._id,
      action: "status_changed",
      description: `Status changed from ${incident.status} to ${status}`,
      metadata: { from: incident.status, to: status }
    });
    incident.status = status;
    await incident.save();
  }
  return populatedIncident(Incident.findById(incident.id));
}

export async function addComment(user, id, content) {
  const incident = await Incident.findOne(incidentFilterFor(user, id));
  if (!incident) throw new AppError(404, "Incident not found");
  const comment = {
    author: user._id,
    content
  };
  incident.comments.push(comment);
  incident.activities.push({
    incident: incident._id,
    actor: user._id,
    action: "comment_added",
    description: "Comment added",
    metadata: { commentId: incident.comments[incident.comments.length - 1]._id }
  });
  await incident.save();
  return populatedIncident(Incident.findById(incident.id));
}
