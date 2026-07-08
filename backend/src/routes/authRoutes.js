import express from "express";
import { login, logout, getMe } from "../controllers/authController.js";
import { protectRoute } from "../middleware/protectRouteMiddleware.js";



const authRouter = express.Router();

authRouter.post("/login", login);

// Logout route
authRouter.post("/logout", logout);

// Get currently logged-in user
authRouter.get("/me", protectRoute, getMe);

export default authRouter;
