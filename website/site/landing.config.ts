import { defineLandingPage } from "subzerodev-platform-ui-landing-page";

const repository = "https://github.com/The-Running-Dev/SubZeroDev.MemoryKit";

// One service, four ways in: drawn here so the front page has a picture.
const ways = ["SDK", "Command line", "HTTP", "MCP"];
const picture = `
<svg class="picture" viewBox="0 0 480 470" role="img" aria-label="SDK, command line, HTTP and MCP all reach one memory service, which keeps current state in storage and revisions in history">
  ${ways
    .map((way, i) => {
      const x = 2 + i * 122;
      const art = [
        '<path d="M14 6L4 20L14 34M32 6L42 20L32 34"/>',
        '<path d="M3 5H43V35H3ZM11 14L18 20L11 26M23 27H33"/>',
        '<circle cx="23" cy="20" r="17"/><path d="M6 20H40M23 3C12 12 12 28 23 37C34 28 34 12 23 3"/>',
        '<path d="M15 4V13M31 4V13M9 13H37V21C37 29 31 33 23 33C15 33 9 29 9 21ZM23 33V39"/>',
      ][i];
      return `<rect class="tile" x="${x}" y="2" width="110" height="104" rx="10"/><g class="ink" transform="translate(${x + 32} 18)">${art}</g><text class="small" x="${x + 55}" y="88">${way}</text><path class="ink" d="M${x + 55} 108C${x + 55} 144 240 136 240 172"/>`;
    })
    .join("")}
  <rect class="core" x="80" y="174" width="320" height="92" rx="12"/>
  <text class="name" x="240" y="214">Memory service</text>
  <text class="small" x="240" y="244">authorization, namespaces, lifecycle</text>
  <path class="ink" d="M180 268C180 300 118 292 118 328M300 268C300 300 362 292 362 328"/>
  <g class="ink">
    <ellipse cx="118" cy="344" rx="50" ry="14"/>
    <path d="M68 344V398C68 406 90 412 118 412S168 406 168 398V344M68 371C68 379 90 385 118 385S168 379 168 371"/>
    <path d="M362 342V408M362 362C362 372 398 368 398 384"/>
    <circle cx="362" cy="336" r="8"/><circle cx="362" cy="374" r="8"/><circle cx="362" cy="408" r="8"/><circle cx="398" cy="390" r="8"/>
  </g>
  <text class="name" x="118" y="440">Storage</text>
  <text class="small" x="118" y="463">SQLite, Markdown or a plugin</text>
  <text class="name" x="362" y="440">History</text>
  <text class="small" x="362" y="463">Git, in memory or none</text>
</svg>`;

const body = `
<header class="bar">
  <span class="mark">MemoryKit</span>
  <nav>
    <a href="/docs/getting-started/">Docs</a>
    <a href="${repository}">GitHub</a>
  </nav>
</header>
<main>
  <section class="hero">
    <div>
    <p class="eyebrow">Release candidate 0.2.0-rc.1 &middot; MIT &middot; not yet on npm</p>
    <h1>Memory your agents and applications can inspect</h1>
    <p class="lead">One store holds memories with identity, namespaces, a lifecycle and provenance. Use it embedded in a process, from the command line, over HTTP or over MCP. No database server and no AI service are needed.</p>
    <p class="actions">
      <a class="button" href="/docs/getting-started/">Get started</a>
      <a href="${repository}">Read the source</a>
    </p>
    </div>
${picture}
  </section>

  <section>
    <h2>Store it, then find it</h2>
<pre><code><b>$</b> memorykit init ./store
Initialized store at /home/you/store
<b>$</b> memorykit create --store ./store --namespace team/notes --kind note \\
    --content "Deploys run on Fridays"
01MB0E8N19HTZNJQKT4MJPEQSC revision 1 active (history: persisted)
<b>$</b> memorykit search --store ./store --namespace "team/*" --text deploys
01MB0E8N19HTZNJQKT4MJPEQSC  team/notes  note  active  Deploys run on Fridays</code></pre>
  </section>

  <section>
    <div class="columns">
      <div>
        <h3>Writes that do not collide</h3>
        <p>Every write names the revision it expects, so concurrent writers never overwrite each other silently. A retried write returns the first outcome.</p>
      </div>
      <div>
        <h3>A record of what changed</h3>
        <p>A separate Git history keeps revisions. Export a store and import it into another backend with IDs, provenance and history intact.</p>
      </div>
      <div>
        <h3>Shared across coding agents</h3>
        <p>Claude Code and Codex hooks can use one store. Projects keep separate namespaces, and shared knowledge is read only from the namespaces you select.</p>
      </div>
      <div>
        <h3>You decide what is accepted</h3>
        <p>Captured observations stay candidates until you accept, reject or correct them. Capture is off unless you opt in.</p>
      </div>
    </div>
  </section>

  <section>
    <h2>Where it stands</h2>
    <ul class="status">
      <li>Retrieval is lexical by default. Semantic expansion is experimental and needs a provider you configure.</li>
      <li>The earlier retrieval quality gates remain failed, as recorded in the <a href="${repository}/blob/main/design/90-decisions.md">design decisions</a>.</li>
      <li>The package is not published. Build a tarball from the repository to install it.</li>
      <li>Requires Node.js 22.18 or later.</li>
    </ul>
  </section>
</main>
<footer>MemoryKit by <a href="https://subzerodev.com/">SubZeroDev</a></footer>
`;

export default defineLandingPage({
  styles: ["site/page.css"],
  routes: [
    {
      path: "/",
      body,
      metadata: {
        title: "MemoryKit: durable, inspectable memory",
        description: "Memory for applications and AI agents: embedded, command line, HTTP and MCP.",
        canonicalUrl: "https://memorykit.subzerodev.com/",
      },
    },
  ],
});
