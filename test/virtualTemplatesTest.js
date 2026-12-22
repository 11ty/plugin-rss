import test from "node:test";
import assert from "node:assert/strict";
import { feedPlugin, rssPlugin, getFeedTemplate } from "../.eleventy.js";

// https://github.com/11ty/plugin-rss/issues/50
test("RSS virtual templates plugin", async () => {
	const { default: Eleventy } = await import("@11ty/eleventy");

	let elev = new Eleventy("./test", "./test/_site", {
		config: function ($config) {
			$config.addTemplate("virtual.md", `# Hello`, { tag: "posts" })

			$config.addPlugin(feedPlugin, {
				type: "atom", // or "rss", "json"
				outputPath: "/feed.xml",
				collection: {
					name: "posts", // iterate over `collections.posts`
					limit: 10,     // 0 means no limit
				},
			});
		},
	});

	let results = await elev.toJSON();

	assert.deepEqual(results.length, 2);
	let [ feed ] = results.filter(entry => entry.outputPath.endsWith(".xml"));
	assert.ok(feed.content.startsWith(`<?xml version="1.0" encoding="utf-8"?>`));
});

test("RSS virtual templates plugin with `all`", async () => {
	const { default: Eleventy } = await import("@11ty/eleventy");

	let elev = new Eleventy("./test", "./test/_site", {
		config: function ($config) {
			$config.addTemplate("virtual.md", `# Hello`, { tag: "posts" })

			$config.addPlugin(feedPlugin, {
				type: "atom", // or "rss", "json"
				outputPath: "/feed.xml",
				collection: {
					name: "all", // iterate over `collections.posts`
				},
			});
		},
	});

	let results = await elev.toJSON();

	assert.deepEqual(results.length, 2);
	let [ feed ] = results.filter(entry => entry.outputPath.endsWith(".xml"));
	assert.ok(feed.content.startsWith(`<?xml version="1.0" encoding="utf-8"?>`));
});

test("RSS virtual templates plugin with hyphenated collection name", async () => {
	const { default: Eleventy } = await import("@11ty/eleventy");

	let elev = new Eleventy("./test", "./test/_site", {
		config: function ($config) {
			$config.addTemplate("virtual.md", `# Hello`, { title: "Post Title", tags: ["posts-newest"] })

			$config.addPlugin(feedPlugin, {
				type: "rss", // or "atom", "json"
				outputPath: "/feed.xml",
				collection: {
					name: "posts-newest", // iterate over `collections.posts-newest`
					limit: 10,            // 0 means no limit
				},
			});
		},
	});

	let results = await elev.toJSON();

	assert.deepEqual(results.length, 2);
	let [ feed ] = results.filter(entry => entry.outputPath.endsWith(".xml"));
	assert.ok(feed.content.startsWith(`<?xml version="1.0" encoding="utf-8"?>`));
	assert.ok(feed.content.includes("<title>Post Title</title>"));
});

test("JSON virtual template uses `metadata.subtitle` for description", async () => {
	const { default: Eleventy } = await import("@11ty/eleventy");

	let elev = new Eleventy("./test", "./test/_site", {
		config: function ($config) {
			$config.addTemplate("virtual.md", `# Hello`, { tags: ["posts"] })

			$config.addPlugin(feedPlugin, {
				type: "json",
				outputPath: "/feed.json",
				collection: {
					name: "posts",
				},
				metadata: {
					subtitle: "My subtitle",
				},
			});
		},
	});

	let results = await elev.toJSON();
	let [ feed ] = results.filter(entry => entry.outputPath.endsWith(".json"));
	assert.equal(JSON.parse(feed.content).description, "My subtitle");
});

// https://github.com/11ty/plugin-rss/issues/63
async function getFeedTitles(collectionOptions, reorder) {
	const { default: Eleventy } = await import("@11ty/eleventy");

	let elev = new Eleventy("./test", "./test/_site", {
		config: function ($config) {
			for(let j = 1; j <= 5; j++) {
				$config.addTemplate(`post${j}.md`, `# Hello`, { title: `Post ${j}`, date: new Date(Date.UTC(2025, 0, j)), tags: ["blog"] });
			}
			$config.addCollection("posts", (collectionApi) => {
				let posts = collectionApi.getFilteredByTag("blog");
				return reorder ? reorder(posts) : posts;
			});

			$config.addPlugin(feedPlugin, {
				type: "rss",
				outputPath: "/feed.xml",
				collection: {
					name: "posts",
					limit: 2,
					...collectionOptions,
				},
			});
		},
	});

	let results = await elev.toJSON();
	let [ feed ] = results.filter(entry => entry.outputPath.endsWith(".xml"));
	return Array.from(feed.content.matchAll(/<title>(Post \d)<\/title>/g), match => match[1]);
}

test("Feed shows newest entries from an ascending collection (default)", async () => {
	assert.deepEqual(await getFeedTitles({}), ["Post 5", "Post 4"]);
});

test("Feed shows oldest entries from a descending collection with `sort: \"auto\"`", async () => {
	assert.deepEqual(await getFeedTitles({ sort: "auto" }, posts => posts.reverse()), ["Post 1", "Post 2"]);
});

test("Feed shows newest entries from a descending collection with `sort: \"descending\"`", async () => {
	assert.deepEqual(await getFeedTitles({ sort: "descending" }, posts => posts.reverse()), ["Post 5", "Post 4"]);
});

test("Feed shows newest entries from an unordered collection with `sort: \"descending\"`", async () => {
	let order = [3, 5, 1, 4, 2];
	assert.deepEqual(await getFeedTitles({ sort: "descending" }, posts => order.map(j => posts[j - 1])), ["Post 5", "Post 4"]);
});

test("Feed shows oldest entries from an unordered collection with `sort: \"ascending\"`", async () => {
	let order = [3, 5, 1, 4, 2];
	assert.deepEqual(await getFeedTitles({ sort: "ascending" }, posts => order.map(j => posts[j - 1])), ["Post 1", "Post 2"]);
});

test("Invalid `collection.sort` throws", async () => {
	await assert.rejects(() => getFeedTitles({ sort: "newest" }), (error) => {
		assert.match(error.originalError.message, /collection\.sort/);
		return true;
	});
});

// https://github.com/11ty/plugin-rss/issues/66
for(let type of ["rss", "atom", "json"]) {
	test(`${type} feed skips entries with \`permalink: false\``, async () => {
		const { default: Eleventy } = await import("@11ty/eleventy");

		let elev = new Eleventy("./test", "./test/_site", {
			config: function ($config) {
				$config.addTemplate("post1.md", `# Hello`, { title: "Post 1", tags: ["posts"] });
				$config.addTemplate("post2.md", `# Hello`, { title: "Post 2", tags: ["posts"], permalink: false });

				$config.addPlugin(feedPlugin, {
					type,
					outputPath: "/feed.txt",
					collection: {
						name: "posts",
						limit: 1,
					},
				});
			},
		});

		let results = await elev.toJSON();
		let [ feed ] = results.filter(entry => entry.outputPath && entry.outputPath.endsWith(".txt"));
		assert.ok(feed.content.includes("Post 1"));
		assert.equal(feed.content.includes("Post 2"), false);
	});
}

test("getFeedTemplate with addTemplate", async () => {
	const { default: Eleventy } = await import("@11ty/eleventy");

	let elev = new Eleventy("./test", "./test/_site", {
		config: function ($config) {
			$config.addTemplate("post1.md", `# Hello`, { title: "Post 1", tags: ["posts"] });
			$config.addTemplate("photo1.md", `# Hello`, { title: "Photo 1", tags: ["photos"] });

			$config.addPlugin(rssPlugin);

			let posts = getFeedTemplate({ outputPath: "/posts.xml", collection: { name: "posts" } });
			$config.addTemplate("feeds/posts.njk", posts.content, posts.data);

			let photos = getFeedTemplate({ outputPath: "/photos.xml", collection: { name: "photos" } });
			$config.addTemplate("feeds/photos.njk", photos.content, photos.data);
		},
	});

	let results = await elev.toJSON();
	let [ postsFeed ] = results.filter(entry => entry.outputPath.endsWith("/posts.xml"));
	let [ photosFeed ] = results.filter(entry => entry.outputPath.endsWith("/photos.xml"));
	assert.ok(postsFeed.content.includes("Post 1"));
	assert.equal(postsFeed.content.includes("Photo 1"), false);
	assert.ok(photosFeed.content.includes("Photo 1"));
	assert.equal(photosFeed.content.includes("Post 1"), false);
});

test("JSON virtual template prefers `metadata.description` when set", async () => {
	const { default: Eleventy } = await import("@11ty/eleventy");

	let elev = new Eleventy("./test", "./test/_site", {
		config: function ($config) {
			$config.addTemplate("virtual.md", `# Hello`, { tags: ["posts"] })

			$config.addPlugin(feedPlugin, {
				type: "json",
				outputPath: "/feed.json",
				collection: {
					name: "posts",
				},
				metadata: {
					description: "My description",
				},
			});
		},
	});

	let results = await elev.toJSON();
	let [ feed ] = results.filter(entry => entry.outputPath.endsWith(".json"));
	assert.equal(JSON.parse(feed.content).description, "My description");
});

// https://github.com/11ty/plugin-rss/issues/106
for(let [type, options, expected] of [
	["rss", { stylesheet: "/feed.xsl" }, 1],
	["atom", { stylesheet: "/feed.xsl" }, 1],
	["json", { stylesheet: "/feed.xsl" }, 0],
	["atom", { script: "/feed.js" }, 0],
]) {
	test(`${type} feed with \`${Object.keys(options)}\` logs ${expected} XSLT warnings`, (t) => {
		let warn = t.mock.method(console, "warn", () => {});
		getFeedTemplate({ type, collection: { name: "posts" }, ...options });

		assert.equal(warn.mock.callCount(), expected);
		if(expected) {
			assert.match(warn.mock.calls[0].arguments[0], /XSLT/);
		}
	});
}

// https://github.com/11ty/plugin-rss/pull/93
test("RSS feed uses the `timeZone` plugin option, `dateToRfc822` argument overrides it", async () => {
	const { default: Eleventy } = await import("@11ty/eleventy");

	let date = new Date("2025-05-24T01:00:00Z");
	let elev = new Eleventy("./test", "./test/_site", {
		config: function ($config) {
			$config.addTemplate("post1.md", `# Hello`, { title: "Post 1", tags: ["posts"], date });
			$config.addTemplate("override.njk", `{{ page.date | dateToRfc822("Asia/Kolkata") }}`, { permalink: "/override.txt", date });

			$config.addPlugin(feedPlugin, {
				type: "rss",
				outputPath: "/feed.xml",
				collection: {
					name: "posts",
				},
				rssPluginOptions: {
					timeZone: "Asia/Tokyo",
				},
			});
		},
	});

	let results = await elev.toJSON();
	let [ feed ] = results.filter(entry => entry.outputPath.endsWith(".xml"));
	let [ override ] = results.filter(entry => entry.outputPath.endsWith(".txt"));
	assert.ok(feed.content.includes("<pubDate>Sat, 24 May 2025 10:00:00 +0900</pubDate>"));
	assert.equal(override.content, "Sat, 24 May 2025 06:30:00 +0530");
});

// https://github.com/11ty/buildawesome/issues/3668
for(let [label, rssPluginOptions, expected] of [
	["defaults to the project time zone", {}, "Sat, 24 May 2025 10:00:00 +0900"],
	["prefers the `timeZone` plugin option over the project time zone", { timeZone: "Asia/Kolkata" }, "Sat, 24 May 2025 06:30:00 +0530"],
]) {
	test(`RSS feed ${label}`, async () => {
		const { default: Eleventy } = await import("@11ty/eleventy");

		let elev = new Eleventy("./test", "./test/_site", {
			config: function ($config) {
				$config.addTemplate("post1.md", `# Hello`, { title: "Post 1", tags: ["posts"], date: new Date("2025-05-24T01:00:00Z") });

				$config.addPlugin(feedPlugin, {
					type: "rss",
					outputPath: "/feed.xml",
					collection: {
						name: "posts",
					},
					rssPluginOptions,
				});

				// Stand-in for `setDateTimeZone("Asia/Tokyo")`, which requires v4
				$config.dateTimeZone = { zone: "Asia/Tokyo" };
			},
		});

		let results = await elev.toJSON();
		let [ feed ] = results.filter(entry => entry.outputPath.endsWith(".xml"));
		assert.ok(feed.content.includes(`<pubDate>${expected}</pubDate>`));
	});
}

// https://github.com/11ty/plugin-rss/issues/62
for(let [exclude, expected] of [
	[undefined, { all: false, feeds: false, other: false }],
	[true, { all: false, feeds: false, other: false }],
	[false, { all: true, feeds: true, other: true }],
	[["other"], { all: true, feeds: true, other: false }],
]) {
	test(`Feed in collections with \`eleventyExcludeFromCollections: ${JSON.stringify(exclude)}\``, async () => {
		const { default: Eleventy } = await import("@11ty/eleventy");

		let found = {};
		let elev = new Eleventy("./test", "./test/_site", {
			config: function ($config) {
				$config.addTemplate("post1.md", `# Hello`, { title: "Post 1", tags: ["posts"] });
				$config.addTemplate("list.njk", `{% for name in ["all", "feeds", "other", "posts"] %}{{ collections[name] | recordFeed(name) }}{% endfor %}`, { eleventyExcludeFromCollections: true });
				$config.addFilter("recordFeed", (entries, name) => {
					found[name] = (entries || []).some(entry => entry.url === "/feed.xml");
				});

				$config.addPlugin(feedPlugin, {
					type: "rss",
					outputPath: "/feed.xml",
					collection: {
						name: "posts",
					},
					templateData: {
						// The source collection is always excluded
						tags: ["feeds", "other", "posts"],
						...(exclude === undefined ? {} : { eleventyExcludeFromCollections: exclude }),
					},
				});
			},
		});

		let results = await elev.toJSON();
		let [ feed ] = results.filter(entry => entry.outputPath.endsWith(".xml"));
		assert.ok(feed.content.includes("<title>Post 1</title>"));
		assert.deepEqual(found, { ...expected, posts: false });
	});
}
