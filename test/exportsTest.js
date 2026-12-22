import test from "node:test";
import assert from "node:assert/strict";
import pluginRss, * as named from "../.eleventy.js";

// https://github.com/11ty/plugin-rss/issues/91
test("Named exports are also available on the default export", () => {
	for(let name of Object.keys(named)) {
		if(name === "default" || name === "rssPlugin") {
			continue;
		}
		assert.equal(typeof pluginRss[name], "function", name);
		assert.equal(pluginRss[name], named[name], name);
	}
});
