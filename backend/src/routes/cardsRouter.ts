import express from "express";
import { 
  addCard, 
  getCardById, 
  getCardsByPlayer, 
  getLobbyIdByPlayer, 
  removeCard, 
  updateCardOwner, 
  updateCardPower, 
  updateCardToughness 
} from "../db";

const Cardsrouter = express.Router();

// ----------------------------------------------------------
// POST /players/:playerId/addcard
// ----------------------------------------------------------
Cardsrouter.post("/players/:playerId/addcard", async (req, res) => {
  try {
    const { playerId } = req.params;
    const { cardid } = req.body;

    if (!cardid || typeof cardid !== "string") {
      return res.status(400).json({
        success: false,
        error: "cardid (string) is required in body"
      });
    }

    // Fetch from Scryfall
    const response = await fetch(`https://api.scryfall.com/cards/${cardid}`);
    const cardJson = await response.json();

    if (cardJson.object === "error") {
      return res.status(404).json({ success: false, error: "Card not found on Scryfall" });
    }

    // Determine lobby
    const lobbyId = getLobbyIdByPlayer(Number(playerId));
    if (!lobbyId) {
      return res.status(404).json({ success: false, error: "Lobby not Found" });
    }

    // Insert into DB
    const result = addCard(Number(playerId), cardJson);

    // WebSocket Broadcast
    const ioInstance = req.app.get("io");
    ioInstance.to(lobbyId).emit("cardAdded", {
      playerId: Number(playerId),
      card: {
        id: result.card_id,
        name: cardJson.name,
        image_small: cardJson.image_uris?.small,
        image_normal: cardJson.image_uris?.normal,
        image_large: cardJson.image_uris?.large,

        // ⭐ NEW: multi-face support
        faces: cardJson.card_faces
        ? cardJson.card_faces
          .filter((f: { image_uris: any; }) => f.image_uris)
          .map((f: { image_uris: { small: any; large: any; }; }) => ({
            small: f.image_uris.small ?? "",
            large: f.image_uris.large ?? "",
          }))
      : undefined,
        //Integration for Faces
        power: cardJson.power ?? null,
        toughness: cardJson.toughness ?? null,
      }
    });

    return res.status(200).json({
      success: true,
      message: "Card added",
      card_id: result.card_id,
      card_name: cardJson.name
    });

  } catch (err) {
    console.error("Error in POST /players/:playerId/addcard:", err);
    return res.status(500).json({ success: false, error: "Failed to add card" });
  }
});

// ----------------------------------------------------------
// GET /players/:playerId/card
// ----------------------------------------------------------
Cardsrouter.get("/players/:playerId/cards", (req, res) => {
  try {
    const { playerId } = req.params;
    const cards = getCardsByPlayer(Number(playerId));
    return res.status(200).json({ success: true, cards });
  } catch (err) {
    console.error("Error fetching cards", err);
    return res.status(500).json({ success: false, error: "Failed to fetch cards for player" });
  }
});

// ----------------------------------------------------------
// DELETE /cardremove/:cardId
// ----------------------------------------------------------
Cardsrouter.delete("/remove/player/:playerId/card/:cardId", (req, res) => {
  try {
    const numericCardId = Number(req.params.cardId);
    const numericPlayerId = Number(req.params.playerId)
    if (isNaN(numericCardId)) {
      return res.status(400).json({ success: false, error: "Invalid card ID" });
    }

    // Lookup card BEFORE deletion
    const card = getCardById(numericCardId);
    if (!card) {
      return res.status(404).json({ success: false, error: "Card not found" });
    }

    const lobbyId = getLobbyIdByPlayer(card.player_id);
    if (!lobbyId) {
      return res.status(404).json({ success: false, error: "Lobby not Found" });
    }

    // Delete card
    const result = removeCard(numericCardId, numericPlayerId);
    if (!result.success) {
      return res.status(404).json({ success: false, error: "Card not Found" });
    }

    // WebSocket Broadcast
    const ioInstance = req.app.get("io");
    ioInstance.to(lobbyId).emit("cardRemoved", {
      cardId: numericCardId,
      playerId: card.player_id
    });

    return res.status(200).json({
      success: true,
      message: "Card removed",
      deleted: result.deleted
    });

  } catch (err) {
    console.error("Error removing card", err);
    return res.status(500).json({ success: false, error: "Failed to remove card" });
  }
});

// ----------------------------------------------------------
// PUT /updateOwner/:cardId
// ----------------------------------------------------------
Cardsrouter.put("/updateOwner/:cardId", (req, res) => {
  try {
    const numericCardId = Number(req.params.cardId);
    const { newPlayerId } = req.body;

    if (!newPlayerId) {
      return res.status(400).json({ success: false, error: "newPlayerId is required" });
    }

    const card = getCardById(numericCardId);
    if (!card) {
      return res.status(404).json({ success: false, error: "Card not found" });
    }

    // Update DB
    const result = updateCardOwner(numericCardId, Number(newPlayerId));

    const lobbyId = getLobbyIdByPlayer(Number(newPlayerId));

    const ioInstance = req.app.get("io");

    ioInstance.to(lobbyId).emit("cardOwnerUpdated", {
      cardId: numericCardId,
      oldOwnerId: card.player_id,
      newOwnerId: Number(newPlayerId)
    });

    return res.status(200).json({
      success: true,
      message: "Card owner updated",
      updated: result.updated
    });

  } catch (err) {
    console.error("Error updating card owner:", err);
    return res.status(500).json({ success: false, error: "Failed to update card owner" });
  }
});

// ----------------------------------------------------------
// PUT /power/:cardId
// ----------------------------------------------------------
Cardsrouter.put("/power/:cardId", (req, res) => {
  try {
    const numericCardId = Number(req.params.cardId);
    const { upd_power } = req.body;

    if (upd_power === undefined) {
      return res.status(400).json({ error: "upd_power is required field" });
    }

    const card = getCardById(numericCardId);
    if (!card) {
      return res.status(404).json({ error: "Card not found" });
    }

    const result = updateCardPower(numericCardId, upd_power);

    // WebSocket broadcast
    const lobbyId = getLobbyIdByPlayer(card.player_id);
    const ioInstance = req.app.get("io");

    ioInstance.to(lobbyId).emit("cardPowerUpdated", {
      cardId: numericCardId,
      newPower: upd_power
    });

    return res.json({ success: true, message: "Power updated" });

  } catch (err) {
    console.error("Error updating power", err);
    return res.status(500).json({ success: false, error: "Failed to update power" });
  }
});

// ----------------------------------------------------------
// PUT /toughness/:cardId
// ----------------------------------------------------------
Cardsrouter.put("/toughness/:cardId", (req, res) => {
  try {
    const numericCardId = Number(req.params.cardId);
    const { upd_toughness } = req.body;

    if (upd_toughness === undefined) {
      return res.status(400).json({ error: "upd_toughness is required field" });
    }

    const card = getCardById(numericCardId);
    if (!card) {
      return res.status(404).json({ error: "Card not found" });
    }

    const result = updateCardToughness(numericCardId, upd_toughness);

    // WebSocket broadcast
    const lobbyId = getLobbyIdByPlayer(card.player_id);
    const ioInstance = req.app.get("io");

    ioInstance.to(lobbyId).emit("cardToughnessUpdated", {
      cardId: numericCardId,
      newToughness: upd_toughness
    });

    return res.json({ success: true, message: "Toughness updated" });

  } catch (err) {
    console.error("Error updating toughness", err);
    return res.status(500).json({ success: false, error: "Failed to update toughness" });
  }
});

export default Cardsrouter;
