import { defineLandingPage } from "subzerodev-platform-ui-landing-page";

const repository = "https://github.com/The-Running-Dev/SubZeroDev.MemoryKit";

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
    <p class="eyebrow">Release candidate 0.2.0-rc.1 &middot; MIT &middot; not yet on npm</p>
    <h1>Memory your agents and applications can inspect</h1>
    <p class="lead">One store holds memories with identity, namespaces, a lifecycle and provenance. Use it embedded in a process, from the command line, over HTTP or over MCP. No database server and no AI service are needed.</p>
    <p class="actions">
      <a class="button" href="/docs/getting-started/">Get started</a>
      <a href="${repository}">Read the source</a>
    </p>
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
    <h2>One service, four ways in</h2>
    <div class="flow" role="img" aria-label="SDK, command line, HTTP and MCP all reach one memory service, which keeps current state in storage and revisions in history">
      <ul><li>SDK</li><li>Command line</li><li>HTTP</li><li>MCP</li></ul>
      <span aria-hidden="true">&darr;</span>
      <p class="core">Memory service<small>authorization, namespaces, lifecycle</small></p>
      <span aria-hidden="true">&darr;</span>
      <ul><li>Storage<small>SQLite, Markdown or a plugin</small></li><li>History<small>Git, in memory or none</small></li></ul>
    </div>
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
