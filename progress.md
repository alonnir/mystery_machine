Original prompt: right. let's do that. let's put everything in one place.

Consolidate Vocabulary Dojo learning content in Firebase, preserving existing words and user progress. Update the game so its complete records come from Firestore.

## Progress
- Cloned the current GitHub repository. Existing Firebase CLI login can access mystery-machine-e6dc9.
- Inspected all content sections, Firestore rules, and current records before preparing an additive migration.
- Prepared 826 complete records (594 vocabulary, 28 Latin, 65 sayings, 123 British/American, 16 comparisons).
- Preservation checks confirm all 575 original Firestore words and 20 community entries retain their data. Backed up 202 progress documents.
- Replaced embedded datasets with Firestore-only content loading and routed additions/enrichment to the same records. Preserved progress IDs.
- Seven unit checks, browser regression, Playwright smoke run, screenshot inspection, syntax checks, and Firestore rules compilation passed after the final changes.
- Deployed Firestore rules, making the legacy community collection read-only. Applied and read back all 826 complete records; all 202 saved progress documents were unchanged.
- Merged PR #2 and deployed commit 85ace1072f542eed0a036176aee8c9e99c1b8fcd through GitHub Pages on 2026-12-18.
- After the interrupted browser check and reboot, verified GitHub Pages reported a successful build, all three live application files matched the tested release byte-for-byte, and a read-only migration check found all 826 records already applied with none pending.
- The recovery ZIP passed its integrity check. Authenticated UI behavior was tested with local fixtures; the live signed-in browser check was interrupted and is not claimed as verified.
- Migration complete. No outstanding implementation tasks. Edit active content in Firestore `words`; retain `progressId` when editing.
