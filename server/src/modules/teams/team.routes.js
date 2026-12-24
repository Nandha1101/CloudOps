import { Router } from "express";
import authenticate from "../../middleware/authenticate.js";
import { adminOnly } from "../../middleware/authorize.js";
import validate from "../../middleware/validate.js";
import asyncHandler from "../../utils/asyncHandler.js";
import * as teamController from "./team.controller.js";
import {
  addTeamMemberSchema,
  createTeamSchema,
  teamIdParamsSchema,
  teamMemberParamsSchema,
  updateTeamSchema,
  updateTeamStatusSchema
} from "./team.validation.js";

const router = Router();

router.use(authenticate);
router.get("/", asyncHandler(teamController.listTeams));
router.post(
  "/",
  adminOnly,
  validate({ body: createTeamSchema }),
  asyncHandler(teamController.createTeam)
);
router.patch(
  "/:id",
  adminOnly,
  validate({ params: teamIdParamsSchema, body: updateTeamSchema }),
  asyncHandler(teamController.updateTeam)
);
router.patch(
  "/:id/status",
  adminOnly,
  validate({
    params: teamIdParamsSchema,
    body: updateTeamStatusSchema
  }),
  asyncHandler(teamController.setTeamActive)
);
router.post(
  "/:id/members",
  adminOnly,
  validate({ params: teamIdParamsSchema, body: addTeamMemberSchema }),
  asyncHandler(teamController.addMember)
);
router.delete(
  "/:id/members/:userId",
  adminOnly,
  validate({ params: teamMemberParamsSchema }),
  asyncHandler(teamController.removeMember)
);

export default router;
