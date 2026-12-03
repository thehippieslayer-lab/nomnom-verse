# Deterministic kernel patterns

- id: `web-kernel-patterns`
- tags: code, web, kernel
- source: web
- url: https://www.mintlify.com/openfrontio/OpenFrontIO/technical/core-simulation
- stored: 2026-09-18T04:27:33Z

# Deterministic kernel patterns (web harvest)

Stored so we stop rediscovering how to write `create / legal / apply / replay / hash`.

## OpenFront core sim
https://www.mintlify.com/openfrontio/OpenFrontIO/technical/core-simulation

- Same inputs → same outputs.
- Pure: no I/O, no `Date.now`, no `Math.random` (seeded PRNG only — we have mulberry32).
- Integers; sort keys before iterating maps.
- Hash serialized state; replay recorded actions; compare hash.

## tcg-core / decklet shape
Moves = `{ condition(state), reducer(state) }`. Illegal = state unchanged.
Action ≠ Event. Replay(setup, actions) === live.

## Our contract (already in src/engine)
`Kernel.create(setup)` `legal(state)` `apply(state, action)` `replay(setup, actions)` `hash(state)`.
Illegal apply returns the same reference. No catalog tests pretending to be kernel tests.

Do not import these libraries. Copy the *shape*, not the trademarked code.
