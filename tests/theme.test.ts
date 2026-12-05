import test from "node:test";
import assert from "node:assert/strict";
import { HONEY_COLORS, themeColor } from "../lib/theme.ts";

test("existing category and goal colours render in the Honeycomb palette", () => {
  for (const color of ["#a09beb", "#75a0cb", "#e7ac72", "#7bbba9", "#d497ba", "#83bacb", "#a9bb7b", "#8db89e", "#aaa2d9", "#d7ac72"]) {
    assert.ok(HONEY_COLORS.includes(themeColor(color)));
  }
  assert.equal(themeColor("#8DB89E"), "#FFC107");
});

test("custom colours remain available without rewriting saved records", () => {
  const goal = { color: "#123456" };
  assert.equal(themeColor(goal.color), goal.color);
  assert.equal(themeColor("#895129"), "#895129");
  assert.equal(themeColor(), "#FFC107");
});
