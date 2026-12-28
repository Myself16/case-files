require("dotenv").config();
const express = require("express");
const cors = require("cors");
const { Pool } = require("pg");

const app = express();
app.use(cors());
app.use(express.json());

const db = new Pool({
  host: "localhost",
  port: 5432,
  user: "postgres",
  password: process.env.DB_PASSWORD,
  database: "case_files",
});

app.get("/", (req, res) => {
  res.json({ message: "Case Files API is running" });
});

app.get("/suspects", async (req, res) => {
  const result = await db.query("SELECT * FROM suspects ORDER BY id");
  res.json(result.rows);
});

app.get("/suspects/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(400).json({ error: "Invalid id" });

  const result = await db.query("SELECT * FROM suspects WHERE id = $1", [id]);
  if (result.rows.length === 0) return res.status(404).json({ error: "Suspect not found" });
  res.json(result.rows[0]);
});
app.get("/rooms/:room/clues", async (req, res) => {
  const result = await db.query("SELECT * FROM clues WHERE room = $1 ORDER BY id", [req.params.room]);
  res.json(result.rows);
});
const KILLER_ID = 3;

let guessesLeft = 3;
let solved = false;

app.post("/accuse", (req, res) => {
  if (solved || guessesLeft === 0) {
    return res.status(400).json({ message: "This case is closed." });
  }

  const { suspectId } = req.body || {};
  if (suspectId === KILLER_ID) {
    solved = true;
    return res.json({ correct: true, message: "Case solved!" });
  }

  guessesLeft--;
  const message = guessesLeft === 0 ? "The killer escaped!" : "Wrong suspect.";
  res.json({ correct: false, guessesLeft, message });
});

app.listen(5000, () => console.log("Server running on port 5000"));