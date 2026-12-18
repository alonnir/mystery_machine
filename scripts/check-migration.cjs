const fs = require('node:fs');
const assert = require('node:assert/strict');
const {fieldsToObject} = require('./firestore.cjs');
const before=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const plan=JSON.parse(fs.readFileSync(process.argv[3],'utf8'));
const byId=new Map(plan.documents.map(d=>[d.name.split('/').pop(),d]));
for(const doc of before.words) {
  const after=byId.get(doc.name.split('/').pop());
  for(const [key,value] of Object.entries(doc.fields)) assert.deepEqual(after.fields[key],value,`Changed original ${key}: ${doc.name}`);
}
for(const doc of before.communityWords) {
  const after=byId.get('community_'+doc.name.split('/').pop());
  for(const [key,value] of Object.entries(doc.fields)) {
    if(key==='enriched') {
      for(const [field,detailValue] of Object.entries(value.mapValue.fields)) assert.deepEqual(after.fields[field],detailValue,`Lost enrichment ${field}: ${doc.name}`);
    } else assert.deepEqual(after.fields[key],value,`Changed community ${key}: ${doc.name}`);
  }
}
const abdicate=fieldsToObject(byId.get('abdicate').fields);
const inculcate=fieldsToObject(byId.get('inculcate').fields);
assert.ok(abdicate.etymology && abdicate.examples.length && abdicate.synonyms.length);
assert.equal(inculcate.etymology,'From Latin inculcare — to tread or press in.');
assert.equal(inculcate.examples.length,3);
assert.equal(new Set(plan.documents.map(d=>d.name)).size,plan.documents.length);
console.log(`Validated ${before.words.length} existing words, ${before.communityWords.length} community entries, and ${plan.documents.length} unique target records.`);
