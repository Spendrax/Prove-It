import test from "node:test";
import assert from "node:assert/strict";
import { formatScore, rank } from "./scoring.ts";

const result = (id: number, score: number, proof = {}) => ({
  id, score, user_id: `u${id}`, video_path: "v", witness_id: null, confirmed_at: null, ...proof,
});
const places = (list: ReturnType<typeof rank>) => list.map((r) => [r.id, r.place]);

test("highest wins for reps, and ties share a place", () => {
  assert.deepEqual(places(rank([result(1, 10), result(2, 30), result(3, 10), result(4, 5)], "reps")), [[2, 1], [1, 2], [3, 2], [4, 4]]);
});
test("lowest wins for fastest", () => {
  assert.deepEqual(places(rank([result(1, 70), result(2, 60.5)], "fastest")), [[2, 1], [1, 2]]);
});
test("a witness-only result counts only once confirmed", () => {
  const waiting = result(1, 99, { video_path: null, witness_id: "w" });
  assert.equal(rank([waiting], "reps").length, 0);
  assert.equal(rank([{ ...waiting, confirmed_at: "2027-01-01" }], "reps").length, 1);
});
test("times read as minutes and seconds", () => {
  assert.equal(formatScore(83.4, "longest"), "1 min 23.4 s");
  assert.equal(formatScore(59.98, "fastest"), "1 min 0 s");
});
