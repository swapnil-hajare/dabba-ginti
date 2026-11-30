export const customers = [
  {
    id: "neha-g",
    name: "Neha",
    building: "Gulmohar",
    route: "Kothrud",
    usual: 1,
  },
  {
    id: "neha-s",
    name: "Neha",
    building: "Surabhi",
    route: "Kothrud",
    usual: 1,
  },
  {
    id: "amit",
    name: "Amit",
    building: "Gulmohar",
    route: "Kothrud",
    usual: 1,
  },
  {
    id: "farida",
    name: "Farida",
    building: "Prabhat",
    route: "Karve Nagar",
    usual: 2,
  },
];
export const routes = ["Kothrud", "Karve Nagar"];
export function puneDate(instant = new Date()) {
  const pieces = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instant);
  const get = (type) => pieces.find((p) => p.type === type).value;
  return [get("year"), get("month"), get("day")].join("-");
}
export function packDate(day, increment = 0) {
  const date = new Date(day + "T12:00:00Z");
  date.setUTCDate(date.getUTCDate() + increment);
  return date.toISOString().slice(0, 10);
}
export function quantity(customer, overrides = {}) {
  const value = overrides[customer.id];
  return Number.isInteger(value) && value >= 0 && value <= 99
    ? value
    : customer.usual;
}
export function count(overrides, route) {
  return customers
    .filter((c) => !route || c.route === route)
    .reduce((sum, c) => sum + quantity(c, overrides), 0);
}

const aliases = {
  Neha: ["neha", "nayha", "नेहा", "नेहाचा", "नेहाला", "नेहाची"],
  Amit: ["amit", "ameet", "amitla", "अमित", "अमितला", "अमितचा"],
  Farida: ["farida", "fareeda", "फरीदा", "फरिदा", "फरीदाला"],
  Gulmohar: [
    "gulmohar",
    "gul mohar",
    "gul mohur",
    "gulmohur",
    "गुलमोहर",
    "गुलमोहोर",
    "गुलमोहरची",
  ],
  Surabhi: [
    "surabhi",
    "surabi",
    "surbhi",
    "surabhee",
    "सुरभि",
    "सुरभी",
    "सुरभिची",
  ],
  Prabhat: ["prabhat", "प्रभात"],
  Kothrud: [
    "kothrud",
    "kothrood",
    "koth rud",
    "koth rood",
    "koth road",
    "कोथरूड",
    "कोथरुड",
    "कोथरूडला",
    "कोथरूडचे",
  ],
  "Karve Nagar": [
    "karve nagar",
    "karve",
    "karway nagar",
    "कर्वेनगर",
    "कर्वे नगर",
    "कर्वे",
  ],
};
const spokenNumbers = [
  ["zero", "shunya", "sunya", "शून्य"],
  ["one", "ek", "एक"],
  ["two", "do", "don", "दो", "दोन"],
  ["three", "teen", "tin", "तीन"],
  ["four", "char", "chaar", "चार"],
  ["five", "paanch", "panch", "पाच", "पाँच"],
  ["six", "chhe", "saha", "छह", "सहा"],
  ["seven", "saat", "सात"],
  ["eight", "aath", "आठ"],
  ["nine", "nau", "नऊ", "नौ"],
  ["ten", "das", "दस", "दहा"],
];
const sayYes = [
  "yes",
  "yeah",
  "yep",
  "confirm",
  "correct",
  "haan",
  "han",
  "ha",
  "ho",
  "pakka",
  "हाँ",
  "हां",
  "हो",
  "पक्का",
  "ठीक",
];
const sayNo = [
  "no",
  "nope",
  "nahin",
  "nahi",
  "नहीं",
  "नही",
  "नाही",
  "नको",
  "cancel",
  "रद्द",
];
const skips = [
  "skip",
  "skip lunch",
  "cancel",
  "pause",
  "off today",
  "mat bhejna",
  "band",
  "nako",
  "मत भेजना",
  "मत भेजो",
  "बंद",
  "नको",
  "रद्द",
  "पाठवू नको",
];
const adds = [
  "extra",
  "more",
  "additional",
  "plus",
  "aur",
  "add",
  "zyada",
  "jast",
  "अतिरिक्त",
  "और",
  "जास्त",
  "अधिक",
  "एक्स्ट्रा",
];
const absolute = [
  "set",
  "total",
  "make",
  "instead",
  "kul",
  "कुल",
  "टोटल",
  "एकूण",
];
const routeQueries = [
  "how many",
  "how much",
  "route count",
  "kitne",
  "kitni",
  "kiti",
  "कितने",
  "कितनी",
  "किती",
  "count",
  "packing list",
  "मोज",
  "गिनती",
];
export function normalized(text) {
  return String(text)
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 2406))
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}
function has(text, words) {
  return words.some((word) => (" " + text + " ").includes(" " + word + " "));
}
function numberIn(text) {
  const digits = text.match(/(?:^| )(\d+)(?: |$)/);
  if (digits) return Number(digits[1]);
  const value = spokenNumbers.findIndex((group) => has(text, group));
  return value < 0 ? null : value;
}
function matchAlias(text, key) {
  return has(text, aliases[key]);
}
function desired(text, defaultMode) {
  const n = numberIn(text);
  if (has(text, skips)) return { kind: "set", value: 0 };
  if (has(text, absolute) && n !== null) return { kind: "set", value: n };
  if (has(text, adds)) return { kind: "add", value: n ?? 1 };
  if (n !== null) return { kind: defaultMode || "set", value: n };
  return null;
}
const messages = {
  en: {
    ready: "Tell me a lunch change, or ask how many boxes a route needs.",
    choose: (name, places) =>
      "Which " + name + "? " + places.join(" or ") + "?",
    amount: (c) =>
      "How many boxes in total for " + c.name + " at " + c.building + "?",
    confirm: (c, from, to) =>
      c.name +
      " at " +
      c.building +
      ", from " +
      from +
      " to " +
      to +
      " today. Confirm?",
    saved: (c, n, total) =>
      "Saved. " +
      c.name +
      " at " +
      c.building +
      " gets " +
      n +
      ". " +
      c.route +
      " now has " +
      total +
      " boxes.",
    summary: (r, n) =>
      (r || "All routes") + ": " + n + (n === 1 ? " box." : " boxes."),
    change: (c, n) => c.name + " at " + c.building + " gets " + n + ".",
    usual: "All regular orders are unchanged.",
    cancelled: "Cancelled. The packing list is unchanged.",
    retry:
      "I missed that. Say a name and a change, like “Give Amit one extra.”",
    wait: "Say yes to save, give a corrected total, or say cancel.",
    range: "Please give a whole number between zero and 99.",
    stopped: "Kitchen session ended.",
    one: "Please give one customer change at a time.",
    day: "I can change only the packing day shown.",
  },
  hi: {
    ready: "आज का बदलाव बताइए, या पूछिए किस रूट पर कितने डब्बे हैं।",
    choose: (name, p) => name + " कौन सी? " + p.join(" या ") + "?",
    amount: (c) => c.building + " में " + c.name + " के लिए कुल कितने डब्बे?",
    confirm: (c, a, b) =>
      c.building +
      " में " +
      c.name +
      ", आज " +
      a +
      " से " +
      b +
      " डब्बे। पक्का?",
    saved: (c, n, t) =>
      "दर्ज किया। " +
      c.building +
      " में " +
      c.name +
      " के लिए " +
      n +
      "। " +
      c.route +
      " के " +
      t +
      " डब्बे।",
    summary: (r, n) => (r || "सभी रूट") + " के " + n + " डब्बे।",
    change: (c, n) => c.building + " में " + c.name + " के लिए " + n + "।",
    usual: "सभी के रोज़ वाले ऑर्डर हैं।",
    cancelled: "रद्द किया। गिनती वही है।",
    retry: "फिर से बताइए, जैसे अमित के लिए एक एक्स्ट्रा।",
    wait: "हाँ, नया कुल, या रद्द बोलिए।",
    range: "शून्य से 99 तक की संख्या बोलिए।",
    stopped: "सेशन बंद।",
    one: "एक बार में एक ग्राहक का बदलाव बोलिए।",
    day: "स्क्रीन पर दिख रहे दिन का ऑर्डर बदल सकते हैं।",
  },
  mr: {
    ready: "आजचा बदल सांगा, किंवा एखाद्या रूटवर किती डबे आहेत ते विचारा.",
    choose: (name, p) => "कोणती " + name + "? " + p.join(" की ") + "?",
    amount: (c) => c.building + " मधल्या " + c.name + " साठी एकूण किती डबे?",
    confirm: (c, a, b) =>
      c.building +
      " मधल्या " +
      c.name +
      " साठी आज " +
      a +
      " ऐवजी " +
      b +
      " डबे. बरोबर?",
    saved: (c, n, t) =>
      "नोंद झाली. " +
      c.building +
      " मधल्या " +
      c.name +
      " साठी " +
      n +
      ". " +
      c.route +
      " साठी " +
      t +
      " डबे.",
    summary: (r, n) => (r || "सर्व मार्ग") + " साठी " + n + " डबे.",
    change: (c, n) => c.building + " मधल्या " + c.name + " साठी " + n + ".",
    usual: "रोजच्या ऑर्डर तशाच आहेत.",
    cancelled: "रद्द केले. मोजणी तशीच आहे.",
    retry: "पुन्हा सांगा, जसे अमितला एक जास्त.",
    wait: "हो, नवीन एकूण संख्या किंवा रद्द सांगा.",
    range: "शून्य ते 99 मधली संख्या सांगा.",
    stopped: "सेशन संपले.",
    one: "एका वेळी एका ग्राहकाचा बदल सांगा.",
    day: "स्क्रीनवर दिसणाऱ्या दिवसाचीच ऑर्डर बदलता येते.",
  },
};

export function handleTurn(input, pending, overrides, locale = "en-IN") {
  const text = normalized(input);
  const m = messages[locale.slice(0, 2)] || messages.en;
  const out = (reply, next = null, extra = {}) => ({
    reply,
    pending: next,
    ...extra,
  });
  const prepare = (c, action) => {
    if (!action) return out(m.amount(c), { stage: "quantity", id: c.id });
    const from = quantity(c, overrides);
    const to = action.kind === "add" ? from + action.value : action.value;
    if (to > 99 || to < 0) return out(m.range, { stage: "quantity", id: c.id });
    return out(m.confirm(c, from, to), {
      stage: "confirm",
      id: c.id,
      from,
      to,
    });
  };
  if (!text) return out(m.retry, pending);
  if (
    /[−-]\s*[\d०-९]|[\d०-९][.,][\d०-९]/u.test(input) ||
    has(text, ["minus", "negative", "half", "आधा", "अर्धा"])
  )
    return out(m.range, pending);
  if (has(text, ["stop", "bas", "बस", "थांब", "end session", "बंद करो"]))
    return out(m.stopped, null, { stop: true });
  if (has(text, ["repeat", "again", "दोहराओ", "पुन्हा सांगा"]))
    return out("", pending, { repeat: true });
  if (has(text, ["tomorrow", "yesterday", "उद्या", "कल", "काल"]))
    return out(m.day, pending);
  const named = Object.keys(aliases).filter(
    (k) => customers.some((c) => c.name === k) && matchAlias(text, k),
  );
  if (named.length > 1) return out(m.one, pending);
  const routeTurn = pending?.stage === "route";
  let r = routes.find((route) => matchAlias(text, route));
  if (routeTurn && !r) {
    if (has(text, ["first", "पहला", "पहिला"])) r = routes[0];
    if (has(text, ["second", "दूसरा", "दुसरा"])) r = routes[1];
    if (has(text, ["cancel", "रद्द"])) return out(m.cancelled);
  }
  if (has(text, routeQueries) || routeTurn) {
    const resumed = routeTurn ? pending.resume : pending;
    const all = has(text, ["all", "both", "overall", "सभी", "सगळे", "सर्व"]);
    if (!r && !all) {
      const question = {
        en: "Which route? Say first for Kothrud, second for Karve Nagar, or both.",
        hi: "कौन सा रूट? कोथरूड के लिए पहला, कर्वे नगर के लिए दूसरा, या सभी बोलिए।",
        mr: "कोणता मार्ग? कोथरूडसाठी पहिला, कर्वे नगरसाठी दुसरा किंवा सर्व सांगा."
      };
      return out(question[locale.slice(0, 2)] || question.en, {stage: "route", resume: resumed});
    }
    const rows = customers.filter(
      (c) => (!r || c.route === r) && quantity(c, overrides) !== c.usual,
    );
    const detail = rows.length
      ? rows.map((c) => m.change(c, quantity(c, overrides))).join(" ")
      : m.usual;
    return out(
      m.summary(r, count(overrides, r)) +
        " " +
        detail +
        (resumed ? " " + m.wait : ""),
      resumed,
      { route: r || "all" },
    );
  }
  const negative = has(text, sayNo),
    action = desired(text);
  if (pending && negative && !action) return out(m.cancelled);
  if (pending && (text === "cancel" || text === "रद्द"))
    return out(m.cancelled);
  if (pending?.stage === "choose") {
    const options = customers.filter((c) => pending.ids.includes(c.id));
    const c = options.find((c) => matchAlias(text, c.building));
    if (!c)
      return out(
        m.choose(
          options[0].name,
          options.map((c) => c.building),
        ),
        pending,
      );
    return prepare(c, action || pending.action);
  }
  if (pending) {
    const c = customers.find((c) => c.id === pending.id);
    if (named.length && named[0] !== c.name) return out(m.wait, pending);
    if (action) return prepare(c, action);
    if (pending.stage === "quantity") return out(m.amount(c), pending);
    if (has(text, sayYes) && !negative) {
      if (quantity(c, overrides) !== pending.from)
        return prepare(c, { kind: "set", value: pending.to });
      const change = { id: c.id, value: pending.to };
      const updated = { ...overrides, [c.id]: pending.to };
      return out(m.saved(c, pending.to, count(updated, c.route)), null, {
        change,
      });
    }
    return out(m.wait, pending);
  }
  if (!named.length) return out(negative ? m.cancelled : m.retry);
  const place = customers
    .map((c) => c.building)
    .find((b) => matchAlias(text, b));
  const options = customers.filter(
    (c) =>
      c.name === named[0] &&
      (!r || c.route === r) &&
      (!place || c.building === place),
  );
  if (!options.length) return out(m.retry);
  if (options.length > 1)
    return out(
      m.choose(
        options[0].name,
        options.map((c) => c.building),
      ),
      { stage: "choose", ids: options.map((c) => c.id), action },
    );
  return prepare(options[0], action);
}
