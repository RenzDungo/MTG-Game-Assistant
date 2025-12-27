import Database from "better-sqlite3";
import { randomUUID, randomBytes } from "crypto";
import { v4 as uuidv4 } from "uuid";
const db = new Database("data/mtglife.db");
db.pragma("journal_mode = WAL");
import { LobbyRow } from "./routes/lobbiesRouter";
export interface LifeEvent {
  id: string;           // unique ID (UUID or generated string)
  lobby_id: string;     // which lobby this event belongs to
  actor_id: number;     // the player who caused the event
  target_id: number;    // the player affected by the event
  delta: number;        // life change (+ for heal, - for damage)
  reason?: string;      // optional reason (e.g. "combat", "spell", "ability")
}
export interface PlayerRow {
  id: number;
  lobby_id: string;
  name: string;
  initial_life: number;
  seat: number | null;
  joined_at: number;
  last_seen: number;
}
export interface CardRow{

}
db.exec(`
CREATE TABLE IF NOT EXISTS lobbies (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE, -- Code to join lobbies
  created_at INTEGER
);

CREATE TABLE IF NOT EXISTS players (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lobby_id TEXT NOT NULL,
  name TEXT NOT NULL,
  initial_life INTEGER NOT NULL DEFAULT 40,
  seat INTEGER,
  joined_at INTEGER NOT NULL,
  last_seen INTEGER NOT NULL,
  FOREIGN KEY (lobby_id) REFERENCES lobbies(id) ON DELETE CASCADE,
  UNIQUE (lobby_id, id) -- ensures (id,lobby_id) pair is unique for foreign keys
);

CREATE TABLE IF NOT EXISTS life_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  lobby_id TEXT NOT NULL,
  actor_id INTEGER NOT NULL,
  target_id INTEGER NOT NULL,
  delta INTEGER NOT NULL,
  reason TEXT,
  FOREIGN KEY (lobby_id) REFERENCES lobbies(id) ON DELETE CASCADE,
  FOREIGN KEY (actor_id, lobby_id) REFERENCES players(id, lobby_id),
  FOREIGN KEY (target_id, lobby_id) REFERENCES players(id, lobby_id)
);
`);


//function for making new lobby
const insertLobby = db.prepare(`
  INSERT INTO lobbies (id, code, created_at)
  VALUES (@id, @code, @created_at)
  ON CONFLICT(id) DO NOTHING
`);

//function for checking lobby
function ensureLobby(lobbyId: string) {
  const code = uuidv4().split("-")[0]; // Creates a short code for lobbies
  insertLobby.run({
    id: lobbyId,
    code,
    created_at: Date.now()
  });
}

const getPlayerByIdStmt = db.prepare(`
  SELECT *
  FROM players
  WHERE id = ?
`);

export function getPlayerById(id: number): PlayerRow | undefined {
  return getPlayerByIdStmt.get(id) as PlayerRow | undefined;
}
export function getLobbyIdByCode(code: string): string | null {
  const stmt = db.prepare(`SELECT id FROM lobbies WHERE code = ?`);
  const result = stmt.get(code) as LobbyRow | undefined;
  return result ? result.id : null;
}

export function getPlayersByLobby(lobby_id: string){
  const stmt = db.prepare(`SELECT * FROM players WHERE lobby_id = ?`);
  return stmt.all(lobby_id);
}

export function getPlayersbyLobbyCode(code:string) {
  const lobbyId = getLobbyIdByCode(code);
  if (!lobbyId) return [];
  return getPlayersByLobby(lobbyId);
}

const getLobbyIdByPlayerStmt = db.prepare(`
  SELECT lobby_id
  FROM players
  WHERE id = ?
`);

export function getLobbyIdByPlayer(playerId: number): string | null {
  const row = getLobbyIdByPlayerStmt.get(playerId) as { lobby_id: string } | undefined;
  return row ? row.lobby_id : null;
}
//Functions for events.ts 
/*
//Function for Updating a players gamestate
//Database Update for UpsertPlayer
const upsertPlayerStmt = db.prepare(`
  INSERT INTO players (id, lobby_id, name, initial_life, seat, joined_at, last_seen)
  VALUES (@id, @lobby_id, @name, @initial_life, @seat, @joined_at, @last_seen)
  ON CONFLICT(lobby_id, id) DO UPDATE SET
    last_seen = excluded.last_seen;
`);
export function upsertPlayer(
  lobbyId: string,
  name: string,
  initialLife?: number,
  seat?: number
): void {
  ensureLobby(lobbyId);
  const now = Date.now();
  upsertPlayerStmt.run({
    lobby_id: lobbyId,
    name,
    initial_life: initialLife ?? 40,
    seat: seat ?? null,
    now
  });
};
*/
//Add event function
//Database Update for AddEvent
const addEventStmt = db.prepare(`
  INSERT INTO life_events (lobby_id, actor_id, target_id, delta, reason)
  VALUES (@lobby_id, @actor_id, @target_id, @delta, @reason)
`);
export function addEvent(
  lobbyId: string,
  actorId: number,
  targetId: number,
  delta: number,
  reason?: string
): void {
  // optional safety: make sure lobby exists
  ensureLobby(lobbyId);

  addEventStmt.run({
    lobby_id: lobbyId,
    actor_id: actorId,
    target_id: targetId,
    delta,
    reason: reason ?? null  // store null if no reason provided
  });
}

const getEventByIdStmt = db.prepare(`
  SELECT id, lobby_id, actor_id, target_id, delta, reason
  FROM life_events
  WHERE id = ?
`);
export function getEventById(eventId: number): LifeEvent | undefined {
  return getEventByIdStmt.get(eventId) as LifeEvent | undefined;
}
//Get function for Lifetotal
export function getLifeOf(lobbyId: string, playerId: number): number {
  const result = db
    .prepare(
      `SELECT IFNULL(SUM(delta), 0) AS total 
       FROM life_events 
       WHERE target_id = ? AND lobby_id = ?`
    )
    .get(playerId, lobbyId) as {total: number} | undefined;

  const totalChange = result?.total ?? 0;
  const baseLife = 40; // default starting life

  return baseLife + totalChange;
}

export function getDamageDone(lobbyId: string, actorId: number, targetId?: number): number {
  if (targetId) {
    // Damage done to a specific target (healing counts as negative damage)
    const stmt = db.prepare(`
      SELECT SUM(delta * -1) AS total
      FROM life_events
      WHERE lobby_id = ? AND actor_id = ? AND target_id = ?;
    `);

    const row = stmt.get(lobbyId, actorId, targetId) as { total: number };
    return row?.total ?? 0;
  } else {
    // Total net damage done overall
    const stmt = db.prepare(`
      SELECT SUM(delta * -1) AS total
      FROM life_events
      WHERE lobby_id = ? AND actor_id = ?;
    `);

    const row = stmt.get(lobbyId, actorId) as { total: number };
    return row?.total ?? 0;
  }
}


// Prepared statement for deleting an event
const removeEventStmt = db.prepare(`
  DELETE FROM life_events
  WHERE id = ?
`);

// Function to remove an event by its ID
export function removeEvent(eventId: number): void {
  const info = removeEventStmt.run(eventId);

  if (info.changes === 0) {
    console.warn(`⚠️ No event found with ID ${eventId} to remove.`);
  } else {
    console.log(`🗑️ Event ${eventId} successfully removed.`);
  }
}

db.exec(`
  CREATE TABLE IF NOT EXISTS cards (
    id INTEGER PRIMARY KEY AUTOINCREMENT,

    player_id INTEGER NOT NULL,
    oracle_id TEXT NOT NULL,
    name TEXT NOT NULL,
    mana_cost TEXT,
    cmc REAL,
    type_line TEXT,
    oracle_text TEXT,
    power TEXT,
    toughness TEXT,
    upd_power TEXT,
    upd_toughness TEXT,

    image_small TEXT,
    image_normal TEXT,
    image_large TEXT,

    FOREIGN KEY (player_id) REFERENCES players(id)
  );

  CREATE TABLE IF NOT EXISTS card_faces (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    card_id INTEGER NOT NULL,
    face_index INTEGER NOT NULL,
    name TEXT,
    mana_cost TEXT,
    type_line TEXT,
    oracle_text TEXT,
    power TEXT,
    toughness TEXT,
    upd_power TEXT,
    upd_toughness TEXT,
    image_small TEXT,
    image_normal TEXT,
    image_large TEXT,
    FOREIGN KEY(card_id) REFERENCES cards(id) ON DELETE CASCADE
  );
  `)


//Add card 
export const insertCardStmt = db.prepare(`
  INSERT INTO cards (
    player_id,
    oracle_id,
    name,
    mana_cost,
    cmc,
    type_line,
    oracle_text,
    power,
    toughness,
    upd_power,
    upd_toughness,
    image_small,
    image_normal,
    image_large
  )
  VALUES (
    @player_id,
    @oracle_id,
    @name,
    @mana_cost,
    @cmc,
    @type_line,
    @oracle_text,
    @power,
    @toughness,
    @upd_power,
    @upd_toughness,
    @image_small,
    @image_normal,
    @image_large
  );
`);
export const insertCardFaceStmt = db.prepare(`
  INSERT INTO card_faces (
    card_id,
    face_index,
    name,
    mana_cost,
    type_line,
    oracle_text,
    power,
    toughness,
    upd_power,
    upd_toughness,
    image_small,
    image_normal,
    image_large
  )
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);
`);


export function addCard(playerId: number, cardJson: any) {

  // Determine the "front" face
  const front = cardJson.card_faces?.[0] ?? cardJson;

  const cardData = {
    player_id: playerId,
    oracle_id: cardJson.oracle_id ?? null,
    name: front.name ?? cardJson.name,
    mana_cost: front.mana_cost ?? null,
    cmc: cardJson.cmc ?? null,
    type_line: front.type_line ?? null,
    oracle_text: front.oracle_text ?? null,
    power: front.power ?? null,
    toughness: front.toughness ?? null,
    upd_power: front.power ?? null,       // UPDATED HERE
    upd_toughness: front.toughness ?? null, // UPDATED HERE
    image_small: front.image_uris?.small ?? null,
    image_normal: front.image_uris?.normal ?? null,
    image_large: front.image_uris?.large ?? null,
  };

  // Insert the main card row (front face)
  const info = insertCardStmt.run(cardData);
  const cardId = info.lastInsertRowid;

  // MULTI-FACE CARDS
  if (Array.isArray(cardJson.card_faces)) {
    cardJson.card_faces.forEach((face: any, index: number) => {
      insertCardFaceStmt.run(
        cardId,
        index,
        face.name ?? null,
        face.mana_cost ?? null,
        face.type_line ?? null,
        face.oracle_text ?? null,
        face.power ?? null,
        face.toughness ?? null,
        face.power ?? null,        // << UPDATED POWER
        face.toughness ?? null,    // << UPDATED TOUGHNESS
        face.image_uris?.small ?? null,
        face.image_uris?.normal ?? null,
        face.image_uris?.large ?? null
      );
    });
  } 
  
  // SINGLE-FACE CARD FALLBACK
  else {
    insertCardFaceStmt.run(
      cardId,
      0,
      cardData.name,
      cardData.mana_cost,
      cardData.type_line,
      cardData.oracle_text,
      cardData.power,
      cardData.toughness,
      cardData.upd_power,        // << UPDATED
      cardData.upd_toughness,    // << UPDATED
      cardData.image_small,
      cardData.image_normal,
      cardData.image_large
    );
  }

  return { success: true, card_id: cardId };
}
//Retrieve Card Faces
const getCardFacesStmt = db.prepare(`
  SELECT 
    face_index,
    image_small,
    image_large
  FROM card_faces
  WHERE card_id = ?
  ORDER BY face_index ASC
`);

//Card retrieval by PlayerId
export const getCardsByPlayerStmt = db.prepare(`
  SELECT
    id,
    oracle_id,
    name,
    mana_cost,
    cmc,
    type_line,
    oracle_text,
    power,
    toughness,
    upd_power,
    upd_toughness,
    image_small,
    image_normal,
    image_large
  FROM cards
  WHERE player_id = ?
`);

export function getCardsByPlayer(playerId: number) {
  const cards = getCardsByPlayerStmt.all(playerId);

  return cards.map((card: any) => {
    const faces = getCardFacesStmt.all(card.id);

    return {
      ...card,
      faces: faces.map((f: any) => ({
        small: f.image_small,
        large: f.image_large
      }))
    };
  });
}

const getCardByIdStmt = db.prepare(`
  SELECT id, player_id
  FROM cards
  WHERE id = ?
`);

export function getCardById(cardId: number): { id: number; player_id: number } | undefined {
  return getCardByIdStmt.get(cardId) as { id: number; player_id: number } | undefined;
}
//Card deletion 
export const deleteCardStmt = db.prepare(`
  DELETE FROM cards
  WHERE id = ? AND player_id = ?
`);

export function removeCard(cardId: number, playerId: number) {
  const result = deleteCardStmt.run(cardId, playerId);
  return {
    success: result.changes > 0,
    deleted: result.changes
  };
}

export const updateCardOwnerStmt = db.prepare(`
  UPDATE cards
  SET player_id = @newPlayerId
  WHERE id = @cardId
`);

export function updateCardOwner(cardId: number, newPlayerId: number) {
  const result = updateCardOwnerStmt.run({
    cardId,
    newPlayerId
  });

  return {
    success: result.changes > 0,
    updated: result.changes
  };
}

export const updatePowerStmt = db.prepare(`
  UPDATE cards
  SET upd_power = @upd_power
  WHERE id = @cardId
`);

export const updateToughnessStmt = db.prepare(`
  UPDATE cards
  SET upd_toughness = @upd_toughness
  WHERE id = @cardId
`);

export function updateCardPower(cardId: number, upd_power: string) {
  const result = updatePowerStmt.run({
    cardId,
    upd_power
  });

  return { success: result.changes > 0 };
}

export function updateCardToughness(cardId: number, upd_toughness: string) {
  const result = updateToughnessStmt.run({
    cardId,
    upd_toughness
  });

  return { success: result.changes > 0 };
}

// Remove Player function along with cards
export function removePlayer(playerId: number) {
  const deleteCards = db.prepare(`DELETE FROM cards WHERE player_id = ?`);
  const deletePlayer = db.prepare(`DELETE FROM players WHERE id = ?`);
  const transaction = db.transaction((id: number) => {
    deleteCards.run(id);
    deletePlayer.run(id);
  });

  transaction(playerId);
}
export default db;
