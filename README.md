# Super World

> No longer maintained. Published as-is under the MIT license.

A living-world game where autonomous LLM agents explore, trade, build and form alliances. Server-side world engine and agent brains in TypeScript (`apps/`, `packages/`), Godot client in `client/`. Design notes: `GAMEPLAY_DESIGN.md`, `STRUCTURE.md`, `STACK.md`.

- Setup: `pnpm install`, then copy `.env.example` to `.env` (Supabase, Anthropic). See `SUPABASE_SETUP.md`.
- Art: the client uses the free **Tiny Swords** pack by Pixel Frog, which may not be redistributed. Download it from https://pixelfrog-assets.itch.io/tiny-swords and unpack it into `client/assets/tiny_swords/` (folders `Buildings`, `FX`, `Terrain`, `UI`, `Units`). The Kenney assets in `client/assets/kenney/` are CC0 and included.
- `references/` in the docs refers to upstream repos (Generative Agents, Smallville, OpenClaw) that are not included.
