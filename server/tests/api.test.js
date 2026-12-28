const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const app = require("../app");
const db = require("../db");

let server;
let baseUrl;
const createdSessionIds = [];

async function request(pathname, options = {}) {
  const response = await fetch(`${baseUrl}${pathname}`, {
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...(options.headers || {}),
    },
  });

  const text = await response.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }

  return { status: response.status, json, text };
}

async function createTestSession() {
  const res = await request("/sessions", { method: "POST" });
  assert.equal(res.status, 201);
  assert.ok(res.json.sessionId);
  createdSessionIds.push(res.json.sessionId);
  return res.json;
}

describe("Case Files API", () => {
  before(async () => {
    await new Promise((resolve) => {
      server = app.listen(0, () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (createdSessionIds.length > 0) {
      await db.query("DELETE FROM game_sessions WHERE id = ANY($1::uuid[])", [
        createdSessionIds,
      ]);
    }
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await db.end();
  });

  it("health check returns running status", async () => {
    const res = await request("/");
    assert.equal(res.status, 200);
    assert.deepEqual(res.json, { message: "Case Files API is running" });
  });

  it("returns 5 suspects and validates suspect IDs", async () => {
    const list = await request("/suspects");
    assert.equal(list.status, 200);
    assert.equal(list.json.length, 5);

    const invalid = await request("/suspects/0");
    assert.equal(invalid.status, 400);

    const alpha = await request("/suspects/abc");
    assert.equal(alpha.status, 400);

    const missing = await request("/suspects/999");
    assert.equal(missing.status, 404);
  });

  it("returns suspect evidence and alibi contradictions with 400/404 handling", async () => {
    const meeraEvidence = await request("/suspects/3/evidence");
    assert.equal(meeraEvidence.status, 200);
    assert.equal(meeraEvidence.json.length, 7);

    const meeraContradictions = await request("/suspects/3/contradictions");
    assert.equal(meeraContradictions.status, 200);
    assert.equal(meeraContradictions.json.suspectId, 3);
    assert.equal(meeraContradictions.json.contradictionCount, 3);
    assert.equal(meeraContradictions.json.contradictions.length, 3);

    const riyaContradictions = await request("/suspects/1/contradictions");
    assert.equal(riyaContradictions.status, 200);
    assert.equal(riyaContradictions.json.contradictionCount, 0);
    assert.deepEqual(riyaContradictions.json.contradictions, []);

    const missing = await request("/suspects/999/contradictions");
    assert.equal(missing.status, 404);

    const invalid = await request("/suspects/0/contradictions");
    assert.equal(invalid.status, 400);
  });

  it("keeps clue #12 in Food stalls and links clues consistently", async () => {
    const foodStalls = await request("/rooms/Food%20stalls/clues");
    assert.equal(foodStalls.status, 200);
    assert.equal(foodStalls.json.length, 1);
    assert.equal(foodStalls.json[0].id, 12);

    const arjunEvidence = await request("/suspects/2/evidence");
    assert.equal(arjunEvidence.json.length, 2);

    const sanaEvidence = await request("/suspects/5/evidence");
    assert.equal(sanaEvidence.json.length, 2);
  });

  it("returns JSON errors for unknown routes and malformed JSON", async () => {
    const missingRoute = await request("/does-not-exist");
    assert.equal(missingRoute.status, 404);
    assert.match(missingRoute.json.error, /Route not found/);

    const badJson = await request("/sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{bad json",
    });
    assert.equal(badJson.status, 400);
    assert.equal(badJson.json.error, "Invalid JSON body");
  });

  it("validates session IDs properly", async () => {
    const badUuid = await request("/sessions/not-a-uuid");
    assert.equal(badUuid.status, 400);

    const missing = await request(
      "/sessions/00000000-0000-0000-0000-000000000000"
    );
    assert.equal(missing.status, 404);
  });

  it("persists room search idempotently, rejects bogus rooms, and enforces interrogation rules", async () => {
    const session = await createTestSession();
    assert.equal("caseSummary" in session, false);

    const earlyConfront = await request(
      `/sessions/${session.sessionId}/suspects/3/interrogate`,
      {
        method: "POST",
        body: JSON.stringify({ questionId: "confront" }),
      }
    );
    assert.equal(earlyConfront.status, 400);

    const bogusRoom = await request(
      `/sessions/${session.sessionId}/rooms/Rooftop/search`,
      { method: "POST" }
    );
    assert.equal(bogusRoom.status, 404);

    const firstSearch = await request(
      `/sessions/${session.sessionId}/rooms/Backstage/search`,
      { method: "POST" }
    );
    assert.equal(firstSearch.status, 200);
    assert.equal(firstSearch.json.newlyFoundCount, 5);
    assert.equal(firstSearch.json.clues.length, 5);

    const secondSearch = await request(
      `/sessions/${session.sessionId}/rooms/Backstage/search`,
      { method: "POST" }
    );
    assert.equal(secondSearch.status, 200);
    assert.equal(secondSearch.json.newlyFoundCount, 0);
    assert.equal(secondSearch.json.clues.length, 5);

    const confront = await request(
      `/sessions/${session.sessionId}/suspects/3/interrogate`,
      {
        method: "POST",
        body: JSON.stringify({ questionId: "confront" }),
      }
    );
    assert.equal(confront.status, 201);
    assert.match(confront.json.questionText, /2 records contradict/);

    const duplicate = await request(
      `/sessions/${session.sessionId}/suspects/3/interrogate`,
      {
        method: "POST",
        body: JSON.stringify({ questionId: "confront" }),
      }
    );
    assert.equal(duplicate.status, 409);
  });

  it("supports partial upserts for suspect flags and notes", async () => {
    const session = await createTestSession();

    const saveNote = await request(
      `/sessions/${session.sessionId}/suspects/3/state`,
      {
        method: "PUT",
        body: JSON.stringify({ notes: "Verify counter keys" }),
      }
    );
    assert.equal(saveNote.status, 200);
    assert.equal(saveNote.json.notes, "Verify counter keys");
    assert.equal(saveNote.json.flagged, false);

    const saveFlag = await request(
      `/sessions/${session.sessionId}/suspects/3/state`,
      {
        method: "PUT",
        body: JSON.stringify({ flagged: true }),
      }
    );
    assert.equal(saveFlag.status, 200);
    assert.equal(saveFlag.json.flagged, true);
    assert.equal(saveFlag.json.notes, "Verify counter keys");

    const invalidType = await request(
      `/sessions/${session.sessionId}/suspects/3/state`,
      {
        method: "PUT",
        body: JSON.stringify({ flagged: "yes" }),
      }
    );
    assert.equal(invalidType.status, 400);
  });

  it("handles accusation validation, concurrent row-locking, isolation, and reset", async () => {
    const sessionA = await createTestSession();
    const sessionB = await createTestSession();

    // Invalid and nonexistent suspect IDs must not consume guesses
    const badId = await request(`/sessions/${sessionA.sessionId}/accuse`, {
      method: "POST",
      body: JSON.stringify({ suspectId: "abc" }),
    });
    assert.equal(badId.status, 400);

    const missingSuspect = await request(
      `/sessions/${sessionA.sessionId}/accuse`,
      {
        method: "POST",
        body: JSON.stringify({ suspectId: 999 }),
      }
    );
    assert.equal(missingSuspect.status, 404);

    // Two concurrent wrong accusations must safely decrement from 3 to 1 (no lost update)
    const [r1, r2] = await Promise.all([
      request(`/sessions/${sessionA.sessionId}/accuse`, {
        method: "POST",
        body: JSON.stringify({ suspectId: 1 }),
      }),
      request(`/sessions/${sessionA.sessionId}/accuse`, {
        method: "POST",
        body: JSON.stringify({ suspectId: 2 }),
      }),
    ]);
    assert.equal(r1.status, 200);
    assert.equal(r2.status, 200);

    const afterConcurrent = await request(`/sessions/${sessionA.sessionId}`);
    assert.equal(afterConcurrent.json.guessesLeft, 1);
    assert.equal(afterConcurrent.json.solved, false);

    // Correct accusation solves and unlocks caseSummary
    const solvedRes = await request(`/sessions/${sessionA.sessionId}/accuse`, {
      method: "POST",
      body: JSON.stringify({ suspectId: 3 }),
    });
    assert.equal(solvedRes.status, 200);
    assert.equal(solvedRes.json.correct, true);
    assert.equal(solvedRes.json.solved, true);
    assert.equal(solvedRes.json.caseSummary.culprit, "Meera");

    // Subsequent accusation is rejected
    const closedRes = await request(`/sessions/${sessionA.sessionId}/accuse`, {
      method: "POST",
      body: JSON.stringify({ suspectId: 3 }),
    });
    assert.equal(closedRes.status, 400);

    // Session B remains untouched
    const checkB = await request(`/sessions/${sessionB.sessionId}`);
    assert.equal(checkB.json.guessesLeft, 3);
    assert.equal(checkB.json.solved, false);
    assert.equal("caseSummary" in checkB.json, false);

    // Resetting session A clears state and hides caseSummary again
    const resetRes = await request(`/sessions/${sessionA.sessionId}/reset`, {
      method: "POST",
    });
    assert.equal(resetRes.status, 200);
    assert.equal(resetRes.json.guessesLeft, 3);
    assert.equal(resetRes.json.solved, false);
    assert.equal("caseSummary" in resetRes.json, false);
  });
});
