import test from "node:test";
import assert from "node:assert/strict";
import dateRfc3339 from "../src/dateRfc3339.js";

test("Test to ISO without millseconds", () => {
  let d = new Date('05 October 2011 14:48 UTC');
  assert.equal(dateRfc3339(d), "2011-10-05T14:48:00Z");
});
