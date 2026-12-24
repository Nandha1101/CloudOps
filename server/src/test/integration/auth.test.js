import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { after, before, test } from "node:test";
import express from "express";
import request from "supertest";
import { MongoMemoryServer } from "mongodb-memory-server";
import { createLoginRateLimit } from "../../middleware/loginRateLimit.js";
import errorHandler from "../../middleware/errorHandler.js";

let mongo;
let app;
let User;
let mongoose;
let jwt;
let admin;
let responder;
let env;
let parseEnvironment;
let connectDatabase;

before(async () => {
  process.env.NODE_ENV = "test";
  process.env.JWT_SECRET = randomBytes(32).toString("hex");
  process.env.JWT_EXPIRES_IN = "1h";

  mongo = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongo.getUri("cloudops-auth-test");

  [{ default: app }, { default: User }, { default: mongoose }, { default: jwt }, { default: env }, { default: connectDatabase }, { parseEnvironment }] =
    await Promise.all([
      import("../../app.js"),
      import("../../modules/users/user.model.js"),
      import("mongoose"),
      import("jsonwebtoken"),
      import("../../config/env.js"),
      import("../../config/database.js"),
      import("../../config/env.js")
    ]);

  await connectDatabase();
  await User.init();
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
