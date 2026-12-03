# Duplicate removal (carried out 2026-11-24)

Worked out 2026-11-24 by hashing every file (MD5) in the duplicate folders named in `INVENTORY.md`.
**Carried out the same day at the owner's request:** each pair was re-hashed just before deletion; all 400
matched and were deleted (517.8 MB), none skipped. Emptied folders removed: `docs/nomnom/chat/attachments/`,
`docs/nomnom/uploads/`, `artifacts/rulebook-xobj/`. Still in `backups/chat/attachments/`: one **0-byte** file
`bdc52469006c-Rulebook_KS_BASE_SET_FINAL_1.pdf` (empty, not a copy of the rulebook, so not on this list).
The deleted files remain in git history. Each file below had a byte-identical twin that stays (shown after "same as").
No kept twin is itself on the list. Nothing in `src/`, the Node scripts, `package.json`, `vite.config.ts` or
the knowledge web refers to any of these paths; only Grok's Python scripts do, and they cannot run here.

**400 files, 517.8 MB.**

| Folder | Files | Size | After removal |
|---|---|---|---|
| `backups/chat/attachments/` | 108 | 174.1 MB | gone (copies of `attachments/`) |
| `backups/chat/` (5 loose files) | 5 | 0.2 MB | gone; `backups/chat/` is empty (same files in `docs/nomnom/chat/`) |
| `docs/nomnom/chat/attachments/` | 109 | 174.1 MB | gone (copies of `attachments/`); `turns.jsonl`, `README.md`, the index and snapshots stay |
| `artifacts/nomnomicon-fullset/` | 167 | 138.3 MB | only `manifest.json` stays (it has no other copy) |
| `docs/nomnom/rulebook.pdf` | 1 | 20.3 MB | gone; `attachments/Rulebook_KS_BASE_SET_FINAL_1.pdf` stays |
| `artifacts/rulebook-xobj/` | 7 | 7.6 MB | gone (same images in `artifacts/rulebook-hires/`) |
| `docs/nomnom/uploads/` | 2 | 1.8 MB | gone (`attachments/image-5.jpg`, `attachments/image-96.png` stay) |
| `attachments/image-54.png` | 1 | 1.3 MB | gone (`attachments/image-14.png` is the same picture) |

Kept as the one copy: `public/cards/` (card faces), `attachments/` (owner uploads and rulebook PDF),
`artifacts/rulebook-hires/`, and the text files in `docs/nomnom/chat/`.

Side effects to know:

- `docs/nomnom/chat/attachments-index.json` would point at files that no longer exist under `chat/`; every
  image is still in `attachments/` under its original name (the index lists those names).
- `npm run backup` / `npm run restore` (Grok's Python) expect `backups/`; they already cannot run here.
- The git history keeps every version, so the repository on disk (`.git`, 824 MB) does not shrink. Only the
  working folder and future clones' checkouts get smaller.

## Every file

### backups/chat/attachments (108 files, 174.1 MB)

- `backups/chat/attachments/0d87f6e596c5-image-9.png` — same as `attachments/image-9.png`
- `backups/chat/attachments/0edbb9914e5e-image-44.png` — same as `attachments/image-44.png`
- `backups/chat/attachments/1bc9f449c3a0-image-38.png` — same as `attachments/image-38.png`
- `backups/chat/attachments/1c7930f2d5b4-image-10.png` — same as `attachments/image-10.png`
- `backups/chat/attachments/2b6c8643f831-image-72.png` — same as `attachments/image-72.png`
- `backups/chat/attachments/2b07dd733326-image-20.png` — same as `attachments/image-20.png`
- `backups/chat/attachments/2ec575894360-image-47.png` — same as `attachments/image-47.png`
- `backups/chat/attachments/3b05e7e3933e-image-64.png` — same as `attachments/image-64.png`
- `backups/chat/attachments/4b6a2471ac07-image-82.png` — same as `attachments/image-82.png`
- `backups/chat/attachments/4b50f01906cf-image-62.png` — same as `attachments/image-62.png`
- `backups/chat/attachments/4b271a5c02a4-image-94.png` — same as `attachments/image-94.png`
- `backups/chat/attachments/4d6fb36f9ced-image-81.png` — same as `attachments/image-81.png`
- `backups/chat/attachments/4f23d1709ade-image-95.png` — same as `attachments/image-95.png`
- `backups/chat/attachments/5ce985505bef-image-26.png` — same as `attachments/image-26.png`
- `backups/chat/attachments/5f9bb6d9620e-image-70.png` — same as `attachments/image-70.png`
- `backups/chat/attachments/5f45534b1273-image-15.png` — same as `attachments/image-15.png`
- `backups/chat/attachments/6c86dc8eefee-image-71.png` — same as `attachments/image-71.png`
- `backups/chat/attachments/7aeb7556a9f9-image-4.jpg` — same as `attachments/image-4.jpg`
- `backups/chat/attachments/7b3bd777bbec-image-17.png` — same as `attachments/image-17.png`
- `backups/chat/attachments/7c031f82e2db-BOSS.jpg` — same as `attachments/BOSS.jpg`
- `backups/chat/attachments/7dc867afc077-image-49.png` — same as `attachments/image-49.png`
- `backups/chat/attachments/7ea667875975-image-51.png` — same as `attachments/image-51.png`
- `backups/chat/attachments/7f440ca0dbbf-image-59.png` — same as `attachments/image-59.png`
- `backups/chat/attachments/08d90345f22c-image-11.png` — same as `attachments/image-11.png`
- `backups/chat/attachments/8de4f33a6234-image-37.png` — same as `attachments/image-37.png`
- `backups/chat/attachments/8f5115882486-image-45.png` — same as `attachments/image-45.png`
- `backups/chat/attachments/9aacd508bf0f-image-76.png` — same as `attachments/image-76.png`
- `backups/chat/attachments/9e3c558b21cb-image-35.png` — same as `attachments/image-35.png`
- `backups/chat/attachments/9e605f12c243-image-39.png` — same as `attachments/image-39.png`
- `backups/chat/attachments/13f9ce1df186-image-3.jpg` — same as `attachments/image-3.jpg`
- `backups/chat/attachments/34fdeb2f355f-image-36.png` — same as `attachments/image-36.png`
- `backups/chat/attachments/40cdc07978e0-image-75.png` — same as `attachments/image-75.png`
- `backups/chat/attachments/47e158ec9a5e-image-7.png` — same as `attachments/image-7.png`
- `backups/chat/attachments/48ac5aeb67f9-image-8.png` — same as `attachments/image-8.png`
- `backups/chat/attachments/48c80d258bc6-DRAGON_SCALE.jpg` — same as `attachments/DRAGON_SCALE.jpg`
- `backups/chat/attachments/48e3b2b33813-image-2.png` — same as `attachments/image-2.png`
- `backups/chat/attachments/52ec2d2a9d27-image-4.png` — same as `attachments/image-4.png`
- `backups/chat/attachments/53aff9fe78fc-image-91.png` — same as `attachments/image-91.png`
- `backups/chat/attachments/54ad69f09ba1-image-3.png` — same as `attachments/image-3.png`
- `backups/chat/attachments/63bc9399a9ae-image-41.png` — same as `attachments/image-41.png`
- `backups/chat/attachments/83a07de63fa8-image-42.png` — same as `attachments/image-42.png`
- `backups/chat/attachments/88f5ddb98fcf-image-16.png` — same as `attachments/image-16.png`
- `backups/chat/attachments/89fa4c4cfe6b-image-31.png` — same as `attachments/image-31.png`
- `backups/chat/attachments/169e39ee797a-image-55.png` — same as `attachments/image-55.png`
- `backups/chat/attachments/331aef3d10c2-image-32.png` — same as `attachments/image-32.png`
- `backups/chat/attachments/544c05f39da4-image-90.png` — same as `attachments/image-90.png`
- `backups/chat/attachments/877c8e29d428-RALPH.jpg` — same as `attachments/RALPH.jpg`
- `backups/chat/attachments/913e9eeb6aae-image-6.png` — same as `attachments/image-6.png`
- `backups/chat/attachments/963adae46317-image-87.png` — same as `attachments/image-87.png`
- `backups/chat/attachments/1328e5f42d90-image-92.png` — same as `attachments/image-92.png`
- `backups/chat/attachments/01357f3ecea0-image-80.png` — same as `attachments/image-80.png`
- `backups/chat/attachments/1863dafe735f-image-33.png` — same as `attachments/image-33.png`
- `backups/chat/attachments/2035e195bdf3-image-12.png` — same as `attachments/image-12.png`
- `backups/chat/attachments/5469c8b4a5df-image-48.png` — same as `attachments/image-48.png`
- `backups/chat/attachments/5579c68ad245-Rulebook_KS_BASE_SET_FINAL_1.pdf` — same as `attachments/Rulebook_KS_BASE_SET_FINAL_1.pdf`
- `backups/chat/attachments/7598d5563a58-image-77.png` — same as `attachments/image-77.png`
- `backups/chat/attachments/9279c485f93c-image.png` — same as `attachments/image.png`
- `backups/chat/attachments/56836bd64661-image-28.png` — same as `attachments/image-28.png`
- `backups/chat/attachments/58033c69fea8-image-89.png` — same as `attachments/image-89.png`
- `backups/chat/attachments/75575d1183ac-image-53.png` — same as `attachments/image-53.png`
- `backups/chat/attachments/137232eec911-image-93.png` — same as `attachments/image-93.png`
- `backups/chat/attachments/441248b3effd-image-57.png` — same as `attachments/image-57.png`
- `backups/chat/attachments/586341fb80b6-YOKEY.jpg` — same as `attachments/YOKEY.jpg`
- `backups/chat/attachments/946574f9e8e4-image-85.png` — same as `attachments/image-85.png`
- `backups/chat/attachments/956922a7312b-image-63.png` — same as `attachments/image-63.png`
- `backups/chat/attachments/6119103c8814-image-73.png` — same as `attachments/image-73.png`
- `backups/chat/attachments/a18567c62edb-image-69.png` — same as `attachments/image-69.png`
- `backups/chat/attachments/ab3e0b012738-image-79.png` — same as `attachments/image-79.png`
- `backups/chat/attachments/abdf7c57036d-image-50.png` — same as `attachments/image-50.png`
- `backups/chat/attachments/ac25dda05f88-image-52.png` — same as `attachments/image-52.png`
- `backups/chat/attachments/af34386a4199-image-65.png` — same as `attachments/image-65.png`
- `backups/chat/attachments/b1fe423dc0ab-image-5.png` — same as `attachments/image-5.png`
- `backups/chat/attachments/b2a9f4e5afed-image-19.png` — same as `attachments/image-19.png`
- `backups/chat/attachments/b5e699f3d4f2-image-30.png` — same as `attachments/image-30.png`
- `backups/chat/attachments/b6f0a8bb147c-image-67.png` — same as `attachments/image-67.png`
- `backups/chat/attachments/b74d53ef069e-image-27.png` — same as `attachments/image-27.png`
- `backups/chat/attachments/be31ba668276-image.jpg` — same as `attachments/image.jpg`
- `backups/chat/attachments/be688adaddaf-image-56.png` — same as `attachments/image-56.png`
- `backups/chat/attachments/c1ea65cf4dab-image-68.png` — same as `attachments/image-68.png`
- `backups/chat/attachments/c7ceaf137752-image-2.jpg` — same as `attachments/image-2.jpg`
- `backups/chat/attachments/c57ef89cfe76-image-5.jpg` — same as `attachments/image-5.jpg`
- `backups/chat/attachments/c57ef89cfe76-image.jpg` — same as `attachments/image-5.jpg`
- `backups/chat/attachments/c91bd12ba4ca-image-88.png` — same as `attachments/image-88.png`
- `backups/chat/attachments/c276f0d407eb-image-18.png` — same as `attachments/image-18.png`
- `backups/chat/attachments/c442f8dbb43e-image-86.png` — same as `attachments/image-86.png`
- `backups/chat/attachments/cb77f3e70792-image-84.png` — same as `attachments/image-84.png`
- `backups/chat/attachments/ce7e2ec8d5b5-image-40.png` — same as `attachments/image-40.png`
- `backups/chat/attachments/ce859de43854-image-96.png` — same as `attachments/image-96.png`
- `backups/chat/attachments/ce859de43854-image.png` — same as `attachments/image-96.png`
- `backups/chat/attachments/d0c628870f4f-image-74.png` — same as `attachments/image-74.png`
- `backups/chat/attachments/d3bed8d66fee-image-61.png` — same as `attachments/image-61.png`
- `backups/chat/attachments/d9baa816c8e6-image-78.png` — same as `attachments/image-78.png`
- `backups/chat/attachments/dde6de996884-image-21.png` — same as `attachments/image-21.png`
- `backups/chat/attachments/df45cfe319f8-image-43.png` — same as `attachments/image-43.png`
- `backups/chat/attachments/e7ace7a77828-image-23.png` — same as `attachments/image-23.png`
- `backups/chat/attachments/e09bb1f653c5-image-24.png` — same as `attachments/image-24.png`
- `backups/chat/attachments/e12a6aa6796b-image-25.png` — same as `attachments/image-25.png`
- `backups/chat/attachments/e76deb40696e-image-66.png` — same as `attachments/image-66.png`
- `backups/chat/attachments/e92b38ae21d6-image-14.png` — same as `attachments/image-14.png`
- `backups/chat/attachments/e92b38ae21d6-image-54.png` — same as `attachments/image-14.png`
- `backups/chat/attachments/e4000fe5bae6-image-29.png` — same as `attachments/image-29.png`
- `backups/chat/attachments/eefe99309f0f-image-34.png` — same as `attachments/image-34.png`
- `backups/chat/attachments/f5b3e1f63349-image-22.png` — same as `attachments/image-22.png`
- `backups/chat/attachments/f29cf80088f6-image-83.png` — same as `attachments/image-83.png`
- `backups/chat/attachments/f71e8edd6f76-image-58.png` — same as `attachments/image-58.png`
- `backups/chat/attachments/f2208f47058e-image-13.png` — same as `attachments/image-13.png`
- `backups/chat/attachments/fa8bc0f541e1-image-46.png` — same as `attachments/image-46.png`
- `backups/chat/attachments/fdb0b24c4b94-image-60.png` — same as `attachments/image-60.png`

### docs/nomnom/chat/attachments (109 files, 174.1 MB)

- `docs/nomnom/chat/attachments/0d87f6e596c5-image-9.png` — same as `attachments/image-9.png`
- `docs/nomnom/chat/attachments/0edbb9914e5e-image-44.png` — same as `attachments/image-44.png`
- `docs/nomnom/chat/attachments/1bc9f449c3a0-image-38.png` — same as `attachments/image-38.png`
- `docs/nomnom/chat/attachments/1c7930f2d5b4-image-10.png` — same as `attachments/image-10.png`
- `docs/nomnom/chat/attachments/2b6c8643f831-image-72.png` — same as `attachments/image-72.png`
- `docs/nomnom/chat/attachments/2b07dd733326-image-20.png` — same as `attachments/image-20.png`
- `docs/nomnom/chat/attachments/2ec575894360-image-47.png` — same as `attachments/image-47.png`
- `docs/nomnom/chat/attachments/3b05e7e3933e-image-64.png` — same as `attachments/image-64.png`
- `docs/nomnom/chat/attachments/4b6a2471ac07-image-82.png` — same as `attachments/image-82.png`
- `docs/nomnom/chat/attachments/4b50f01906cf-image-62.png` — same as `attachments/image-62.png`
- `docs/nomnom/chat/attachments/4b271a5c02a4-image-94.png` — same as `attachments/image-94.png`
- `docs/nomnom/chat/attachments/4d6fb36f9ced-image-81.png` — same as `attachments/image-81.png`
- `docs/nomnom/chat/attachments/4f23d1709ade-image-95.png` — same as `attachments/image-95.png`
- `docs/nomnom/chat/attachments/5ce985505bef-image-26.png` — same as `attachments/image-26.png`
- `docs/nomnom/chat/attachments/5f9bb6d9620e-image-70.png` — same as `attachments/image-70.png`
- `docs/nomnom/chat/attachments/5f45534b1273-image-15.png` — same as `attachments/image-15.png`
- `docs/nomnom/chat/attachments/6c86dc8eefee-image-71.png` — same as `attachments/image-71.png`
- `docs/nomnom/chat/attachments/7aeb7556a9f9-image-4.jpg` — same as `attachments/image-4.jpg`
- `docs/nomnom/chat/attachments/7b3bd777bbec-image-17.png` — same as `attachments/image-17.png`
- `docs/nomnom/chat/attachments/7c031f82e2db-BOSS.jpg` — same as `attachments/BOSS.jpg`
- `docs/nomnom/chat/attachments/7dc867afc077-image-49.png` — same as `attachments/image-49.png`
- `docs/nomnom/chat/attachments/7ea667875975-image-51.png` — same as `attachments/image-51.png`
- `docs/nomnom/chat/attachments/7f440ca0dbbf-image-59.png` — same as `attachments/image-59.png`
- `docs/nomnom/chat/attachments/08d90345f22c-image-11.png` — same as `attachments/image-11.png`
- `docs/nomnom/chat/attachments/8de4f33a6234-image-37.png` — same as `attachments/image-37.png`
- `docs/nomnom/chat/attachments/8f5115882486-image-45.png` — same as `attachments/image-45.png`
- `docs/nomnom/chat/attachments/9aacd508bf0f-image-76.png` — same as `attachments/image-76.png`
- `docs/nomnom/chat/attachments/9e3c558b21cb-image-35.png` — same as `attachments/image-35.png`
- `docs/nomnom/chat/attachments/9e605f12c243-image-39.png` — same as `attachments/image-39.png`
- `docs/nomnom/chat/attachments/13f9ce1df186-image-3.jpg` — same as `attachments/image-3.jpg`
- `docs/nomnom/chat/attachments/34fdeb2f355f-image-36.png` — same as `attachments/image-36.png`
- `docs/nomnom/chat/attachments/40cdc07978e0-image-75.png` — same as `attachments/image-75.png`
- `docs/nomnom/chat/attachments/47e158ec9a5e-image-7.png` — same as `attachments/image-7.png`
- `docs/nomnom/chat/attachments/48ac5aeb67f9-image-8.png` — same as `attachments/image-8.png`
- `docs/nomnom/chat/attachments/48c80d258bc6-DRAGON_SCALE.jpg` — same as `attachments/DRAGON_SCALE.jpg`
- `docs/nomnom/chat/attachments/48e3b2b33813-image-2.png` — same as `attachments/image-2.png`
- `docs/nomnom/chat/attachments/52ec2d2a9d27-image-4.png` — same as `attachments/image-4.png`
- `docs/nomnom/chat/attachments/53aff9fe78fc-image-91.png` — same as `attachments/image-91.png`
- `docs/nomnom/chat/attachments/54ad69f09ba1-image-3.png` — same as `attachments/image-3.png`
- `docs/nomnom/chat/attachments/63bc9399a9ae-image-41.png` — same as `attachments/image-41.png`
- `docs/nomnom/chat/attachments/83a07de63fa8-image-42.png` — same as `attachments/image-42.png`
- `docs/nomnom/chat/attachments/88f5ddb98fcf-image-16.png` — same as `attachments/image-16.png`
- `docs/nomnom/chat/attachments/89fa4c4cfe6b-image-31.png` — same as `attachments/image-31.png`
- `docs/nomnom/chat/attachments/169e39ee797a-image-55.png` — same as `attachments/image-55.png`
- `docs/nomnom/chat/attachments/331aef3d10c2-image-32.png` — same as `attachments/image-32.png`
- `docs/nomnom/chat/attachments/544c05f39da4-image-90.png` — same as `attachments/image-90.png`
- `docs/nomnom/chat/attachments/877c8e29d428-RALPH.jpg` — same as `attachments/RALPH.jpg`
- `docs/nomnom/chat/attachments/913e9eeb6aae-image-6.png` — same as `attachments/image-6.png`
- `docs/nomnom/chat/attachments/963adae46317-image-87.png` — same as `attachments/image-87.png`
- `docs/nomnom/chat/attachments/1328e5f42d90-image-92.png` — same as `attachments/image-92.png`
- `docs/nomnom/chat/attachments/01357f3ecea0-image-80.png` — same as `attachments/image-80.png`
- `docs/nomnom/chat/attachments/1863dafe735f-image-33.png` — same as `attachments/image-33.png`
- `docs/nomnom/chat/attachments/2035e195bdf3-image-12.png` — same as `attachments/image-12.png`
- `docs/nomnom/chat/attachments/5469c8b4a5df-image-48.png` — same as `attachments/image-48.png`
- `docs/nomnom/chat/attachments/5579c68ad245-Rulebook_KS_BASE_SET_FINAL_1.pdf` — same as `attachments/Rulebook_KS_BASE_SET_FINAL_1.pdf`
- `docs/nomnom/chat/attachments/7598d5563a58-image-77.png` — same as `attachments/image-77.png`
- `docs/nomnom/chat/attachments/9279c485f93c-image.png` — same as `attachments/image.png`
- `docs/nomnom/chat/attachments/56836bd64661-image-28.png` — same as `attachments/image-28.png`
- `docs/nomnom/chat/attachments/58033c69fea8-image-89.png` — same as `attachments/image-89.png`
- `docs/nomnom/chat/attachments/75575d1183ac-image-53.png` — same as `attachments/image-53.png`
- `docs/nomnom/chat/attachments/137232eec911-image-93.png` — same as `attachments/image-93.png`
- `docs/nomnom/chat/attachments/441248b3effd-image-57.png` — same as `attachments/image-57.png`
- `docs/nomnom/chat/attachments/586341fb80b6-YOKEY.jpg` — same as `attachments/YOKEY.jpg`
- `docs/nomnom/chat/attachments/946574f9e8e4-image-85.png` — same as `attachments/image-85.png`
- `docs/nomnom/chat/attachments/956922a7312b-image-63.png` — same as `attachments/image-63.png`
- `docs/nomnom/chat/attachments/6119103c8814-image-73.png` — same as `attachments/image-73.png`
- `docs/nomnom/chat/attachments/a18567c62edb-image-69.png` — same as `attachments/image-69.png`
- `docs/nomnom/chat/attachments/ab3e0b012738-image-79.png` — same as `attachments/image-79.png`
- `docs/nomnom/chat/attachments/abdf7c57036d-image-50.png` — same as `attachments/image-50.png`
- `docs/nomnom/chat/attachments/ac25dda05f88-image-52.png` — same as `attachments/image-52.png`
- `docs/nomnom/chat/attachments/af34386a4199-image-65.png` — same as `attachments/image-65.png`
- `docs/nomnom/chat/attachments/b1fe423dc0ab-image-5.png` — same as `attachments/image-5.png`
- `docs/nomnom/chat/attachments/b2a9f4e5afed-image-19.png` — same as `attachments/image-19.png`
- `docs/nomnom/chat/attachments/b5e699f3d4f2-image-30.png` — same as `attachments/image-30.png`
- `docs/nomnom/chat/attachments/b6f0a8bb147c-image-67.png` — same as `attachments/image-67.png`
- `docs/nomnom/chat/attachments/b74d53ef069e-image-27.png` — same as `attachments/image-27.png`
- `docs/nomnom/chat/attachments/bdc52469006c-Rulebook_KS_BASE_SET_FINAL_1.pdf` — same as `backups/chat/attachments/bdc52469006c-Rulebook_KS_BASE_SET_FINAL_1.pdf`
- `docs/nomnom/chat/attachments/be31ba668276-image.jpg` — same as `attachments/image.jpg`
- `docs/nomnom/chat/attachments/be688adaddaf-image-56.png` — same as `attachments/image-56.png`
- `docs/nomnom/chat/attachments/c1ea65cf4dab-image-68.png` — same as `attachments/image-68.png`
- `docs/nomnom/chat/attachments/c7ceaf137752-image-2.jpg` — same as `attachments/image-2.jpg`
- `docs/nomnom/chat/attachments/c57ef89cfe76-image-5.jpg` — same as `attachments/image-5.jpg`
- `docs/nomnom/chat/attachments/c57ef89cfe76-image.jpg` — same as `attachments/image-5.jpg`
- `docs/nomnom/chat/attachments/c91bd12ba4ca-image-88.png` — same as `attachments/image-88.png`
- `docs/nomnom/chat/attachments/c276f0d407eb-image-18.png` — same as `attachments/image-18.png`
- `docs/nomnom/chat/attachments/c442f8dbb43e-image-86.png` — same as `attachments/image-86.png`
- `docs/nomnom/chat/attachments/cb77f3e70792-image-84.png` — same as `attachments/image-84.png`
- `docs/nomnom/chat/attachments/ce7e2ec8d5b5-image-40.png` — same as `attachments/image-40.png`
- `docs/nomnom/chat/attachments/ce859de43854-image-96.png` — same as `attachments/image-96.png`
- `docs/nomnom/chat/attachments/ce859de43854-image.png` — same as `attachments/image-96.png`
- `docs/nomnom/chat/attachments/d0c628870f4f-image-74.png` — same as `attachments/image-74.png`
- `docs/nomnom/chat/attachments/d3bed8d66fee-image-61.png` — same as `attachments/image-61.png`
- `docs/nomnom/chat/attachments/d9baa816c8e6-image-78.png` — same as `attachments/image-78.png`
- `docs/nomnom/chat/attachments/dde6de996884-image-21.png` — same as `attachments/image-21.png`
- `docs/nomnom/chat/attachments/df45cfe319f8-image-43.png` — same as `attachments/image-43.png`
- `docs/nomnom/chat/attachments/e7ace7a77828-image-23.png` — same as `attachments/image-23.png`
- `docs/nomnom/chat/attachments/e09bb1f653c5-image-24.png` — same as `attachments/image-24.png`
- `docs/nomnom/chat/attachments/e12a6aa6796b-image-25.png` — same as `attachments/image-25.png`
- `docs/nomnom/chat/attachments/e76deb40696e-image-66.png` — same as `attachments/image-66.png`
- `docs/nomnom/chat/attachments/e92b38ae21d6-image-14.png` — same as `attachments/image-14.png`
- `docs/nomnom/chat/attachments/e92b38ae21d6-image-54.png` — same as `attachments/image-14.png`
- `docs/nomnom/chat/attachments/e4000fe5bae6-image-29.png` — same as `attachments/image-29.png`
- `docs/nomnom/chat/attachments/eefe99309f0f-image-34.png` — same as `attachments/image-34.png`
- `docs/nomnom/chat/attachments/f5b3e1f63349-image-22.png` — same as `attachments/image-22.png`
- `docs/nomnom/chat/attachments/f29cf80088f6-image-83.png` — same as `attachments/image-83.png`
- `docs/nomnom/chat/attachments/f71e8edd6f76-image-58.png` — same as `attachments/image-58.png`
- `docs/nomnom/chat/attachments/f2208f47058e-image-13.png` — same as `attachments/image-13.png`
- `docs/nomnom/chat/attachments/fa8bc0f541e1-image-46.png` — same as `attachments/image-46.png`
- `docs/nomnom/chat/attachments/fdb0b24c4b94-image-60.png` — same as `attachments/image-60.png`

### docs/nomnom/rulebook.pdf (1 files, 20.3 MB)

- `docs/nomnom/rulebook.pdf` — same as `attachments/Rulebook_KS_BASE_SET_FINAL_1.pdf`

### attachments (1 files, 1.3 MB)

- `attachments/image-54.png` — same as `attachments/image-14.png`

### docs/nomnom/uploads (2 files, 1.8 MB)

- `docs/nomnom/uploads/image.jpg` — same as `attachments/image-5.jpg`
- `docs/nomnom/uploads/image.png` — same as `attachments/image-96.png`

### backups/chat (5 files, 0.2 MB)

- `backups/chat/attachments-index.json` — same as `docs/nomnom/chat/attachments-index.json`
- `backups/chat/README.md` — same as `docs/nomnom/chat/README.md`
- `backups/chat/SNAPSHOT.json` — same as `docs/nomnom/chat/SNAPSHOT.json`
- `backups/chat/turns.jsonl` — same as `docs/nomnom/chat/turns.jsonl`
- `backups/chat/user-queries.jsonl` — same as `docs/nomnom/chat/user-queries.jsonl`

### artifacts/nomnomicon-fullset (167 files, 138.3 MB)

- `artifacts/nomnomicon-fullset/KS-BS-1-Ralph-Branch.png` — same as `public/cards/KS-BS-1-Ralph-Branch.png`
- `artifacts/nomnomicon-fullset/KS-BS-2-Mugi.png` — same as `public/cards/KS-BS-2-Mugi.png`
- `artifacts/nomnomicon-fullset/KS-BS-3-Amos-Saurus.png` — same as `public/cards/KS-BS-3-Amos-Saurus.png`
- `artifacts/nomnomicon-fullset/KS-BS-4-Vincen.png` — same as `public/cards/KS-BS-4-Vincen.png`
- `artifacts/nomnomicon-fullset/KS-BS-5-Leroy.png` — same as `public/cards/KS-BS-5-Leroy.png`
- `artifacts/nomnomicon-fullset/KS-BS-6-Zoe-Branch.png` — same as `public/cards/KS-BS-6-Zoe-Branch.png`
- `artifacts/nomnomicon-fullset/KS-BS-7-Kaya.png` — same as `public/cards/KS-BS-7-Kaya.png`
- `artifacts/nomnomicon-fullset/KS-BS-8-Belmonti.png` — same as `public/cards/KS-BS-8-Belmonti.png`
- `artifacts/nomnomicon-fullset/KS-BS-9-Chikinhead.png` — same as `public/cards/KS-BS-9-Chikinhead.png`
- `artifacts/nomnomicon-fullset/KS-BS-10-Gordon-Bleu.png` — same as `public/cards/KS-BS-10-Gordon-Bleu.png`
- `artifacts/nomnomicon-fullset/KS-BS-11-Udoni.png` — same as `public/cards/KS-BS-11-Udoni.png`
- `artifacts/nomnomicon-fullset/KS-BS-12-Ziegler.png` — same as `public/cards/KS-BS-12-Ziegler.png`
- `artifacts/nomnomicon-fullset/KS-BS-13-Zara-Deena.png` — same as `public/cards/KS-BS-13-Zara-Deena.png`
- `artifacts/nomnomicon-fullset/KS-BS-14-Waggz.png` — same as `public/cards/KS-BS-14-Waggz.png`
- `artifacts/nomnomicon-fullset/KS-BS-15-Lenny.png` — same as `public/cards/KS-BS-15-Lenny.png`
- `artifacts/nomnomicon-fullset/KS-BS-16-Lily-Boss.png` — same as `public/cards/KS-BS-16-Lily-Boss.png`
- `artifacts/nomnomicon-fullset/KS-BS-17-Asterex-Boss.png` — same as `public/cards/KS-BS-17-Asterex-Boss.png`
- `artifacts/nomnomicon-fullset/KS-BS-18-Big-Daddy-Battleship-Boss.png` — same as `public/cards/KS-BS-18-Big-Daddy-Battleship-Boss.png`
- `artifacts/nomnomicon-fullset/KS-BS-19-King-Regulos-Boss.png` — same as `public/cards/KS-BS-19-King-Regulos-Boss.png`
- `artifacts/nomnomicon-fullset/KS-BS-20-Dawn-Tree.png` — same as `public/cards/KS-BS-20-Dawn-Tree.png`
- `artifacts/nomnomicon-fullset/KS-BS-21-Alpha-Horned-Fly-Boss.png` — same as `public/cards/KS-BS-21-Alpha-Horned-Fly-Boss.png`
- `artifacts/nomnomicon-fullset/KS-BS-22-Dawntree-Guardian.png` — same as `public/cards/KS-BS-22-Dawntree-Guardian.png`
- `artifacts/nomnomicon-fullset/KS-BS-23-Peanut-the-Runt.png` — same as `public/cards/KS-BS-23-Peanut-the-Runt.png`
- `artifacts/nomnomicon-fullset/KS-BS-24-Sabregryph.png` — same as `public/cards/KS-BS-24-Sabregryph.png`
- `artifacts/nomnomicon-fullset/KS-BS-25-Bell-Dragon.png` — same as `public/cards/KS-BS-25-Bell-Dragon.png`
- `artifacts/nomnomicon-fullset/KS-BS-26-Truth-Seeker.png` — same as `public/cards/KS-BS-26-Truth-Seeker.png`
- `artifacts/nomnomicon-fullset/KS-BS-27-Dragon-of-Aeons.png` — same as `public/cards/KS-BS-27-Dragon-of-Aeons.png`
- `artifacts/nomnomicon-fullset/KS-BS-28-Rain-Master.png` — same as `public/cards/KS-BS-28-Rain-Master.png`
- `artifacts/nomnomicon-fullset/KS-BS-29-Grand-Azura.png` — same as `public/cards/KS-BS-29-Grand-Azura.png`
- `artifacts/nomnomicon-fullset/KS-BS-30-Sword-Head.png` — same as `public/cards/KS-BS-30-Sword-Head.png`
- `artifacts/nomnomicon-fullset/KS-BS-31-Beta-3.png` — same as `public/cards/KS-BS-31-Beta-3.png`
- `artifacts/nomnomicon-fullset/KS-BS-32-Molediga.png` — same as `public/cards/KS-BS-32-Molediga.png`
- `artifacts/nomnomicon-fullset/KS-BS-33-Gamma-Bat.png` — same as `public/cards/KS-BS-33-Gamma-Bat.png`
- `artifacts/nomnomicon-fullset/KS-BS-34-Tsunomigator.png` — same as `public/cards/KS-BS-34-Tsunomigator.png`
- `artifacts/nomnomicon-fullset/KS-BS-35-Power-Porpoise.png` — same as `public/cards/KS-BS-35-Power-Porpoise.png`
- `artifacts/nomnomicon-fullset/KS-BS-36-Kangoroh.png` — same as `public/cards/KS-BS-36-Kangoroh.png`
- `artifacts/nomnomicon-fullset/KS-BS-37-Voltaraptor.png` — same as `public/cards/KS-BS-37-Voltaraptor.png`
- `artifacts/nomnomicon-fullset/KS-BS-38-Tankylosaurus.png` — same as `public/cards/KS-BS-38-Tankylosaurus.png`
- `artifacts/nomnomicon-fullset/KS-BS-39-Scytheratops.png` — same as `public/cards/KS-BS-39-Scytheratops.png`
- `artifacts/nomnomicon-fullset/KS-BS-40-Bugadon.png` — same as `public/cards/KS-BS-40-Bugadon.png`
- `artifacts/nomnomicon-fullset/KS-BS-41-Hammerdactyl.png` — same as `public/cards/KS-BS-41-Hammerdactyl.png`
- `artifacts/nomnomicon-fullset/KS-BS-42-Cactuarnasaur.png` — same as `public/cards/KS-BS-42-Cactuarnasaur.png`
- `artifacts/nomnomicon-fullset/KS-BS-43-Dino-Wolf.png` — same as `public/cards/KS-BS-43-Dino-Wolf.png`
- `artifacts/nomnomicon-fullset/KS-BS-44-Meowdew.png` — same as `public/cards/KS-BS-44-Meowdew.png`
- `artifacts/nomnomicon-fullset/KS-BS-45-Nomkey.png` — same as `public/cards/KS-BS-45-Nomkey.png`
- `artifacts/nomnomicon-fullset/KS-BS-46-Televine.png` — same as `public/cards/KS-BS-46-Televine.png`
- `artifacts/nomnomicon-fullset/KS-BS-47-Bubble-Crab.png` — same as `public/cards/KS-BS-47-Bubble-Crab.png`
- `artifacts/nomnomicon-fullset/KS-BS-48-Sand-Turtle.png` — same as `public/cards/KS-BS-48-Sand-Turtle.png`
- `artifacts/nomnomicon-fullset/KS-BS-49-Scorpion-Cactus.png` — same as `public/cards/KS-BS-49-Scorpion-Cactus.png`
- `artifacts/nomnomicon-fullset/KS-BS-50-Kuku-Goblin.png` — same as `public/cards/KS-BS-50-Kuku-Goblin.png`
- `artifacts/nomnomicon-fullset/KS-BS-51-Agobo.png` — same as `public/cards/KS-BS-51-Agobo.png`
- `artifacts/nomnomicon-fullset/KS-BS-52-Traccoon.png` — same as `public/cards/KS-BS-52-Traccoon.png`
- `artifacts/nomnomicon-fullset/KS-BS-53-Pohm.png` — same as `public/cards/KS-BS-53-Pohm.png`
- `artifacts/nomnomicon-fullset/KS-BS-54-Pitterpat.png` — same as `public/cards/KS-BS-54-Pitterpat.png`
- `artifacts/nomnomicon-fullset/KS-BS-55-Prowlumbra.png` — same as `public/cards/KS-BS-55-Prowlumbra.png`
- `artifacts/nomnomicon-fullset/KS-BS-56-Acorn-Hydra.png` — same as `public/cards/KS-BS-56-Acorn-Hydra.png`
- `artifacts/nomnomicon-fullset/KS-BS-57-Garden-Sprites.png` — same as `public/cards/KS-BS-57-Garden-Sprites.png`
- `artifacts/nomnomicon-fullset/KS-BS-58-Canoppi.png` — same as `public/cards/KS-BS-58-Canoppi.png`
- `artifacts/nomnomicon-fullset/KS-BS-59-Crocopossum.png` — same as `public/cards/KS-BS-59-Crocopossum.png`
- `artifacts/nomnomicon-fullset/KS-BS-60-Misthowler.png` — same as `public/cards/KS-BS-60-Misthowler.png`
- `artifacts/nomnomicon-fullset/KS-BS-61-Misthowler-Pack.png` — same as `public/cards/KS-BS-61-Misthowler-Pack.png`
- `artifacts/nomnomicon-fullset/KS-BS-62-Horned-Fly.png` — same as `public/cards/KS-BS-62-Horned-Fly.png`
- `artifacts/nomnomicon-fullset/KS-BS-63-Vox.png` — same as `public/cards/KS-BS-63-Vox.png`
- `artifacts/nomnomicon-fullset/KS-BS-64-Smandergeist.png` — same as `public/cards/KS-BS-64-Smandergeist.png`
- `artifacts/nomnomicon-fullset/KS-BS-65-Blitzen.png` — same as `public/cards/KS-BS-65-Blitzen.png`
- `artifacts/nomnomicon-fullset/KS-BS-66-Catana.png` — same as `public/cards/KS-BS-66-Catana.png`
- `artifacts/nomnomicon-fullset/KS-BS-67-Kittersnat.png` — same as `public/cards/KS-BS-67-Kittersnat.png`
- `artifacts/nomnomicon-fullset/KS-BS-68-Elecko.png` — same as `public/cards/KS-BS-68-Elecko.png`
- `artifacts/nomnomicon-fullset/KS-BS-69-Purreocelium.png` — same as `public/cards/KS-BS-69-Purreocelium.png`
- `artifacts/nomnomicon-fullset/KS-BS-70-Yokey.png` — same as `public/cards/KS-BS-70-Yokey.png`
- `artifacts/nomnomicon-fullset/KS-BS-71-Golden-Fish.png` — same as `public/cards/KS-BS-71-Golden-Fish.png`
- `artifacts/nomnomicon-fullset/KS-BS-72-Golden-Eagle.png` — same as `public/cards/KS-BS-72-Golden-Eagle.png`
- `artifacts/nomnomicon-fullset/KS-BS-73-Golden-Boar.png` — same as `public/cards/KS-BS-73-Golden-Boar.png`
- `artifacts/nomnomicon-fullset/KS-BS-74-Golden-Wolf.png` — same as `public/cards/KS-BS-74-Golden-Wolf.png`
- `artifacts/nomnomicon-fullset/KS-BS-75-Golden-Turtle.png` — same as `public/cards/KS-BS-75-Golden-Turtle.png`
- `artifacts/nomnomicon-fullset/KS-BS-76-Swordhead_s-Arena.png` — same as `public/cards/KS-BS-76-Swordhead_s-Arena.png`
- `artifacts/nomnomicon-fullset/KS-BS-77-Egg-of-Aeons.png` — same as `public/cards/KS-BS-77-Egg-of-Aeons.png`
- `artifacts/nomnomicon-fullset/KS-BS-78-Glaring-Obelisk.png` — same as `public/cards/KS-BS-78-Glaring-Obelisk.png`
- `artifacts/nomnomicon-fullset/KS-BS-79-Big-Red.png` — same as `public/cards/KS-BS-79-Big-Red.png`
- `artifacts/nomnomicon-fullset/KS-BS-80-Kaiju-Cookies.png` — same as `public/cards/KS-BS-80-Kaiju-Cookies.png`
- `artifacts/nomnomicon-fullset/KS-BS-81-Bubble-Crab-Chips.png` — same as `public/cards/KS-BS-81-Bubble-Crab-Chips.png`
- `artifacts/nomnomicon-fullset/KS-BS-82-Howler-Bar.png` — same as `public/cards/KS-BS-82-Howler-Bar.png`
- `artifacts/nomnomicon-fullset/KS-BS-83-Spicy-Swoodlez.png` — same as `public/cards/KS-BS-83-Spicy-Swoodlez.png`
- `artifacts/nomnomicon-fullset/KS-BS-84-Shroom-Burger.png` — same as `public/cards/KS-BS-84-Shroom-Burger.png`
- `artifacts/nomnomicon-fullset/KS-BS-85-Clown-Shark-Taiyaki.png` — same as `public/cards/KS-BS-85-Clown-Shark-Taiyaki.png`
- `artifacts/nomnomicon-fullset/KS-BS-86-Fried-Bubble-Crab.png` — same as `public/cards/KS-BS-86-Fried-Bubble-Crab.png`
- `artifacts/nomnomicon-fullset/KS-BS-87-Ralph_s-Arm.png` — same as `public/cards/KS-BS-87-Ralph_s-Arm.png`
- `artifacts/nomnomicon-fullset/KS-BS-88-Medkit.png` — same as `public/cards/KS-BS-88-Medkit.png`
- `artifacts/nomnomicon-fullset/KS-BS-89-Megaphone.png` — same as `public/cards/KS-BS-89-Megaphone.png`
- `artifacts/nomnomicon-fullset/KS-BS-90-Dino-Blood.png` — same as `public/cards/KS-BS-90-Dino-Blood.png`
- `artifacts/nomnomicon-fullset/KS-BS-91-Dragon-Scale.png` — same as `public/cards/KS-BS-91-Dragon-Scale.png`
- `artifacts/nomnomicon-fullset/KS-BS-92-Snake-Skin.png` — same as `public/cards/KS-BS-92-Snake-Skin.png`
- `artifacts/nomnomicon-fullset/KS-BS-93-Strong-Heart.png` — same as `public/cards/KS-BS-93-Strong-Heart.png`
- `artifacts/nomnomicon-fullset/KS-BS-94-Feather-Wings.png` — same as `public/cards/KS-BS-94-Feather-Wings.png`
- `artifacts/nomnomicon-fullset/KS-BS-95-Grandpa-Acorn.png` — same as `public/cards/KS-BS-95-Grandpa-Acorn.png`
- `artifacts/nomnomicon-fullset/KS-BS-96-Rocket-Pack.png` — same as `public/cards/KS-BS-96-Rocket-Pack.png`
- `artifacts/nomnomicon-fullset/KS-BS-97-Zoe_s-Holo-Ring.png` — same as `public/cards/KS-BS-97-Zoe_s-Holo-Ring.png`
- `artifacts/nomnomicon-fullset/KS-BS-98-Dino-Gauntlets.png` — same as `public/cards/KS-BS-98-Dino-Gauntlets.png`
- `artifacts/nomnomicon-fullset/KS-BS-99-Chef_s-Knife.png` — same as `public/cards/KS-BS-99-Chef_s-Knife.png`
- `artifacts/nomnomicon-fullset/KS-BS-100-Saw-Blade.png` — same as `public/cards/KS-BS-100-Saw-Blade.png`
- `artifacts/nomnomicon-fullset/KS-BS-101-Belmonti_s-Scepter.png` — same as `public/cards/KS-BS-101-Belmonti_s-Scepter.png`
- `artifacts/nomnomicon-fullset/KS-BS-102-Chatterbox.png` — same as `public/cards/KS-BS-102-Chatterbox.png`
- `artifacts/nomnomicon-fullset/KS-BS-103-Smoke-Shell.png` — same as `public/cards/KS-BS-103-Smoke-Shell.png`
- `artifacts/nomnomicon-fullset/KS-BS-104-Adrenaline-Rush.png` — same as `public/cards/KS-BS-104-Adrenaline-Rush.png`
- `artifacts/nomnomicon-fullset/KS-BS-105-Rampant-Research.png` — same as `public/cards/KS-BS-105-Rampant-Research.png`
- `artifacts/nomnomicon-fullset/KS-BS-106-Cosmic-Banishment.png` — same as `public/cards/KS-BS-106-Cosmic-Banishment.png`
- `artifacts/nomnomicon-fullset/KS-BS-107-Tag-Team.png` — same as `public/cards/KS-BS-107-Tag-Team.png`
- `artifacts/nomnomicon-fullset/KS-BS-108-Belmonti_s-Arcanum.png` — same as `public/cards/KS-BS-108-Belmonti_s-Arcanum.png`
- `artifacts/nomnomicon-fullset/KS-BS-109-Cliffview-Labs.png` — same as `public/cards/KS-BS-109-Cliffview-Labs.png`
- `artifacts/nomnomicon-fullset/KS-BS-110-Dino-Mart.png` — same as `public/cards/KS-BS-110-Dino-Mart.png`
- `artifacts/nomnomicon-fullset/KS-BS-111-Zoe_s-Garage.png` — same as `public/cards/KS-BS-111-Zoe_s-Garage.png`
- `artifacts/nomnomicon-fullset/KS-BS-112-Hush-Street-Alley.png` — same as `public/cards/KS-BS-112-Hush-Street-Alley.png`
- `artifacts/nomnomicon-fullset/KS-BS-113-Street-Top-Marketplace.png` — same as `public/cards/KS-BS-113-Street-Top-Marketplace.png`
- `artifacts/nomnomicon-fullset/KS-BS-114-Restful-Bonfire.png` — same as `public/cards/KS-BS-114-Restful-Bonfire.png`
- `artifacts/nomnomicon-fullset/KS-BS-115-Hunger_s-Edge-Lumber-Co_.png` — same as `public/cards/KS-BS-115-Hunger_s-Edge-Lumber-Co_.png`
- `artifacts/nomnomicon-fullset/KS-BS-116-Rain-Master_s-Canopy.png` — same as `public/cards/KS-BS-116-Rain-Master_s-Canopy.png`
- `artifacts/nomnomicon-fullset/KS-BS-117-Whispering-Swamplands.png` — same as `public/cards/KS-BS-117-Whispering-Swamplands.png`
- `artifacts/nomnomicon-fullset/KS-BS-118-Tangleroot-Ravine.png` — same as `public/cards/KS-BS-118-Tangleroot-Ravine.png`
- `artifacts/nomnomicon-fullset/KS-BS-119-Grove-of-Silence.png` — same as `public/cards/KS-BS-119-Grove-of-Silence.png`
- `artifacts/nomnomicon-fullset/KS-BS-120-Dock-City-Market.png` — same as `public/cards/KS-BS-120-Dock-City-Market.png`
- `artifacts/nomnomicon-fullset/KS-BS-121-Dark-and-Deep.png` — same as `public/cards/KS-BS-121-Dark-and-Deep.png`
- `artifacts/nomnomicon-fullset/KS-BS-122-Dockside-Kraken.png` — same as `public/cards/KS-BS-122-Dockside-Kraken.png`
- `artifacts/nomnomicon-fullset/KS-BS-123-Slippery-Caverns.png` — same as `public/cards/KS-BS-123-Slippery-Caverns.png`
- `artifacts/nomnomicon-fullset/KS-BS-124-Northstar-Barrier.png` — same as `public/cards/KS-BS-124-Northstar-Barrier.png`
- `artifacts/nomnomicon-fullset/KS-BS-125-Rockslide-Pass.png` — same as `public/cards/KS-BS-125-Rockslide-Pass.png`
- `artifacts/nomnomicon-fullset/KS-BS-126-Lightning-Jaw-Chasm.png` — same as `public/cards/KS-BS-126-Lightning-Jaw-Chasm.png`
- `artifacts/nomnomicon-fullset/KS-BS-127-Drakkenspear-Peak.png` — same as `public/cards/KS-BS-127-Drakkenspear-Peak.png`
- `artifacts/nomnomicon-fullset/KS-BS-128-Gemstone-Oasis.png` — same as `public/cards/KS-BS-128-Gemstone-Oasis.png`
- `artifacts/nomnomicon-fullset/KS-BS-129-Spiny-Gardens.png` — same as `public/cards/KS-BS-129-Spiny-Gardens.png`
- `artifacts/nomnomicon-fullset/KS-BS-130-Serpent_s-Ruins.png` — same as `public/cards/KS-BS-130-Serpent_s-Ruins.png`
- `artifacts/nomnomicon-fullset/KS-BS-131-Light-Marin.png` — same as `public/cards/KS-BS-131-Light-Marin.png`
- `artifacts/nomnomicon-fullset/KS-BS-132-Leo-Draxis.png` — same as `public/cards/KS-BS-132-Leo-Draxis.png`
- `artifacts/nomnomicon-fullset/KS-BS-133-Cathulhu.png` — same as `public/cards/KS-BS-133-Cathulhu.png`
- `artifacts/nomnomicon-fullset/KS-BS-134-Amplicat.png` — same as `public/cards/KS-BS-134-Amplicat.png`
- `artifacts/nomnomicon-fullset/KS-BS-135-Rio.png` — same as `public/cards/KS-BS-135-Rio.png`
- `artifacts/nomnomicon-fullset/KS-BS-136-Roland-1.png` — same as `public/cards/KS-BS-136-Roland-1.png`
- `artifacts/nomnomicon-fullset/KS-BS-137-Mako.png` — same as `public/cards/KS-BS-137-Mako.png`
- `artifacts/nomnomicon-fullset/KS-BS-138-Rocksnout.png` — same as `public/cards/KS-BS-138-Rocksnout.png`
- `artifacts/nomnomicon-fullset/KS-BS-139-Shrompy.png` — same as `public/cards/KS-BS-139-Shrompy.png`
- `artifacts/nomnomicon-fullset/KS-BS-140-Alpha-Bugadon.png` — same as `public/cards/KS-BS-140-Alpha-Bugadon.png`
- `artifacts/nomnomicon-fullset/KS-BS-141-Nomkey-Lord.png` — same as `public/cards/KS-BS-141-Nomkey-Lord.png`
- `artifacts/nomnomicon-fullset/KS-BS-142-Voltaraptor-Amos.png` — same as `public/cards/KS-BS-142-Voltaraptor-Amos.png`
- `artifacts/nomnomicon-fullset/KS-BS-143-Molediga-Ralph.png` — same as `public/cards/KS-BS-143-Molediga-Ralph.png`
- `artifacts/nomnomicon-fullset/KS-BS-144-Game-Ghost-Blue.png` — same as `public/cards/KS-BS-144-Game-Ghost-Blue.png`
- `artifacts/nomnomicon-fullset/KS-BS-145-Game-Ghost-Yellow.png` — same as `public/cards/KS-BS-145-Game-Ghost-Yellow.png`
- `artifacts/nomnomicon-fullset/KS-BS-146-Game-Ghost-Red.png` — same as `public/cards/KS-BS-146-Game-Ghost-Red.png`
- `artifacts/nomnomicon-fullset/KS-BS-147-Game-Ghost-Volta.png` — same as `public/cards/KS-BS-147-Game-Ghost-Volta.png`
- `artifacts/nomnomicon-fullset/KS-BS-148-Game-Ghost-BDB.png` — same as `public/cards/KS-BS-148-Game-Ghost-BDB.png`
- `artifacts/nomnomicon-fullset/KS-BS-149-Doka-the-Wild.png` — same as `public/cards/KS-BS-149-Doka-the-Wild.png`
- `artifacts/nomnomicon-fullset/KS-BS-150-Bugadon-ALT.png` — same as `public/cards/KS-BS-150-Bugadon-ALT.png`
- `artifacts/nomnomicon-fullset/KS-BS-151-Beta-3-ALT.png` — same as `public/cards/KS-BS-151-Beta-3-ALT.png`
- `artifacts/nomnomicon-fullset/KS-BS-152-Gamma-Bat-ALT.png` — same as `public/cards/KS-BS-152-Gamma-Bat-ALT.png`
- `artifacts/nomnomicon-fullset/KS-BS-153-Amos-Saurus-ALT.png` — same as `public/cards/KS-BS-153-Amos-Saurus-ALT.png`
- `artifacts/nomnomicon-fullset/KS-BS-154-Kangoroh-ALT.png` — same as `public/cards/KS-BS-154-Kangoroh-ALT.png`
- `artifacts/nomnomicon-fullset/KS-BS-155-Peanut-the-Runt-ALT.png` — same as `public/cards/KS-BS-155-Peanut-the-Runt-ALT.png`
- `artifacts/nomnomicon-fullset/KS-BS-156-Voltaraptor-ALT.png` — same as `public/cards/KS-BS-156-Voltaraptor-ALT.png`
- `artifacts/nomnomicon-fullset/KS-BS-157-Big-Daddy-Battleship-Boss-ALT.png` — same as `public/cards/KS-BS-157-Big-Daddy-Battleship-Boss-ALT.png`
- `artifacts/nomnomicon-fullset/KS-BS-158-Truth-Seeker-ALT.png` — same as `public/cards/KS-BS-158-Truth-Seeker-ALT.png`
- `artifacts/nomnomicon-fullset/KS-BS-159-Nomkey-ALT.png` — same as `public/cards/KS-BS-159-Nomkey-ALT.png`
- `artifacts/nomnomicon-fullset/KS-BS-160-Last-3-Acorns.png` — same as `public/cards/KS-BS-160-Last-3-Acorns.png`
- `artifacts/nomnomicon-fullset/KS-BS-161-Rain-Master-ALT.png` — same as `public/cards/KS-BS-161-Rain-Master-ALT.png`
- `artifacts/nomnomicon-fullset/KS-BS-162-Ralph-Branch-ALT.png` — same as `public/cards/KS-BS-162-Ralph-Branch-ALT.png`
- `artifacts/nomnomicon-fullset/KS-BS-163-Smandergeist-ALT.png` — same as `public/cards/KS-BS-163-Smandergeist-ALT.png`
- `artifacts/nomnomicon-fullset/KS-BS-164-Cactuarnasaur-ALT.png` — same as `public/cards/KS-BS-164-Cactuarnasaur-ALT.png`
- `artifacts/nomnomicon-fullset/KS-BS-165-Sir-Nameless_.png` — same as `public/cards/KS-BS-165-Sir-Nameless_.png`
- `artifacts/nomnomicon-fullset/KS-BS-166-Poji-King.png` — same as `public/cards/KS-BS-166-Poji-King.png`
- `artifacts/nomnomicon-fullset/KS-BS-167-Tamer-T.png` — same as `public/cards/KS-BS-167-Tamer-T.png`

### artifacts/rulebook-xobj (7 files, 7.6 MB)

- `artifacts/rulebook-xobj/p23-img0-xref259-2550x3300.png` — same as `artifacts/rulebook-hires/p23-xref259-2550x3300.png`
- `artifacts/rulebook-xobj/p23-img1-xref260-2550x3300.png` — same as `artifacts/rulebook-hires/p23-xref260-2550x3300.png`
- `artifacts/rulebook-xobj/p23-img2-xref261-2550x3300.png` — same as `artifacts/rulebook-hires/p23-xref261-2550x3300.png`
- `artifacts/rulebook-xobj/p23-img3-xref262-2550x3300.png` — same as `artifacts/rulebook-hires/p23-xref262-2550x3300.png`
- `artifacts/rulebook-xobj/p24-img0-xref268-2550x3300.png` — same as `artifacts/rulebook-hires/p24-xref268-2550x3300.png`
- `artifacts/rulebook-xobj/p24-img1-xref269-2550x3300.png` — same as `artifacts/rulebook-hires/p24-xref269-2550x3300.png`
- `artifacts/rulebook-xobj/p24-img2-xref270-2550x3300.png` — same as `artifacts/rulebook-hires/p24-xref270-2550x3300.png`
