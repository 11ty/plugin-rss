import test from "ava";
import { feedPlugin, rssPlugin, getFeedTemplate } from "../.eleventy.js";

// https://github.com/11ty/plugin-rss/issues/50
test("RSS virtual templates plugin", async (t) => {
	const { default: Eleventy } = await import("@11ty/eleventy");

	let elev = new Eleventy("./test", "./test/_site", {
		config: function (eleventyConfig) {
			eleventyConfig.addTemplate("virtual.md", `# Hello`, { tag: "posts" })

			eleventyConfig.addPlugin(feedPlugin, {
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

	t.deepEqual(results.length, 2);
	let [ feed ] = results.filter(entry => entry.outputPath.endsWith(".xml"));
	t.truthy(feed.content.startsWith(`<?xml version="1.0" encoding="utf-8"?>`));
});

test("RSS virtual templates plugin with `all`", async (t) => {
	const { default: Eleventy } = await import("@11ty/eleventy");

	let elev = new Eleventy("./test", "./test/_site", {
		config: function (eleventyConfig) {
			eleventyConfig.addTemplate("virtual.md", `# Hello`, { tag: "posts" })

			eleventyConfig.addPlugin(feedPlugin, {
				type: "atom", // or "rss", "json"
				outputPath: "/feed.xml",
				collection: {
					name: "all", // iterate over `collections.posts`
				},
			});
		},
	});

	let results = await elev.toJSON();

	t.deepEqual(results.length, 2);
	let [ feed ] = results.filter(entry => entry.outputPath.endsWith(".xml"));
	t.truthy(feed.content.startsWith(`<?xml version="1.0" encoding="utf-8"?>`));
});

test("RSS virtual templates plugin with hyphenated collection name", async (t) => {
	const { default: Eleventy } = await import("@11ty/eleventy");

	let elev = new Eleventy("./test", "./test/_site", {
		config: function (eleventyConfig) {
			eleventyConfig.addTemplate("virtual.md", `# Hello`, { title: "Post Title", tags: ["posts-newest"] })

			eleventyConfig.addPlugin(feedPlugin, {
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

	t.deepEqual(results.length, 2);
	let [ feed ] = results.filter(entry => entry.outputPath.endsWith(".xml"));
	t.truthy(feed.content.startsWith(`<?xml version="1.0" encoding="utf-8"?>`));
	t.true(feed.content.includes("<title>Post Title</title>"));
});

test("JSON virtual template uses `metadata.subtitle` for description", async (t) => {
	const { default: Eleventy } = await import("@11ty/eleventy");

	let elev = new Eleventy("./test", "./test/_site", {
		config: function (eleventyConfig) {
			eleventyConfig.addTemplate("virtual.md", `# Hello`, { tags: ["posts"] })

			eleventyConfig.addPlugin(feedPlugin, {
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
	t.is(JSON.parse(feed.content).description, "My subtitle");
});

// https://github.com/11ty/plugin-rss/issues/63
async function getFeedTitles(collectionOptions, reorder) {
	const { default: Eleventy } = await import("@11ty/eleventy");

	let elev = new Eleventy("./test", "./test/_site", {
		config: function (eleventyConfig) {
			for(let j = 1; j <= 5; j++) {
				eleventyConfig.addTemplate(`post${j}.md`, `# Hello`, { title: `Post ${j}`, date: new Date(Date.UTC(2025, 0, j)), tags: ["blog"] });
			}
			eleventyConfig.addCollection("posts", (collectionApi) => {
				let posts = collectionApi.getFilteredByTag("blog");
				return reorder ? reorder(posts) : posts;
			});

			eleventyConfig.addPlugin(feedPlugin, {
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

test("Feed shows newest entries from an ascending collection (default)", async (t) => {
	t.deepEqual(await getFeedTitles({}), ["Post 5", "Post 4"]);
});

test("Feed shows oldest entries from a descending collection with `sort: \"auto\"`", async (t) => {
	t.deepEqual(await getFeedTitles({ sort: "auto" }, posts => posts.reverse()), ["Post 1", "Post 2"]);
});

test("Feed shows newest entries from a descending collection with `sort: \"descending\"`", async (t) => {
	t.deepEqual(await getFeedTitles({ sort: "descending" }, posts => posts.reverse()), ["Post 5", "Post 4"]);
});

test("Feed shows newest entries from an unordered collection with `sort: \"descending\"`", async (t) => {
	let order = [3, 5, 1, 4, 2];
	t.deepEqual(await getFeedTitles({ sort: "descending" }, posts => order.map(j => posts[j - 1])), ["Post 5", "Post 4"]);
});

test("Feed shows oldest entries from an unordered collection with `sort: \"ascending\"`", async (t) => {
	let order = [3, 5, 1, 4, 2];
	t.deepEqual(await getFeedTitles({ sort: "ascending" }, posts => order.map(j => posts[j - 1])), ["Post 1", "Post 2"]);
});

test("Invalid `collection.sort` throws", async (t) => {
	let error = await t.throwsAsync(() => getFeedTitles({ sort: "newest" }));
	t.regex(error.originalError.message, /collection\.sort/);
});

// https://github.com/11ty/plugin-rss/issues/66
for(let type of ["rss", "atom", "json"]) {
	test(`${type} feed skips entries with \`permalink: false\``, async (t) => {
		const { default: Eleventy } = await import("@11ty/eleventy");

		let elev = new Eleventy("./test", "./test/_site", {
			config: function (eleventyConfig) {
				eleventyConfig.addTemplate("post1.md", `# Hello`, { title: "Post 1", tags: ["posts"] });
				eleventyConfig.addTemplate("post2.md", `# Hello`, { title: "Post 2", tags: ["posts"], permalink: false });

				eleventyConfig.addPlugin(feedPlugin, {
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
		t.true(feed.content.includes("Post 1"));
		t.false(feed.content.includes("Post 2"));
	});
}

test("getFeedTemplate with addTemplate", async (t) => {
	const { default: Eleventy } = await import("@11ty/eleventy");

	let elev = new Eleventy("./test", "./test/_site", {
		config: function (eleventyConfig) {
			eleventyConfig.addTemplate("post1.md", `# Hello`, { title: "Post 1", tags: ["posts"] });
			eleventyConfig.addTemplate("photo1.md", `# Hello`, { title: "Photo 1", tags: ["photos"] });

			eleventyConfig.addPlugin(rssPlugin);

			let posts = getFeedTemplate({ outputPath: "/posts.xml", collection: { name: "posts" } });
			eleventyConfig.addTemplate("feeds/posts.njk", posts.content, posts.data);

			let photos = getFeedTemplate({ outputPath: "/photos.xml", collection: { name: "photos" } });
			eleventyConfig.addTemplate("feeds/photos.njk", photos.content, photos.data);
		},
	});

	let results = await elev.toJSON();
	let [ postsFeed ] = results.filter(entry => entry.outputPath.endsWith("/posts.xml"));
	let [ photosFeed ] = results.filter(entry => entry.outputPath.endsWith("/photos.xml"));
	t.true(postsFeed.content.includes("Post 1"));
	t.false(postsFeed.content.includes("Photo 1"));
	t.true(photosFeed.content.includes("Photo 1"));
	t.false(photosFeed.content.includes("Post 1"));
});

test.serial("XML virtual templates warn about stylesheets without an XSLT polyfill", (t) => {
	const stylesheet = "/feed.xsl";
	const collection = { name: "all" };
	const warnings = [];
	const warn = console.warn;
	console.warn = (message) => warnings.push(message);

	try {
		for (const type of ["atom", "rss"]) {
			const { content } = getFeedTemplate({ type, collection, stylesheet });
			t.true(content.includes(`<?xml-stylesheet href="${stylesheet}" type="text/xsl"?>`));
		}

		const { content } = getFeedTemplate({ collection, stylesheet, script: "/xslt-polyfill.js" });
		t.true(content.includes('src="/xslt-polyfill.js"'));
		getFeedTemplate({ collection });
		getFeedTemplate({ type: "json", collection, stylesheet });
	} finally {
		console.warn = warn;
	}

	t.is(warnings.length, 2);
	for (const message of warnings) {
		t.regex(message, /XSLT.*`script`/);
	}
});

test("JSON virtual template prefers `metadata.description` when set", async (t) => {
	const { default: Eleventy } = await import("@11ty/eleventy");

	let elev = new Eleventy("./test", "./test/_site", {
		config: function (eleventyConfig) {
			eleventyConfig.addTemplate("virtual.md", `# Hello`, { tags: ["posts"] })

			eleventyConfig.addPlugin(feedPlugin, {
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
	t.is(JSON.parse(feed.content).description, "My description");
});
