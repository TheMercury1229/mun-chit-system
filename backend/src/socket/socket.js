import { Server } from "socket.io";
import http from "http";
import express from "express";
import cors from "cors";
const app = express();
const FRONTEND_ORIGINS = (
  process.env.FRONTEND_ORIGINS || "http://localhost:5173"
)
  .split(",")
  .map((s) => s.trim());

function corsOriginHandler(origin, callback) {
  // allow non-browser requests (e.g. curl, server-to-server) where origin is undefined
  if (!origin) return callback(null, true);
  if (FRONTEND_ORIGINS.includes(origin)) return callback(null, true);
  return callback(new Error("CORS policy: origin not allowed"), false);
}

app.use(
  cors({
    origin: corsOriginHandler,
    methods: ["GET", "POST", "PATCH", "DELETE", "PUT", "OPTIONS"],
    credentials: true, // must be true if you send cookies
  })
);
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: corsOriginHandler,
    methods: ["GET", "POST", "PATCH", "DELETE", "PUT"],
    credentials: true, // Allow cookies
  },
});
const userSocketMap = {}; //{userId:socketId}
io.on("connection", (socket) => {
  const userId = socket.handshake.query.userId;
  if (userId) {
    // Maps userId to socketId
    userSocketMap[userId] = socket.id;
  }
  // Sends event to all connected users
  io.emit("getOnlineUsers", Object.keys(userSocketMap));

  socket.on("disconnect", () => {
    delete userSocketMap[userId];
    io.emit("getOnlineUsers", Object.keys(userSocketMap));
  });
});
// Helper function for getting socket id of the message receiver
export const getReceiverSocketId = (receiverId) => userSocketMap[receiverId];
export { io, server, app };
