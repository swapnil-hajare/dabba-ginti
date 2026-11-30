import {
  customers,
  routes,
  quantity,
  count,
  puneDate,
  packDate,
  handleTurn,
} from "./packing.mjs";
import { openLocalMicrophone } from "./audio.mjs";
const $ = (id) => document.getElementById(id);
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const dayInput = $("day"),
  lang = $("language"),
  engine = $("engine");
let date = packDate(puneDate(), Number(dayInput.value));
let dayEntry = null,
  pending = null,
  session = false,
  stream = null,
  native = null,
  abort = null;
let epoch = 0,
  speechSequence = 0,
  localAvailable = false,
  voiceMode = "",
  armTimer,
  utterance = null;
let lastReply = $("reply").textContent;
function setStatus(mode, label) {
  $("status").dataset.mode = mode;
  $("status").textContent = label;
}
function storedPref(key) {
  try {
    return localStorage.getItem("dabba.pref." + key);
  } catch {
    return null;
  }
}
function savePref(key, val) {
  try {
    localStorage.setItem("dabba.pref." + key, val);
  } catch {}
}
const pref = storedPref("lang");
if (["hi-IN", "mr-IN", "en-IN"].includes(pref)) lang.value = pref;
const storageKey = () => "dabba.v1.orders." + date;
function loadDay() {
  let raw = {};
  try {
    raw = JSON.parse(localStorage.getItem(storageKey()) || "{}") || {};
  } catch {}
  const overrides = {};
  for (const c of customers)
    overrides[c.id] = quantity(
      c,
      raw.overrides && typeof raw.overrides === "object" ? raw.overrides : {},
    );
  return {
    overrides,
    history: Array.isArray(raw.history)
      ? raw.history
          .filter(
            (e) =>
              e &&
              customers.some((c) => c.id === e.id) &&
              Number.isInteger(e.from) &&
              Number.isInteger(e.to),
          )
          .slice(-80)
      : [],
  };
}
function safeText(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  el.textContent = text;
  return el;
}
function render() {
  $("date-caption").textContent = new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(new Date(date + "T12:00:00Z"));
  $("total").textContent = count(dayEntry.overrides);
  const list = $("route-list");
  list.replaceChildren();
  for (const [index, route] of routes.entries()) {
    const section = document.createElement("section"),
      heading = safeText("div", "route-head", "");
    heading.append(safeText("h3", "", route));
    const label = safeText("span", "", ""),
      n = safeText("b", "", count(dayEntry.overrides, route));
    n.id = index === 0 ? "route-kothrud" : "route-karve";
    label.append(n, " boxes");
    heading.append(label);
    section.append(heading);
    customers
      .filter((c) => c.route === route)
      .forEach((c) => {
        const val = quantity(c, dayEntry.overrides),
          row = safeText("div", "row", ""),
          left = safeText("div", "", ""),
          right = safeText("div", "qty", "");
        row.dataset.customer = c.id;
        left.append(
          safeText("strong", "", c.name),
          safeText("small", "", c.building + " · Usually " + c.usual),
        );
        if (val !== c.usual)
          right.append(
            safeText(
              "span",
              val === 0 ? "skip" : "",
              val === 0
                ? "Skipped"
                : (val > c.usual ? "+" : "") + (val - c.usual) + " today",
            ),
          );
        right.append(safeText("b", "", val));
        row.append(left, right);
        section.append(row);
      });
    list.append(section);
  }
  $("change-count").textContent = dayEntry.history.length;
  const journal = $("changes");
  journal.replaceChildren();
  for (const event of [...dayEntry.history].reverse()) {
    const c = customers.find((c) => c.id === event.id);
    journal.append(
      safeText(
        "li",
        "",
        c.name +
          " · " +
          c.building +
          " · " +
          event.from +
          " to " +
          event.to +
          " boxes",
      ),
    );
  }
  if (!dayEntry.history.length)
    journal.append(safeText("li", "", "No changes for this packing day."));
  renderExamples();
}
function renderExamples() {
  let words =
    pending?.stage === "choose"
      ? pending.ids
          .map((id) => customers.find((c) => c.id === id).building)
          .concat("Cancel")
      : pending?.stage === "confirm"
        ? ["Yes", "No, total three", "Cancel"]
        : pending?.stage === "quantity"
          ? ["Total two", "Cancel"]
          : ["Skip Neha today", "Amit ek extra", "Kothrud ke kitne?"];
  if (pending?.stage === "route") words = ["Kothrud", "Karve Nagar", "Both"];
  const parent = $("examples");
  parent.replaceChildren();
  for (const word of words) {
    const btn = safeText("button", "sample", word);
    btn.type = "button";
    btn.onclick = () => queueTurn(word);
    parent.append(btn);
  }
}
function switchDay() {
  date = packDate(puneDate(), Number(dayInput.value));
  pending = null;
  dayEntry = loadDay();
  $("heard-row").hidden = true;
  lastReply = "Whose lunch order has changed? Try “Give Amit one extra.”";
  $("reply").textContent = lastReply;
  render();
}
function syncDay() {
  if (date !== packDate(puneDate(), Number(dayInput.value))) {
    endSession();
    switchDay();
    return true;
  }
  return false;
}
let queue = Promise.resolve();
function queueTurn(text) {
  queue = queue
    .then(async () => {
      const f = () => applyTurn(text);
      if (navigator.locks?.request)
        await navigator.locks.request("dabba-ginti-order", f);
      else f();
    })
    .catch(() => {
      $("reply").textContent =
        "The change could not be saved. Please check the list and try again.";
      endSession();
    });
  return queue;
}
function applyTurn(text) {
  if (!text.trim()) return;
  if (syncDay()) return;
  clearTimeout(armTimer);
  stream?.pause();
  if (native) {
    native.onend = null;
    native.abort();
    native = null;
  }
  dayEntry = loadDay();
  const result = handleTurn(text, pending, dayEntry.overrides, lang.value);
  pending = result.pending;
  if (result.change) {
    const c = customers.find((c) => c.id === result.change.id);
    const from = quantity(c, dayEntry.overrides);
    if (from !== result.change.value) {
      dayEntry.overrides[c.id] = result.change.value;
      dayEntry.history.push({
        id: c.id,
        from,
        to: result.change.value,
        at: Date.now(),
      });
      try {
        localStorage.setItem(storageKey(), JSON.stringify(dayEntry));
      } catch {
        dayEntry = loadDay();
        render();
        endSession();
        $("save-state").textContent = "Storage unavailable";
        $("reply").textContent =
          "Device storage is unavailable. Your order was not changed.";
        return;
      }
    }
  }
  $("heard-row").hidden = false;
  $("transcript").textContent = text;
  if (!result.repeat) lastReply = result.reply;
  $("reply").textContent = lastReply;
  render();
  if (result.stop) {
    endSession();
    return;
  }
  if (session) speakAndListen(lastReply);
  else
    setStatus(
      pending ? "pending" : "idle",
      pending ? "Awaiting reply" : result.change ? "Saved" : "Ready",
    );
}
function endSession(note) {
  ++epoch;
  ++speechSequence;
  session = false;
  clearTimeout(armTimer);
  abort?.abort();
  abort = null;
  window.speechSynthesis?.cancel();
  utterance = null;
  stream?.close();
  stream = null;
  if (native) {
    native.onend = null;
    native.onerror = null;
    native.abort();
    native = null;
  }
  $("mic-label").textContent = "Start microphone";
  setStatus("idle", pending ? "Awaiting reply" : "Ready");
  $("voice-note").textContent =
    note || "Keep your hands free. Say “bas” to end the session.";
}
function listen() {
  if (!session) return;
  $("voice-note").textContent =
    "Listening for one short command. Pause after you speak.";
  if (voiceMode === "local") {
    stream?.arm();
    setStatus("listening", "Listening");
    return;
  }
  const rec = new Recognition();
  native = rec;
  rec.lang = lang.value;
  rec.interimResults = false;
  rec.continuous = false;
  let received = false;
  const token = epoch;
  rec.onstart = () => {
    if (session && epoch === token) setStatus("listening", "Listening");
  };
  rec.onresult = (e) => {
    if (received || !session || epoch !== token) return;
    const result = e.results[e.resultIndex];
    if (!result?.isFinal) return;
    received = true;
    queueTurn(result[0].transcript);
  };
  rec.onerror = (e) => {
    if (!session || epoch !== token || e.error === "aborted") return;
    if (e.error === "no-speech") return;
    if (
      engine.value === "auto" &&
      localAvailable &&
      ["network", "service-not-allowed", "language-not-supported"].includes(
        e.error,
      )
    ) {
      endSession();
      startSession("local");
      return;
    }
    const reason =
      e.error === "not-allowed"
        ? "Microphone access was denied."
        : e.error === "network"
          ? "The browser speech service is offline."
          : "Browser speech is unavailable.";
    endSession(
      reason + " Your count is saved. Type a command or try an example.",
    );
  };
  rec.onend = () => {
    if (!received && session && epoch === token) {
      native = null;
      armTimer = setTimeout(listen, 220);
    }
  };
  try {
    rec.start();
  } catch {
    endSession("Speech recognition could not start. Try a command below.");
  }
}
function speakAndListen(text) {
  if (!session) return;
  $("voice-note").textContent = "The mic pauses during the reply, then listens for your next turn.";
  setStatus("replying", "Replying");
  const sequence = ++speechSequence;
  const again = () => {
    if (sequence !== speechSequence || !session) return;
    ++speechSequence;
    utterance = null;
    clearTimeout(armTimer);
    armTimer = setTimeout(listen, 230);
  };
  if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
    again();
    return;
  }
  window.speechSynthesis.cancel();
  const s = new SpeechSynthesisUtterance(text);
  utterance = s;
  s.lang = lang.value;
  const voices = window.speechSynthesis.getVoices();
  const voice =
    voices.find((v) => v.lang.toLowerCase() === lang.value.toLowerCase()) ||
    voices.find((v) => v.lang.startsWith(lang.value.slice(0, 2)));
  if (voice) s.voice = voice;
  s.onend = again;
  s.onerror = again;
  armTimer = setTimeout(
    () => {
      window.speechSynthesis.cancel();
      again();
    },
    Math.min(18000, 2000 + text.length * 105),
  );
  window.speechSynthesis.speak(s);
}
async function transcribe(buffer, token) {
  if (token !== epoch || !session) return;
  setStatus("processing", "Transcribing");
  $("voice-note").textContent = "Local Whisper is reading this voice turn.";
  abort = new AbortController();
  const controller = abort;
  const timer = setTimeout(() => controller.abort(), 50000);
  try {
    const resp = await fetch(
      "./api/transcribe?lang=" + encodeURIComponent(lang.value.slice(0, 2)),
      {
        method: "POST",
        body: buffer,
        headers: { "Content-Type": "audio/wav" },
        signal: controller.signal,
      },
    );
    if (!resp.ok) throw Error("Speech service unavailable");
    const { text } = await resp.json();
    if (token !== epoch || !session) return;
    if (text?.trim()) await queueTurn(text.trim());
    else {
      lastReply = "I didn’t hear a clear command. Please try again.";
      $("reply").textContent = lastReply;
      speakAndListen(lastReply);
    }
  } catch {
    if (token === epoch)
      endSession(
        "Local speech is unavailable. Your count is saved. Type a command or try again.",
      );
  } finally {
    clearTimeout(timer);
    if (abort === controller) abort = null;
  }
}
async function startSession(forced) {
  if (session) {
    endSession();
    return;
  }
  session = true;
  const token = ++epoch;
  voiceMode =
    forced ||
    (engine.value === "local" || (engine.value === "auto" && localAvailable)
      ? "local"
      : "browser");
  $("mic-label").textContent = "End microphone session";
  setStatus("starting", "Starting");
  if (voiceMode === "local") {
    try {
      const mic = await openLocalMicrophone(
        (b) => transcribe(b, token),
        () => {
          if (token === epoch) listen();
        },
        (msg) => {
          if (token === epoch) endSession(msg);
        },
      );
      if (token !== epoch) {
        mic.close();
        return;
      }
      stream = mic;
    } catch {
      if (token === epoch)
        endSession(
          "Microphone unavailable. Check browser permission or use the command field.",
        );
      return;
    }
  } else if (!Recognition) {
    endSession(
      "This browser has no speech recognizer. Try Chrome, or run the Docker version for local voice.",
    );
    return;
  }
  listen();
}
$("voice-start").onclick = () => startSession();
$("command-form").onsubmit = (e) => {
  e.preventDefault();
  const txt = $("command").value.trim();
  if (txt) {
    $("command").value = "";
    queueTurn(txt);
  }
};
lang.onchange = () => {
  endSession();
  savePref("lang", lang.value);
};
engine.onchange = () => endSession();
dayInput.onchange = () => {
  endSession();
  switchDay();
};
window.addEventListener("storage", (e) => {
  if (e.key === storageKey()) {
    dayEntry = loadDay();
    render();
  }
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden && session) endSession();
  else if (!document.hidden) syncDay();
});
window.addEventListener("pagehide", () => {
  if (session) endSession();
});
switchDay();
setInterval(syncDay, 30000);
fetch("./api/health")
  .then((r) => (r.ok ? r.json() : null))
  .then((data) => {
    if (data?.localSpeech) {
      localAvailable = true;
      engine.querySelector('option[value="local"]').hidden = false;
    }
  })
  .catch(() => {});
