import { useEffect, useRef, useState } from "react";
import "./App.css";
import {
  ClueObjectBadge,
  RoomObjectIcon,
  SoundToggleIcon
} from "./components/CaseIcons";
import { SuspectPortrait } from "./components/SuspectPortrait";
import {
  playCaseSolved,
  playClick,
  playConfront,
  playEvidenceReveal,
  playFlagStamp,
  playPaperRustle,
  playQuestionAsk,
  playReset,
  playSuspectReply,
  playWrongGuess
} from "./utils/sound";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
const SESSION_KEY = "case-files-session-id";
const SOUND_KEY = "case-files-sound-enabled";

const ROOMS = ["Green room", "Backstage", "Ticket counter", "Food stalls"];

const BASE_QUESTIONS = [
  { id: "where", label: "Where were you during the performance?" },
  { id: "witness", label: "Can anyone confirm your alibi?" },
  { id: "evidence", label: "Explain what we found at the college fest." }
];

const EVIDENCE_GROUPS = [
  {
    key: "challenges_alibi",
    title: "Challenges Alibi",
    className: "evidence-group-challenges"
  },
  {
    key: "supports_alibi",
    title: "Supports Alibi",
    className: "evidence-group-supports"
  },
  {
    key: "contextual",
    title: "Contextual Evidence",
    className: "evidence-group-contextual"
  }
];

function getInitialSoundEnabled() {
  try {
    const raw = window.localStorage.getItem(SOUND_KEY);
    return raw === null ? true : raw === "true";
  } catch {
    return true;
  }
}

function getStoredSessionId() {
  try {
    return window.localStorage.getItem(SESSION_KEY) || "";
  } catch {
    return "";
  }
}

function storeSessionId(sessionId) {
  try {
    if (sessionId) {
      window.localStorage.setItem(SESSION_KEY, sessionId);
    } else {
      window.localStorage.removeItem(SESSION_KEY);
    }
  } catch {
    // Ignore storage errors in restricted browsing modes
  }
}

function buildConversationFromRecords(suspect, records = []) {
  const intro = [
    {
      speaker: "investigator",
      message: `Let's talk about the night of the performance, ${suspect.name}.`
    },
    {
      speaker: "suspect",
      message:
        "I've already told the others what happened. What do you want to know?"
    }
  ];

  const turns = [];
  for (const record of records) {
    turns.push({ speaker: "investigator", message: record.questionText });
    turns.push({ speaker: "suspect", message: record.responseText });
  }

  return [...intro, ...turns];
}

function App() {
  const [hasSavedSession] = useState(() => Boolean(getStoredSessionId()));
  const [started, setStarted] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(() =>
    getInitialSoundEnabled()
  );

  const [sessionId, setSessionId] = useState("");
  const [suspects, setSuspects] = useState([]);
  const [clues, setClues] = useState([]);
  const [freshClueIds, setFreshClueIds] = useState([]);
  const [searchedRooms, setSearchedRooms] = useState([]);

  const [loadingSuspects, setLoadingSuspects] = useState(false);
  const [searchingRoom, setSearchingRoom] = useState(false);
  const [searchFeedback, setSearchFeedback] = useState("");

  const [suspectError, setSuspectError] = useState("");
  const [clueError, setClueError] = useState("");
  const [selectedRoom, setSelectedRoom] = useState("");

  // Suspect dossier state (synced to PostgreSQL)
  const [selectedSuspect, setSelectedSuspect] = useState(null);
  const [flaggedSuspects, setFlaggedSuspects] = useState([]);
  const [suspectNotes, setSuspectNotes] = useState({});
  const [noteSaveStatus, setNoteSaveStatus] = useState("");
  const [flagError, setFlagError] = useState("");

  const noteTimersRef = useRef({});
  const latestNotesRef = useRef({});

  // Suspect-specific evidence cache fetched from backend
  const [suspectEvidenceMap, setSuspectEvidenceMap] = useState({});
  const [loadingEvidenceId, setLoadingEvidenceId] = useState(null);
  const [evidenceError, setEvidenceError] = useState("");

  // Interrogation state (persisted in PostgreSQL)
  const [interrogating, setInterrogating] = useState(false);
  const [interrogationSuspect, setInterrogationSuspect] = useState(null);
  const [interrogationsBySuspect, setInterrogationsBySuspect] = useState({});
  const [askingQuestion, setAskingQuestion] = useState(false);
  const [interrogationError, setInterrogationError] = useState("");
  const [suspectSpeaking, setSuspectSpeaking] = useState(false);
  const [shakeScreen, setShakeScreen] = useState(false);
  const speakingTimerRef = useRef(null);
  const shakeTimerRef = useRef(null);

  // Accusation & case status state (synced to PostgreSQL)
  const [caseStatus, setCaseStatus] = useState({
    guessesLeft: 3,
    maxGuesses: 3,
    solved: false,
    closed: false
  });
  const [confirmAccuseId, setConfirmAccuseId] = useState(null);
  const [accusing, setAccusing] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [creatingNewSession, setCreatingNewSession] = useState(false);
  const [accusationMessage, setAccusationMessage] = useState("");
  const [accusationTone, setAccusationTone] = useState("neutral");
  const [caseSummary, setCaseSummary] = useState(null);

  const collectedClueIds = new Set(clues.map((clue) => clue.id));

  function applySessionSnapshot(snapshot) {
    setSessionId(snapshot.sessionId);
    storeSessionId(snapshot.sessionId);
    setClues(snapshot.clues || []);
    setSearchedRooms(snapshot.searchedRooms || []);
    setFlaggedSuspects(snapshot.flaggedSuspects || []);
    setSuspectNotes(snapshot.suspectNotes || {});
    latestNotesRef.current = { ...(snapshot.suspectNotes || {}) };
    setInterrogationsBySuspect(snapshot.interrogations || {});
    setCaseStatus({
      guessesLeft: snapshot.guessesLeft,
      maxGuesses: snapshot.maxGuesses,
      solved: Boolean(snapshot.solved),
      closed: Boolean(snapshot.closed)
    });

    if (snapshot.solved) {
      setAccusationMessage("Case solved! You identified the killer.");
      setAccusationTone("success");
      setCaseSummary(snapshot.caseSummary || null);
    } else if (snapshot.closed) {
      setAccusationMessage(
        "Out of attempts — the killer escaped. Reset the case to play again."
      );
      setAccusationTone("error");
      setCaseSummary(null);
    } else {
      setAccusationMessage("");
      setAccusationTone("neutral");
      setCaseSummary(null);
    }
  }

  // Persist a suspect note immediately to PostgreSQL
  async function persistNote(activeSessionId, suspectId, noteText) {
    if (!activeSessionId) return;

    try {
      setNoteSaveStatus("Saving...");
      const response = await fetch(
        `${API_URL}/sessions/${activeSessionId}/suspects/${suspectId}/state`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ notes: noteText })
        }
      );

      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error || "Failed to save notes.");
      }

      setNoteSaveStatus("Saved to database");
    } catch {
      setNoteSaveStatus("Could not save notes to server");
    }
  }

  function flushPendingNote(suspectId) {
    const timer = noteTimersRef.current[suspectId];
    if (!timer) return;
    window.clearTimeout(timer);
    delete noteTimersRef.current[suspectId];
    persistNote(sessionId, suspectId, latestNotesRef.current[suspectId] ?? "");
  }

  // Clean up timers on unmount
  useEffect(() => {
    const timers = noteTimersRef.current;
    return () => {
      Object.values(timers).forEach((timer) => window.clearTimeout(timer));
      if (speakingTimerRef.current) {
        window.clearTimeout(speakingTimerRef.current);
      }
      if (shakeTimerRef.current) {
        window.clearTimeout(shakeTimerRef.current);
      }
    };
  }, []);

  function toggleSound() {
    setSoundEnabled((current) => {
      const next = !current;
      try {
        window.localStorage.setItem(SOUND_KEY, String(next));
      } catch {
        // Ignore storage errors
      }
      if (next) playClick(true);
      return next;
    });
  }

  function triggerSpeakingPulse() {
    setSuspectSpeaking(true);
    if (speakingTimerRef.current) {
      window.clearTimeout(speakingTimerRef.current);
    }
    speakingTimerRef.current = window.setTimeout(() => {
      setSuspectSpeaking(false);
    }, 1300);
  }

  function triggerWrongGuessShake() {
    setShakeScreen(true);
    if (shakeTimerRef.current) {
      window.clearTimeout(shakeTimerRef.current);
    }
    shakeTimerRef.current = window.setTimeout(() => {
      setShakeScreen(false);
    }, 520);
  }

  // Close overlays on Escape
  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key !== "Escape") return;
      if (interrogating) {
        setInterrogating(false);
        setInterrogationSuspect(null);
        setInterrogationError("");
      } else if (selectedSuspect) {
        const timer = noteTimersRef.current[selectedSuspect.id];
        if (timer) {
          window.clearTimeout(timer);
          delete noteTimersRef.current[selectedSuspect.id];
          persistNote(
            sessionId,
            selectedSuspect.id,
            latestNotesRef.current[selectedSuspect.id] ?? ""
          );
        }
        setSelectedSuspect(null);
        setConfirmAccuseId(null);
        setFlagError("");
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [interrogating, selectedSuspect, sessionId]);

  // Load suspects and hydrate/create PostgreSQL game session
  useEffect(() => {
    if (!started) return;

    const controller = new AbortController();

    async function loadOrCreateSession() {
      const storedId = getStoredSessionId();

      if (storedId) {
        const existingRes = await fetch(`${API_URL}/sessions/${storedId}`, {
          signal: controller.signal
        });

        if (existingRes.ok) {
          return existingRes.json();
        }

        if (existingRes.status !== 404 && existingRes.status !== 400) {
          const body = await existingRes.json().catch(() => ({}));
          throw new Error(body.error || "Unable to restore game session.");
        }
      }

      const createRes = await fetch(`${API_URL}/sessions`, {
        method: "POST",
        signal: controller.signal
      });

      if (!createRes.ok) {
        const body = await createRes.json().catch(() => ({}));
        throw new Error(body.error || "Unable to create game session.");
      }

      return createRes.json();
    }

    async function loadInitialData() {
      try {
        setLoadingSuspects(true);
        setSuspectError("");

        const [suspectsRes, snapshot] = await Promise.all([
          fetch(`${API_URL}/suspects`, { signal: controller.signal }),
          loadOrCreateSession()
        ]);

        if (!suspectsRes.ok) {
          throw new Error("Unable to load suspects.");
        }

        const suspectsData = await suspectsRes.json();
        setSuspects(suspectsData);
        applySessionSnapshot(snapshot);
      } catch (error) {
        if (error.name !== "AbortError") {
          setSuspectError(error.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoadingSuspects(false);
        }
      }
    }

    loadInitialData();
    return () => controller.abort();
  }, [started]);

  // Fetch suspect-specific evidence and contradictions (cached per suspect ID)
  async function loadSuspectEvidence(suspectId) {
    if (suspectEvidenceMap[suspectId]) {
      return suspectEvidenceMap[suspectId];
    }

    setLoadingEvidenceId(suspectId);
    setEvidenceError("");

    try {
      const [evidenceRes, contradictionsRes] = await Promise.all([
        fetch(`${API_URL}/suspects/${suspectId}/evidence`),
        fetch(`${API_URL}/suspects/${suspectId}/contradictions`)
      ]);

      if (!evidenceRes.ok) {
        const body = await evidenceRes.json().catch(() => ({}));
        throw new Error(body.error || "Unable to load suspect evidence.");
      }

      if (!contradictionsRes.ok) {
        const body = await contradictionsRes.json().catch(() => ({}));
        throw new Error(body.error || "Unable to load contradictions.");
      }

      const [evidenceRows, contradictionsData] = await Promise.all([
        evidenceRes.json(),
        contradictionsRes.json()
      ]);

      const entry = {
        evidence: evidenceRows,
        contradictions: contradictionsData.contradictions || []
      };

      setSuspectEvidenceMap((current) => ({
        ...current,
        [suspectId]: entry
      }));

      return entry;
    } catch (error) {
      setEvidenceError(error.message);
      return null;
    } finally {
      setLoadingEvidenceId((current) =>
        current === suspectId ? null : current
      );
    }
  }

  // Search a room for clues (persisted in PostgreSQL session_clues)
  async function searchRoom(room) {
    if (!sessionId) return;

    try {
      const previousIds = new Set(clues.map((clue) => clue.id));
      setSearchingRoom(true);
      setSelectedRoom(room);
      setClueError("");
      setSearchFeedback("");
      playPaperRustle(soundEnabled);

      const response = await fetch(
        `${API_URL}/sessions/${sessionId}/rooms/${encodeURIComponent(room)}/search`,
        { method: "POST" }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || "Could not search this location.");
      }

      const nextClues = data.clues || [];
      const newlyAdded = nextClues
        .filter((clue) => !previousIds.has(clue.id))
        .map((clue) => clue.id);

      setClues(nextClues);
      setFreshClueIds(newlyAdded);
      setSearchedRooms(data.searchedRooms || []);

      if (data.newlyFoundCount > 0) {
        playEvidenceReveal(soundEnabled);
        setSearchFeedback(
          `Found ${data.newlyFoundCount} new ${
            data.newlyFoundCount === 1 ? "clue" : "clues"
          } in ${room}.`
        );
      } else {
        setSearchFeedback(`No new clues remaining in ${room}.`);
      }
    } catch (error) {
      setClueError(error.message);
    } finally {
      setSearchingRoom(false);
    }
  }

  // Open and close suspect dossiers
  function openDossier(suspect) {
    playPaperRustle(soundEnabled);
    setSelectedSuspect(suspect);
    setConfirmAccuseId(null);
    setEvidenceError("");
    setFlagError("");
    setNoteSaveStatus(
      suspectNotes[suspect.id] ? "Saved to database" : ""
    );
    loadSuspectEvidence(suspect.id);
  }

  function closeDossier() {
    playClick(soundEnabled);
    if (selectedSuspect) {
      flushPendingNote(selectedSuspect.id);
    }
    setSelectedSuspect(null);
    setConfirmAccuseId(null);
    setFlagError("");
  }

  // Flag or unflag a suspect (persisted in PostgreSQL session_suspect_state)
  async function toggleFlag(suspectId) {
    if (!sessionId) return;

    const currentlyFlagged = flaggedSuspects.includes(suspectId);
    const nextFlagged = !currentlyFlagged;
    setFlagError("");
    playFlagStamp(soundEnabled, nextFlagged);

    // Optimistic update, rolled back if request fails
    setFlaggedSuspects((current) =>
      nextFlagged
        ? [...current, suspectId]
        : current.filter((id) => id !== suspectId)
    );

    try {
      const response = await fetch(
        `${API_URL}/sessions/${sessionId}/suspects/${suspectId}/state`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ flagged: nextFlagged })
        }
      );

      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        throw new Error(body.error || "Unable to update suspicion flag.");
      }
    } catch (error) {
      setFlaggedSuspects((current) =>
        currentlyFlagged
          ? current.includes(suspectId)
            ? current
            : [...current, suspectId]
          : current.filter((id) => id !== suspectId)
      );
      setFlagError(error.message);
    }
  }

  // Update investigator notes with debounced PostgreSQL save
  function updateSuspectNote(suspectId, note) {
    latestNotesRef.current[suspectId] = note;
    setSuspectNotes((current) => ({
      ...current,
      [suspectId]: note
    }));
    setNoteSaveStatus("Saving...");

    if (noteTimersRef.current[suspectId]) {
      window.clearTimeout(noteTimersRef.current[suspectId]);
    }

    noteTimersRef.current[suspectId] = window.setTimeout(() => {
      delete noteTimersRef.current[suspectId];
      persistNote(sessionId, suspectId, note);
    }, 450);
  }

  // Helper: only show evidence linked to this suspect that the player has discovered
  function getDiscoveredEvidence(suspectId) {
    const entry = suspectEvidenceMap[suspectId];
    if (!entry) return [];
    return entry.evidence.filter((item) => collectedClueIds.has(item.clue_id));
  }

  function getDiscoveredContradictions(suspectId) {
    const entry = suspectEvidenceMap[suspectId];
    if (!entry) return [];
    return entry.contradictions.filter((item) =>
      collectedClueIds.has(item.clue_id)
    );
  }

  // Start interrogation
  function beginInterrogation(suspect) {
    if (!suspect) return;

    if (selectedSuspect) {
      flushPendingNote(selectedSuspect.id);
    }

    setSelectedSuspect(null);
    setConfirmAccuseId(null);
    setInterrogationSuspect(suspect);
    setInterrogationError("");
    setInterrogating(true);
    playPaperRustle(soundEnabled);
    loadSuspectEvidence(suspect.id);
  }

  function closeInterrogation() {
    playClick(soundEnabled);
    setInterrogating(false);
    setInterrogationSuspect(null);
    setInterrogationError("");
    setSuspectSpeaking(false);
  }

  // Ask a question via the server-authoritative interrogation endpoint
  async function askQuestion(question) {
    if (!interrogationSuspect || !interrogating || !sessionId || askingQuestion) {
      return;
    }

    const suspectId = interrogationSuspect.id;
    const existingRecords = interrogationsBySuspect[suspectId] || [];
    if (existingRecords.some((r) => r.questionId === question.id)) return;

    try {
      setAskingQuestion(true);
      setInterrogationError("");
      if (question.id === "confront") {
        playConfront(soundEnabled);
      } else {
        playQuestionAsk(soundEnabled);
      }

      const response = await fetch(
        `${API_URL}/sessions/${sessionId}/suspects/${suspectId}/interrogate`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ questionId: question.id })
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || "Unable to ask question.");
      }

      setInterrogationsBySuspect((current) => ({
        ...current,
        [suspectId]: [
          ...(current[suspectId] || []),
          {
            questionId: data.questionId,
            questionText: data.questionText,
            responseText: data.responseText,
            askedAt: data.askedAt
          }
        ]
      }));
      triggerSpeakingPulse();
      if (question.id !== "confront") {
        window.setTimeout(() => playSuspectReply(soundEnabled), 140);
      }
    } catch (error) {
      setInterrogationError(error.message);
    } finally {
      setAskingQuestion(false);
    }
  }

  // Submit formal accusation to backend transaction endpoint
  async function submitAccusation(suspect) {
    if (!suspect || !sessionId || accusing || caseStatus.closed) return;

    try {
      setAccusing(true);
      setAccusationMessage("");

      const response = await fetch(`${API_URL}/sessions/${sessionId}/accuse`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ suspectId: suspect.id })
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setAccusationMessage(
          data.message || data.error || "Accusation failed."
        );
        setAccusationTone("error");
        if (typeof data.guessesLeft === "number") {
          setCaseStatus((current) => ({
            ...current,
            guessesLeft: data.guessesLeft,
            maxGuesses: data.maxGuesses ?? current.maxGuesses,
            solved: Boolean(data.solved),
            closed: Boolean(data.closed)
          }));
        }
        return;
      }

      setCaseStatus({
        guessesLeft: data.guessesLeft,
        maxGuesses: data.maxGuesses ?? caseStatus.maxGuesses,
        solved: Boolean(data.solved),
        closed: Boolean(data.closed)
      });

      setAccusationMessage(data.message);
      setAccusationTone(data.correct ? "success" : "warning");
      setCaseSummary(data.correct ? data.caseSummary || null : null);
      setConfirmAccuseId(null);
      if (data.correct) {
        playCaseSolved(soundEnabled);
        setSelectedSuspect(null);
      } else {
        playWrongGuess(soundEnabled);
        triggerWrongGuessShake();
      }
    } catch {
      setAccusationMessage("Unable to reach the server to submit accusation.");
      setAccusationTone("error");
    } finally {
      setAccusing(false);
    }
  }

  // Reset this player's PostgreSQL session
  async function resetCase() {
    if (!sessionId) return;

    try {
      setResetting(true);
      Object.values(noteTimersRef.current).forEach((timer) =>
        window.clearTimeout(timer)
      );
      noteTimersRef.current = {};

      const response = await fetch(`${API_URL}/sessions/${sessionId}/reset`, {
        method: "POST"
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(data.error || "Unable to reset the case.");
      }

      applySessionSnapshot(data);
      setFreshClueIds([]);
      setSelectedRoom("");
      setSearchFeedback("");
      setNoteSaveStatus("");
      setFlagError("");
      setConfirmAccuseId(null);
      setSelectedSuspect(null);
      setInterrogating(false);
      setInterrogationSuspect(null);
      setAccusationMessage(
        data.message || "Case reset. Start a fresh investigation."
      );
      setAccusationTone("neutral");
      playReset(soundEnabled);
    } catch (error) {
      setAccusationMessage(error.message);
      setAccusationTone("error");
    } finally {
      setResetting(false);
    }
  }

  // Start a brand-new isolated PostgreSQL session
  async function startNewSession() {
    try {
      setCreatingNewSession(true);
      Object.values(noteTimersRef.current).forEach((timer) =>
        window.clearTimeout(timer)
      );
      noteTimersRef.current = {};

      const response = await fetch(`${API_URL}/sessions`, {
        method: "POST"
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || "Unable to create a new case file.");
      }

      applySessionSnapshot(data);
      setFreshClueIds([]);
      setSelectedRoom("");
      setSearchFeedback("");
      setNoteSaveStatus("");
      setFlagError("");
      setConfirmAccuseId(null);
      setSelectedSuspect(null);
      setInterrogating(false);
      setInterrogationSuspect(null);
      setAccusationMessage("New case file opened.");
      setAccusationTone("neutral");
      playPaperRustle(soundEnabled);
    } catch (error) {
      setAccusationMessage(error.message);
      setAccusationTone("error");
    } finally {
      setCreatingNewSession(false);
    }
  }

  // Derived data for active dossier
  const activeDossierEvidence = selectedSuspect
    ? getDiscoveredEvidence(selectedSuspect.id)
    : [];
  const activeDossierContradictions = selectedSuspect
    ? getDiscoveredContradictions(selectedSuspect.id)
    : [];

  // Derived data for active interrogation
  const activeInterrogationRecords = interrogationSuspect
    ? interrogationsBySuspect[interrogationSuspect.id] || []
    : [];

  const activeConversation = interrogationSuspect
    ? buildConversationFromRecords(
        interrogationSuspect,
        activeInterrogationRecords
      )
    : [];

  const askedQuestionIds = new Set(
    activeInterrogationRecords.map((record) => record.questionId)
  );

  const activeInterrogationContradictions = interrogationSuspect
    ? getDiscoveredContradictions(interrogationSuspect.id)
    : [];

  const activeQuestions = interrogationSuspect
    ? activeInterrogationContradictions.length > 0
      ? [
          ...BASE_QUESTIONS,
          {
            id: "confront",
            label:
              activeInterrogationContradictions.length === 1
                ? "Evidence contradicts your alibi. Explain it."
                : `${activeInterrogationContradictions.length} records contradict your alibi. Explain them.`
          }
        ]
      : BASE_QUESTIONS
    : [];

  return (
    <main className={`app ${shakeScreen ? "screen-shake" : ""}`}>
      <div className="ambient-grain" aria-hidden="true" />
      <div className="ambient-vignette" aria-hidden="true" />

      {/* NAVIGATION */}
      <header className="navbar">
        <div className="brand">
          <h2>
            CASE FILES<span>.</span>
          </h2>
          <p>INVESTIGATION DIVISION</p>
        </div>

        <div className="navbar-right">
          <button
            type="button"
            className={`sound-toggle ${soundEnabled ? "active" : ""}`}
            onClick={toggleSound}
            aria-label={soundEnabled ? "Mute sound effects" : "Enable sound effects"}
            title={soundEnabled ? "Sound On" : "Sound Muted"}
          >
            <SoundToggleIcon muted={!soundEnabled} />
            <span>{soundEnabled ? "SFX ON" : "SFX OFF"}</span>
          </button>

          <div className="case-status">
            <span className="status-dot"></span>
            {caseStatus.solved
              ? "CASE #001 • SOLVED"
              : caseStatus.closed
                ? "CASE #001 • CLOSED"
                : `CASE #001 • ${caseStatus.guessesLeft}/${caseStatus.maxGuesses} ATTEMPTS`}
          </div>
        </div>
      </header>

      {/* LANDING PAGE */}
      {!started ? (
        <section className="hero">
          <div className="hero-scene" aria-hidden="true">
            <div className="hero-lamp-beam" />
            <div className="hero-dust dust-1" />
            <div className="hero-dust dust-2" />
            <div className="hero-dust dust-3" />
            <div className="hero-dust dust-4" />
            <svg viewBox="0 0 640 220" className="hero-objects-svg">
              {/* Red investigation threads */}
              <path d="M90 60 Q220 140 320 100 T550 75" fill="none" stroke="#bd414a" strokeWidth="1.5" strokeDasharray="6 6" className="thread-line" />
              <path d="M130 165 Q280 95 490 155" fill="none" stroke="#d49b3f" strokeWidth="1" strokeOpacity="0.45" />
              {/* Pin nodes */}
              <circle cx="90" cy="60" r="4" fill="#d64a4a" className="pin-pulse" />
              <circle cx="320" cy="100" r="4.5" fill="#d49b3f" className="pin-pulse" />
              <circle cx="550" cy="75" r="4" fill="#d64a4a" className="pin-pulse" />
              {/* Floating evidence script */}
              <g className="float-obj-1">
                <g transform="translate(88, 92) rotate(-10)">
                  <rect width="58" height="72" rx="3" fill="#1e1b22" stroke="#45454d" strokeWidth="1.5" />
                  <line x1="10" y1="16" x2="48" y2="16" stroke="#aaaab1" strokeWidth="2" />
                  <line x1="10" y1="28" x2="42" y2="28" stroke="#6f6f78" strokeWidth="2" />
                  <line x1="10" y1="40" x2="36" y2="40" stroke="#bd414a" strokeWidth="2" />
                  <path d="M0 58 L14 66 L26 56 L42 64 L58 55" fill="none" stroke="#bd414a" strokeWidth="1.2" opacity="0.6" />
                </g>
              </g>
              {/* Floating cash box & key */}
              <g className="float-obj-2">
                <g transform="translate(476, 98) rotate(8)">
                  <rect width="68" height="46" rx="3" fill="#1f1e24" stroke="#d49b3f" strokeWidth="1.4" strokeOpacity="0.65" />
                  <line x1="0" y1="16" x2="68" y2="16" stroke="#45454d" strokeWidth="1.5" />
                  <rect x="28" y="13" width="12" height="7" rx="1" fill="#d49b3f" />
                  <circle cx="14" cy="64" r="7" fill="none" stroke="#d64a4a" strokeWidth="1.8" />
                  <line x1="21" y1="64" x2="46" y2="64" stroke="#d64a4a" strokeWidth="1.8" />
                  <line x1="38" y1="64" x2="38" y2="71" stroke="#d64a4a" strokeWidth="1.8" />
                  <line x1="44" y1="64" x2="44" y2="69" stroke="#d64a4a" strokeWidth="1.8" />
                </g>
              </g>
              {/* Sweeping magnifying glass */}
              <g className="float-magnifier">
                <circle cx="28" cy="28" r="24" fill="rgba(214,74,74,0.08)" stroke="#f1eee8" strokeWidth="2.5" strokeOpacity="0.7" />
                <circle cx="28" cy="28" r="18" fill="none" stroke="#d64a4a" strokeWidth="1" strokeDasharray="4 4" />
                <line x1="46" y1="46" x2="68" y2="68" stroke="#d49b3f" strokeWidth="5" strokeLinecap="round" />
              </g>
            </svg>
          </div>

          <p className="eyebrow">CONFIDENTIAL CASE #001</p>

          <h1>
            Every secret
            <br />
            <span>leaves a trace.</span>
          </h1>

          <p className="description">
            A college fest. Five suspects.
            <br />
            One mysterious death.
            <br />
            Can you uncover the truth?
          </p>

          <button
            className="start-button"
            onClick={() => {
              playPaperRustle(soundEnabled);
              setStarted(true);
            }}
          >
            {hasSavedSession ? "Continue Investigation" : "Start Investigation"}{" "}
            <span>→</span>
          </button>

          <p className="warning">
            CLASSIFIED FILE • AUTHORIZED PERSONNEL ONLY
          </p>
        </section>
      ) : (
        /* INVESTIGATION PAGE */
        <section className="investigation">
          <div className="case-heading">
            <p className="eyebrow">
              ACTIVE INVESTIGATION / 001
              {sessionId ? ` • FILE ${sessionId.slice(0, 8).toUpperCase()}` : ""}
            </p>
            <h1>The Last Performance</h1>
            <p className="description">
              Five individuals. Five stories. Collect evidence, compare alibis,
              and make your accusation.
            </p>
            <div className="case-brief">
              <span className="case-brief-label">VICTIM BRIEF</span>
              <p>
                <strong>Nikhil</strong>, the college fest&apos;s independent
                accounts coordinator, died backstage before the final performance
                after flagging discrepancies in ticket revenue. Establish
                motive, test every alibi, and cross-reference records before
                making an accusation.
              </p>
            </div>
          </div>

          {caseStatus.solved && caseSummary && (
            <section className="case-summary-panel">
              <div className="case-summary-stamp" aria-hidden="true">
                CASE SOLVED
              </div>
              <p className="eyebrow">CASE CLOSED • RESOLUTION REPORT</p>
              <h2>
                Culprit Identified: {caseSummary.culprit}{" "}
                <span>({caseSummary.role})</span>
              </h2>
              <div className="case-summary-grid">
                <div>
                  <span className="summary-label">MOTIVE</span>
                  <p>{caseSummary.motive}</p>
                </div>
                <div>
                  <span className="summary-label">ALIBI CONTRADICTIONS</span>
                  <ul>
                    {caseSummary.contradictions.map((point, index) => (
                      <li key={index}>{point}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <span className="summary-label">RED HERRINGS CLEARED</span>
                  <p>{caseSummary.redHerrings}</p>
                </div>
              </div>
            </section>
          )}

          {accusationMessage && (
            <div className={`case-alert-bar tone-${accusationTone}`}>
              <p>{accusationMessage}</p>
              {caseStatus.closed && (
                <button
                  type="button"
                  className="reset-button"
                  onClick={resetCase}
                  disabled={resetting}
                >
                  {resetting ? "Resetting..." : "Reset Case"}
                </button>
              )}
            </div>
          )}

          {/* ROOM EXPLORATION */}
          <section className="room-section">
            <div className="section-heading">
              <div>
                <p className="eyebrow">SEARCH FOR CLUES</p>
                <h2>Explore Locations</h2>
              </div>
              <span className="section-count">
                {String(searchedRooms.length).padStart(2, "0")}/0{ROOMS.length}{" "}
                SEARCHED
              </span>
            </div>

            <div className="room-grid">
              {ROOMS.map((room, index) => {
                const isSearched = searchedRooms.includes(room);

                return (
                  <button
                    key={room}
                    className={`room-card ${
                      selectedRoom === room ? "selected" : ""
                    } ${
                      selectedRoom === room && searchingRoom ? "is-scanning" : ""
                    } ${isSearched ? "is-searched" : ""}`}
                    onClick={() => searchRoom(room)}
                    disabled={searchingRoom || !sessionId}
                  >
                    <div className="room-card-top">
                      <span className="room-number">
                        LOCATION 0{index + 1}
                      </span>
                      <RoomObjectIcon room={room} />
                    </div>

                    <h3>{room}</h3>

                    <p>
                      {selectedRoom === room && searchingRoom
                        ? "Scanning evidence..."
                        : isSearched
                          ? "Location searched (check again)"
                          : "Search for evidence"}
                      <span> →</span>
                    </p>
                  </button>
                );
              })}
            </div>

            {searchingRoom && (
              <p className="loading-message">Searching {selectedRoom}...</p>
            )}

            {!searchingRoom && searchFeedback && (
              <p className="loading-message">{searchFeedback}</p>
            )}

            {clueError && <p className="error-message">{clueError}</p>}
          </section>

          {/* EVIDENCE BOARD */}
          <section className="evidence-section">
            <div className="section-heading">
              <div>
                <p className="eyebrow">COLLECTED MATERIAL</p>
                <h2>Evidence Board</h2>
              </div>

              <span className="section-count">
                {String(clues.length).padStart(2, "0")} FOUND
              </span>
            </div>

            {clues.length === 0 ? (
              <div className="empty-state">
                <div className="empty-icon">?</div>
                <h3>No evidence collected</h3>
                <p>
                  Search the locations above. Every detail might matter.
                </p>
              </div>
            ) : (
              <div className="clue-grid">
                {clues.map((clue) => {
                  const isFresh = freshClueIds.includes(clue.id);

                  return (
                    <article
                      className={`clue-card ${isFresh ? "is-fresh" : ""}`}
                      key={clue.id}
                    >
                      <div className="clue-card-top">
                        <p className="eyebrow">
                          EVIDENCE #{String(clue.id).padStart(3, "0")}
                        </p>
                        <ClueObjectBadge description={clue.description} />
                      </div>
                      <h3>{clue.room}</h3>
                      <p>{clue.description}</p>
                      <span className="evidence-label">
                        {isFresh ? "NEWLY DISCOVERED" : "EVIDENCE COLLECTED"}
                      </span>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* SUSPECT FILES */}
          <section className="suspect-section">
            <div className="section-heading">
              <div>
                <p className="eyebrow">PERSONS OF INTEREST</p>
                <h2>Suspect Files</h2>
              </div>

              <span className="section-count">
                {suspects.length} SUSPECTS
              </span>
            </div>

            {loadingSuspects && (
              <p className="loading-message">Loading suspect files...</p>
            )}

            {suspectError && <p className="error-message">{suspectError}</p>}

            {!loadingSuspects && !suspectError && (
              <div className="suspect-grid">
                {suspects.map((suspect) => {
                  const isFlagged = flaggedSuspects.includes(suspect.id);

                  return (
                    <article
                      className={`suspect-card ${isFlagged ? "flagged" : ""}`}
                      key={suspect.id}
                    >
                      <div className="suspect-card-header">
                        <SuspectPortrait
                          name={suspect.name}
                          size="md"
                          flagged={isFlagged}
                        />
                        <div className="suspect-card-meta">
                          <p className="eyebrow">
                            SUSPECT #{String(suspect.id).padStart(3, "0")}
                          </p>
                          <h3>{suspect.name}</h3>
                          <p className="suspect-role">{suspect.role}</p>
                        </div>
                      </div>

                      <div className="alibi">
                        <span>REPORTED ALIBI</span>
                        <p>{suspect.alibi}</p>
                      </div>

                      <div className="suspect-card-actions">
                        <span
                          className={`flag-indicator ${
                            isFlagged ? "active" : ""
                          }`}
                        >
                          {isFlagged ? "UNDER SUSPICION" : "NOT FLAGGED"}
                        </span>

                        <button
                          type="button"
                          className="inspect-button"
                          onClick={() => openDossier(suspect)}
                        >
                          Open Dossier →
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* SUSPECT DOSSIER OVERLAY */}
          {selectedSuspect && (
            <div className="dossier-overlay" onClick={closeDossier}>
              <section
                className="dossier-panel"
                onClick={(event) => event.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-label={`${selectedSuspect.name} dossier`}
              >
                <div className="dossier-header">
                  <div className="dossier-header-identity">
                    <SuspectPortrait
                      name={selectedSuspect.name}
                      size="lg"
                      flagged={flaggedSuspects.includes(selectedSuspect.id)}
                    />
                    <div>
                      <p className="eyebrow">CONFIDENTIAL PERSONNEL FILE</p>

                      <h2>{selectedSuspect.name}</h2>
                      <p className="suspect-role">{selectedSuspect.role}</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="close-button"
                    onClick={closeDossier}
                    aria-label="Close dossier"
                  >
                    ×
                  </button>
                </div>

                <div className="dossier-content">
                  <div className="dossier-block">
                    <p className="eyebrow">REPORTED ALIBI</p>
                    <p className="dossier-alibi">
                      "{selectedSuspect.alibi}"
                    </p>
                  </div>

                  <div className="dossier-block">
                    <div className="dossier-block-header">
                      <p className="eyebrow">LINKED DISCOVERED EVIDENCE</p>
                      {!loadingEvidenceId && !evidenceError && (
                        <span
                          className={`contradiction-badge ${
                            activeDossierContradictions.length > 0
                              ? "has-contradictions"
                              : ""
                          }`}
                        >
                          {activeDossierContradictions.length}{" "}
                          {activeDossierContradictions.length === 1
                            ? "CONTRADICTION"
                            : "CONTRADICTIONS"}
                        </span>
                      )}
                    </div>

                    {loadingEvidenceId === selectedSuspect.id ? (
                      <p className="dossier-muted">
                        Cross-referencing evidence records...
                      </p>
                    ) : evidenceError ? (
                      <p className="error-message">{evidenceError}</p>
                    ) : activeDossierEvidence.length === 0 ? (
                      <p className="dossier-muted">
                        {clues.length === 0
                          ? "No evidence collected yet. Search the locations first."
                          : "No collected evidence currently links to this suspect."}
                      </p>
                    ) : (
                      <div className="evidence-groups">
                        {EVIDENCE_GROUPS.map((group) => {
                          const items = activeDossierEvidence.filter(
                            (item) => item.relationship_type === group.key
                          );

                          if (items.length === 0) return null;

                          return (
                            <div
                              key={group.key}
                              className={`evidence-group ${group.className}`}
                            >
                              <p className="evidence-group-title">
                                {group.title} ({items.length})
                              </p>

                              <div className="dossier-evidence">
                                {items.map((item) => (
                                  <div
                                    className="dossier-evidence-item"
                                    key={item.clue_id}
                                  >
                                    <span>#{item.clue_id}</span>
                                    <div>
                                      <p className="evidence-room">
                                        {item.room}
                                      </p>
                                      <p className="evidence-desc">
                                        {item.description}
                                      </p>
                                      <p className="evidence-explanation">
                                        {item.explanation}
                                      </p>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="dossier-block">
                    <p className="eyebrow">INVESTIGATOR'S NOTES</p>

                    <textarea
                      className="investigator-notes"
                      placeholder="Record observations and questions..."
                      value={suspectNotes[selectedSuspect.id] || ""}
                      onChange={(event) =>
                        updateSuspectNote(
                          selectedSuspect.id,
                          event.target.value
                        )
                      }
                    />

                    <p className="notes-hint">
                      {noteSaveStatus ||
                        "Notes, flags, clues, and interrogations are saved to PostgreSQL."}
                    </p>
                  </div>

                  {flagError && <p className="error-message">{flagError}</p>}

                  {!caseStatus.closed && (
                    <div className="dossier-block">
                      <p className="eyebrow">FORMAL ACCUSATION</p>

                      {confirmAccuseId === selectedSuspect.id ? (
                        <div className="accuse-confirm">
                          <p>
                            Accuse <strong>{selectedSuspect.name}</strong>? You
                            have {caseStatus.guessesLeft}{" "}
                            {caseStatus.guessesLeft === 1
                              ? "attempt"
                              : "attempts"}{" "}
                            left.
                          </p>
                          <div className="accuse-confirm-actions">
                            <button
                              type="button"
                              className="accuse-button"
                              disabled={accusing}
                              onClick={() => submitAccusation(selectedSuspect)}
                            >
                              {accusing ? "Submitting..." : "Confirm Accusation"}
                            </button>
                            <button
                              type="button"
                              className="done-button"
                              disabled={accusing}
                              onClick={() => setConfirmAccuseId(null)}
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="accuse-button full-width"
                          onClick={() => setConfirmAccuseId(selectedSuspect.id)}
                        >
                          Accuse {selectedSuspect.name}
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <div className="dossier-actions">
                  <button
                    type="button"
                    className="interrogate-button"
                    onClick={() => beginInterrogation(selectedSuspect)}
                  >
                    Interrogate Suspect →
                  </button>

                  <button
                    type="button"
                    className="flag-button"
                    onClick={() => toggleFlag(selectedSuspect.id)}
                  >
                    {flaggedSuspects.includes(selectedSuspect.id)
                      ? "Remove Suspicion"
                      : "Flag as Suspicious"}
                  </button>

                  <button
                    type="button"
                    className="done-button"
                    onClick={closeDossier}
                  >
                    Close Dossier
                  </button>
                </div>
              </section>
            </div>
          )}

          {/* INTERROGATION OVERLAY */}
          {interrogating && interrogationSuspect && (
            <div
              className="dossier-overlay interrogation-overlay"
              onClick={closeInterrogation}
            >
              <section
                className="interrogation-section"
                onClick={(event) => event.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-label={`Interrogating ${interrogationSuspect.name}`}
              >
                <div className="section-heading">
                  <div>
                    <p className="eyebrow">FORMAL QUESTIONING</p>
                    <h2>Interrogation Room</h2>
                  </div>

                  <button
                    type="button"
                    className="close-button"
                    onClick={closeInterrogation}
                    aria-label="Close interrogation"
                  >
                    ×
                  </button>
                </div>

                <div className="interrogation-profile">
                  <SuspectPortrait
                    name={interrogationSuspect.name}
                    size="md"
                    flagged={flaggedSuspects.includes(interrogationSuspect.id)}
                    speaking={suspectSpeaking}
                  />
                  <div>
                    <p className="eyebrow">CURRENTLY QUESTIONING</p>
                    <h3>{interrogationSuspect.name}</h3>
                    <p>{interrogationSuspect.role}</p>
                  </div>
                </div>

                <div className="conversation-window">
                  {activeConversation.map((entry, index) => (
                    <div
                      key={index}
                      className={`message ${
                        entry.speaker === "investigator"
                          ? "investigator-message"
                          : "suspect-message"
                      }`}
                    >
                      <span>
                        {entry.speaker === "investigator"
                          ? "INVESTIGATOR"
                          : interrogationSuspect.name.toUpperCase()}
                      </span>

                      <p>{entry.message}</p>
                    </div>
                  ))}
                </div>

                {interrogationError && (
                  <p className="error-message">{interrogationError}</p>
                )}

                <div className="question-area">
                  <p className="eyebrow">SELECT YOUR QUESTION</p>

                  <div className="question-list">
                    {activeQuestions.map((question) => {
                      const alreadyAsked = askedQuestionIds.has(question.id);

                      return (
                        <button
                          type="button"
                          key={question.id}
                          className={`question-button ${
                            question.id === "confront"
                              ? "confront-question"
                              : ""
                          }`}
                          disabled={alreadyAsked || askingQuestion}
                          onClick={() => askQuestion(question)}
                        >
                          {question.label}
                          <span>
                            {alreadyAsked
                              ? "ASKED"
                              : askingQuestion
                                ? "..."
                                : "→"}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <p className="question-counter">
                    QUESTIONS ASKED: {activeInterrogationRecords.length}
                  </p>
                </div>
              </section>
            </div>
          )}

          <footer className="investigation-footer">
            <span>
              CASE FILES •{" "}
              {caseStatus.solved
                ? "CASE SOLVED"
                : caseStatus.closed
                  ? "CASE CLOSED"
                  : "INVESTIGATION IN PROGRESS"}
            </span>
            <div className="footer-actions">
              <button
                type="button"
                className="footer-reset-link"
                onClick={startNewSession}
                disabled={creatingNewSession || resetting}
              >
                {creatingNewSession ? "Creating..." : "New Session"}
              </button>
              <button
                type="button"
                className="footer-reset-link"
                onClick={resetCase}
                disabled={resetting || creatingNewSession || !sessionId}
              >
                {resetting ? "Resetting..." : "Reset Case"}
              </button>
            </div>
          </footer>
        </section>
      )}
    </main>
  );
}

export default App;
