import express from "express";
import { createLobby, getLobby } from "../controller/lobby";
import { joinOrRejoinPlayer } from "../controller/player";
import { getLobbyIdByCode, getPlayerById, getPlayersbyLobbyCode, getPlayersByLobby, removePlayer } from "../db";

const lobbiesRouter = express.Router();

export interface LobbyRow {
  id: string;
  code: string;
  created_at: number;
}

// ----------------------------------------------------------
// POST /api/lobbies — Create a new lobby
// ----------------------------------------------------------
lobbiesRouter.post("/", (req, res) => {
  console.log("📩 Received POST /api/lobbies");

  try {
    const lobby = createLobby();

    // OPTIONAL global WebSocket broadcast:
    // const ioInstance = req.app.get("io");
    // ioInstance.emit("lobbyCreated", { lobby });

    res.status(201).json({ lobby });
  } catch (err) {
    console.error("Error creating lobby:", err);
    res.status(500).json({ error: "Failed to create lobby" });
  }
});

// ----------------------------------------------------------
// GET /api/lobbies/:code — return lobby info
// ----------------------------------------------------------
lobbiesRouter.get("/lobbies/:code", (req, res) => {
  const { code } = req.params;
  const lobby = getLobby(code);

  if (!lobby) return res.status(404).json({ error: "Lobby not found" });
  res.json(lobby);
});

// ----------------------------------------------------------
// POST /api/lobbies/:code/join — Join or rejoin lobby
// ----------------------------------------------------------
lobbiesRouter.post("/:code/join", (req, res) => {
  const { code } = req.params;
  const { name, initialLife,} = req.body;

  const lobby = getLobby(code) as LobbyRow;
  if (!lobby) {
    return res.status(404).json({ error: "Lobby not found" });
  }

  try {
    const result = joinOrRejoinPlayer(lobby.id, name, initialLife,);
    const player = getPlayerById(result.playerId);

    console.log("joinOrRejoinPlayer returned:", player);

    // ⭐ WEBSOCKET BROADCAST
    const ioInstance = req.app.get("io");

    // 1️⃣ Notify the lobby that a new player joined or rejoined
    ioInstance.to(lobby.id).emit("playerJoined", {
      player,
      rejoined: result.rejoined
    });

    // 2️⃣ Broadcast updated player list (optional, but recommended)
    const updatedPlayers = getPlayersByLobby(lobby.id);
    ioInstance.to(lobby.id).emit("playerListUpdated", {
      players: updatedPlayers
    });

    res.status(201).json({
      success: true,
      message: result.rejoined ? "Player rejoined" : "Player joined",
      lobbyCode: code,
      player,
    });

  } catch (err) {
    console.error("Error joining/rejoining lobby:", err);
    res.status(500).json({ error: "Failed to join or rejoin lobby" });
  }
});

// ----------------------------------------------------------
// GET /api/lobbies/:code/players
// ----------------------------------------------------------
lobbiesRouter.get("/:code/players", (req, res) => {
  const { code } = req.params;

  try {
    const lobbyId = getLobbyIdByCode(code);
    if (!lobbyId) {
      return res.status(404).json({
        success: false,
        error: `Lobby with code "${code}" not found`,
      });
    }

    const players = getPlayersByLobby(lobbyId);
    res.status(200).json({ success: true, players });

  } catch (err) {
    console.error("Error fetching players:", err);
    res.status(500).json({
      success: false,
      error: "Failed to fetch players",
    });
  }
});

//Remove Players in Lobby 
lobbiesRouter.delete("/lobbies/:lobbyId/players/:playerId", (req,res) =>{
  try {
    const {lobbyId,playerId} = req.params;
    removePlayer(Number(playerId));
    res.json({success:true})
    // ⭐ WEBSOCKET BROADCAST
    const ioInstance = req.app.get("io");

    // 1️⃣ Notify the lobby that a new player joined or rejoined
    ioInstance.to(lobbyId).emit("playerRemoved", {playerId
    });
  } catch (err) {res.status(500).json({
    success:false,
    error:"Failed to delete player"
  })}
})
export default lobbiesRouter;
