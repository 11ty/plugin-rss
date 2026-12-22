import test from "node:test";
import assert from "node:assert/strict";
import htmlToAbsUrls from "../src/htmlToAbsoluteUrls.js";

test("Changes a link href", async () => {
  assert.equal(await htmlToAbsUrls(`<a href="#testanchor">Hello</a>`, "http://example.com/"), `<a href="http://example.com/#testanchor">Hello</a>`);
  assert.equal(await htmlToAbsUrls(`<a href="#testanchor">Hello</a>`, "http://example.com/web/"), `<a href="http://example.com/web/#testanchor">Hello</a>`);
  assert.equal(await htmlToAbsUrls(`<a href="/test.html">Hello</a>`, "http://example.com/"), `<a href="http://example.com/test.html">Hello</a>`);
  assert.equal(await htmlToAbsUrls(`<img src="/test.png">`, "http://example.com/"), `<img src="http://example.com/test.png">`);
  assert.equal(await htmlToAbsUrls(`<a href="http://someotherdomain/">Hello</a>`, "http://example.com/"), `<a href="http://someotherdomain/">Hello</a>`);
});

test("Bad link href", async () => {
  assert.equal(await htmlToAbsUrls(`<a href="http://#">Hello</a>`, "http://example.com/"), `<a href="http://#">Hello</a>`);
});

test("Line breaks, Issue #12", async () => {
  let processOptions = {
    closingSingleTag: "slash"
  };

  assert.equal(await htmlToAbsUrls(`<br/>`, "http://example.com/"), `<br>`);
  assert.equal(await htmlToAbsUrls(`<br/>`, "http://example.com/", processOptions), `<br />`);

  let processedHtml = await htmlToAbsUrls(`<img src="/test.png">`, "http://example.com/", processOptions);
  assert.equal(processedHtml, `<img src="http://example.com/test.png" />`);
});

