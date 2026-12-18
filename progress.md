Original prompt: right. let's do that. let's put everything in one place.

Consolidate Vocabulary Dojo learning content in Firebase, preserving existing words and user progress. Update the game so its complete records come from Firestore.

## Progress
- Cloned the current GitHub repository. Existing Firebase CLI login can access mystery-machine-e6dc9.
- Investigating all content sections, Firestore rules, and current records before preparing an additive migration.
- Prepared 826 complete records (594 vocabulary, 28 Latin, 65 sayings, 123 British/American, 16 comparisons).
- Preservation checks confirm all 575 original Firestore words and 20 community entries retain their data. Backed up 202 progress documents.
- Replaced embedded datasets with Firestore-only content loading and routed additions/enrichment to the same records. Preserved progress IDs.
- Seven unit checks and browser regression passed; completing final verification after the final audio/export and example-source changes.
- No production data or deployed code changed yet. Next: apply verified migration, freeze legacy community writes, publish, and verify live data and deployment.
