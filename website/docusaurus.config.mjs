const repository = "https://github.com/The-Running-Dev/SubZeroDev.MemoryKit";

// The docs folder also holds pages that are not part of the site. Links to those, and to
// design/, point at GitHub instead.
const offSite = /\]\((\.\.\/design\/|decisions\/|validation\/)/g;
const onGitHub = (_match, path) =>
  `](${repository}/blob/main/${path.startsWith("../") ? path.slice(3) : `docs/${path}`}`;

export default {
  title: "MemoryKit",
  tagline: "Durable, inspectable memory for applications and AI agents",
  url: "https://memorykit.subzerodev.com",
  baseUrl: "/",
  trailingSlash: true,
  onBrokenLinks: "throw",
  favicon: "mark.svg",
  markdown: {
    format: "detect",
    preprocessor: ({ fileContent }) => fileContent.replace(offSite, onGitHub),
    hooks: { onBrokenMarkdownLinks: "throw" },
  },
  presets: [
    [
      "classic",
      {
        docs: {
          path: "../docs",
          routeBasePath: "docs",
          include: ["getting-started.md", "portable-memory.md", "storage-plugins.md", "architecture.md"],
          sidebarPath: "./sidebars.mjs",
          breadcrumbs: false,
        },
        blog: false,
        pages: false,
        theme: { customCss: "./docs.css" },
      },
    ],
  ],
  themeConfig: {
    colorMode: { defaultMode: "dark", respectPrefersColorScheme: true },
    navbar: {
      title: "MemoryKit",
      // The home page is the landing page, merged in after this build.
      logo: { alt: "", src: "mark.svg", href: "pathname:///", target: "_self" },
      items: [
        { type: "docSidebar", sidebarId: "docs", label: "Docs", position: "left" },
        { href: repository, label: "GitHub", position: "right" },
      ],
    },
  },
};
