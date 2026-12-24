import { Router } from "express";
import authenticate from "../../middleware/authenticate.js";
import { adminOnly } from "../../middleware/authorize.js";
import validate from "../../middleware/validate.js";
import asyncHandler from "../../utils/asyncHandler.js";
import * as userController from "./user.controller.js";
import {
  createResponderSchema,
  updateUserStatusSchema,
  userIdParamsSchema
} from "./user.validation.js";

const router = Router();

router.use(authenticate, adminOnly);
router.post(
  "/",
  validate({ body: createResponderSchema }),
  asyncHandler(userController.createResponder)
);
router.get("/", asyncHandler(userController.listUsers));
router.get(
  "/:id",
  validate({ params: userIdParamsSchema }),
  asyncHandler(userController.getUser)
);
router.patch(
  "/:id/status",
  validate({ params: userIdParamsSchema, body: updateUserStatusSchema }),
  asyncHandler(userController.updateUserStatus)
);

export default router;
