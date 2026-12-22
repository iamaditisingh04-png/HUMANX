/** Phase 13: the shared safeguards behind every route (limits, bodies, paging, configuration, logs). */
import assert from "node:assert/strict";
import { test } from "node:test";
import { clientKey, windowLimiter } from "@/lib/server/limits";
import { readJsonObject, readText } from "@/lib/server/body";
import { readAll } from "@/lib/supabase/pages";
import { checkEnv } from "@/lib/env";
import { redact } from "@/lib/server/log";
import { readCourse } from "@/features/courses/model";

const req = (headers: Record<string, string>, body?: string) => new Request("http://localhost/api/x", { method: body === undefined ? "GET" : "POST", headers, body });

test("rate limits key on an address a proxy vouches for, not on what the client claims", () => {
  const spoofed = { "x-forwarded-for": "6.6.6.6, 203.0.113.9", "x-real-ip": "7.7.7.7" };
  assert.equal(clientKey(req(spoofed), {}), "203.0.113.9", "no proxy configured: the right-most entry, and X-Real-IP is ignored");
  assert.equal(clientKey(req(spoofed), { HUMANX_TRUSTED_PROXIES: "1" }), "203.0.113.9", "one proxy: the address it appended");
  assert.equal(clientKey(req({ "x-forwarded-for": "6.6.6.6, 203.0.113.9, 10.0.0.2" }), { HUMANX_TRUSTED_PROXIES: "2" }), "203.0.113.9", "two proxies");
  assert.equal(clientKey(req({ "x-forwarded-for": "198.51.100.4", "x-real-ip": "198.51.100.4" }), { VERCEL: "1" }), "198.51.100.4", "Vercel sets X-Real-IP");
  assert.equal(clientKey(req({}), {}), "local");
  assert.equal(clientKey(req({ "x-forwarded-for": "x".repeat(200) }), {}), "local", "absurd values are not used as keys");
});

test("the limiter counts per key and never forgets everyone at once", () => {
  const limit = windowLimiter(60_000, 3);
  assert.equal(limit("a", 2), 0);
  assert.equal(limit("a", 2), 0);
  assert.ok(limit("a", 2) > 0, "third request in the window waits");
  assert.equal(limit("b", 1), 0);
  assert.equal(limit("c", 1), 0);
  assert.equal(limit("d", 1), 0, "a fourth key evicts only the oldest one (a)");
  assert.ok(limit("b", 1) > 0 && limit("c", 1) > 0, "the other keys keep their counts");
  assert.equal(limit("a", 2), 0, "a starts afresh after eviction");
});

test("bodies over the limit are refused without being read whole", async () => {
  assert.equal(await readText(req({ "content-length": "999999" }, "{}"), 100), null, "declared too large");
  assert.equal(await readText(req({}, "x".repeat(101)), 100), null, "streamed too large");
  assert.equal(await readText(req({}, "hello"), 100), "hello");
  assert.equal(await readJsonObject(req({}, "[1,2]"), 100), "invalid", "arrays are not request objects");
  assert.equal(await readJsonObject(req({}, "{bad"), 100), "invalid");
  assert.deepEqual(await readJsonObject(req({}, '{"a":1}'), 100), { a: 1 });
  assert.equal(await readJsonObject(req({}, `{"a":"${"x".repeat(200)}"}`), 100), "too-large");
});

test("long lists are read page by page past the API's 1000-row cap", async () => {
  const table = Array.from({ length: 2500 }, (_, i) => i);
  const asked: [number, number][] = [];
  const page = async (from: number, to: number) => {
    asked.push([from, to]);
    return { data: table.slice(from, Math.min(to + 1, from + 1000)), error: null };
  };
  const all = await readAll(page);
  assert.equal(all.rows.length, 2500);
  assert.deepEqual(asked, [[0, 999], [1000, 1999], [2000, 2999]]);
  const capped = await readAll(page, 1500);
  assert.deepEqual([capped.rows.length, capped.truncated], [1500, true]);
  const failed = await readAll(async () => ({ data: null, error: { message: "boom" } }));
  assert.deepEqual([failed.rows.length, failed.error], [0, "boom"]);
});

test("configuration problems are reported in words, never with the values", () => {
  const secretJwt = `x.${Buffer.from(JSON.stringify({ role: "service_role" })).toString("base64url")}.y`;
  const env = {
    NEXT_PUBLIC_SUPABASE_URL: "https://abc.supabase.co/",
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: secretJwt,
    NEXT_PUBLIC_ANTHROPIC_API_KEY: "sk-ant-leak",
    ANTHROPIC_API_KEY: "not-a-key",
    SUPABASE_SERVICE_ROLE_KEY: "sb_secret_123",
  };
  const { problems, features } = checkEnv(env);
  const text = problems.join("\n");
  assert.match(text, /no path or trailing slash/);
  assert.match(text, /SECRET \(service-role\) key/);
  assert.match(text, /NEXT_PUBLIC_ANTHROPIC_API_KEY would be sent to every browser/);
  assert.match(text, /service-role\/secret key is set/);
  assert.match(text, /does not look like an Anthropic key/);
  for (const v of Object.values(env)) assert.ok(!text.includes(v), "no value is ever printed");
  assert.deepEqual(features, { accounts: false, ai: false, ncbiKey: false });
  assert.deepEqual(checkEnv({}).problems, [], "nothing set is a valid, offline configuration");
  assert.equal(checkEnv({ NEXT_PUBLIC_SUPABASE_URL: "https://abc.supabase.co", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_abcdefghijklmnopqrstuvwxyz" }).features.accounts, true);
});

test("logs never carry credentials or personal data", () => {
  const out = redact({ password: "hunter2", accessToken: "abc", email: "a@b.c", note: "private", path: "/api/x", error: "failed with sk-ant-api03-SECRET and eyJa.eyJb.sig" });
  assert.deepEqual(out, { password: "[redacted]", accessToken: "[redacted]", email: "[redacted]", note: "[redacted]", path: "/api/x", error: "failed with [redacted] and [redacted]" });
});

test("a student's copy of a course keeps questions but carries no answer key", () => {
  const doc = {
    title: "T",
    modules: [{ id: "mod-1111", title: "M", lessons: [{ id: "les-aaaa", title: "L", minutes: 5, blocks: [{ id: "blk-0002", type: "check", questions: [{ id: "q-000001", source: "custom", q: "How many chambers?", options: ["Two", "Four"] }] }] }] }],
  };
  const student = readCourse(doc, "hidden");
  const q = student.modules[0].lessons[0].blocks[0];
  assert.equal(q.type, "check");
  assert.deepEqual(q.type === "check" && q.questions.map((x) => [x.id, x.source === "custom" && x.answer]), [["q-000001", ""]]);
  assert.equal(readCourse(doc).modules[0].lessons[0].blocks[0].type === "check" && (readCourse(doc).modules[0].lessons[0].blocks[0] as { questions: unknown[] }).questions.length, 0, "editors' copies still require a key");
});
