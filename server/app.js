const crypto = require("crypto");
const express = require("express");
const cors = require("cors");
const db = require("./db");
const { getQuestionText, buildSuspectResponse } = require("./dialogue");

const app = express();
app.use(cors());
app.use(express.json());

const KILLER_ID = 3;
const MAX_GUESSES = 3;

const CASE_SOLUTION_SUMMARY = {
  culprit: "Meera",
  role: "Treasurer",
  victim: "Nikhil (Independent Accounts Coordinator)",
  motive:
    "Nikhil discovered discrepancies in festival ticket revenue and prepared a warning demanding the missing funds be returned before the final performance.",
  contradictions: [
    "Timestamped photograph places Meera near the backstage corridor during her claimed ticket-counter shift.",
    "Volunteer handover sheet shows Meera transferred the ticket-counter keys during the disputed interval.",
    "Backstage access register independently logs Meera entering the corridor.",
  ],
  redHerrings:
    "Riya reported the damaged cable before the show, Arjun's rehearsal sheet places him in the practice room, Sana's anchor script holds routine cue notes, and Kabir's continuous food-stall camera roll supports his alibi.",
};

// Prototype in-memory accusation state (kept for legacy /accuse route compatibility)
let guessesLeft = MAX_GUESSES;
let solved = false;

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function parsePositiveId(rawValue) {
  const parsed = Number(rawValue);
  if (!Number.isInteger(parsed) || parsed <= 0) {
    return null;
  }
  return parsed;
}

function parseUuid(rawValue) {
  if (typeof rawValue !== "string") return null;
  const trimmed = rawValue.trim();
  return UUID_REGEX.test(trimmed) ? trimmed : null;
}

async function getSuspectById(suspectId) {
  const result = await db.query(
    "SELECT id, name, role, alibi FROM suspects WHERE id = $1",
    [suspectId]
  );
  return result.rows[0] || null;
}

async function suspectExists(suspectId) {
  const suspect = await getSuspectById(suspectId);
  return Boolean(suspect);
}

async function getSessionSnapshot(sessionId) {
  const sessionRes = await db.query(
    `SELECT id, guesses_left, max_guesses, solved
     FROM game_sessions
     WHERE id = $1`,
    [sessionId]
  );

  if (sessionRes.rows.length === 0) return null;

  const session = sessionRes.rows[0];

  const [roomsRes, cluesRes, suspectStateRes, interrogationsRes] =
    await Promise.all([
      db.query(
        `SELECT room
         FROM session_rooms
         WHERE session_id = $1
         ORDER BY searched_at, room`,
        [sessionId]
      ),
      db.query(
        `SELECT c.id, c.room, c.description
         FROM session_clues sc
         JOIN clues c ON c.id = sc.clue_id
         WHERE sc.session_id = $1
         ORDER BY c.id`,
        [sessionId]
      ),
      db.query(
        `SELECT suspect_id, flagged, notes
         FROM session_suspect_state
         WHERE session_id = $1
         ORDER BY suspect_id`,
        [sessionId]
      ),
      db.query(
        `SELECT suspect_id, question_id, question_text, response_text, asked_at
         FROM session_interrogations
         WHERE session_id = $1
         ORDER BY id`,
        [sessionId]
      ),
    ]);

  const flaggedSuspects = [];
  const suspectNotes = {};

  for (const row of suspectStateRes.rows) {
    if (row.flagged) flaggedSuspects.push(row.suspect_id);
    if (row.notes) suspectNotes[row.suspect_id] = row.notes;
  }

  const interrogations = {};

  for (const row of interrogationsRes.rows) {
    if (!interrogations[row.suspect_id]) {
      interrogations[row.suspect_id] = [];
    }
    interrogations[row.suspect_id].push({
      questionId: row.question_id,
      questionText: row.question_text,
      responseText: row.response_text,
      askedAt: row.asked_at,
    });
  }

  const isSolved = session.solved;

  return {
    sessionId: session.id,
    guessesLeft: session.guesses_left,
    maxGuesses: session.max_guesses,
    solved: isSolved,
    closed: isSolved || session.guesses_left === 0,
    searchedRooms: roomsRes.rows.map((r) => r.room),
    clues: cluesRes.rows,
    flaggedSuspects,
    suspectNotes,
    interrogations,
    ...(isSolved ? { caseSummary: CASE_SOLUTION_SUMMARY } : {}),
  };
}

app.get("/", (req, res) => {
  res.json({ message: "Case Files API is running" });
});

app.get("/suspects", async (req, res) => {
  try {
    const result = await db.query("SELECT * FROM suspects ORDER BY id");
    res.json(result.rows);
  } catch (error) {
    console.error("Suspects API error:", error.message);
    res.status(500).json({ error: "Unable to retrieve suspects" });
  }
});

app.get("/suspects/:id", async (req, res) => {
  try {
    const id = parsePositiveId(req.params.id);
    if (!id) {
      return res.status(400).json({ error: "Invalid suspect ID" });
    }

    const result = await db.query("SELECT * FROM suspects WHERE id = $1", [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Suspect not found" });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error("Suspect detail API error:", error.message);
    res.status(500).json({ error: "Unable to retrieve suspect" });
  }
});

// Get evidence associated with a particular suspect
app.get("/suspects/:id/evidence", async (req, res) => {
  try {
    const suspectId = parsePositiveId(req.params.id);

    if (!suspectId) {
      return res.status(400).json({
        error: "Invalid suspect ID",
      });
    }

    if (!(await suspectExists(suspectId))) {
      return res.status(404).json({
        error: "Suspect not found",
      });
    }

    const result = await db.query(
      `SELECT
        c.id AS clue_id,
        c.room,
        c.description,
        cs.relationship_type,
        cs.explanation
      FROM clue_suspects cs
      JOIN clues c
        ON cs.clue_id = c.id
      WHERE cs.suspect_id = $1
      ORDER BY c.id`,
      [suspectId]
    );

    res.json(result.rows);
  } catch (error) {
    console.error("Evidence API error:", error.message);

    res.status(500).json({
      error: "Unable to retrieve suspect evidence",
    });
  }
});

// Get alibi contradictions associated with a particular suspect
app.get("/suspects/:id/contradictions", async (req, res) => {
  try {
    const suspectId = parsePositiveId(req.params.id);

    if (!suspectId) {
      return res.status(400).json({ error: "Invalid suspect ID" });
    }

    if (!(await suspectExists(suspectId))) {
      return res.status(404).json({ error: "Suspect not found" });
    }

    const result = await db.query(
      `SELECT
        c.id AS clue_id,
        c.room,
        c.description,
        cs.explanation
      FROM clue_suspects cs
      JOIN clues c ON c.id = cs.clue_id
      WHERE cs.suspect_id = $1
        AND cs.relationship_type = 'challenges_alibi'
      ORDER BY c.id`,
      [suspectId]
    );

    res.json({
      suspectId,
      contradictionCount: result.rows.length,
      contradictions: result.rows,
    });
  } catch (error) {
    console.error("Contradictions API error:", error.message);
    res.status(500).json({ error: "Unable to retrieve contradictions" });
  }
});

app.get("/rooms/:room/clues", async (req, res) => {
  try {
    const room = req.params.room.trim();
    if (!room) {
      return res.status(400).json({ error: "Invalid room name" });
    }

    const result = await db.query(
      "SELECT * FROM clues WHERE room = $1 ORDER BY id",
      [room]
    );
    res.json(result.rows);
  } catch (error) {
    console.error("Room clues API error:", error.message);
    res.status(500).json({ error: "Unable to retrieve clues for this room" });
  }
});

// ======================================
// SESSION-SCOPED PERSISTENT GAME ROUTES
// ======================================

app.post("/sessions", async (req, res) => {
  try {
    const sessionId = crypto.randomUUID();
    await db.query(
      `INSERT INTO game_sessions (id, guesses_left, max_guesses, solved)
       VALUES ($1, $2, $2, FALSE)`,
      [sessionId, MAX_GUESSES]
    );

    const snapshot = await getSessionSnapshot(sessionId);
    res.status(201).json(snapshot);
  } catch (error) {
    console.error("Create session error:", error.message);
    res.status(500).json({ error: "Unable to create game session" });
  }
});

app.get("/sessions/:sessionId", async (req, res) => {
  try {
    const sessionId = parseUuid(req.params.sessionId);
    if (!sessionId) {
      return res.status(400).json({ error: "Invalid session ID" });
    }

    const snapshot = await getSessionSnapshot(sessionId);
    if (!snapshot) {
      return res.status(404).json({ error: "Session not found" });
    }

    res.json(snapshot);
  } catch (error) {
    console.error("Get session error:", error.message);
    res.status(500).json({ error: "Unable to retrieve game session" });
  }
});

app.post("/sessions/:sessionId/rooms/:room/search", async (req, res) => {
  const client = await db.connect();

  try {
    const sessionId = parseUuid(req.params.sessionId);
    if (!sessionId) {
      return res.status(400).json({ error: "Invalid session ID" });
    }

    const room = req.params.room.trim();
    if (!room) {
      return res.status(400).json({ error: "Invalid room name" });
    }

    const sessionCheck = await client.query(
      "SELECT id FROM game_sessions WHERE id = $1",
      [sessionId]
    );
    if (sessionCheck.rows.length === 0) {
      return res.status(404).json({ error: "Session not found" });
    }

    const roomCluesRes = await client.query(
      "SELECT id, room, description FROM clues WHERE room = $1 ORDER BY id",
      [room]
    );
    if (roomCluesRes.rows.length === 0) {
      return res.status(404).json({ error: "Location not found" });
    }

    await client.query("BEGIN");

    await client.query(
      `INSERT INTO session_rooms (session_id, room)
       VALUES ($1, $2)
       ON CONFLICT (session_id, room) DO NOTHING`,
      [sessionId, room]
    );

    let newlyFoundCount = 0;
    for (const clue of roomCluesRes.rows) {
      const insertRes = await client.query(
        `INSERT INTO session_clues (session_id, clue_id)
         VALUES ($1, $2)
         ON CONFLICT (session_id, clue_id) DO NOTHING`,
        [sessionId, clue.id]
      );
      newlyFoundCount += insertRes.rowCount;
    }

    await client.query(
      `UPDATE game_sessions SET updated_at = CURRENT_TIMESTAMP WHERE id = $1`,
      [sessionId]
    );

    await client.query("COMMIT");

    const [allCluesRes, searchedRoomsRes] = await Promise.all([
      db.query(
        `SELECT c.id, c.room, c.description
         FROM session_clues sc
         JOIN clues c ON c.id = sc.clue_id
         WHERE sc.session_id = $1
         ORDER BY c.id`,
        [sessionId]
      ),
      db.query(
        `SELECT room
         FROM session_rooms
         WHERE session_id = $1
         ORDER BY searched_at, room`,
        [sessionId]
      ),
    ]);

    res.json({
      room,
      newlyFoundCount,
      clues: allCluesRes.rows,
      searchedRooms: searchedRoomsRes.rows.map((r) => r.room),
    });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("Session room search error:", error.message);
    res.status(500).json({ error: "Unable to search location" });
  } finally {
    client.release();
  }
});

app.put("/sessions/:sessionId/suspects/:suspectId/state", async (req, res) => {
  try {
    const sessionId = parseUuid(req.params.sessionId);
    if (!sessionId) {
      return res.status(400).json({ error: "Invalid session ID" });
    }

    const suspectId = parsePositiveId(req.params.suspectId);
    if (!suspectId) {
      return res.status(400).json({ error: "Invalid suspect ID" });
    }

    const { flagged, notes } = req.body || {};

    if (flagged !== undefined && typeof flagged !== "boolean") {
      return res.status(400).json({ error: "flagged must be a boolean" });
    }

    if (notes !== undefined && typeof notes !== "string") {
      return res.status(400).json({ error: "notes must be a string" });
    }

    if (flagged === undefined && notes === undefined) {
      return res.status(400).json({
        error: "Provide flagged and/or notes to update",
      });
    }

    const sessionCheck = await db.query(
      "SELECT id FROM game_sessions WHERE id = $1",
      [sessionId]
    );
    if (sessionCheck.rows.length === 0) {
      return res.status(404).json({ error: "Session not found" });
    }

    if (!(await suspectExists(suspectId))) {
      return res.status(404).json({ error: "Suspect not found" });
    }

    const result = await db.query(
      `INSERT INTO session_suspect_state (session_id, suspect_id, flagged, notes, updated_at)
       VALUES ($1, $2, COALESCE($3::boolean, FALSE), COALESCE($4::text, ''), CURRENT_TIMESTAMP)
       ON CONFLICT (session_id, suspect_id)
       DO UPDATE SET
         flagged = COALESCE($3::boolean, session_suspect_state.flagged),
         notes = COALESCE($4::text, session_suspect_state.notes),
         updated_at = CURRENT_TIMESTAMP
       RETURNING suspect_id, flagged, notes, updated_at`,
      [
        sessionId,
        suspectId,
        flagged === undefined ? null : flagged,
        notes === undefined ? null : notes,
      ]
    );

    const row = result.rows[0];
    res.json({
      suspectId: row.suspect_id,
      flagged: row.flagged,
      notes: row.notes,
      updatedAt: row.updated_at,
    });
  } catch (error) {
    console.error("Update suspect state error:", error.message);
    res.status(500).json({ error: "Unable to save suspect notes or flag" });
  }
});

app.post(
  "/sessions/:sessionId/suspects/:suspectId/interrogate",
  async (req, res) => {
    try {
      const sessionId = parseUuid(req.params.sessionId);
      if (!sessionId) {
        return res.status(400).json({ error: "Invalid session ID" });
      }

      const suspectId = parsePositiveId(req.params.suspectId);
      if (!suspectId) {
        return res.status(400).json({ error: "Invalid suspect ID" });
      }

      const { questionId } = req.body || {};
      const validIds = new Set(["where", "witness", "evidence", "confront"]);
      if (typeof questionId !== "string" || !validIds.has(questionId)) {
        return res.status(400).json({ error: "Invalid question ID" });
      }

      const sessionCheck = await db.query(
        "SELECT id FROM game_sessions WHERE id = $1",
        [sessionId]
      );
      if (sessionCheck.rows.length === 0) {
        return res.status(404).json({ error: "Session not found" });
      }

      const suspect = await getSuspectById(suspectId);
      if (!suspect) {
        return res.status(404).json({ error: "Suspect not found" });
      }

      const existing = await db.query(
        `SELECT question_id, question_text, response_text, asked_at
         FROM session_interrogations
         WHERE session_id = $1 AND suspect_id = $2 AND question_id = $3`,
        [sessionId, suspectId, questionId]
      );
      if (existing.rows.length > 0) {
        return res.status(409).json({
          error: "This question has already been asked",
        });
      }

      const evidenceRes = await db.query(
        `SELECT
           c.id AS clue_id,
           c.room,
           c.description,
           cs.relationship_type
         FROM session_clues sc
         JOIN clue_suspects cs ON cs.clue_id = sc.clue_id
         JOIN clues c ON c.id = sc.clue_id
         WHERE sc.session_id = $1
           AND cs.suspect_id = $2
         ORDER BY c.id`,
        [sessionId, suspectId]
      );

      const discoveredEvidence = evidenceRes.rows;
      const discoveredContradictions = discoveredEvidence.filter(
        (item) => item.relationship_type === "challenges_alibi"
      );

      if (questionId === "confront" && discoveredContradictions.length === 0) {
        return res.status(400).json({
          error:
            "Discover contradicting evidence for this suspect before confronting them.",
        });
      }

      const questionText = getQuestionText(
        questionId,
        discoveredContradictions.length
      );
      const responseText = buildSuspectResponse({
        suspectName: suspect.name,
        questionId,
        discoveredEvidence,
        discoveredContradictions,
      });

      const insertRes = await db.query(
        `INSERT INTO session_interrogations (
           session_id, suspect_id, question_id, question_text, response_text
         )
         VALUES ($1, $2, $3, $4, $5)
         RETURNING suspect_id, question_id, question_text, response_text, asked_at`,
        [sessionId, suspectId, questionId, questionText, responseText]
      );

      const row = insertRes.rows[0];
      res.status(201).json({
        suspectId: row.suspect_id,
        questionId: row.question_id,
        questionText: row.question_text,
        responseText: row.response_text,
        askedAt: row.asked_at,
      });
    } catch (error) {
      console.error("Interrogate session error:", error.message);
      res.status(500).json({ error: "Unable to record interrogation" });
    }
  }
);

app.post("/sessions/:sessionId/accuse", async (req, res) => {
  const client = await db.connect();

  try {
    const sessionId = parseUuid(req.params.sessionId);
    if (!sessionId) {
      return res.status(400).json({ error: "Invalid session ID" });
    }

    const suspectId = parsePositiveId(req.body?.suspectId);
    if (!suspectId) {
      return res.status(400).json({
        error: "Invalid suspect ID",
        message: "Please provide a valid suspect ID.",
      });
    }

    const suspect = await getSuspectById(suspectId);
    if (!suspect) {
      return res.status(404).json({
        error: "Suspect not found",
        message: "Suspect not found.",
      });
    }

    await client.query("BEGIN");

    const sessionRes = await client.query(
      `SELECT id, guesses_left, max_guesses, solved
       FROM game_sessions
       WHERE id = $1
       FOR UPDATE`,
      [sessionId]
    );

    if (sessionRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Session not found" });
    }

    const session = sessionRes.rows[0];

    if (session.solved || session.guesses_left === 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        error: "This case is closed.",
        message: "This case is closed.",
        guessesLeft: session.guesses_left,
        maxGuesses: session.max_guesses,
        solved: session.solved,
        closed: true,
      });
    }

    if (suspectId === KILLER_ID) {
      await client.query(
        `UPDATE game_sessions
         SET solved = TRUE, updated_at = CURRENT_TIMESTAMP
         WHERE id = $1`,
        [sessionId]
      );
      await client.query("COMMIT");

      return res.json({
        correct: true,
        guessesLeft: session.guesses_left,
        maxGuesses: session.max_guesses,
        solved: true,
        closed: true,
        message:
          "Case solved! The evidence links Meera to the missing funds and backstage corridor.",
        caseSummary: CASE_SOLUTION_SUMMARY,
      });
    }

    const nextGuessesLeft = session.guesses_left - 1;
    const closed = nextGuessesLeft === 0;

    await client.query(
      `UPDATE game_sessions
       SET guesses_left = $2, updated_at = CURRENT_TIMESTAMP
       WHERE id = $1`,
      [sessionId, nextGuessesLeft]
    );
    await client.query("COMMIT");

    const message = closed
      ? "Wrong suspect. Out of attempts — the killer escaped!"
      : `Wrong suspect. ${nextGuessesLeft} ${nextGuessesLeft === 1 ? "attempt" : "attempts"} remaining.`;

    res.json({
      correct: false,
      guessesLeft: nextGuessesLeft,
      maxGuesses: session.max_guesses,
      solved: false,
      closed,
      message,
    });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("Session accuse error:", error.message);
    res.status(500).json({ error: "Unable to process accusation" });
  } finally {
    client.release();
  }
});

app.post("/sessions/:sessionId/reset", async (req, res) => {
  const client = await db.connect();

  try {
    const sessionId = parseUuid(req.params.sessionId);
    if (!sessionId) {
      return res.status(400).json({ error: "Invalid session ID" });
    }

    await client.query("BEGIN");

    const sessionRes = await client.query(
      `UPDATE game_sessions
       SET guesses_left = max_guesses, solved = FALSE, updated_at = CURRENT_TIMESTAMP
       WHERE id = $1
       RETURNING id`,
      [sessionId]
    );

    if (sessionRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Session not found" });
    }

    await client.query("DELETE FROM session_clues WHERE session_id = $1", [
      sessionId,
    ]);
    await client.query("DELETE FROM session_rooms WHERE session_id = $1", [
      sessionId,
    ]);
    await client.query(
      "DELETE FROM session_suspect_state WHERE session_id = $1",
      [sessionId]
    );
    await client.query(
      "DELETE FROM session_interrogations WHERE session_id = $1",
      [sessionId]
    );

    await client.query("COMMIT");

    const snapshot = await getSessionSnapshot(sessionId);
    res.json({
      ...snapshot,
      message: "Case reset. Start a fresh investigation.",
    });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("Session reset error:", error.message);
    res.status(500).json({ error: "Unable to reset game session" });
  } finally {
    client.release();
  }
});

// ======================================
// LEGACY GLOBAL PROTOTYPE ROUTES (kept for backward compatibility)
// ======================================

app.get("/case/status", (req, res) => {
  res.json({
    guessesLeft,
    maxGuesses: MAX_GUESSES,
    solved,
    closed: solved || guessesLeft === 0,
  });
});

app.post("/case/reset", (req, res) => {
  guessesLeft = MAX_GUESSES;
  solved = false;

  res.json({
    guessesLeft,
    maxGuesses: MAX_GUESSES,
    solved,
    closed: false,
    message: "Case reset.",
  });
});

app.post("/accuse", async (req, res) => {
  try {
    if (solved || guessesLeft === 0) {
      return res.status(400).json({
        error: "This case is closed.",
        message: "This case is closed.",
        guessesLeft,
        solved,
        closed: true,
      });
    }

    const suspectId = parsePositiveId(req.body?.suspectId);
    if (!suspectId) {
      return res.status(400).json({
        error: "Invalid suspect ID",
        message: "Please provide a valid suspect ID.",
        guessesLeft,
        solved,
      });
    }

    if (!(await suspectExists(suspectId))) {
      return res.status(404).json({
        error: "Suspect not found",
        message: "Suspect not found.",
        guessesLeft,
        solved,
      });
    }

    if (suspectId === KILLER_ID) {
      solved = true;
      return res.json({
        correct: true,
        guessesLeft,
        solved: true,
        closed: true,
        message:
          "Case solved! The evidence links Meera to the missing funds and backstage corridor.",
      });
    }

    guessesLeft -= 1;
    const closed = guessesLeft === 0;
    const message = closed
      ? "Wrong suspect. Out of attempts — the killer escaped!"
      : `Wrong suspect. ${guessesLeft} ${guessesLeft === 1 ? "attempt" : "attempts"} remaining.`;

    res.json({
      correct: false,
      guessesLeft,
      solved: false,
      closed,
      message,
    });
  } catch (error) {
    console.error("Accuse API error:", error.message);
    res.status(500).json({ error: "Unable to process accusation" });
  }
});

// Consistent JSON 404 for unknown routes
app.use((req, res) => {
  res.status(404).json({
    error: `Route not found: ${req.method} ${req.originalUrl}`,
  });
});

// Handle malformed JSON and unexpected errors cleanly
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err && err.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Invalid JSON body" });
  }
  console.error("Unhandled server error:", err?.message || err);
  res.status(500).json({ error: "Internal server error" });
});

module.exports = app;
