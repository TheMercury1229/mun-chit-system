import dotenv from "dotenv";
dotenv.config(); // load .env variables

import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import authRouter from "./routes/authRoutes.js";
import messageRouter from "./routes/messageRoutes.js";
import adminRouter from "./routes/adminRoutes.js";
import { app, server } from "./socket/socket.js";

// Port
const PORT = process.env.PORT || 5000;

// Trust Render's reverse proxy (required for secure cookies over HTTPS)
app.set("trust proxy", 1);

// Middlewares
app.use(express.json()); // parse JSON bodies
app.use(cookieParser()); // parse cookies

// API Routes
app.get("/", (req, res) => {
  res.send("API is running");
});

app.use("/api/auth", authRouter);
app.use("/api/message", messageRouter);
app.use("/api/admin", adminRouter);

// Serve uploads directory statically (direct file access)
app.use("/uploads", express.static("uploads"));

// Start the server
server.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
