import { test } from "node:test";
import assert from "node:assert/strict";
test("a misheard place asks for the route before speaking a number", () => {
  const k = kitchen();
  assert.equal(k.say("how many boxes in Gultrud").pending.stage, "route");
  assert.match(k.say("first route").reply, /Kothrud: 3 boxes/);
  assert.match(k.say("how many boxes on both routes").reply, /All routes: 5 boxes/);
});
import { handleTurn, count, packDate, puneDate } from "../dist/packing.mjs";

function kitchen(locale = "en-IN") {
  const overrides = {};
  let pending = null;
  return {
    overrides,
    say(text) {
      const t = handleTurn(text, pending, overrides, locale);
      pending = t.pending;
      if (t.change) overrides[t.change.id] = t.change.value;
      return t;
    },
  };
}
test("same first name, cancellation, correction and spoken route summary", () => {
  const k = kitchen();
  assert.equal(count(k.overrides), 5);
  assert.equal(
    k.say("Aaj Kothrud wali Neha ka dabba mat bhejna").pending.stage,
    "choose",
  );
  assert.equal(k.say("Gulmohar").pending.stage, "confirm");
  assert.equal(count(k.overrides), 5);
  k.say("haan");
  assert.deepEqual(k.overrides, { "neha-g": 0 });
  k.say("Give Amit one extra box.");
  assert.equal(k.say("No. Total 3.").pending.to, 3);
  k.say("Yes.");
  k.say("Yes.");
  assert.equal(count(k.overrides, "Kothrud"), 4);
  assert.equal(count(k.overrides), 6);
  assert.match(
    k.say("How many boxes in Kothrud?").reply,
    /Kothrud: 4 boxes.*Neha at Gulmohar gets 0.*Amit at Gulmohar gets 3/,
  );
});
test("a partial or misheard turn never silently updates an order", () => {
  const k = kitchen();
  for (const text of [
    "kitchen noise",
    "yes",
    "",
    "Neha",
    "not sure",
    "cancel",
    "Amit",
    "total -3",
    "total 2.5",
    "Total four",
    "cancel",
    "yes",
  ])
    k.say(text);
  assert.equal(count(k.overrides), 5);
});
test("Hindi numerals and Marathi speech use the same confirmation rules", () => {
  const k = kitchen("mr-IN");
  assert.equal(k.say("अमितला एक जास्त").pending.to, 2);
  assert.equal(k.say("नाही एकूण ३").pending.to, 3);
  k.say("हो");
  assert.equal(k.overrides.amit, 3);
  assert.match(k.say("कोथरूडचे किती डबे").reply, /Kothrud साठी 5/);
  const h = kitchen("hi-IN");
  h.say("अमित के लिए एक एक्स्ट्रा");
  h.say("हाँ");
  assert.equal(h.overrides.amit, 2);
});
test("conflicting edits require a new readback and an explicit confirmation", () => {
  const draft = handleTurn("Amit one extra", null, {}).pending;
  const result = handleTurn("yes", draft, { amit: 4 });
  assert.equal(result.change, undefined);
  assert.equal(result.pending.from, 4);
  assert.match(result.reply, /from 4 to 2/);
});
test("the India date rolls over at local midnight, including month end", () => {
  assert.equal(puneDate(new Date("2026-11-30T18:29:59Z")), "2026-11-30");
  assert.equal(puneDate(new Date("2026-11-30T18:30:00Z")), "2026-12-01");
  assert.equal(packDate("2026-11-30", 1), "2026-12-01");
});
