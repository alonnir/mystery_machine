const assert = require('node:assert/strict');
const fs = require('node:fs');
const {chromium} = require(process.env.PLAYWRIGHT_PATH || 'playwright');
async function main(){
  fs.mkdirSync('../test-artifacts/regression',{recursive:true});
  const browser=await chromium.launch({headless:true});
  const page=await browser.newPage({viewport:{width:1100,height:950}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:8765');
  await page.waitForSelector('#gameContainer.unlocked');
  assert.deepEqual(await page.evaluate(()=>JSON.parse(render_game_to_text()).contentCounts),{vocabulary:594,latin:28,sayings:65,britam:123,avsb:16});
  // Detail cards use each record's data, including the two words in the user's screenshots.
  for(const name of ['Abdicate','Inculcate']){
    await page.evaluate(name=>{currentSection='vocabulary';currentWords=[allWordsFlat.find(w=>w.word===name&&!w.community)];currentIndex=0;showWordDetail(0)},name);
    const detail=page.locator('.word-info-overlay');
    assert.ok((await detail.innerText()).includes('ETYMOLOGY'));
    assert.equal(await detail.locator('.detail-examples-list li').count(),3);
    if(name==='Inculcate')assert.ok((await detail.innerText()).includes('tread or press in'));
    await page.screenshot({path:`../test-artifacts/regression/${name.toLowerCase()}.png`});
    await detail.locator('.word-detail-close').click();
    assert.equal(await page.locator('#addWordOverlay').count(),1);
    assert.equal(await page.locator('.word-info-overlay').count(),0);
  }
  // Reloading content must not append duplicate community entries.
  await page.evaluate(async()=>{await loadWordsFromFirestore();await loadWordsFromFirestore()});
  assert.equal(await page.evaluate(()=>allWordsFlat.length),594);
  // Play every section and the word-relation modes from the migrated records.
  for(const [section,mode] of [['vocabulary','flashcard'],['vocabulary','multiple'],['vocabulary','synonym'],['vocabulary','opposite'],['vocabulary','fillblank'],['latin','flashcard'],['sayings','flashcard'],['britam','britam'],['britam','amtobrit'],['avsb','flashcard']]){
    await page.evaluate(({section,mode})=>{backToMenu();document.getElementById('sectionFilter').value=section;switchSection();startGame(mode)},{section,mode});
    assert.ok(await page.evaluate(()=>currentWords.length>0));
    const body=await page.locator('#gameContent').innerText();
    assert.ok(body.trim().length>10,`${section}/${mode} rendered no content`);
    assert.ok(!body.includes('undefined'),`${section}/${mode} has missing content`);
    if(section==='avsb') {
      assert.ok(body.includes('Aspect') || body.includes('Context'));
      await page.locator('#flipCard').click();
      await page.screenshot({path:'../test-artifacts/regression/comparison.png',animations:'disabled'});
    }
  }
  // Saved progress still attaches to the original document key.
  await page.evaluate(()=>{backToMenu();currentSection='vocabulary';document.getElementById('sectionFilter').value='vocabulary';switchSection();startGame('flashcard');currentWords[0]=allWordsFlat.find(w=>w.id==='abdicate');currentIndex=0;nextQuestion();moveToNext(true)});
  assert.ok(await page.evaluate(()=>window.__testWrites.some(w=>w.path==='userProgress/fixture-user/words/abdicate')));
  // New records and their enrichment both go to words; duplicates are rejected.
  await page.evaluate(()=>{backToMenu();showAddWord()});
  await page.fill('#addWord_word','Zyzzogeton');
  await page.fill('#addWord_definition','A fixture test entry.');
  await page.evaluate(()=>submitWord());
  await page.waitForFunction(()=>document.getElementById('addWordMessage').textContent.includes('enriched'));
  const writes=await page.evaluate(()=>window.__testWrites.filter(w=>w.path.startsWith('words/')));
  assert.equal(writes.length,2);
  assert.equal(writes[0].path,writes[1].path);
  assert.ok(writes[1].data.etymology);
  assert.equal(await page.evaluate(()=>allWordsFlat.filter(w=>w.word==='Zyzzogeton').length),1);
  // Same record is now available in its category and detail view.
  assert.ok(await page.evaluate(()=>Object.values(firebaseWordsCache).flat().some(w=>w.word==='Zyzzogeton' && w.etymology==='Fixture origin')));
  await page.evaluate(()=>submitWord());
  assert.ok((await page.locator('#addWordMessage').innerText()).includes('already exists'));
  assert.equal(await page.evaluate(()=>window.__testWrites.filter(w=>w.path.startsWith('communityWords/')).length),0);
  // Loading failures must leave the game locked with a useful message, not an empty game.
  for(const scenario of ['empty','error']) {
    await page.goto('http://127.0.0.1:8765/?scenario='+scenario);
    await page.waitForSelector('#errorMessage.show');
    assert.equal(await page.locator('#gameContainer.unlocked').count(),0);
  }
  assert.deepEqual(errors,[]);
  await browser.close();
  console.log('Browser regression passed: five sections, rich details, quizzes, stable progress IDs, repeat loads, add/enrich/duplicate handling, and empty/offline error handling.');
}
main().catch(e=>{console.error(e);process.exit(1)});
