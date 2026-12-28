const express = require("express");
const cors = require("cors");

const app = express();
app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.json({ message: "Case Files API is running" });
});

const suspects = [
  { id: 1, name: "Riya", role: "Event head", alibi: "Was backstage checking the mics" },
  { id: 2, name: "Arjun", role: "Lead singer", alibi: "Was rehearsing alone" },
  { id: 3, name: "Meera", role: "Treasurer", alibi: "Was counting ticket money" },
];

app.get("/suspects", (req, res) => {
  res.json(suspects);
});

app.get("/suspects/:id", (req, res) => {
  const suspect = suspects.find((s) => s.id === Number(req.params.id));
  if (!suspect) return res.status(404).json({ error: "Suspect not found" });
  res.json(suspect);
});

app.listen(5000, () => console.log("Server running on port 5000"));