
const path = require("path");

require("dotenv").config({
  path: path.join(__dirname, ".env")
});

const { Client } = require("pg");

const config = {
  host: "localhost",
  port: 5432,
  user: "postgres",
  password: process.env.DB_PASSWORD
};

async function setup() {
  // Create database if it doesn't exist
  const admin = new Client({
    ...config,
    database: "postgres"
  });

  await admin.connect();

  try {
    const found = await admin.query(
      "SELECT 1 FROM pg_database WHERE datname = 'case_files'"
    );

    if (found.rowCount === 0) {
      await admin.query("CREATE DATABASE case_files");
      console.log("Database created");
    }
  } finally {
    await admin.end();
  }

  const db = new Client({
    ...config,
    database: "case_files"
  });

  await db.connect();

  try {
    // ======================================
    // 1. SUSPECTS TABLE
    // ======================================

    await db.query(`
      CREATE TABLE IF NOT EXISTS suspects (
        id SERIAL PRIMARY KEY,
        name VARCHAR(50) NOT NULL,
        role VARCHAR(50) NOT NULL,
        alibi VARCHAR(255) NOT NULL
      )
    `);

    const suspects = [
      ["Riya", "Event head", "Was backstage checking the mics"],
      ["Arjun", "Lead singer", "Was rehearsing alone"],
      ["Meera", "Treasurer", "Was counting ticket money"],
      ["Kabir", "Photographer", "Was taking photos at the food stalls"],
      ["Sana", "Anchor", "Was practising her script in the green room"]
    ];

    for (const suspect of suspects) {
      await db.query(
            `INSERT INTO suspects (name, role, alibi)
    SELECT $1::varchar, $2::varchar, $3::varchar
    WHERE NOT EXISTS (
    SELECT 1 FROM suspects WHERE name = $1::varchar
    )`,
        suspect
      );
    }

    // ======================================
    // 2. CLUES TABLE
    // ======================================

    await db.query(`
      CREATE TABLE IF NOT EXISTS clues (
        id SERIAL PRIMARY KEY,
        room VARCHAR(50) NOT NULL,
        description VARCHAR(255) NOT NULL
      )
    `);

    const clues = [
      {
        room: "Green room",
        description: "A torn script with a threat written on the back"
      },
      {
        room: "Backstage",
        description: "A cut microphone cable"
      },
      {
        room: "Ticket counter",
        description: "A cash box with money missing"
      },
      {
        room: "Ticket counter",
        description: "A duplicate ticket ledger entry records a withdrawal approved under Meera's treasurer account."
      },
      {
        room: "Backstage",
        description: "A timestamped photograph places Meera near the backstage corridor during her claimed ticket-counter shift."
      },
      {
        room: "Ticket counter",
        description: "A volunteer handover sheet records Meera transferring the ticket-counter keys during the disputed interval."
      },
      {
        room: "Backstage",
        description: "A backstage access register records Meera entering the corridor during the disputed interval."
      },
      {
        room: "Green room",
        description: "A draft warning on the torn script reads: Return the missing festival funds before the final performance. I have the ledger."
      },
      {
        room: "Backstage",
        description: "A stage maintenance checklist shows Riya reported the damaged microphone cable before the performance."
      },
      {
        room: "Backstage",
        description: "A rehearsal attendance sheet records Arjun's presence in the practice room during the disputed interval."
      },
      {
        room: "Green room",
        description: "Sana's marked-up anchor script contains rehearsal notes made before the final performance."
      },
      {
        room: "Food stalls",
        description: "Kabir's camera roll contains a continuous sequence of food-stall photographs spanning the disputed interval."
      }
    ];

    for (const clue of clues) {
      await db.query(
        `INSERT INTO clues (room, description)
 SELECT $1::varchar, $2::varchar
 WHERE NOT EXISTS (
   SELECT 1 FROM clues WHERE description = $2::varchar
 )`,
        [clue.room, clue.description]
      );

      // Keep existing clue IDs intact while allowing room corrections
      await db.query(
        `UPDATE clues
         SET room = $1::varchar
         WHERE description = $2::varchar
           AND room <> $1::varchar`,
        [clue.room, clue.description]
      );
    }

    // ======================================
    // 3. CLUE-SUSPECT RELATIONSHIP TABLE
    // ======================================

    await db.query(`
      CREATE TABLE IF NOT EXISTS clue_suspects (
        id SERIAL PRIMARY KEY,

        clue_id INTEGER NOT NULL
          REFERENCES clues(id) ON DELETE CASCADE,

        suspect_id INTEGER NOT NULL
          REFERENCES suspects(id) ON DELETE CASCADE,

        relationship_type VARCHAR(30) NOT NULL
          CHECK (
            relationship_type IN (
              'supports_alibi',
              'challenges_alibi',
              'contextual'
            )
          ),

        explanation TEXT NOT NULL,

        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

        UNIQUE (clue_id, suspect_id)
      )
    `);

    // ======================================
    // 4. EVIDENCE-SUSPECT RELATIONSHIPS
    // ======================================

    const relationships = [
      // MEERA - ID 3

      {
        suspect: "Meera",
        clue: "A cash box with money missing",
        type: "contextual",
        explanation:
          "The missing money establishes a financial discrepancy connected to the treasurer's responsibilities. It does not independently establish guilt."
      },
      {
        suspect: "Meera",
        clue: "A torn script with a threat written on the back",
        type: "contextual",
        explanation:
          "The warning suggests someone confronted the person responsible for missing festival funds."
      },
      {
        suspect: "Meera",
        clue: "A draft warning on the torn script reads: Return the missing festival funds before the final performance. I have the ledger.",
        type: "contextual",
        explanation:
          "The wording directly points to a dispute over missing festival funds and an existing ledger, establishing possible motive without proving who acted."
      },
      {
        suspect: "Meera",
        clue: "A duplicate ticket ledger entry records a withdrawal approved under Meera's treasurer account.",
        type: "contextual",
        explanation:
          "The financial record connects Meera's treasurer account to the unexplained withdrawal."
      },
      {
        suspect: "Meera",
        clue: "A timestamped photograph places Meera near the backstage corridor during her claimed ticket-counter shift.",
        type: "challenges_alibi",
        explanation:
          "The photograph places Meera away from the ticket counter during the period covered by her alibi."
      },
      {
        suspect: "Meera",
        clue: "A volunteer handover sheet records Meera transferring the ticket-counter keys during the disputed interval.",
        type: "challenges_alibi",
        explanation:
          "The handover record conflicts with her claim that she remained at the counter counting money."
      },
      {
        suspect: "Meera",
        clue: "A backstage access register records Meera entering the corridor during the disputed interval.",
        type: "challenges_alibi",
        explanation:
          "The access register independently places Meera in the backstage corridor during her claimed counter shift."
      },

      // RIYA - ID 1

      {
        suspect: "Riya",
        clue: "A cut microphone cable",
        type: "contextual",
        explanation:
          "Riya's event responsibilities gave her familiarity with the equipment, but that does not establish that she damaged it."
      },
      {
        suspect: "Riya",
        clue: "A stage maintenance checklist shows Riya reported the damaged microphone cable before the performance.",
        type: "supports_alibi",
        explanation:
          "The checklist is consistent with Riya's statement that she was checking microphones."
      },

      // ARJUN - ID 2

      {
        suspect: "Arjun",
        clue: "A cut microphone cable",
        type: "contextual",
        explanation:
          "Arjun's set depended on the main microphone and he had voiced frustration during sound checks. This creates a plausible lead, not proof of sabotage."
      },
      {
        suspect: "Arjun",
        clue: "A rehearsal attendance sheet records Arjun's presence in the practice room during the disputed interval.",
        type: "supports_alibi",
        explanation:
          "The attendance record supports Arjun's statement that he was rehearsing."
      },

      // SANA - ID 5

      {
        suspect: "Sana",
        clue: "A draft warning on the torn script reads: Return the missing festival funds before the final performance. I have the ledger.",
        type: "contextual",
        explanation:
          "The warning was drafted on a script page found in the green room where Sana prepares. That raises a fair question, though it does not identify who wrote it."
      },
      {
        suspect: "Sana",
        clue: "Sana's marked-up anchor script contains rehearsal notes made before the final performance.",
        type: "supports_alibi",
        explanation:
          "The rehearsal notes are consistent with Sana's preparation for her anchoring duties."
      },

      // KABIR - ID 4

      {
        suspect: "Kabir",
        clue: "Kabir's camera roll contains a continuous sequence of food-stall photographs spanning the disputed interval.",
        type: "supports_alibi",
        explanation:
          "The photographs support Kabir's account of taking pictures near the food stalls, although they do not independently prove his exact location."
      }
    ];

    for (const item of relationships) {
      const result = await db.query(
        `INSERT INTO clue_suspects (
          clue_id,
          suspect_id,
          relationship_type,
          explanation
        )
        SELECT
          c.id,
          s.id,
          $3,
          $4
        FROM clues c
        CROSS JOIN suspects s
        WHERE c.description = $1
          AND s.name = $2
        ON CONFLICT (clue_id, suspect_id) DO NOTHING`,
        [
          item.clue,
          item.suspect,
          item.type,
          item.explanation
        ]
      );

      if (result.rowCount === 0) {
        const check = await db.query(
          `SELECT 1
           FROM clues c
           JOIN suspects s ON s.name = $2
           WHERE c.description = $1`,
          [item.clue, item.suspect]
        );

        if (check.rowCount === 0) {
          throw new Error(
            `Missing clue or suspect for relationship: ${item.suspect}`
          );
        }
      }
    }

    // ======================================
    // 5. GAME SESSION TABLES
    // ======================================

    await db.query(`
      CREATE TABLE IF NOT EXISTS game_sessions (
        id UUID PRIMARY KEY,
        guesses_left INTEGER NOT NULL DEFAULT 3 CHECK (guesses_left >= 0),
        max_guesses INTEGER NOT NULL DEFAULT 3 CHECK (max_guesses > 0),
        solved BOOLEAN NOT NULL DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS session_rooms (
        session_id UUID NOT NULL
          REFERENCES game_sessions(id) ON DELETE CASCADE,
        room VARCHAR(50) NOT NULL,
        searched_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (session_id, room)
      )
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS session_clues (
        session_id UUID NOT NULL
          REFERENCES game_sessions(id) ON DELETE CASCADE,
        clue_id INTEGER NOT NULL
          REFERENCES clues(id) ON DELETE CASCADE,
        discovered_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (session_id, clue_id)
      )
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS session_suspect_state (
        session_id UUID NOT NULL
          REFERENCES game_sessions(id) ON DELETE CASCADE,
        suspect_id INTEGER NOT NULL
          REFERENCES suspects(id) ON DELETE CASCADE,
        flagged BOOLEAN NOT NULL DEFAULT FALSE,
        notes TEXT NOT NULL DEFAULT '',
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (session_id, suspect_id)
      )
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS session_interrogations (
        id SERIAL PRIMARY KEY,
        session_id UUID NOT NULL
          REFERENCES game_sessions(id) ON DELETE CASCADE,
        suspect_id INTEGER NOT NULL
          REFERENCES suspects(id) ON DELETE CASCADE,
        question_id VARCHAR(50) NOT NULL,
        question_text TEXT NOT NULL,
        response_text TEXT NOT NULL,
        asked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE (session_id, suspect_id, question_id)
      )
    `);

    // ======================================
    // 6. VERIFY SEEDING
    // ======================================

    const summary = await db.query(`
      SELECT
        (SELECT COUNT(*) FROM suspects) AS suspects,
        (SELECT COUNT(*) FROM clues) AS clues,
        (SELECT COUNT(*) FROM clue_suspects) AS relationships,
        (SELECT COUNT(*) FROM game_sessions) AS sessions
    `);

    console.log("Database setup successful");
    console.table(summary.rows[0]);

  } finally {
    await db.end();
  }
}

setup().catch((error) => {
  console.error("Database setup failed:", error.message);
  console.error("Detail:", error.detail);
  console.error("Where:", error.where);
  console.error("Stack:", error.stack);
  process.exitCode = 1;
});
