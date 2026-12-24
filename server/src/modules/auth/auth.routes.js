import { Router } from "express";
import authenticate from "../../middleware/authenticate.js";
import loginRateLimit from "../../middleware/loginRateLimit.js";
import validate from "../../middleware/validate.js";
import asyncHandler from "../../utils/asyncHandler.js";
import * as authController from "./auth.controller.js";
import { loginSchema } from "./auth.validation.js";

const router = Router();

router.post(
  "/login",
  loginRateLimit,
  validate({ body: loginSchema }),
  asyncHandler(authController.login)
);
router.get("/me", authenticate, authController.me);
router.post("/logout", authenticate, asyncHandler(authController.logout));

export default router;
