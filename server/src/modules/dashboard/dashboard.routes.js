import { Router } from "express";
import authenticate from "../../middleware/authenticate.js";
import asyncHandler from "../../utils/asyncHandler.js";
import * as dashboardController from "./dashboard.controller.js";

const router = Router();

router.get("/stats", authenticate, asyncHandler(dashboardController.getStats));

export default router;
