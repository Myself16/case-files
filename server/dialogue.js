const BASE_QUESTIONS = [
  { id: "where", label: "Where were you during the performance?" },
  { id: "witness", label: "Can anyone confirm your alibi?" },
  { id: "evidence", label: "Explain what we found at the college fest." }
];

const SUSPECT_DIALOGUE = {
  riya: {
    where:
      "I was backstage checking the microphones. I had to make sure everything was ready.",
    witness:
      "The performers may have seen me backstage. I don't remember exactly who was there.",
    evidenceDefault:
      "I haven't heard anything about damaged equipment beyond routine checks.",
    evidenceFound:
      "A cut microphone cable? I reported the damaged cable on the maintenance checklist before the show — I didn't sabotage it.",
    confront:
      "I don't see how that contradicts what I told you. Check the maintenance log again."
  },
  arjun: {
    where: "I was rehearsing alone. I didn't want anyone disturbing me.",
    witness:
      "No one stayed in the room with me, though my attendance was logged at the practice room.",
    evidenceDefault:
      "If something happened backstage, I was focused on my rehearsal.",
    evidenceFound:
      "Why are you asking me about the cut cable? Yes, I complained about the sound checks, but I signed the rehearsal sheet and stayed in the practice room.",
    confront:
      "I stayed out of the corridor during my slot. You need to double-check that record."
  },
  meera: {
    where:
      "I was counting the ticket money. The cash had to be accounted for.",
    witness:
      "The ticket volunteers might have noticed me. I was busy counting.",
    evidenceDefault:
      "Everything with the ticket counter is routine. Let me know if you actually find a discrepancy.",
    evidenceFound:
      "Money was missing? And a duplicate ledger entry under my account? Anyone on the committee could have caused a clerical mistake — that doesn't mean I took anything.",
    confront:
      "Fine — I stepped away briefly, and someone else took the keys. That still doesn't prove I hurt Nikhil. Everyone had access backstage."
  },
  kabir: {
    where:
      "I was taking photographs near the food stalls. I have pictures to prove it.",
    witness:
      "The photographs should establish where I was. Check their timestamps.",
    evidenceDefault:
      "My camera roll covers the evening if you want to review it.",
    evidenceFound:
      "Check the continuous sequence from the food stalls before accusing me. I barely had time to walk backstage.",
    confront:
      "If a timestamp looks odd, compare it with the rest of the roll — I was shooting nonstop."
  },
  sana: {
    where:
      "I was practising my script in the green room. I was nervous about the announcement.",
    witness: "I don't know who else was nearby. I was preparing by myself.",
    evidenceDefault:
      "My anchor script is still sitting in the green room if you want to read it.",
    evidenceFound:
      "A draft warning found on a script page in the green room? Anyone on the committee can grab spare script sheets — my marked-up anchor script only has cue notes.",
    confront:
      "I stayed in the green room going over cues. That doesn't match my notes at all."
  }
};

function getQuestionText(questionId, contradictionCount = 0) {
  const base = BASE_QUESTIONS.find((q) => q.id === questionId);
  if (base) return base.label;

  if (questionId === "confront") {
    return contradictionCount === 1
      ? "Evidence contradicts your alibi. Explain it."
      : `${contradictionCount} records contradict your alibi. Explain them.`;
  }

  return null;
}

function buildSuspectResponse({
  suspectName,
  questionId,
  discoveredEvidence,
  discoveredContradictions
}) {
  const key = String(suspectName || "").toLowerCase();
  const lines = SUSPECT_DIALOGUE[key];

  if (!lines) {
    return "I don't have anything more to say about that.";
  }

  if (questionId === "where") return lines.where;
  if (questionId === "witness") return lines.witness;

  if (questionId === "evidence") {
    return discoveredEvidence.length === 0
      ? lines.evidenceDefault
      : lines.evidenceFound;
  }

  if (questionId === "confront") {
    const latest = discoveredContradictions[discoveredContradictions.length - 1];
    return `${lines.confront} (Regarding: "${latest.description}")`;
  }

  return "I don't have anything more to say about that.";
}

module.exports = {
  BASE_QUESTIONS,
  getQuestionText,
  buildSuspectResponse
};
