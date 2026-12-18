const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const Content = require('../content-store.js');
const {encode,decode} = require('../scripts/firestore.cjs');
const word = {schemaVersion:2,section:'vocabulary',word:'Inculcate',definition:'Instil an idea.',etymology:'Latin',examples:['An example.'],progressId:'old_progress_id'};
test('records preserve rich fields and existing progress IDs independently of document IDs',()=>{
  const result = Content.record('new_document',word);
  assert.equal(result.id,'old_progress_id');assert.equal(result.firestoreId,'new_document');
  assert.equal(result.etymology,'Latin');assert.deepEqual(result.examples,['An example.']);
});
test('reject partially migrated or malformed content instead of silently serving partial records',()=>{
  assert.throws(()=>Content.record('id',{word:'Inculcate'}));
  assert.throws(()=>Content.record('id',{...word,section:'unknown'}));
});
test('grouping keeps sections separate and repeated loads do not accumulate records',()=>{
  const records=[Content.record('1',word),Content.record('2',{...word,section:'latin'})];
  assert.equal(Content.group(records).vocabulary.length,1);
  assert.equal(Content.group(records).latin.length,1);
  assert.equal(Content.group(records).vocabulary.length,1);
});
test('duplicate keys normalize case and whitespace and keep slashes out of document paths',()=>{
  assert.equal(Content.newId('vocabulary',' Inculcate '),Content.newId('vocabulary','inculcate'));
  assert.ok(!Content.newId('sayings','and/or').includes('/'));
  assert.notEqual(Content.newId('latin','a'),Content.newId('vocabulary','a'));
});
test('AI enrichment cannot replace IDs, ownership or definitions; sayings keep similar expressions',()=>{
  assert.deepEqual(Content.details('sayings',{word:'Wrong',progressId:'wrong',definition:'Wrong',similarExpressions:['Related'],examples:'bad type',tone:'Informal'}),{similarExpressions:['Related'],tone:'Informal'});
});
test('Firestore comparison format supports tables without nested arrays',()=>{
  const comparison={headers:['A','B'],rows:[{cells:['one','two']}],count:2};
  assert.deepEqual(decode(encode(comparison)),comparison);
  assert.throws(()=>encode([['nested']]));
});
test('classic app script parses and has no bundled content source or legacy collection reads',()=>{
  const html=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
  const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  for (const script of scripts) new vm.Script(script[1]);
  assert.ok(!/word_details\.js|collection\('communityWords'\)|const vocabulary\s*=/.test(html));
  assert.ok(html.includes("db.collection('words').doc(firestoreDocId).update"));
});
