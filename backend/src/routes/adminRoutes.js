import express from "express";
import {
  createBulkUsers,
  getAllMarks,
  getAllMessages,
  getMessageFromId,
  signup,
  updateMessageStatus,
} from "../controllers/adminController.js";
import { adminAuth } from "../middleware/adminAuthMiddleware.js";
import { protectRoute } from "../middleware/protectRouteMiddleware.js";
import { ebAuth } from "../middleware/ebAuthMiddleware.js";
import { rateLimit } from "../middleware/rateLimitMiddleware.js";

const adminRouter = express.Router();

adminRouter.post("/create",adminAuth, signup);
adminRouter.patch(
  "/update-message-status/:id",
  protectRoute,
  ebAuth,
  updateMessageStatus
);
adminRouter.get("/get-messages", protectRoute, ebAuth, getAllMessages);
adminRouter.get("/get-message/:id", protectRoute, ebAuth, getMessageFromId);
adminRouter.get("/get-marks", protectRoute, ebAuth, getAllMarks);
adminRouter.post(
  "/bulk-create",
  protectRoute,
  rateLimit("bulk-create", 100, 3600), // 10 requests per hour
  createBulkUsers
);
// adminRouter.get("/download-csv/:filename", protectRoute, downloadCsv);
export default adminRouter;
