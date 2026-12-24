import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { dirname, resolve } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import express from "express";
import request from "supertest";
import { MongoMemoryServer } from "mongodb-memory-server";
import { createLoginRateLimit } from "../../middleware/loginRateLimit.js";
import errorHandler from "../../middleware/errorHandler.js";

let mongo;
let app;
let User;
let Team;
let Incident;
let mongoose;
let jwt;
let admin;
let responder;
let env;
let environmentFilePath;
let parseEnvironment;
let connectDatabase;

before(async () => {
  process.env.NODE_ENV = "test";
  process.env.JWT_SECRET = randomBytes(32).toString("hex");
  process.env.JWT_EXPIRES_IN = "1h";

  mongo = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongo.getUri("cloudops-auth-test");

  [{ default: app }, { default: User }, { default: Team }, { default: Incident }, { default: mongoose }, { default: jwt }, { default: env, environmentFilePath }, { default: connectDatabase }, { parseEnvironment }] =
    await Promise.all([
      import("../../app.js"),
      import("../../modules/users/user.model.js"),
      import("../../modules/teams/team.model.js"),
      import("../../modules/incidents/incident.model.js"),
      import("mongoose"),
      import("jsonwebtoken"),
      import("../../config/env.js"),
      import("../../config/database.js"),
      import("../../config/env.js")
    ]);

  await connectDatabase();
  await User.init();
  await Team.init();
  await Incident.init();
  admin = await User.create({
    name: "Test Admin",
    email: "admin@example.com",
    password: "admin-password-123",
    role: "admin"
  });
  responder = await User.create({
    name: "Test Responder",
    email: "responder@example.com",
    password: "responder-password-123",
    role: "responder"
  });
});

after(async () => {
  await mongoose?.disconnect();
  await mongo?.stop();
});

async function login(email, password) {
  return request(app).post("/api/auth/login").send({ email, password });
}

async function tokenFor(userId) {
  const user = await User.findById(userId).select("+tokenVersion");
  return jwt.sign(
    { sub: user.id, role: user.role, tokenVersion: user.tokenVersion },
    env.JWT_SECRET,
    { expiresIn: "1h", algorithm: "HS256" }
  );
}

function getErrorResponse(error, nodeEnv) {
  const previousNodeEnv = process.env.NODE_ENV;
  if (nodeEnv === undefined) {
    delete process.env.NODE_ENV;
  } else {
    process.env.NODE_ENV = nodeEnv;
  }

  let response;
  const res = {
    status(statusCode) {
      response = { statusCode };
      return this;
    },
    json(body) {
      response.body = body;
      return this;
    }
  };

  try {
    errorHandler(error, {}, res, (nextError) => {
      throw nextError;
    });
  } finally {
    if (previousNodeEnv === undefined) {
      delete process.env.NODE_ENV;
    } else {
      process.env.NODE_ENV = previousNodeEnv;
    }
  }
  return response;
}

test("server environment file path is anchored to the config module", () => {
  const expectedPath = resolve(
    dirname(fileURLToPath(import.meta.url)),
    "../../../.env"
  );
  assert.equal(environmentFilePath, expectedPath);
});

test("admin login succeeds and omits the password hash", async () => {
  const response = await login("ADMIN@example.com", "admin-password-123");

  assert.equal(response.status, 200);
  assert.equal(response.body.success, true);
  assert.equal(response.body.data.user.role, "admin");
  assert.equal("password" in response.body.data.user, false);
  assert.equal("tokenVersion" in response.body.data.user, false);

  const storedAdmin = await User.findById(admin.id).select("+password");
  assert.notEqual(storedAdmin.password, "admin-password-123");
});

test("500 error detail is exposed only in explicit development mode", () => {
  const error = new Error("database credentials leaked internally");

  assert.deepEqual(getErrorResponse(error, "development"), {
    statusCode: 500,
    body: { success: false, message: error.message }
  });
  assert.deepEqual(getErrorResponse(error, "production"), {
    statusCode: 500,
    body: { success: false, message: "Internal server error" }
  });
  assert.deepEqual(getErrorResponse(error, undefined), {
    statusCode: 500,
    body: { success: false, message: "Internal server error" }
  });
});

test("safe client-facing 4xx messages are preserved in every environment", () => {
  const error = Object.assign(new Error("Invalid email or password"), {
    statusCode: 401
  });

  for (const nodeEnv of ["development", "production", undefined]) {
    assert.deepEqual(getErrorResponse(error, nodeEnv), {
      statusCode: 401,
      body: { success: false, message: error.message }
    });
  }
});

test("MongoDB duplicate-key errors return a safe conflict response", () => {
  const error = Object.assign(new Error('E11000 duplicate key: "secret@example.com"'), {
    code: 11000,
    keyValue: { email: "secret@example.com" }
  });

  assert.deepEqual(getErrorResponse(error, "production"), {
    statusCode: 409,
    body: {
      success: false,
      message: "A record with this value already exists"
    }
  });
});

test("incorrect credentials are rejected with a generic message", async () => {
  const response = await login("admin@example.com", "incorrect-password");
  assert.equal(response.status, 401);
  assert.equal(response.body.message, "Invalid email or password");

  const unknownUser = await login("missing@example.com", "incorrect-password");
  assert.equal(unknownUser.status, 401);
  assert.equal(unknownUser.body.message, response.body.message);

  await User.updateOne({ _id: responder.id }, { isActive: false });
  const inactiveUser = await login("responder@example.com", "responder-password-123");
  assert.equal(inactiveUser.status, response.status);
  assert.equal(inactiveUser.body.message, response.body.message);
  await User.updateOne({ _id: responder.id }, { isActive: true });
});

test("missing, invalid, and expired JWTs are rejected", async () => {
  const missing = await request(app).get("/api/auth/me");
  assert.equal(missing.status, 401);

  const invalid = await request(app)
    .get("/api/auth/me")
    .set("Authorization", "Bearer not-a-token");
  assert.equal(invalid.status, 401);

  const expiredToken = jwt.sign(
    { sub: admin.id, role: "admin", tokenVersion: 0 },
    env.JWT_SECRET,
    { expiresIn: "-1s", algorithm: "HS256" }
  );
  const expired = await request(app)
    .get("/api/auth/me")
    .set("Authorization", `Bearer ${expiredToken}`);
  assert.equal(expired.status, 401);
});

test("inactive accounts cannot log in or access protected routes", async () => {
  const token = (await login("responder@example.com", "responder-password-123")).body.data.token;
  const adminToken = (await login("admin@example.com", "admin-password-123")).body.data.token;
  const statusUrl = `/api/users/${responder.id}/status`;

  await request(app)
    .patch(statusUrl)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ isActive: false });

  const loginResponse = await login("responder@example.com", "responder-password-123");
  assert.equal(loginResponse.status, 401);
  assert.equal(loginResponse.body.message, "Invalid email or password");

  const protectedResponse = await request(app)
    .get("/api/auth/me")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(protectedResponse.status, 401);

  await request(app)
    .patch(statusUrl)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ isActive: true });

  const reactivatedToken = await request(app)
    .get("/api/auth/me")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(reactivatedToken.status, 401);

  const newLogin = await login("responder@example.com", "responder-password-123");
  assert.equal(newLogin.status, 200);
});

test("admin can create responders and hashes are never returned", async () => {
  const adminToken = (await login("admin@example.com", "admin-password-123")).body.data.token;
  const response = await request(app)
    .post("/api/users")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      name: "New Responder",
      email: "new-responder@example.com",
      password: "new-responder-password"
    });

  assert.equal(response.status, 201);
  assert.equal(response.body.data.user.role, "responder");
  assert.equal("password" in response.body.data.user, false);

  const list = await request(app)
    .get("/api/users")
    .set("Authorization", `Bearer ${adminToken}`);
  assert.equal(list.status, 200);
  assert.equal(list.body.data.users.every((user) => !("password" in user)), true);

  const storedUser = await User.findOne({ email: "new-responder@example.com" }).select("+password");
  assert.notEqual(storedUser.password, "new-responder-password");
});

test("responders cannot use admin user management routes", async () => {
  const responderToken = (await login("responder@example.com", "responder-password-123")).body.data.token;
  const response = await request(app)
    .post("/api/users")
    .set("Authorization", `Bearer ${responderToken}`)
    .send({
      name: "Attempted User",
      email: "attempt@example.com",
      password: "attempted-user-password"
    });
  assert.equal(response.status, 403);
});

test("duplicate email is rejected and admin cannot deactivate itself", async () => {
  const adminToken = (await login("admin@example.com", "admin-password-123")).body.data.token;
  const duplicate = await request(app)
    .post("/api/users")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      name: "Duplicate",
      email: "responder@example.com",
      password: "duplicate-password-123"
    });
  assert.equal(duplicate.status, 409);

  const selfDeactivation = await request(app)
    .patch(`/api/users/${admin.id}/status`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ isActive: false });
  assert.equal(selfDeactivation.status, 400);
});

test("logout invalidates the current access token", async () => {
  const token = (await login("admin@example.com", "admin-password-123")).body.data.token;

  const logoutResponse = await request(app)
    .post("/api/auth/logout")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(logoutResponse.status, 200);

  const meResponse = await request(app)
    .get("/api/auth/me")
    .set("Authorization", `Bearer ${token}`);
  assert.equal(meResponse.status, 401);
});

test("login rate limiter returns 429 after the configured attempt limit", async () => {
  const rateLimitedApp = express();
  rateLimitedApp.post(
    "/login",
    createLoginRateLimit({ attemptLimit: 2, windowMs: 60000 }),
    (_req, res) => res.status(401).json({ success: false })
  );

  assert.equal((await request(rateLimitedApp).post("/login")).status, 401);
  assert.equal((await request(rateLimitedApp).post("/login")).status, 401);
  const limitedResponse = await request(rateLimitedApp).post("/login");
  assert.equal(limitedResponse.status, 429);
  assert.equal(limitedResponse.body.success, false);
  assert.match(limitedResponse.headers["retry-after"], /^\d+$/);
});

test("production environment rejects placeholder JWT secrets", () => {
  assert.throws(
    () =>
      parseEnvironment({
        NODE_ENV: "production",
        MONGODB_URI: "mongodb://127.0.0.1:27017/cloudops",
        JWT_SECRET: "replace-this-with-a-random-secret-of-32-characters-or-more"
      }),
    /JWT_SECRET must be replaced/
  );

  const parsed = parseEnvironment({
    NODE_ENV: "production",
    MONGODB_URI: "mongodb://127.0.0.1:27017/cloudops",
    JWT_SECRET: "production-" + "x".repeat(48)
  });
  assert.equal(parsed.NODE_ENV, "production");
});

test("admin seed environment values are retained by environment parsing", () => {
  const parsed = parseEnvironment({
    NODE_ENV: "development",
    MONGODB_URI: "mongodb://127.0.0.1:27017/cloudops",
    JWT_SECRET: randomBytes(32).toString("hex"),
    ADMIN_NAME: "Initial Admin",
    ADMIN_EMAIL: "ADMIN@example.com",
    ADMIN_PASSWORD: "initial-admin-password"
  });

  assert.equal(parsed.ADMIN_NAME, "Initial Admin");
  assert.equal(parsed.ADMIN_EMAIL, "admin@example.com");
  assert.equal(parsed.ADMIN_PASSWORD, "initial-admin-password");
});

test("admins create and update teams while responders only see their own", async () => {
  const adminToken = await tokenFor(admin.id);
  const responderToken = await tokenFor(responder.id);
  const suffix = randomBytes(4).toString("hex");
  const teamName = `On-call ${suffix}`;
  const created = await request(app)
    .post("/api/teams")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ name: teamName, description: "Primary responders" });

  assert.equal(created.status, 201);
  assert.equal(created.body.data.team.members.length, 0);
  const teamId = created.body.data.team._id;

  const duplicate = await request(app)
    .post("/api/teams")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ name: teamName });
  assert.equal(duplicate.status, 409);

  const addMember = await request(app)
    .post(`/api/teams/${teamId}/members`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ userId: responder.id });
  assert.equal(addMember.status, 200);
  assert.equal(addMember.body.data.team.members.length, 1);
  assert.equal(addMember.body.data.team.members[0]._id, responder.id);

  const storedResponder = await User.findById(responder.id);
  assert.equal(storedResponder.teamIds.some((id) => id.toString() === teamId), true);

  const visibleTeams = await request(app)
    .get("/api/teams")
    .set("Authorization", `Bearer ${responderToken}`);
  assert.deepEqual(visibleTeams.body.data.teams.map((team) => team._id), [teamId]);

  const forbiddenCreate = await request(app)
    .post("/api/teams")
    .set("Authorization", `Bearer ${responderToken}`)
    .send({ name: `Forbidden ${suffix}` });
  const forbiddenChange = await request(app)
    .patch(`/api/teams/${teamId}`)
    .set("Authorization", `Bearer ${responderToken}`)
    .send({ description: "not allowed" });
  assert.equal(forbiddenCreate.status, 403);
  assert.equal(forbiddenChange.status, 403);

  const updated = await request(app)
    .patch(`/api/teams/${teamId}`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ description: "Updated responders" });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.data.team.description, "Updated responders");
});

test("team membership rejects invalid users, deduplicates members, and removes both references", async () => {
  const adminToken = await tokenFor(admin.id);
  const suffix = randomBytes(4).toString("hex");
  const teamResponse = await request(app)
    .post("/api/teams")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ name: `Membership ${suffix}` });
  const teamId = teamResponse.body.data.team._id;

  const invalidTeamId = await request(app)
    .patch("/api/teams/not-an-object-id")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ description: "invalid" });
  assert.equal(invalidTeamId.status, 400);

  const inactive = await User.create({
    name: "Inactive responder",
    email: `inactive-${suffix}@example.com`,
    password: "inactive-password-123",
    role: "responder",
    isActive: false
  });

  for (const userId of [admin.id, inactive.id, new mongoose.Types.ObjectId().toString()]) {
    const invalidMember = await request(app)
      .post(`/api/teams/${teamId}/members`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ userId });
    assert.equal(invalidMember.status, 400);
  }

  const invalidId = await request(app)
    .post(`/api/teams/${teamId}/members`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ userId: "not-an-object-id" });
  assert.equal(invalidId.status, 400);

  await request(app)
    .post(`/api/teams/${teamId}/members`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ userId: responder.id });
  const duplicateAdd = await request(app)
    .post(`/api/teams/${teamId}/members`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ userId: responder.id });
  assert.equal(duplicateAdd.body.data.team.members.length, 1);

  const removed = await request(app)
    .delete(`/api/teams/${teamId}/members/${responder.id}`)
    .set("Authorization", `Bearer ${adminToken}`);
  assert.equal(removed.status, 200);
  assert.equal(removed.body.data.team.members.length, 0);
  const storedResponder = await User.findById(responder.id);
  assert.equal(storedResponder.teamIds.some((id) => id.toString() === teamId), false);

  await request(app)
    .patch(`/api/teams/${teamId}/status`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ isActive: false });
  const deactivatedList = await request(app)
    .get("/api/teams")
    .set("Authorization", `Bearer ${adminToken}`);
  assert.equal(deactivatedList.body.data.teams.some((team) => team._id === teamId), true);
});

test("admins create and manage incidents while responders see assigned incidents and update status", async () => {
  const adminToken = await tokenFor(admin.id);
  const responderToken = await tokenFor(responder.id);
  const suffix = randomBytes(4).toString("hex");
  const teamResponse = await request(app)
    .post("/api/teams")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ name: `Incident team ${suffix}` });
  const teamId = teamResponse.body.data.team._id;
  await request(app)
    .post(`/api/teams/${teamId}/members`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ userId: responder.id });

  const created = await request(app)
    .post("/api/incidents")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      title: `API outage ${suffix}`,
      description: "Requests are failing",
      priority: "high",
      assignedTeam: teamId,
      assignedResponder: responder.id
    });
  assert.equal(created.status, 201);
  assert.equal(created.body.data.incident.status, "open");
  assert.equal(created.body.data.incident.reporter._id, admin.id);
  const incidentId = created.body.data.incident._id;

  const unassigned = await request(app)
    .post("/api/incidents")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      title: `Internal maintenance ${suffix}`,
      description: "Scheduled maintenance work"
    });
  assert.equal(unassigned.status, 201);

  const responderList = await request(app)
    .get("/api/incidents")
    .set("Authorization", `Bearer ${responderToken}`);
  assert.deepEqual(
    responderList.body.data.incidents.map((incident) => incident._id),
    [incidentId]
  );

  const filtered = await request(app)
    .get(`/api/incidents?search=API%20outage&priority=high&status=open&page=1&limit=1`)
    .set("Authorization", `Bearer ${adminToken}`);
  assert.equal(filtered.status, 200);
  assert.equal(filtered.body.data.pagination.total, 1);
  assert.equal(filtered.body.data.incidents[0]._id, incidentId);

  const details = await request(app)
    .get(`/api/incidents/${incidentId}`)
    .set("Authorization", `Bearer ${responderToken}`);
  assert.equal(details.status, 200);

  const statusChange = await request(app)
    .patch(`/api/incidents/${incidentId}/status`)
    .set("Authorization", `Bearer ${responderToken}`)
    .send({ status: "in_progress" });
  assert.equal(statusChange.status, 200);
  assert.equal(statusChange.body.data.incident.status, "in_progress");

  const responderEdit = await request(app)
    .patch(`/api/incidents/${incidentId}`)
    .set("Authorization", `Bearer ${responderToken}`)
    .send({ assignedTeam: null });
  assert.equal(responderEdit.status, 403);

  const adminEdit = await request(app)
    .patch(`/api/incidents/${incidentId}`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ title: `Database outage ${suffix}`, priority: "critical" });
  assert.equal(adminEdit.status, 200);
  assert.equal(adminEdit.body.data.incident.priority, "critical");

  const adminList = await request(app)
    .get(`/api/incidents?search=${encodeURIComponent(suffix)}`)
    .set("Authorization", `Bearer ${adminToken}`);
  assert.equal(adminList.status, 200);
  assert.equal(adminList.body.data.pagination.total, 2);
});

test("incident access and assignments reject unauthorized users and invalid input", async () => {
  const adminToken = await tokenFor(admin.id);
  const suffix = randomBytes(4).toString("hex");
  const outsider = await User.create({
    name: "Incident outsider",
    email: `incident-outsider-${suffix}@example.com`,
    password: "outsider-password-123",
    role: "responder"
  });
  const team = await Team.create({ name: `Assignment team ${suffix}` });

  const noMembership = await request(app)
    .post("/api/incidents")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      title: "Invalid assignment",
      description: "Responder is not in this team",
      assignedTeam: team.id,
      assignedResponder: responder.id
    });
  assert.equal(noMembership.status, 400);

  const inactiveResponder = await User.create({
    name: "Inactive incident responder",
    email: `inactive-incident-${suffix}@example.com`,
    password: "inactive-password-123",
    role: "responder",
    isActive: false
  });
  await Team.updateOne({ _id: team.id }, { $addToSet: { members: inactiveResponder.id } });
  await User.updateOne({ _id: inactiveResponder.id }, { $addToSet: { teamIds: team.id } });
  const inactiveAssignment = await request(app)
    .post("/api/incidents")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      title: "Inactive assignment",
      description: "Inactive responders cannot be assigned",
      assignedTeam: team.id,
      assignedResponder: inactiveResponder.id
    });
  assert.equal(inactiveAssignment.status, 400);

  const created = await request(app)
    .post("/api/incidents")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      title: `Private incident ${suffix}`,
      description: "Only the assigned responder can view it",
      assignedTeam: team.id
    });
  assert.equal(created.status, 201);
  const incidentId = created.body.data.incident._id;

  const responderCreate = await request(app)
    .post("/api/incidents")
    .set("Authorization", `Bearer ${await tokenFor(responder.id)}`)
    .send({ title: "Not allowed", description: "Responders cannot create incidents" });
  assert.equal(responderCreate.status, 403);

  const forbiddenDetails = await request(app)
    .get(`/api/incidents/${incidentId}`)
    .set("Authorization", `Bearer ${await tokenFor(outsider.id)}`);
  const forbiddenStatus = await request(app)
    .patch(`/api/incidents/${incidentId}/status`)
    .set("Authorization", `Bearer ${await tokenFor(outsider.id)}`)
    .send({ status: "resolved" });
  assert.equal(forbiddenDetails.status, 404);
  assert.equal(forbiddenStatus.status, 404);

  const invalidId = await request(app)
    .get("/api/incidents/not-an-object-id")
    .set("Authorization", `Bearer ${adminToken}`);
  const invalidStatus = await request(app)
    .patch(`/api/incidents/${incidentId}/status`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ status: "invalid" });
  assert.equal(invalidId.status, 400);
  assert.equal(invalidStatus.status, 400);
  assert.equal(await Incident.countDocuments({ title: "Invalid assignment" }), 0);
});

test("incident comments enforce access and record chronological comment and activity history", async () => {
  const adminToken = await tokenFor(admin.id);
  const suffix = randomBytes(4).toString("hex");
  const assignedResponder = await User.create({
    name: "Assigned incident responder",
    email: `assigned-${suffix}@example.com`,
    password: "assigned-password-123",
    role: "responder"
  });
  const outsider = await User.create({
    name: "Unassigned incident responder",
    email: `unassigned-${suffix}@example.com`,
    password: "unassigned-password-123",
    role: "responder"
  });
  const team = await Team.create({ name: `Comments team ${suffix}` });
  await Team.updateOne({ _id: team.id }, { $addToSet: { members: assignedResponder.id } });
  await User.updateOne(
    { _id: assignedResponder.id },
    { $addToSet: { teamIds: team.id } }
  );

  const created = await request(app)
    .post("/api/incidents")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      title: `Comments incident ${suffix}`,
      description: "Track comments and events",
      assignedTeam: team.id
    });
  assert.equal(created.status, 201);
  const incidentId = created.body.data.incident._id;

  const assignment = await request(app)
    .patch(`/api/incidents/${incidentId}`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ assignedResponder: assignedResponder.id });
  assert.equal(assignment.status, 200);

  const responderToken = await tokenFor(assignedResponder.id);
  const firstComment = await request(app)
    .post(`/api/incidents/${incidentId}/comments`)
    .set("Authorization", `Bearer ${responderToken}`)
    .send({ content: "Investigating the affected service." });
  assert.equal(firstComment.status, 201);
  assert.equal(firstComment.body.data.incident.comments[0].author.name, assignedResponder.name);

  const adminComment = await request(app)
    .post(`/api/incidents/${incidentId}/comments`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ content: "The service owner has been notified." });
  assert.equal(adminComment.status, 201);

  const emptyComment = await request(app)
    .post(`/api/incidents/${incidentId}/comments`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ content: "   " });
  assert.equal(emptyComment.status, 400);

  const outsiderToken = await tokenFor(outsider.id);
  const unauthorizedComment = await request(app)
    .post(`/api/incidents/${incidentId}/comments`)
    .set("Authorization", `Bearer ${outsiderToken}`)
    .send({ content: "This must not be visible." });
  const unauthorizedRead = await request(app)
    .get(`/api/incidents/${incidentId}`)
    .set("Authorization", `Bearer ${outsiderToken}`);
  assert.equal(unauthorizedComment.status, 404);
  assert.equal(unauthorizedRead.status, 404);

  const changedStatus = await request(app)
    .patch(`/api/incidents/${incidentId}/status`)
    .set("Authorization", `Bearer ${responderToken}`)
    .send({ status: "acknowledged" });
  assert.equal(changedStatus.status, 200);

  const details = await request(app)
    .get(`/api/incidents/${incidentId}`)
    .set("Authorization", `Bearer ${adminToken}`);
  const { comments, activities } = details.body.data.incident;
  assert.equal(comments.length, 2);
  assert.equal(comments[0].content, "Investigating the affected service.");
  assert.equal(comments[1].content, "The service owner has been notified.");
  assert.ok(new Date(comments[0].createdAt) <= new Date(comments[1].createdAt));
  assert.ok(comments.every((comment) => comment.author?.name && comment.createdAt));

  const actions = activities.map((activity) => activity.action);
  assert.ok(actions.includes("incident_created"));
  assert.ok(actions.includes("team_assigned"));
  assert.ok(actions.includes("responder_assigned"));
  assert.ok(actions.includes("status_changed"));
  assert.equal(actions.filter((action) => action === "comment_added").length, 2);
  assert.ok(activities.every((activity) =>
    activity.incident === incidentId && activity.actor?.name && activity.createdAt
  ));
  assert.ok(activities.every((activity, index) =>
    index === 0 || new Date(activities[index - 1].createdAt) <= new Date(activity.createdAt)
  ));

  const teamActivity = activities.find((activity) => activity.action === "team_assigned");
  assert.equal(teamActivity.description, `Team assigned: ${team.name}`);
  assert.equal(teamActivity.metadata.to, team.id);
  assert.equal(teamActivity.metadata.toName, team.name);

  const responderActivity = activities.find((activity) => activity.action === "responder_assigned");
  assert.equal(responderActivity.description, `Responder assigned: ${assignedResponder.name}`);
  assert.equal(responderActivity.metadata.to, assignedResponder.id);
  assert.equal(responderActivity.metadata.toName, assignedResponder.name);
});

test("incident assignment activity records actual names across assignment, reassignment, and unassignment", async () => {
  const adminToken = await tokenFor(admin.id);
  const suffix = randomBytes(4).toString("hex");
  const responderOne = await User.create({
    name: `Responder One ${suffix}`,
    email: `resp-one-${suffix}@example.com`,
    password: "responder-password-123",
    role: "responder"
  });
  const responderTwo = await User.create({
    name: `Responder Two ${suffix}`,
    email: `resp-two-${suffix}@example.com`,
    password: "responder-password-123",
    role: "responder"
  });
  const teamOne = await Team.create({
    name: `Team One ${suffix}`,
    members: [responderOne.id]
  });
  const teamTwo = await Team.create({
    name: `Team Two ${suffix}`,
    members: [responderTwo.id]
  });
  await Promise.all([
    User.updateOne({ _id: responderOne.id }, { $addToSet: { teamIds: teamOne.id } }),
    User.updateOne({ _id: responderTwo.id }, { $addToSet: { teamIds: teamTwo.id } })
  ]);

  const created = await request(app)
    .post("/api/incidents")
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      title: `Assignment audit ${suffix}`,
      description: "Verify assignment activity history"
    });
  assert.equal(created.status, 201);
  const incidentId = created.body.data.incident._id;

  const assigned = await request(app)
    .patch(`/api/incidents/${incidentId}`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      assignedTeam: teamOne.id,
      assignedResponder: responderOne.id
    });
  assert.equal(assigned.status, 200);
  assert.equal(assigned.body.data.incident.assignedTeam.name, teamOne.name);
  assert.equal(assigned.body.data.incident.assignedResponder.name, responderOne.name);

  const reassigned = await request(app)
    .patch(`/api/incidents/${incidentId}`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({
      assignedTeam: teamTwo.id,
      assignedResponder: responderTwo.id
    });
  assert.equal(reassigned.status, 200);
  assert.equal(reassigned.body.data.incident.assignedTeam.name, teamTwo.name);
  assert.equal(reassigned.body.data.incident.assignedResponder.name, responderTwo.name);

  const unassignedResponder = await request(app)
    .patch(`/api/incidents/${incidentId}`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ assignedResponder: null });
  assert.equal(unassignedResponder.status, 200);
  assert.equal(unassignedResponder.body.data.incident.assignedResponder, null);

  const unassignedTeam = await request(app)
    .patch(`/api/incidents/${incidentId}`)
    .set("Authorization", `Bearer ${adminToken}`)
    .send({ assignedTeam: null });
  assert.equal(unassignedTeam.status, 200);
  assert.equal(unassignedTeam.body.data.incident.assignedTeam, null);

  // Rename teamOne after the fact to verify historical accuracy is preserved
  await Team.updateOne({ _id: teamOne.id }, { $set: { name: `Renamed Team ${suffix}` } });

  const details = await request(app)
    .get(`/api/incidents/${incidentId}`)
    .set("Authorization", `Bearer ${adminToken}`);
  assert.equal(details.status, 200);

  const activities = details.body.data.incident.activities;
  const teamAssigned = activities.find((a) => a.action === "team_assigned");
  const responderAssigned = activities.find((a) => a.action === "responder_assigned");
  const teamReassigned = activities.find((a) => a.action === "team_reassigned");
  const responderReassigned = activities.find((a) => a.action === "responder_reassigned");
  const responderUnassigned = activities.find((a) => a.action === "responder_unassigned");
  const teamUnassigned = activities.find((a) => a.action === "team_unassigned");

  assert.equal(teamAssigned.description, `Team assigned: ${teamOne.name}`);
  assert.deepEqual(teamAssigned.metadata, { from: null, to: teamOne.id, toName: teamOne.name });

  assert.equal(responderAssigned.description, `Responder assigned: ${responderOne.name}`);
  assert.deepEqual(responderAssigned.metadata, {
    from: null,
    to: responderOne.id,
    toName: responderOne.name
  });

  assert.equal(teamReassigned.description, `Team reassigned from ${teamOne.name} to ${teamTwo.name}`);
  assert.deepEqual(teamReassigned.metadata, {
    from: teamOne.id,
    to: teamTwo.id,
    fromName: teamOne.name,
    toName: teamTwo.name
  });

  assert.equal(
    responderReassigned.description,
    `Responder reassigned from ${responderOne.name} to ${responderTwo.name}`
  );
  assert.deepEqual(responderReassigned.metadata, {
    from: responderOne.id,
    to: responderTwo.id,
    fromName: responderOne.name,
    toName: responderTwo.name
  });

  assert.equal(responderUnassigned.description, `Responder unassigned: ${responderTwo.name}`);
  assert.deepEqual(responderUnassigned.metadata, {
    from: responderTwo.id,
    to: null,
    fromName: responderTwo.name
  });

  assert.equal(teamUnassigned.description, `Team unassigned: ${teamTwo.name}`);
  assert.deepEqual(teamUnassigned.metadata, {
    from: teamTwo.id,
    to: null,
    fromName: teamTwo.name
  });
});

test("dashboard statistics are scoped to responder assignments and global for admins", async () => {
  const adminToken = await tokenFor(admin.id);
  const suffix = randomBytes(4).toString("hex");
  const statsResponder = await User.create({
    name: "Statistics responder",
    email: `stats-responder-${suffix}@example.com`,
    password: "stats-password-123",
    role: "responder"
  });
  const responderToken = await tokenFor(statsResponder.id);
  const adminBaselineResponse = await request(app)
    .get("/api/dashboard/stats")
    .set("Authorization", `Bearer ${adminToken}`);
  const adminBaseline = adminBaselineResponse.body.data.stats;

  await Incident.create({
    title: `Responder visible ${suffix}`,
    description: "Assigned incident",
    priority: "critical",
    status: "acknowledged",
    reporter: admin.id,
    assignedResponder: statsResponder.id
  });
  await Incident.create({
    title: `Private incident ${suffix}`,
    description: "Not assigned to responder",
    priority: "high",
    status: "open",
    reporter: admin.id
  });

  const responderStatsResponse = await request(app)
    .get("/api/dashboard/stats")
    .set("Authorization", `Bearer ${responderToken}`);
  assert.equal(responderStatsResponse.status, 200);
  assert.deepEqual(responderStatsResponse.body.data.stats.incidents, {
    total: 1,
    byStatus: {
      open: 0,
      acknowledged: 1,
      in_progress: 0,
      resolved: 0,
      closed: 0
    },
    byPriority: { critical: 1, high: 0 }
  });
  assert.equal("users" in responderStatsResponse.body.data.stats, false);

  const adminStatsResponse = await request(app)
    .get("/api/dashboard/stats")
    .set("Authorization", `Bearer ${adminToken}`);
  assert.equal(adminStatsResponse.status, 200);
  assert.equal(
    adminStatsResponse.body.data.stats.incidents.total,
    adminBaseline.incidents.total + 2
  );
  assert.equal(
    adminStatsResponse.body.data.stats.incidents.byPriority.high,
    adminBaseline.incidents.byPriority.high + 1
  );
  assert.equal(typeof adminStatsResponse.body.data.stats.users, "number");
  assert.equal(typeof adminStatsResponse.body.data.stats.teams, "number");
});
