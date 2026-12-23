/**
 * The Supabase migrations, run in a real Postgres (PGlite) with stand-ins for Supabase's auth roles.
 * Every query below runs as a signed-in user (role `authenticated`), so grants and Row Level Security apply
 * exactly as they would for a browser holding that user's session.
 */
import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import { as, freshDb, refusal, user, type Db } from "./sql/db";

let db: Db;
const ids: Record<string, string> = {};
const uuid = () => crypto.randomUUID();
const profile = (uid: string, name: string) => as(db, uid, "insert into public.profiles (id, display_name) values ($1, $2)", [uid, name]);

before(async () => {
  db = await freshDb();
  for (const n of ["ana", "ben", "cat", "dev", "eve", "fay"]) ids[n] = await user(db, `${n}@example.test`);
});

describe("learning record (Phase 8)", () => {
  test("each student sees only their own rows; anonymous visitors see nothing", async () => {
    await profile(ids.ana, "Ana");
    await profile(ids.ben, "Ben");
    await as(db, ids.ana, "insert into public.learning_events (id, kind, ref, world, at) values ($1, 'explored', 'organ:heart', 'explorer', now())", [uuid()]);
    assert.equal((await as(db, ids.ana, "select * from public.learning_events")).length, 1);
    assert.equal((await as(db, ids.ben, "select * from public.learning_events")).length, 0);
    assert.equal((await as(db, ids.ben, "select * from public.profiles")).length, 1, "only Ben's own profile");
    assert.match((await refusal(as(db, null, "select * from public.profiles")))!, /permission denied/);
  });

  test("events cannot be forged for someone else, changed, or dated in the future", async () => {
    assert.match((await refusal(as(db, ids.ana, "insert into public.learning_events (id, user_id, kind, ref, world, at) values ($1, $2, 'explored', 'x', 'explorer', now())", [uuid(), ids.ben])))!, /row-level security/);
    assert.match((await refusal(as(db, ids.ana, "update public.learning_events set ref = 'y'")))!, /permission denied/);
    assert.match((await refusal(as(db, ids.ana, "insert into public.learning_events (id, kind, ref, world, at) values ($1, 'explored', 'x', 'explorer', now() + interval '1 day')", [uuid()])))!, /check constraint/);
    assert.match((await refusal(as(db, ids.ana, "insert into public.learning_events (id, kind, ref, world, at) values ($1, 'answered', 'x', 'arena', now())", [uuid()])))!, /check constraint/, "an answer needs right/wrong");
  });

  test("the new 'course' world is accepted", async () => {
    await as(db, ids.ana, "insert into public.learning_events (id, kind, ref, correct, world, at) values ($1, 'answered', 'ner-cns', true, 'course', now())", [uuid()]);
  });

  test("deleting an account removes its profile and events", async () => {
    const tmp = await user(db, "tmp@example.test");
    await profile(tmp, "Tmp");
    await as(db, tmp, "insert into public.learning_events (id, kind, ref, world, at) values ($1, 'explored', 'x', 'explorer', now())", [uuid()]);
    await as(db, tmp, "select public.delete_my_account()");
    const left = await db.query("select (select count(*) from public.profiles where id = $1) + (select count(*) from public.learning_events where user_id = $1) as n", [tmp]);
    assert.equal(Number((left.rows[0] as { n: number }).n), 0);
  });
});

describe("research activity in the learning record", () => {
  const ev = (uid: string, kind: string, ref: string, world = "research", score: number | null = null) =>
    as(db, uid, "insert into public.learning_events (id, kind, ref, score, world, at) values ($1, $2, $3, $4, $5, now())", [uuid(), kind, ref, score, world]);

  test("research events are accepted and stay private to their owner", async () => {
    await ev(ids.ana, "paper_opened", "pmid-39895436");
    await ev(ids.ana, "abstract_reviewed", "pmc-PMC1234567");
    await ev(ids.ana, "research_notes_created", "nbk-NBK12345");
    await ev(ids.ana, "paper_comparison_completed", "pmid-1+pmid-2");
    await ev(ids.ana, "research_knowledge_check_completed", "ppr-PPR123", "research", 0.5);
    await ev(ids.ana, "tutor_question", "organ:heart", "research");
    const mine = await as<{ kind: string }>(db, ids.ana, "select kind from public.learning_events where world = 'research'");
    assert.equal(mine.length, 6);
    assert.equal((await as(db, ids.ben, "select * from public.learning_events where world = 'research'")).length, 0, "Ben cannot read Ana's research activity");
    assert.match((await refusal(as(db, ids.ben, "insert into public.learning_events (id, user_id, kind, ref, world, at) values ($1, $2, 'paper_opened', 'pmid-1', 'research', now())", [uuid(), ids.ana])))!, /row-level security/);
  });

  test("invalid research events are refused by the database", async () => {
    assert.match((await refusal(ev(ids.ana, "paper_viewed", "pmid-1")))!, /check constraint/, "unknown kind");
    assert.match((await refusal(ev(ids.ana, "paper_opened", "pmid-1", "explorer")))!, /check constraint/, "outside the Research Lab");
    assert.match((await refusal(ev(ids.ana, "paper_opened", "10.1000/xyz")))!, /check constraint/, "a DOI is not a paper id");
    assert.match((await refusal(ev(ids.ana, "research_notes_created", "my private note")))!, /check constraint/, "note text cannot be stored");
    assert.match((await refusal(ev(ids.ana, "research_knowledge_check_completed", "pmid-1")))!, /check constraint/, "a check needs a score");
    assert.match((await refusal(ev(ids.ana, "explored", "organ:heart", "nowhere")))!, /check constraint/, "unknown world");
  });

  test("existing event kinds and worlds still work after the migration", async () => {
    await ev(ids.ben, "explored", "organ:liver", "explorer");
    await as(db, ids.ben, "insert into public.learning_events (id, kind, ref, correct, world, at) values ($1, 'answered', 'ner-cns', false, 'course', now())", [uuid()]);
    await ev(ids.ben, "revision_completed", "organ:heart", "learning", 1);
  });
});

describe("classroom (Phase 9)", () => {
  let room = "";
  let code = "";

  test("a session needs a profile; joining needs the code", async () => {
    assert.match((await refusal(as(db, ids.cat, "select * from public.create_room('Heart lab', null, '{}', 1)")))!, /create a profile first/);
    const [r] = await as<{ id: string; code: string }>(db, ids.ana, "select * from public.create_room('Heart lab', null, array['Name the chambers'], 2)");
    room = r.id;
    code = r.code;
    assert.match(code, /^[A-HJ-NP-Z2-9]{8}$/);
    assert.equal((await as(db, ids.ben, "select * from public.rooms")).length, 0, "not visible before joining");
    assert.match((await refusal(as(db, ids.ben, "select public.join_room('AAAAAAAA')")))!, /no open session has that code/);
    await as(db, ids.ben, "select public.join_room($1)", [code]);
    assert.equal((await as(db, ids.ben, "select * from public.rooms")).length, 1);
    assert.equal((await as(db, ids.ben, "select * from public.room_state")).length, 1);
  });

  test("only the host or presenter changes the shared view, and stale versions are refused", async () => {
    assert.match((await refusal(as(db, ids.ben, "select public.update_room_state($1, 0, '{\"selected\":\"heart\"}')", [room])))!, /only the presenter or host/);
    const [{ v }] = await as<{ v: number }>(db, ids.ana, "select public.update_room_state($1, 0, '{\"selected\":\"heart\"}') as v", [room]);
    assert.equal(v, 1);
    assert.match((await refusal(as(db, ids.ana, "select public.update_room_state($1, 0, '{\"selected\":\"liver\"}')", [room])))!, /stale/);
    assert.match((await refusal(as(db, ids.ana, "select public.update_room_state($1, 1, '{\"camera\":{\"x\":1}}')", [room])))!, /unknown field camera/, "unknown keys refused");
    assert.match((await refusal(as(db, ids.ana, "select public.update_room_state($1, 1, '{\"variant\":\"robot\"}')", [room])))!, /unknown body/);
    assert.match((await refusal(as(db, ids.ben, "select public.update_room_state($1, 1, '{\"variant\":\"female\"}')", [room])))!, /only the presenter or host/);
    assert.match((await refusal(as(db, ids.ben, "update public.room_state set version = 99")))!, /permission denied/);
  });

  test("presenter hand-over, and the presenter becomes host when the host leaves", async () => {
    await as(db, ids.ana, "select public.set_member_role($1, $2, 'presenter')", [room, ids.ben]);
    const [{ v }] = await as<{ v: number }>(db, ids.ben, "select public.update_room_state($1, 1, '{\"layer\":\"dissected\"}') as v", [room]);
    assert.equal(v, 2);
    await as(db, ids.ana, "select public.leave_room($1)", [room]);
    const [m] = await as<{ role: string }>(db, ids.ben, "select role from public.room_members where user_id = $1", [ids.ben]);
    assert.equal(m.role, "host");
    await as(db, ids.ana, "select public.join_room($1)", [code]);
  });

  test("the host changes the body for the whole room, and every member reads the same one", async () => {
    const [{ version }] = await as<{ version: number }>(db, ids.ben, "select version from public.room_state where room_id = $1", [room]);
    await as(db, ids.ben, "select public.update_room_state($1, $2, '{\"variant\":\"female\"}')", [room, version]);
    for (const who of [ids.ana, ids.ben]) {
      const [s] = await as<{ state: { variant: string; layer: string } }>(db, who, "select state from public.room_state where room_id = $1", [room]);
      assert.equal(s.state.variant, "female");
      assert.equal(s.state.layer, "dissected", "the rest of the view is kept");
    }
  });

  test("chat is limited, muted members are refused, removed members cannot rejoin", async () => {
    await profile(ids.cat, "Cat");
    await as(db, ids.cat, "select public.join_room($1)", [code]);
    await as(db, ids.cat, "select public.post_message($1, 'question', 'Why four chambers?')", [room]);
    assert.match((await refusal(as(db, ids.cat, "select public.post_message($1, 'chat', 'again')", [room])))!, /slow down/, "2 s gap");
    await as(db, ids.ben, "select public.moderate_member($1, $2, 'mute')", [room, ids.cat]);
    await db.query("update public.room_chat set at = at - interval '1 minute'");
    assert.match((await refusal(as(db, ids.cat, "select public.post_message($1, 'chat', 'hello')", [room])))!, /muted you/);
    assert.match((await refusal(as(db, ids.cat, "select public.moderate_member($1, $2, 'mute')", [room, ids.ana])))!, /only the host can moderate/, "participants cannot moderate");
    await as(db, ids.ben, "select public.moderate_member($1, $2, 'remove')", [room, ids.cat]);
    assert.match((await refusal(as(db, ids.cat, "select public.join_room($1)", [code])))!, /you were removed/);
    assert.equal((await as(db, ids.cat, "select * from public.room_chat")).length, 0, "a removed member sees nothing");
  });

  test("live checks: one answer each, totals only after closing, nobody sees others' answers", async () => {
    const [{ id: check }] = await as<{ id: string }>(db, ids.ben, "select public.open_check($1, 'ner-cns', 60) as id", [room]);
    await as(db, ids.ana, `select public.answer_check($1, '"The brain and the spinal cord"')`, [check]);
    assert.match((await refusal(as(db, ids.ana, `select public.answer_check($1, '"The eyes and the ears"')`, [check])))!, /already answered/, "only once");
    assert.match((await refusal(as(db, ids.ana, "select * from public.check_totals($1)", [check])))!, /shown when the check closes/, "hidden while open");
    assert.equal((await as(db, ids.ben, "select * from public.room_answers")).length, 0, "the host cannot read Ana's answer");
    await as(db, ids.ben, "select public.close_check($1, $2)", [room, check]);
    const totals = await as<{ given: string; n: number }>(db, ids.ana, "select * from public.check_totals($1)", [check]);
    assert.deepEqual(totals.map((t) => [t.given, t.n]), [["The brain and the spinal cord", 1]]);
  });
});

const course = (answer = "Four") => ({
  title: "The heart",
  summary: "Structure and function.",
  objectives: ["Name the chambers"],
  systems: ["cardiovascular"],
  path: null,
  modules: [
    {
      id: "mod-1111",
      title: "Anatomy",
      lessons: [
        {
          id: "les-aaaa",
          title: "Chambers",
          summary: "",
          minutes: 10,
          objectives: [],
          prerequisites: [],
          completion: "pass",
          blocks: [
            { id: "blk-0001", type: "explorer", structure: "heart", highlight: [], layer: "translucent", text: "", refs: [] },
            { id: "blk-0002", type: "check", title: "", passPct: 100, attempts: 2, objective: 0, questions: [{ id: "q-000001", source: "custom", q: "How many chambers?", options: ["Two", "Four"], answer, explain: "The heart has two atria and two ventricles." }] },
          ],
        },
      ],
    },
  ],
});

describe("courses (Phase 10)", () => {
  let inst = "";
  let other = "";
  let cid = "";

  test("roles come only from the database; only administrators grant them", async () => {
    inst = (await db.query<{ id: string }>("insert into public.institutions (name) values ('Test college') returning id")).rows[0].id;
    other = (await db.query<{ id: string }>("insert into public.institutions (name) values ('Other college') returning id")).rows[0].id;
    await db.query("insert into public.staff (user_id, institution_id, role) values ($1, $2, 'admin')", [ids.dev, inst]);
    assert.match((await refusal(as(db, ids.ana, "insert into public.staff (user_id, institution_id, role) values ($1, $2, 'admin')", [ids.ana, inst])))!, /permission denied/);
    assert.match((await refusal(as(db, ids.ana, "select public.grant_staff($1, 'ana@example.test', 'faculty')", [inst])))!, /administrator/);
    await as(db, ids.dev, "select public.grant_staff($1, 'eve@example.test', 'faculty')", [inst]);
    assert.match((await refusal(as(db, ids.dev, "select public.grant_staff($1, 'nobody@example.test', 'faculty')", [inst])))!, /if that person has a HUMANX account/);
    assert.equal((await as(db, ids.eve, "select * from public.staff")).length, 1, "faculty see their own role only");
    assert.equal((await as(db, ids.dev, "select * from public.staff")).length, 2, "administrators see their institution");
    assert.match((await refusal(as(db, ids.dev, "select public.revoke_staff($1, $2)", [inst, ids.dev])))!, /at least one administrator/);
  });

  test("only faculty create courses; drafts are invisible to everyone else", async () => {
    assert.match((await refusal(as(db, ids.ana, "select public.create_course($1, $2)", [inst, course()])))!, /only faculty/);
    assert.match((await refusal(as(db, ids.eve, "select public.create_course($1, $2)", [other, course()])))!, /only faculty/, "not at another institution");
    [{ id: cid }] = await as<{ id: string }>(db, ids.eve, "select public.create_course($1, $2) as id", [inst, course()]);
    assert.equal((await as(db, ids.ana, "select id from public.courses")).length, 0, "students cannot see a draft");
    assert.match((await refusal(as(db, ids.eve, "select draft from public.courses")))!, /permission denied/, "draft column only through the editor function");
    assert.equal((await as(db, ids.eve, "select * from public.course_editor_view($1)", [cid])).length, 1);
    assert.match((await refusal(as(db, ids.ana, "select * from public.course_editor_view($1)", [cid])))!, /cannot edit/);
    assert.equal((await as(db, ids.eve, "select * from public.my_courses()")).length, 1);
  });

  test("saving needs the latest version; another faculty member cannot edit, the administrator can", async () => {
    await db.query("insert into public.staff (user_id, institution_id, role) values ($1, $2, 'faculty')", [ids.fay, inst]);
    const [{ v }] = await as<{ v: number }>(db, ids.eve, "select public.save_course_draft($1, 0, $2, 'open') as v", [cid, course()]);
    assert.equal(v, 1);
    assert.match((await refusal(as(db, ids.eve, "select public.save_course_draft($1, 0, $2, 'open')", [cid, course()])))!, /stale/);
    assert.match((await refusal(as(db, ids.fay, "select public.save_course_draft($1, 1, $2, 'open')", [cid, course()])))!, /cannot edit/);
    assert.match((await refusal(as(db, ids.eve, "update public.courses set status = 'published'")))!, /permission denied/);
    await as(db, ids.dev, "select public.save_course_draft($1, 1, $2, 'code')", [cid, course()]);
  });

  test("publishing makes it visible; the enrolment code stays with faculty", async () => {
    assert.match((await refusal(as(db, ids.eve, "select public.publish_course($1, 1, true)", [cid])))!, /stale/);
    await as(db, ids.eve, "select public.publish_course($1, 2, true)", [cid]);
    assert.equal((await as(db, ids.ana, "select id from public.courses")).length, 1, "published courses are listed");
    assert.match((await refusal(as(db, ids.ana, "select published from public.courses")))!, /permission denied/, "the published document (with answer keys) is not readable directly");
    // Not enrolled in a code-only course: the outline only, without lesson content or answers.
    const [outline] = await as<{ doc: { title: string; modules: { lessons: { blocks: unknown[] }[] }[] }; full_content: boolean }>(db, ids.ana, "select * from public.student_courses(array[$1]::uuid[])", [cid]);
    assert.equal(outline.doc.title, "The heart");
    assert.equal(outline.full_content, false);
    assert.deepEqual(outline.doc.modules[0].lessons[0].blocks, []);
    assert.match((await refusal(as(db, ids.ana, "select enroll_code from public.courses")))!, /permission denied/);
    const [{ enroll_code }] = await as<{ enroll_code: string }>(db, ids.eve, "select enroll_code from public.course_editor_view($1)", [cid]);
    assert.match(enroll_code, /^[A-HJ-NP-Z2-9]{8}$/);
    assert.match((await refusal(as(db, ids.ana, "select public.enroll($1, 'AAAAAAAA')", [cid])))!, /enrolment code/);
    await as(db, ids.ana, "select public.enroll($1, $2)", [cid, enroll_code]);
    await as(db, ids.ben, "select public.enroll($1, $2)", [cid, enroll_code]);
    // Enrolled: the lessons, still without answers or explanations.
    const [full] = await as<{ doc: unknown; full_content: boolean }>(db, ids.ana, "select * from public.student_courses(array[$1]::uuid[])", [cid]);
    assert.equal(full.full_content, true);
    assert.match(JSON.stringify(full.doc), /How many chambers\?/);
    assert.ok(!/"answer"|"explain"|two atria/.test(JSON.stringify(full.doc)), "no answer key or explanation reaches a student");
    assert.equal((await as(db, ids.ana, "select * from public.student_courses()")).length, 1, "catalogue");
    assert.match((await refusal(as(db, ids.ana, "select public._course_for_student('{}'::jsonb, true)")))!, /permission denied/);
    assert.match((await refusal(as(db, ids.ana, "insert into public.enrollments (course_id, user_id) values ($1, $2)", [cid, ids.cat])))!, /permission denied/);
    assert.match((await refusal(as(db, ids.eve, "select public.delete_course($1)", [cid])))!, /unpublish/);
  });

  test("progress is checked and graded by the database", async () => {
    assert.match((await refusal(as(db, ids.cat, "select public.record_course_progress($1, 'les-aaaa', 'blk-0001', null, null)", [cid])))!, /enrol/);
    assert.match((await refusal(as(db, ids.ana, "select public.record_course_progress($1, 'les-aaaa', 'blk-9999', null, null)", [cid])))!, /no longer exists/);
    await as(db, ids.ana, "select public.record_course_progress($1, 'les-aaaa', 'blk-0001', null, null)", [cid]);
    await as(db, ids.ana, "select public.record_course_progress($1, 'les-aaaa', 'blk-0001', null, null)", [cid]);
    assert.equal((await as(db, ids.ana, "select * from public.course_progress where kind = 'block_done'")).length, 1, "finishing a block twice is recorded once");
    const feedback = async () => (await as<{ f: string | null }>(db, ids.ana, "select public.course_feedback($1, 'blk-0002', 'q-000001') as f", [cid]))[0].f;
    assert.equal(await feedback(), null, "no explanation before answering");
    const [wrong] = await as<{ ok: boolean }>(db, ids.ana, "select public.record_course_progress($1, 'les-aaaa', 'blk-0002', 'q-000001', 'Two') as ok", [cid]);
    const [right] = await as<{ ok: boolean }>(db, ids.ana, "select public.record_course_progress($1, 'les-aaaa', 'blk-0002', 'q-000001', 'Four') as ok", [cid]);
    assert.deepEqual([wrong.ok, right.ok], [false, true]);
    assert.equal(await feedback(), "The heart has two atria and two ventricles.", "explained once answered right");
    assert.equal((await as<{ f: string | null }>(db, ids.cat, "select public.course_feedback($1, 'blk-0002', 'q-000001') as f", [cid]))[0].f, null, "not to someone who is not enrolled");
    assert.match((await refusal(as(db, ids.ana, "select public.record_course_progress($1, 'les-aaaa', 'blk-0002', 'q-000001', 'Four')", [cid])))!, /no attempts left/);
    assert.match((await refusal(as(db, ids.ana, "insert into public.course_progress (course_id, user_id, lesson_id, block_id, kind, question_id, correct) values ($1, $2, 'les-aaaa', 'blk-0002', 'answer', 'q-000001', true)", [cid, ids.ana])))!, /permission denied/, "cannot write a right answer directly");
    assert.equal((await as(db, ids.ben, "select * from public.course_progress")).length, 0, "students see only their own progress");
  });

  test("assignments: editors create them, enrolled students read them", async () => {
    assert.match((await refusal(as(db, ids.ana, "insert into public.assignments (course_id, title, created_by) values ($1, 'Do it', $2)", [cid, ids.ana])))!, /row-level security/);
    await as(db, ids.eve, "insert into public.assignments (course_id, lesson_id, title, created_by) values ($1, 'les-aaaa', 'Chambers by Friday', $2)", [cid, ids.eve]);
    assert.equal((await as(db, ids.ana, "select * from public.assignments")).length, 1);
    assert.equal((await as(db, ids.cat, "select * from public.assignments")).length, 0, "not enrolled");
    assert.match((await refusal(as(db, ids.eve, "update public.assignments set title = 'x'")))!, /permission denied/);
  });

  test("results go to course editors only, without user ids", async () => {
    assert.match((await refusal(as(db, ids.ana, "select * from public.course_analytics($1)", [cid])))!, /cannot see/);
    assert.match((await refusal(as(db, ids.fay, "select * from public.course_analytics($1)", [cid])))!, /cannot see/, "other faculty");
    const rows = await as<Record<string, unknown>>(db, ids.eve, "select * from public.course_analytics($1)", [cid]);
    assert.equal(rows.filter((r) => r.kind === "enrolled").length, 2);
    assert.ok(!JSON.stringify(rows).includes(ids.ana) && !JSON.stringify(rows).includes(ids.ben), "no user ids");
    assert.deepEqual(rows.filter((r) => r.kind === "answer").map((r) => [r.correct, r.attempt]).sort(), [[false, 1], [true, 2]]);
  });

  test("a classroom session can be started from a published lesson", async () => {
    await profile(ids.eve, "Dr Eve");
    assert.match((await refusal(as(db, ids.ana, "select * from public.create_course_room($1, 'les-aaaa', 1)", [cid])))!, /cannot teach/);
    assert.match((await refusal(as(db, ids.eve, "select * from public.create_course_room($1, 'les-zzzz', 1)", [cid])))!, /pick a lesson/);
    const [r] = await as<{ id: string }>(db, ids.eve, "select * from public.create_course_room($1, 'les-aaaa', 1)", [cid]);
    const [room] = await as<{ course_id: string; lesson_id: string; title: string }>(db, ids.eve, "select course_id, lesson_id, title from public.rooms where id = $1", [r.id]);
    assert.deepEqual([room.course_id, room.lesson_id, room.title], [cid, "les-aaaa", "The heart · Chambers"]);
  });

  test("unpublishing hides the course from students but keeps their records", async () => {
    await as(db, ids.eve, "select public.publish_course($1, 0, false)", [cid]);
    assert.equal((await as(db, ids.ana, "select id from public.courses")).length, 0);
    assert.equal((await as(db, ids.ana, "select * from public.course_progress")).length, 3);
  });
});

describe("research library (Phase 11)", () => {
  test("each user reads and writes only their own library; anonymous visitors get nothing", async () => {
    await as(db, ids.ana, "insert into public.research_library (doc) values ($1)", [JSON.stringify({ papers: { "pmid-1": { title: "One" } } })]);
    const [mine] = await as<{ user_id: string; doc: { papers: object } }>(db, ids.ana, "select user_id, doc from public.research_library");
    assert.equal(mine.user_id, ids.ana);
    assert.deepEqual(Object.keys(mine.doc.papers), ["pmid-1"]);
    assert.equal((await as(db, ids.ben, "select * from public.research_library")).length, 0, "Ben cannot read Ana's library");
    assert.equal((await as(db, ids.eve, "select * from public.research_library")).length, 0, "nor can faculty");
    await as(db, ids.ben, "update public.research_library set doc = '{}'::jsonb");
    await as(db, ids.ben, "delete from public.research_library");
    assert.equal((await as(db, ids.ana, "select * from public.research_library")).length, 1, "Ben's update and delete touched nothing");
    assert.match((await refusal(as(db, ids.ben, "insert into public.research_library (user_id, doc) values ($1, '{}')", [ids.ana])))!, /row-level security|duplicate key/);
    assert.match((await refusal(as(db, null, "select * from public.research_library")))!, /permission denied/);
  });

  test("the library must be a JSON object of bounded size, and records when it changed", async () => {
    assert.match((await refusal(as(db, ids.ben, "insert into public.research_library (doc) values ('[1,2]')")))!, /check constraint/);
    assert.match((await refusal(as(db, ids.ben, "insert into public.research_library (doc) values ($1)", [JSON.stringify({ note: "x".repeat(600_000) })])))!, /check constraint/);
    const [before] = await as<{ updated_at: string }>(db, ids.ana, "select updated_at from public.research_library");
    await new Promise((r) => setTimeout(r, 15));
    await as(db, ids.ana, "update public.research_library set doc = '{\"papers\":{}}'::jsonb");
    const [after] = await as<{ updated_at: string }>(db, ids.ana, "select updated_at from public.research_library");
    assert.ok(new Date(after.updated_at) > new Date(before.updated_at));
  });
});
