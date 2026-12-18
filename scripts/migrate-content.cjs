// Additive migration. No document deletion and no userProgress writes.
// Dry run: node scripts/migrate-content.cjs <before.json> <plan.json>
// Apply: append --apply. Safe to resume after a partial batch failure.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const {isDeepStrictEqual} = require('node:util');
const {PROJECT,BASE,connect,list,objectToFields,normalizeFields} = require('./firestore.cjs');
async function main() {
  const before = JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
  const plan = JSON.parse(fs.readFileSync(process.argv[3],'utf8'));
  assert.equal(plan.project, PROJECT);
  const client = await connect();
  const community = await list(client,'communityWords');
  const signature = docs => docs.map(d=>`${d.name}:${d.updateTime}`).sort();
  assert.deepEqual(signature(community),signature(before.communityWords),'Community records changed; refresh backup and plan before continuing');
  const existing = new Map((await list(client,'words')).map(d=>[d.name,d]));
  const pending = [];
  for (const doc of plan.documents) {
    assert.ok(doc.name.startsWith(BASE+'/words/'));
    const current = existing.get(doc.name);
    if (current && isDeepStrictEqual(normalizeFields(current.fields),normalizeFields(doc.fields))) continue;
    if (doc.beforeUpdateTime) assert.equal(current?.updateTime,doc.beforeUpdateTime,'Record changed since backup: '+doc.name);
    else assert.ok(!current,'Unexpected existing record: '+doc.name);
    pending.push({update:{name:doc.name,fields:doc.fields},
      updateMask:{fieldPaths:Object.keys(doc.fields)},
      currentDocument:doc.beforeUpdateTime ? {updateTime:doc.beforeUpdateTime} : {exists:false}});
  }
  console.log(JSON.stringify({mode:process.argv.includes('--apply')?'apply':'dry-run',pending:pending.length,alreadyApplied:plan.documents.length-pending.length,counts:plan.counts}));
  if (!process.argv.includes('--apply')) return;
  for (let i=0;i<pending.length;i+=200) {
    await client.post(`${BASE}:commit`,{writes:pending.slice(i,i+200)});
    console.log(`Committed ${Math.min(i+200,pending.length)}/${pending.length}`);
  }
  const after = await list(client,'words');
  fs.writeFileSync(process.argv[3].replace(/\.json$/,'.verified.json'),JSON.stringify(after,null,2));
  const byName = new Map(after.map(d=>[d.name,d]));
  for (const doc of plan.documents) assert.deepEqual(normalizeFields(byName.get(doc.name)?.fields || {}),normalizeFields(doc.fields),'Read-back mismatch: '+doc.name);
  assert.deepEqual(signature(await list(client,'communityWords')),signature(before.communityWords),'Legacy content changed during migration');
  await client.post(`${BASE}:commit`,{writes:[{update:{name:BASE+'/migrationStatus/content_v2',fields:objectToFields({completed:true,recordCount:plan.documents.length,sectionCounts:plan.counts,sourceCommit:plan.sourceCommit})},updateTransforms:[{fieldPath:'completedAt',setToServerValue:'REQUEST_TIME'}]}]});
  console.log(`Verified all ${plan.documents.length} complete records against the plan.`);
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
