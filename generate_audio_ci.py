#!/usr/bin/env python3
"""Generate pronunciation audio for all vocabulary words using Microsoft Edge TTS.
Designed to run in GitHub Actions CI environment. Free, no API key needed."""

import asyncio
import os
import edge_tts

VOICE = "en-GB-RyanNeural"  # British male - warm and clear
OUTPUT_DIR = "audio"

def load_words():
    import json
    import sys
    if len(sys.argv) != 2:
        raise SystemExit('Usage: python generate_audio_ci.py <firestore-content-export.json>')
    with open(sys.argv[1], encoding='utf-8') as source:
        records = json.load(source)
    return sorted({record['word'] for record in records if record.get('section') in ('vocabulary', 'latin')})


def word_to_id(word):
    return word.lower().replace(" ", "_").replace("-", "_")

async def generate_audio(word):
    word_id = word_to_id(word)
    filepath = os.path.join(OUTPUT_DIR, f"{word_id}.mp3")

    if os.path.exists(filepath):
        print(f"  Skipping {word} (already exists)")
        return True

    try:
        communicate = edge_tts.Communicate(word, VOICE)
        await communicate.save(filepath)
        size = os.path.getsize(filepath)
        print(f"  ✓ {word} ({size} bytes)")
        return True
    except Exception as e:
        print(f"  ✗ {word} — Error: {e}")
        return False

async def main():
    os.makedirs(OUTPUT_DIR, exist_ok=True)

    words = load_words()
    total = len(words)
    success = 0
    failed = 0

    print(f"Generating audio for {total} words...")
    print(f"Voice: {VOICE} (British English)")
    print(f"Output: {OUTPUT_DIR}/")
    print()

    for i, word in enumerate(words):
        print(f"[{i+1}/{total}]", end="")
        if await generate_audio(word):
            success += 1
        else:
            failed += 1

    print()
    print(f"Done! {success} succeeded, {failed} failed out of {total}")
    if success == 0:
        exit(1)

if __name__ == "__main__":
    asyncio.run(main())
