import test from "node:test";
import assert from "node:assert/strict";
import getNewestCollectionItemDate from "../src/getNewestCollectionItemDate.js";

test("getNewestCollectionItemDate", () => {
  let first = new Date(2018, 1, 1);
  let second = new Date(2019, 1, 1);

  assert.deepEqual(getNewestCollectionItemDate([{
    date: first
  },{
    date: second
  }]), second);
});

test("getNewestCollectionItemDate (empty)", () => {
  let now = new Date();

  assert.deepEqual(getNewestCollectionItemDate(null, now), now);
  assert.deepEqual(getNewestCollectionItemDate([], now), now);
});
