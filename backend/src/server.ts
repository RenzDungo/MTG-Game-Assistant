import express from "express";
import cors from "cors";
import { Server } from "socket.io";
import http from "http";

import lobbiesRouter from "./routes/lobbiesRouter";
import Eventrouter from "./routes/eventsRouter";
import Cardsrouter from "./routes/cardsRouter";

const app = express();
app.use(cors());
app.use(express.json());

// ROUTES
app.use("/api/lobby", lobbiesRouter);
app.use("/api/events", Eventrouter);
app.use("/api/card", Cardsrouter);

// -----------------------------
// CREATE NORMAL HTTP SERVER
// -----------------------------
const httpServer = http.createServer(app);

// -----------------------------
// SOCKET.IO (HTTP)
// -----------------------------
const io = new Server(httpServer, {
  cors: {
    origin: "*",
  },
});

app.set("io", io);

io.on("connection", (socket) => {
  console.log("New WS client connected:", socket.id);

  socket.on("joinLobby", (lobbyId) => {
    socket.join(lobbyId);
    console.log(`Socket ${socket.id} joined lobby ${lobbyId}`);
  });

  socket.on("disconnect", () => {
    console.log("Client disconnected:", socket.id);
  });
});

// -----------------------------
// LISTEN ON LAN-ACCESSIBLE HOST
// -----------------------------
const PORT = 5100;          // you can choose any port
const HOST = "0.0.0.0";     // required for LAN access
httpServer.listen(PORT, HOST, () => {
  console.log(`🌐 HTTP server running at http://${HOST}:${PORT}`);
});
