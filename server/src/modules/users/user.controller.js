import * as userService from "./user.service.js";

export async function createResponder(req, res) {
  const user = await userService.createResponder(req.body);
  res.status(201).json({
    success: true,
    message: "Responder created",
    data: { user }
  });
}

export async function listUsers(_req, res) {
  const users = await userService.listUsers();
  res.json({ success: true, data: { users } });
}

export async function getUser(req, res) {
  const user = await userService.getUser(req.params.id);
  res.json({ success: true, data: { user } });
}

export async function updateUserStatus(req, res) {
  const user = await userService.updateUserStatus(
    req.params.id,
    req.body.isActive,
    req.user.id
  );
  res.json({
    success: true,
    message: "User status updated",
    data: { user }
  });
}
