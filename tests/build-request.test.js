import test from "node:test";
import assert from "node:assert/strict";
import handler from "../api/build-request.js";

const valid = {
  idea: "A simple app that tracks my workouts", timing: "ASAP",
  name: "Example User", email: "user@example.com", website: "",
  requestId: "b0a1cc95-2259-43ba-8bad-d3e1593670f8"
};
async function invoke(body = valid, method = "POST") {
  const response = { headers: {}, code: 200,
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.code = code; return this; },
    json(data) { this.data = data; return this; }
  };
  await handler({ method, body }, response);
  return response;
}
test("valid intake sends a structured email with reply-to and idempotency", async () => {
  const previousFetch = globalThis.fetch;
  const previousKey = process.env.RESEND_API_KEY;
  process.env.RESEND_API_KEY = "mock-key";
  let sent;
  globalThis.fetch = async (url, options) => {
    sent = { url, options, body: JSON.parse(options.body) };
    return { ok: true, status: 200, json: async () => ({ id: "mock-email" }) };
  };
  try {
    const res = await invoke();
    assert.equal(res.code, 200);
    assert.equal(res.data.ok, true);
    assert.equal(sent.body.reply_to, valid.email);
    assert.deepEqual(sent.body.to, ["brian@goodbusinesshq.com"]);
    assert.match(sent.body.text, /Timing: ASAP/);
    assert.doesNotMatch(sent.body.text, /Budget:|Who it's for:|Must-have features:/i);
    assert.match(sent.body.text, /A simple app that tracks my workouts/);
    assert.equal(sent.options.headers["Idempotency-Key"], `custom-build/${valid.requestId}`);
    assert.equal((await invoke({...valid, idea: "CRM"})).code, 200);
    assert.match(sent.body.text, /Idea:\nCRM/);
  } finally {
    globalThis.fetch = previousFetch;
    if (previousKey === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = previousKey;
  }
});
test("reject invalid data, invalid JSON and non-POST requests", async () => {
  assert.equal((await invoke({...valid, idea: "   "})).code, 400);
  assert.equal((await invoke({...valid, timing: "?"})).code, 400);
  assert.equal((await invoke({...valid, email: "invalid"})).code, 400);
  assert.equal((await invoke({...valid, name: " "})).code, 400);
  assert.equal((await invoke({...valid, timing: ""})).code, 400);
  assert.equal((await invoke({...valid, requestId: "bad"})).code, 400);
  assert.equal((await invoke("{")).code, 400);
  assert.equal((await invoke(valid,"GET")).code, 405);
  assert.equal((await invoke({...valid, website: "bot"})).data.ok, true);
});
test("failed email returns error, rather than false success", async () => {
  const previousFetch = globalThis.fetch;
  const previousKey = process.env.RESEND_API_KEY;
  process.env.RESEND_API_KEY = "mock-key";
  globalThis.fetch = async () => ({ ok: false, status: 429, json: async () => ({}) });
  try {
    assert.equal((await invoke()).code, 502);
    delete process.env.RESEND_API_KEY;
    assert.equal((await invoke()).code, 503);
  } finally {
    globalThis.fetch = previousFetch;
    if(previousKey === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = previousKey;
  }
});
