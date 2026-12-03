# Determinism lessons (Riot)

- id: `code-determinism-riot`
- tags: code, web, kernel, debug
- source: browse_page
- url: https://www.riotgames.com/en/news/determinism-league-legends-implementation
- stored: 2026-09-18T04:32:23Z

# Determinism lessons (Riot LoL implementation, 2017)

- id: `code-determinism-riot`
- tags: code, web, kernel, debug
- source: browse_page
- url: https://www.riotgames.com/en/news/determinism-league-legends-implementation

Use the *shape*. Do not copy LoL code.

- Record every uncontrolled input (or eliminate it). Replay from that tape.
- One clock. No `Date.now` in sim.
- One seeded PRNG. We have mulberry32. No `Math.random`.
- Quantize to a step (our step = one `apply`). No sub-step hidden state.
- Init everything. No garbage.
- Hash gameplay-essential state after each apply. Compare across runs.
- Illegal apply must not mutate (same reference).

Our contract: `Kernel.create / legal / apply / replay / hash`.
