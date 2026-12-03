import { test } from "node:test";
import assert from "node:assert/strict";
import { runLoop } from "../src/loop.js";

const env = { GOOGLE_PLACES_API_KEY: "k", OPENCODE_API_KEY: "k" };

function stubFetch(handler) {
  const real = globalThis.fetch;
  globalThis.fetch = async (url, init) => handler(String(url), init);
  return () => { globalThis.fetch = real; };
}
const ok = (data) => new Response(JSON.stringify(data), { status: 200 });

test("runLoop returns the model reply with an empty trace when no tools are used", async () => {
  const restore = stubFetch(() => ok({ choices: [{ message: { role: "assistant", content: "Eat lah." } }] }));
  try {
    const out = await runLoop([], "hi", env);
    assert.deepEqual(out, { reply: "Eat lah.", trace: [], places: [] });
  } finally { restore(); }
});

test("runLoop runs a tool, records the trace and returns places", async () => {
  let calls = 0;
  const restore = stubFetch((url) => {
    if (url.includes("places.googleapis.com")) {
      return ok({ places: [{ id: "p1", displayName: { text: "Chicken Rice" }, rating: 4.5, location: { latitude: 1.3115, longitude: 103.8615 }, currentOpeningHours: { openNow: true } }] });
    }
    calls++;
    if (calls === 1) {
      return ok({ choices: [{ message: { role: "assistant", content: null, tool_calls: [{ id: "c1", type: "function", function: { name: "find_lunch_places", arguments: '{"query":"chicken rice"}' } }] } }] });
    }
    return ok({ choices: [{ message: { role: "assistant", content: "Go Chicken Rice." } }] });
  });
  try {
    const out = await runLoop([], "where to eat", env);
    assert.equal(out.reply, "Go Chicken Rice.");
    assert.equal(out.trace[0].label, "Searching nearby places");
    assert.equal(out.trace[0].status, "ok");
    assert.equal(out.places[0].open_now, true);
  } finally { restore(); }
});

test("runLoop stops at the round cap", async () => {
  const restore = stubFetch((url) => {
    if (url.includes("places.googleapis.com")) return ok({ places: [] });
    return ok({ choices: [{ message: { role: "assistant", content: null, tool_calls: [{ id: "c", type: "function", function: { name: "find_lunch_places", arguments: '{"query":"x"}' } }] } }] });
  });
  try {
    const out = await runLoop([], "loop forever", env);
    assert.match(out.reply, /too many times/);
    assert.equal(out.trace.length, 8);
  } finally { restore(); }
});
