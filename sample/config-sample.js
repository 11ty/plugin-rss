module.exports = async function($config) {
  const { default: rssPlugin } = await import("../.eleventy.js");

  // $config.ignores.add("json.njk");
  // $config.ignores.add("atom.njk");
  // $config.ignores.add("rss.njk");

  $config.addPlugin(rssPlugin, {
    posthtmlRenderOptions: {}
  });
};
