import test from "node:test";
import assert from "node:assert/strict";
import Eleventy from "@11ty/eleventy";
import rssPlugin from "../.eleventy.js";

// https://github.com/11ty/plugin-rss/issues/57
test("Feed options on the default RSS plugin explain which export to use", async () => {
	let elev = new Eleventy("./test", "./test/_site", {
		config: function ($config) {
			$config.addPlugin(rssPlugin, {
				type: "atom",
				collection: { name: "posts" },
				outputPath: "/feed.xml",
			});
		},
	});
	elev.disableLogger();

	await assert.rejects(() => elev.toJSON(), (error) => {
		assert.match(error.originalError.message, /`collection` option requires the named `feedPlugin` export/);
		return true;
	});
});

test("The default RSS plugin still supports manual templates and its own options", async () => {
	let elev = new Eleventy("./test", "./test/_site", {
		config: function ($config) {
			$config.addPlugin(rssPlugin, {
				htmlBasePluginOptions: {},
				posthtmlRenderOptions: { closingSingleTag: "slash" },
			});
			$config.addTemplate("manual.njk", "{{ date | dateToRfc3339 }}", {
				date: new Date("2026-01-01T00:00:00Z"),
			});
		},
	});
	let results = await elev.toJSON();
	assert.equal(results.length, 1);
	assert.equal(results[0].content, "2026-01-01T00:00:00Z");
});
