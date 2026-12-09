let ctx = null;
let enabled = false;
let voices = [];
let speaking = false;
const queue = [];

const UNITS = [
  "cero",
  "uno",
  "dos",
  "tres",
  "cuatro",
  "cinco",
  "seis",
  "siete",
  "ocho",
  "nueve",
  "diez",
  "once",
  "doce",
  "trece",
  "catorce",
  "quince",
  "dieciséis",
  "diecisiete",
  "dieciocho",
  "diecinueve",
  "veinte",
];

const FEMALE_PREFERRED = [
  /microsoft\s+(sabina|dalia|elvira|helena|paloma|laura|lucia|lucía|camila|valentina|esperanza|irene|marisol)/i,
  /google\s+español/i,
  /(sabina|dalia|elvira|helena|paloma|paulina|monica|mónica|lucia|lucía|camila|valentina|esperanza|marisol|irene|laura)/i,
  /(female|mujer|femenin)/i,
];

const loadVoices = () => {
  if ("speechSynthesis" in window) {
    voices = window.speechSynthesis.getVoices() || [];
  }
};

if ("speechSynthesis" in window) {
  loadVoices();
  window.speechSynthesis.onvoiceschanged = loadVoices;
  window.speechSynthesis.addEventListener?.("voiceschanged", loadVoices);
}

const pickVoice = () => {
  if (!voices.length) loadVoices();
  const es = voices.filter((v) => /^es/i.test(v.lang));
  const natural = es.filter((v) => /natural|online|neural/i.test(v.name));
  const pools = [natural, es, voices];
  for (const pool of pools) {
    for (const rx of FEMALE_PREFERRED) {
      const hit = pool.find((v) => rx.test(v.name));
      if (hit) return hit;
    }
  }
  return natural[0] || es[0] || voices[0] || null;
};

const numberWords = (n) =>
  n >= 0 && n <= 20
    ? UNITS[n]
    : String(n)
        .split("")
        .map((d) => UNITS[+d])
        .join(" ");

const spellCode = (code) =>
  String(code)
    .split("")
    .map((ch) => (/[0-9]/.test(ch) ? UNITS[+ch] : ch))
    .join(" ");

const pump = () => {
  if (speaking || !queue.length || !("speechSynthesis" in window)) return;
  const text = queue.shift();
  const u = new SpeechSynthesisUtterance(text);
  const voice = pickVoice();
  if (voice) {
    u.voice = voice;
    u.lang = voice.lang;
  } else {
    u.lang = "es-ES";
  }
  u.rate = 1.02;
  u.pitch = 1.06;
  u.volume = 1;
  u.onend = () => {
    speaking = false;
    pump();
  };
  u.onerror = () => {
    speaking = false;
    pump();
  };
  speaking = true;
  window.speechSynthesis.speak(u);
};

export const speak = (text) => {
  if (!("speechSynthesis" in window)) return;
  queue.push(text);
  pump();
};

export const setSoundEnabled = (value) => {
  enabled = value;
  if (value) {
    loadVoices();
    speak("Sistema de llamados por voz activado.");
  } else {
    queue.length = 0;
    speaking = false;
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }
};

const getCtx = () => {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
};

export const playChime = () => {
  try {
    const audio = getCtx();
    const t0 = audio.currentTime;
    [880, 1174.66, 1567.98].forEach((f, i) => {
      const o = audio.createOscillator();
      const g = audio.createGain();
      o.type = "sine";
      o.frequency.value = f;
      const start = t0 + i * 0.16;
      g.gain.setValueAtTime(0.0001, start);
      g.gain.exponentialRampToValueAtTime(0.22, start + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, start + 0.55);
      o.connect(g);
      g.connect(audio.destination);
      o.start(start);
      o.stop(start + 0.6);
    });
  } catch (e) {
    console.error(e);
  }
};

export const announce = (code, consultorio, name) => {
  if (!enabled) return;
  playChime();
  const room = String(consultorio)
    .replace(/\s*-\s*/g, ", ")
    .replace(/\d+/g, (m) => numberWords(parseInt(m, 10)));
  const person = name && String(name).trim() ? String(name).trim() : null;
  if (person) {
    speak(`Atención. Es el turno de ${person}. Diríjase al ${room}.`);
  } else {
    speak(
      `Atención. Es el turno del paciente ${spellCode(code)}. Diríjase al ${room}.`,
    );
  }
};
