import { Router } from "express";
import authenticate from "../../middleware/authenticate.js";
import { adminOnly } from "../../middleware/authorize.js";
import validate from "../../middleware/validate.js";
import asyncHandler from "../../utils/asyncHandler.js";
import * as incidentController from "./incident.controller.js";
import {
  createIncidentSchema,
  createIncidentCommentSchema,
  incidentIdParamsSchema,
  listIncidentsQuerySchema,
  updateIncidentSchema,
  updateIncidentStatusSchema
} from "./incident.validation.js";

const router = Router();

router.use(authenticate);
router.get(
  "/",
  validate({ query: listIncidentsQuerySchema }),
  asyncHandler(incidentController.listIncidents)
);
router.post(
  "/",
  adminOnly,
  validate({ body: createIncidentSchema }),
  asyncHandler(incidentController.createIncident)
);
router.get(
  "/:id",
  validate({ params: incidentIdParamsSchema }),
  asyncHandler(incidentController.getIncident)
);
router.post(
  "/:id/comments",
  validate({
    params: incidentIdParamsSchema,
    body: createIncidentCommentSchema
  }),
  asyncHandler(incidentController.addComment)
);
router.patch(
  "/:id/status",
  validate({ params: incidentIdParamsSchema, body: updateIncidentStatusSchema }),
  asyncHandler(incidentController.updateIncidentStatus)
);
router.patch(
  "/:id",
  adminOnly,
  validate({ params: incidentIdParamsSchema, body: updateIncidentSchema }),
  asyncHandler(incidentController.updateIncident)
);

export default router;
