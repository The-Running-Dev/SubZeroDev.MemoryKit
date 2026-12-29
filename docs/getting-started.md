# Getting started

MemoryKit needs Node.js 22.18 or later (24 recommended). Git on the `PATH` is optional and
provides revision history.

The package is not published to npm yet. Build a tarball from a checkout:

```bash
git clone https://github.com/The-Running-Dev/SubZeroDev.MemoryKit.git
cd SubZeroDev.MemoryKit
npm ci
npm pack
```

Then install it into your own project, using the path to the tarball:

```bash
npm install /path/to/SubZeroDev.MemoryKit/subzerodev-memorykit-0.2.0-rc.1.tgz
```

## Command line

Create a store, add a memory and find it again:

```bash
npx --no-install memorykit init ./store
npx --no-install memorykit create --store ./store --namespace team/notes --kind note --content "Deploys run on Fridays"
npx --no-install memorykit search --store ./store --namespace "team/*" --text deploys
```

`retrieve` takes the same filters and returns compact items with a bounded excerpt, for a
caller with a context budget. `get` fetches a record whole. `memorykit --help` lists every
command.

## Embedded

```ts
import { initStore, openStore } from 'subzerodev-memorykit';

await initStore({ path: './store' });
const memory = await openStore({ path: './store' });
const { memory: note } = await memory.create({
  namespace: 'team/notes',
  kind: 'note',
  content: 'Deploys run on Fridays',
});
const found = await memory.search({ namespaces: ['team/*'], text: 'deploys' });
await memory.update({ id: note.id, expectedRevision: 1, content: 'Deploys run on Thursdays' });
await memory.close();
```

Every write takes the revision it expects, so concurrent writers never overwrite each other
silently.

## Service

`memorykit serve --store ./store` listens on loopback with local tokens from
`memorykit token create`. `memorykit mcp --store ./store` exposes the memory tools to MCP
clients over stdio.

## Coding agents

To share one store between Claude Code and Codex, see [portable memory](portable-memory.md).
