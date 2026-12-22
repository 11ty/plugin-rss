import pkg from "../package.json" with {type: "json"};

import dateRfc3339 from "./dateRfc3339.js";
import dateRfc822 from "./dateRfc822.js";
import getNewestCollectionItemDate from "./getNewestCollectionItemDate.js";

import absoluteUrl from "./absoluteUrl.js";
import convertHtmlToAbsoluteUrls from "./htmlToAbsoluteUrls.js";

export default function eleventyRssPlugin($config, options = {}) {
  // `feedPlugin` always requires `collection`, so this finds the wrong export, see #57
  if(options.collection) {
    throw new Error("The `collection` option requires the named `feedPlugin` export from @11ty/eleventy-plugin-rss. The default `rssPlugin` export only provides filters for manual feed templates.");
  }

  $config.versionCheck(pkg["11ty"].compatibility);

  // Eleventy v3 doesn’t de-duplicate nested plugins, so check for a filter from the plugin, see #60
  if(!$config.getFilter("transformWithHtmlBase")) {
    const pluginHtmlBase = $config.resolvePlugin("@11ty/eleventy/html-base-plugin");
    $config.addPlugin(pluginHtmlBase, options.htmlBasePluginOptions || {});
  }

  // Skip entries without a URL (e.g. `permalink: false`), see #66
  $config.addFilter("eleventyFeedHasUrl", function(array) {
    return array.filter(entry => entry.url);
  });

  // Sort a copy of a collection by date.
  $config.addFilter("eleventyFeedSortByDate", function(array, direction) {
    return [...array].sort((a, b) => direction === "ascending" ? a.date - b.date : b.date - a.date);
  });

  // Get the first `n` elements of a collection.
  $config.addFilter("eleventyFeedHead", function(array, n) {
    if(!n || n === 0) {
      return array;
    }
    if(n < 0) {
      return array.slice(n);
    }
    return array.slice(0, n);
  });

  // Dates
  $config.addNunjucksFilter("getNewestCollectionItemDate", getNewestCollectionItemDate);
  $config.addNunjucksFilter("dateToRfc3339", dateRfc3339);
  // `dateTimeZone` is set by `setDateTimeZone` in v4, read at render time so config order doesn’t matter
  $config.addNunjucksFilter("dateToRfc822", (date, timeZone = options.timeZone ?? $config.dateTimeZone?.zone) => dateRfc822(date, timeZone));

  // Deprecated in favor of the more efficient HTML <base> plugin bundled with Eleventy
  $config.addNunjucksFilter("absoluteUrl", absoluteUrl);

  // Deprecated in favor of the more efficient HTML <base> plugin bundled with Eleventy
  $config.addNunjucksAsyncFilter("htmlToAbsoluteUrls", (htmlContent, base, callback) => {
    if(!htmlContent) {
      callback(null, "");
      return;
    }

    let posthtmlOptions = Object.assign({
      // default PostHTML render options
      closingSingleTag: "slash"
    }, options.posthtmlRenderOptions);

    convertHtmlToAbsoluteUrls(htmlContent, base, posthtmlOptions).then(html => {
      callback(null, html);
    });
  });

  // These are removed, their names are incorrect! Issue #8, #21
  $config.addNunjucksFilter("rssLastUpdatedDate", () => {
    throw new Error("The `rssLastUpdatedDate` filter was removed. Use `getNewestCollectionItemDate | dateToRfc3339` (for Atom) or `getNewestCollectionItemDate | dateToRfc822` (for RSS) instead.")
  });
  $config.addNunjucksFilter("rssDate", () => {
    throw new Error("The `rssDate` filter was removed. Use `dateToRfc3339` (for Atom) or `dateToRfc822` (for RSS) instead.");
  });
};

Object.defineProperty(eleventyRssPlugin, "eleventyPackage", {
	value: pkg.name
});

Object.defineProperty(eleventyRssPlugin, "eleventyPluginOptions", {
	value: {
    unique: true
  }
});
