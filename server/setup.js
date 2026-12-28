require("dotenv").config();
const { Client } = require("pg");

const config = { host: "localhost", port: 5432, user: "postgres", password: process.env.DB_PASSWORD };

async function setup() {
  const admin = new Client({ ...config, database: "postgres" });
  await admin.connect();
  const found = await admin.query("SELECT 1 FROM pg_database WHERE datname = 'case_files'");
  if (found.rowCount === 0) await admin.query("CREATE DATABASE case_files");
  await admin.end();

  const db = new Client({ ...config, database: "case_files" });
  await db.connect();

  await db.query(`CREATE TABLE IF NOT EXISTS suspects (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) NOT NULL,
    role VARCHAR(50) NOT NULL,
    alibi VARCHAR(255) NOT NULL
  )`);

  const count = await db.query("SELECT COUNT(*) FROM suspects");
  if (count.rows[0].count === "0") {
    await db.query(`INSERT INTO suspects (name, role, alibi) VALUES
      ('Riya', 'Event head', 'Was backstage checking the mics'),
      ('Arjun', 'Lead singer', 'Was rehearsing alone'),
      ('Meera', 'Treasurer', 'Was counting ticket money'),
      ('Kabir', 'Photographer', 'Was taking photos at the food stalls'),
      ('Sana', 'Anchor', 'Was practising her script in the green room')`);
  }

  await db.query(`CREATE TABLE IF NOT EXISTS clues (
    id SERIAL PRIMARY KEY,
    room VARCHAR(50) NOT NULL,
    description VARCHAR(255) NOT NULL
  )`);

  const clueCount = await db.query("SELECT COUNT(*) FROM clues");
  if (clueCount.rows[0].count === "0") {
    await db.query(`INSERT INTO clues (room, description) VALUES
      ('Green room', 'A torn script with a threat written on the back'),
      ('Backstage', 'A cut microphone cable'),
      ('Ticket counter', 'A cash box with money missing')`);
  }

  await db.end();
  console.log("Database ready");
}

setup().catch((err) => {
  console.error(err.message);
  process.exit(1);
});