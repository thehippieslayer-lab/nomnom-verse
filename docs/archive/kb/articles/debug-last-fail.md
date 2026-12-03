# Last kernel test failure

- id: `debug-last-fail`
- tags: debug, kernel, error
- source: debug.py
- url: —
- stored: 2026-09-18T23:24:36Z

TAP version 13
# Subtest: pathfinder is not a CardType
ok 1 - pathfinder is not a CardType
  ---
  duration_ms: 1.208469
  type: 'test'
  ...
# Subtest: no Unique Champion subtype
ok 2 - no Unique Champion subtype
  ---
  duration_ms: 0.235978
  type: 'test'
  ...
# Subtest: Ralph AP is 3, not a cloned 2
ok 3 - Ralph AP is 3, not a cloned 2
  ---
  duration_ms: 0.101741
  type: 'test'
  ...
# Subtest: Mako AP is 3
ok 4 - Mako AP is 3
  ---
  duration_ms: 0.156586
  type: 'test'
  ...
# Subtest: unset AP is not defaulted to 2 on unread nomsters
ok 5 - unset AP is not defaulted to 2 on unread nomsters
  ---
  duration_ms: 0.155534
  type: 'test'
  ...
# Subtest: unread hearts are not invented as 1 and are not callable
ok 6 - unread hearts are not invented as 1 and are not callable
  ---
  duration_ms: 1.511688
  type: 'test'
  ...
# Subtest: create → legal roll → replay hashes
ok 7 - create → legal roll → replay hashes
  ---
  duration_ms: 1.759353
  type: 'test'
  ...
# Subtest: illegal apply returns same object
ok 8 - illegal apply returns same object
  ---
  duration_ms: 0.194942
  type: 'test'
  ...
# Subtest: XP pool never exceeds 5
ok 9 - XP pool never exceeds 5
  ---
  duration_ms: 0.371008
  type: 'test'
  ...
# Subtest: setup to reveal is deterministic
ok 10 - setup to reveal is deterministic
  ---
  duration_ms: 12.625058
  type: 'test'
  ...
# Subtest: reveal enters START, not Waking
ok 11 - reveal enters START, not Waking
  ---
  duration_ms: 1.391486
  type: 'test'
  ...
# Subtest: declare spends AP and does not deal yet
not ok 12 - declare spends AP and does not deal yet
  ---
  duration_ms: 1.431332
  type: 'test'
  location: '/workspace/src/engine/kernel.test.ts:186:1'
  failureType: 'testCodeFailure'
  error: |-
    Expected values to be strictly equal:
    + actual - expected
    
    + 'response'
    - 'defense'
    
  code: 'ERR_ASSERTION'
  name: 'AssertionError'
  expected: 'defense'
  actual: 'response'
  operator: 'strictEqual'
  stack: |-
    TestContext.<anonymous> (file:///workspace/src/engine/kernel.test.ts:196:10)
    Test.runInAsyncScope (node:async_hooks:214:14)
    Test.run (node:internal/test_runner/test:1047:25)
    Test.processPendingSubtests (node:internal/test_runner/test:744:18)
    Test.postRun (node:internal/test_runner/test:1173:19)
    Test.run (node:internal/test_runner/test:1101:12)
    async Test.processPendingSubtests (node:internal/test_runner/test:744:7)
  ...
# Subtest: Piercing ignores Tough Skin
ok 13 - Piercing ignores Tough Skin
  ---
  duration_ms: 0.176308
  type: 'test'
  ...
1..13
# tests 13
# suites 0
# pass 12
# fail 1
# cancelled 0
# skipped 0
# todo 0
# duration_ms 168.857907
