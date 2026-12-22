import test from "node:test";
import assert from "node:assert/strict";
import { awards } from "./awards.ts";
import { streak, trainingDays } from "./days.ts";
import { seasonTable } from "./season.ts";

const result = (id: number, user: string, score: number, event_id = 1) =>
  ({ id, event_id, user_id: user, score, video_path: "v", witness_id: null, confirmed_at: null });

test("streak counts back from today, or from yesterday when today isn't logged", () => {
  const logged = new Set(["2027-01-03", "2027-01-04", "2027-01-05"]);
  assert.equal(streak(logged, "2027-01-05"), 3);
  assert.equal(streak(logged, "2027-01-06"), 3);
  assert.equal(streak(logged, "2027-01-08"), 0);
});
test("training days run from creation to the start, across a month end", () => {
  const days = trainingDays({ created_at: "2027-01-30T15:00:00", starts_at: "2027-02-02T18:00:00" });
  assert.deepEqual(days, ["2027-01-30", "2027-01-31", "2027-02-01", "2027-02-02"]);
});
test("season adds points across events and orders by points", () => {
  const events = [{ id: 1, score_type: "reps" as const }, { id: 2, score_type: "fastest" as const }];
  const table = seasonTable(events, [result(1, "a", 30), result(2, "b", 20), result(3, "a", 50, 2), result(4, "b", 40, 2)]);
  assert.deepEqual(table.map((r) => [r.user_id, r.points, r.wins]), [["a", 18, 1], ["b", 18, 1]]);
});
test("awards: funniest clip, called it, last place", () => {
  const ranked = [{ ...result(1, "a", 9), place: 1 }, { ...result(2, "b", 5), place: 2 }];
  const clips = [{ id: 7, user_id: "b", path: "p", caption: "", created_at: "" }];
  const list = awards({
    ranked, clips, logs: [],
    reactions: [{ clip_id: 7, user_id: "a", emoji: "laugh" }, { clip_id: 7, user_id: "c", emoji: "laugh" }],
    predictions: [{ user_id: "c", pick_id: "a" }, { user_id: "b", pick_id: "b" }],
  });
  assert.deepEqual(list.map((a) => [a.title, a.userIds]), [["Most clips", ["b"]], ["Funniest clip", ["b"]], ["Called it", ["c"]], ["Last place", ["b"]]]);
});
