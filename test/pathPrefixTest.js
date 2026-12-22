import test from "node:test";
import assert from "node:assert/strict";
import Eleventy, { HtmlBasePlugin } from "@11ty/eleventy";
import rssPlugin, { feedPlugin } from "../.eleventy.js";

function addFeed($config, type) {
	$config.addPlugin(feedPlugin, {
		type,
		outputPath: `/${type}.xml`,
		collection: {
			name: "posts",
		},
	});
}

// https://github.com/11ty/plugin-rss/issues/60
for(let [label, addPlugins] of Object.entries({
	"feedPlugin": ($config) => addFeed($config, "rss"),
	"rssPlugin and feedPlugin": ($config) => {
		$config.addPlugin(rssPlugin);
		addFeed($config, "rss");
	},
	"two feeds": ($config) => {
		addFeed($config, "rss");
		addFeed($config, "atom");
	},
	"HtmlBasePlugin before feedPlugin": ($config) => {
		$config.addPlugin(HtmlBasePlugin);
		addFeed($config, "rss");
	},
	"HtmlBasePlugin after feedPlugin": ($config) => {
		addFeed($config, "rss");
		$config.addPlugin(HtmlBasePlugin);
	},
})) {
	test(`Path prefix is added once: ${label}`, async () => {
		let elev = new Eleventy("./test", "./test/_site", {
			configPath: false, // the project `.eleventy.js` is the plugin itself, which hides duplicates
			pathPrefix: "/pre/",
			config: function ($config) {
				$config.addTemplate("post1.html", `<a href="/test/">Test</a>`, { tags: ["posts"] });
				addPlugins($config);
			},
		});

		let results = await elev.toJSON();
		let [ post ] = results.filter(entry => entry.outputPath.endsWith(".html"));
		let [ feed ] = results.filter(entry => entry.outputPath.endsWith("/rss.xml"));
		assert.equal(post.content, `<a href="/pre/test/">Test</a>`);
		assert.ok(feed.content.includes(`href="https://example.com/pre/rss.xml"`));
		assert.ok(feed.content.includes("https://example.com/pre/test/"));
	});
}
