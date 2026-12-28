// Procedural Web Audio API sound engine for Case Files (zero external audio assets)

let audioCtx = null;

function getAudioContext() {
  if (typeof window === "undefined") return null;
  const AudioContextClass =
    window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;

  if (!audioCtx) {
    audioCtx = new AudioContextClass();
  }

  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch(() => {});
  }

  return audioCtx;
}

function playTone({
  type = "sine",
  frequency = 440,
  endFrequency = null,
  duration = 0.14,
  volume = 0.08,
  delay = 0,
}) {
  const ctx = getAudioContext();
  if (!ctx) return;

  const startTime = ctx.currentTime + delay;
  const endTime = startTime + duration;

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(frequency, startTime);
  if (endFrequency !== null) {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(20, endFrequency),
      endTime
    );
  }

  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(volume, startTime + Math.min(0.015, duration * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, endTime);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(startTime);
  osc.stop(endTime + 0.02);
}

function playNoiseBurst({
  duration = 0.16,
  filterFreq = 1200,
  q = 1.4,
  volume = 0.04,
  delay = 0,
}) {
  const ctx = getAudioContext();
  if (!ctx) return;

  const sampleCount = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);

  for (let i = 0; i < sampleCount; i += 1) {
    const fade = 1 - i / sampleCount;
    data[i] = (Math.random() * 2 - 1) * fade;
  }

  const source = ctx.createBufferSource();
  source.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = filterFreq;
  filter.Q.value = q;

  const gain = ctx.createGain();
  const startTime = ctx.currentTime + delay;
  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.linearRampToValueAtTime(volume, startTime + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  source.start(startTime);
  source.stop(startTime + duration + 0.02);
}

export function playClick(enabled = true) {
  if (!enabled) return;
  playTone({
    type: "triangle",
    frequency: 620,
    endFrequency: 310,
    duration: 0.045,
    volume: 0.04,
  });
}

export function playPaperRustle(enabled = true) {
  if (!enabled) return;
  playNoiseBurst({
    duration: 0.19,
    filterFreq: 1650,
    q: 0.9,
    volume: 0.045,
  });
  playNoiseBurst({
    duration: 0.12,
    filterFreq: 2400,
    q: 1.2,
    volume: 0.025,
    delay: 0.06,
  });
}

export function playEvidenceReveal(enabled = true) {
  if (!enabled) return;
  playTone({
    type: "sine",
    frequency: 587.33, // D5
    duration: 0.22,
    volume: 0.065,
  });
  playTone({
    type: "sine",
    frequency: 880, // A5
    duration: 0.34,
    volume: 0.055,
    delay: 0.09,
  });
}

export function playFlagStamp(enabled = true, isFlagged = true) {
  if (!enabled) return;
  if (isFlagged) {
    playTone({
      type: "sawtooth",
      frequency: 135,
      endFrequency: 48,
      duration: 0.15,
      volume: 0.06,
    });
    playNoiseBurst({
      duration: 0.08,
      filterFreq: 420,
      q: 1.5,
      volume: 0.05,
    });
  } else {
    playTone({
      type: "triangle",
      frequency: 420,
      endFrequency: 280,
      duration: 0.08,
      volume: 0.04,
    });
  }
}

export function playQuestionAsk(enabled = true) {
  if (!enabled) return;
  playTone({
    type: "triangle",
    frequency: 520,
    endFrequency: 440,
    duration: 0.06,
    volume: 0.035,
  });
}

export function playSuspectReply(enabled = true) {
  if (!enabled) return;
  playTone({
    type: "sine",
    frequency: 260,
    endFrequency: 210,
    duration: 0.11,
    volume: 0.045,
  });
}

export function playConfront(enabled = true) {
  if (!enabled) return;
  playTone({
    type: "sawtooth",
    frequency: 98,
    endFrequency: 55,
    duration: 0.42,
    volume: 0.075,
  });
  playTone({
    type: "triangle",
    frequency: 440,
    endFrequency: 415.3,
    duration: 0.32,
    volume: 0.04,
    delay: 0.06,
  });
}

export function playWrongGuess(enabled = true) {
  if (!enabled) return;
  playTone({
    type: "sawtooth",
    frequency: 165,
    endFrequency: 120,
    duration: 0.22,
    volume: 0.06,
  });
  playTone({
    type: "sawtooth",
    frequency: 138,
    endFrequency: 92,
    duration: 0.32,
    volume: 0.055,
    delay: 0.14,
  });
}

export function playCaseSolved(enabled = true) {
  if (!enabled) return;
  const notes = [293.66, 369.99, 440, 587.33]; // D4, F#4, A4, D5
  notes.forEach((freq, idx) => {
    playTone({
      type: "sine",
      frequency: freq,
      duration: 0.55,
      volume: 0.065,
      delay: idx * 0.11,
    });
  });
}

export function playReset(enabled = true) {
  if (!enabled) return;
  playPaperRustle(true);
  playTone({
    type: "triangle",
    frequency: 480,
    endFrequency: 220,
    duration: 0.2,
    volume: 0.04,
  });
}
