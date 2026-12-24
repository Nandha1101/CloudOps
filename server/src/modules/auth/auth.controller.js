import * as authService from "./auth.service.js";

export async function login(req, res) {
  const { token, user } = await authService.login(req.body);
  res.json({
    success: true,
    message: "Login successful",
    data: { token, user }
  });
}

export function me(req, res) {
  res.json({
    success: true,
    data: { user: req.user }
  });
}

export async function logout(req, res) {
  await authService.logout(req.user.id);
  res.json({
    success: true,
    message: "Logged out successfully"
  });
}
