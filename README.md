# Vocabulary Dojo

Game: https://alonnir.github.io/mystery_machine/

## Where content lives

All active learning content lives in the `words` collection in Firebase project
`mystery-machine-e6dc9`. The game reads complete records from Firestore. Edit a
record in Firebase to change its definition, examples, etymology, synonyms,
pronunciation, or other details. Reload the game to pick up changes.

Each record has `section` (`vocabulary`, `latin`, `sayings`, `britam`, or `avsb`),
`word`, `definition`, `category`, `schemaVersion: 2`, and the descriptive fields
shown in the game. Enrichment fields are directly on the same document.
Comparison tables use `comparison.rows[].cells` because Firestore does not
support arrays directly inside arrays.

`progressId` preserves the key used by existing learning history, independently
of the content document ID. Do not change it when editing a word. Progress,
stars, and preferences remain in `userProgress`; access remains in `allowedUsers`.
The old `communityWords` collection is a read-only historical archive and is
not loaded by the game. New entries and AI enrichment both write to `words`.
Existing duplicate community submissions are preserved as separate records,
with their original definitions and progress keys. The app rejects new duplicate
submissions within the same section.

There is no embedded vocabulary or enrichment dataset in the deployed app.
Firestore's existing device cache supplies previously loaded content offline;
a new device must load the game online at least once. Audio files are generated
media assets in `audio/`, with browser speech as a fallback.

## Export or regenerate pronunciation audio

With Node and the Firebase CLI installed and signed in:

```sh
node scripts/export-content.cjs > content.local.json
node scripts/export-content.cjs --audio > audio-content.local.json
python generate_audio_ci.py audio-content.local.json
```

The Python generator requires `edge-tts`. The manual GitHub Actions audio
workflow accepts the `--audio` export as its `content_json` input; it has no
separate hardcoded word list or Firebase credentials.

## Migration and recovery

The December 2026 migration combines the existing Firestore words and community
entries with the content from Git commit
`a47f35315da7b453c9f2f49d56c02e9778748ee1`. Original data is available in the
pre-migration backup supplied with the migration, and source history remains in
Git. Do not run the historical migration against an already edited database.

```sh
node scripts/plan-content-migration.cjs BEFORE.json PLAN.json
node scripts/check-migration.cjs BEFORE.json PLAN.json
node scripts/migrate-content.cjs BEFORE.json PLAN.json          # dry run
node scripts/migrate-content.cjs BEFORE.json PLAN.json --apply
```

The migration uses update-time preconditions, never deletes records, never
writes user progress, and reads every resulting document back for verification.
Do not roll back only the website: the old client expects a different content
layout. Use the pre-migration database and source backups together if recovery
is needed, retaining any subsequent additions.

## Checks

```sh
node --test tests/content.test.cjs
node scripts/test-server.cjs PLAN.json
PLAYWRIGHT_PATH=/path/to/playwright node scripts/test-browser.cjs
```

The local test server injects a Firebase fixture and never writes production
data. The production page contains no test login or bypass.
🤫
