// Build an offline plan from a Firestore backup and the original version in Git.
// Usage: node scripts/plan-content-migration.cjs <backup.json> <plan.json>
const fs = require('node:fs');
const vm = require('node:vm');
const {execFileSync} = require('node:child_process');
const {BASE, fieldsToObject, objectToFields} = require('./firestore.cjs');
const SOURCE = 'a47f35315da7b453c9f2f49d56c02e9778748ee1';
const readOriginal = file => execFileSync('git', ['show', `${SOURCE}:${file}`], {encoding:'utf8',maxBuffer:5e6});
const html = readOriginal('index.html');
const context = vm.createContext({});
const names = ['vocabulary','wordSynonyms','wordAntonyms','latinTerms','sayingsIdioms','britVsAmericanVocab','britVsAmericanSpelling','aVsBComparisons','wordDetails','latinDetails','sayingsDetails','britamDetails'];
vm.runInContext(html.slice(html.indexOf('        const vocabulary ='),html.indexOf('        // Game state')) + '\n' + readOriginal('word_details.js') + '\nthis.data = {' + names.join(',') + '};', context);
const d = JSON.parse(JSON.stringify(context.data));
const before = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const planned = new Map();
const slug = word => word.toLowerCase().replace(/\s+/g,'_');
const clean = word => slug(word).replace(/[^a-z0-9_]/g,'');
function add(id, data, existing) {
  if (planned.has(id)) throw new Error('Duplicate document ID: ' + id);
  const fields = {...objectToFields({schemaVersion:2, source:'built-in',...data}),...(existing?.fields || {})};
  // Required migration fields take precedence; all original fields otherwise survive.
  fields.schemaVersion = {integerValue:'2'};
  fields.section = {stringValue:data.section};
  fields.progressId = {stringValue:data.progressId || id};
  planned.set(id, {name:`${BASE}/words/${id}`,fields,...(existing ? {beforeUpdateTime:existing.updateTime} : {})});
}
const base = new Map(Object.entries(d.vocabulary).flatMap(([category,words])=>words.map(w=>[slug(w.word),{...w,category}])));
for (const doc of before.words) {
  const existing = fieldsToObject(doc.fields);
  const id = doc.name.split('/').pop();
  const seed = base.get(id) || {};
  add(id, {...seed,...d.wordDetails[existing.word], section:'vocabulary',
    ...(d.wordSynonyms[existing.word] ? {quizSynonym:d.wordSynonyms[existing.word]} : {}),
    ...(d.wordAntonyms[existing.word] ? {quizAntonym:d.wordAntonyms[existing.word]} : {})}, doc);
  base.delete(id);
}
for (const [id,w] of base) add(id,{...w,...d.wordDetails[w.word],section:'vocabulary',
  ...(d.wordSynonyms[w.word] ? {quizSynonym:d.wordSynonyms[w.word]} : {}),
  ...(d.wordAntonyms[w.word] ? {quizAntonym:d.wordAntonyms[w.word]} : {})});
for (const w of d.latinTerms) add('latin_'+slug(w.word), {...w,...d.latinDetails[w.word],section:'latin',category:'latin',progressId:slug(w.word)});
for (const w of d.sayingsIdioms) add('saying_'+clean(w.word), {...w,...d.sayingsDetails[w.word],section:'sayings',category:w.origin||'Other',progressId:clean(w.word)});
for (const [kind,pairs] of [['vocab',d.britVsAmericanVocab],['spelling',d.britVsAmericanSpelling]]) {
  for (const w of pairs) {
    const id = (kind === 'vocab' ? 'ba_' : 'bs_') + clean(w.british);
    add(id,{...w,...d.britamDetails[w.british],word:w.british,definition:w.american,section:'britam',category:kind});
  }
}
for (const [key,comp] of Object.entries(d.aVsBComparisons)) add('avsb_'+key, {
  word:comp.title,definition:comp.rows.map(r=>r[0]).join(', '),section:'avsb',category:'avsb',compKey:key,
  comparison:{...comp,rows:comp.rows.map(cells=>({cells}))}
});
for (const doc of before.communityWords || []) {
  const w = fieldsToObject(doc.fields);
  const legacyId = doc.name.split('/').pop();
  let progressId = clean(w.word) + '_community';
  if (w.section === 'latin') progressId = slug(w.word);
  if (w.section === 'sayings') progressId = clean(w.word);
  if (w.section === 'britam') progressId = 'ba_' + clean(w.word);
  const details = {vocabulary:d.wordDetails,latin:d.latinDetails,sayings:d.sayingsDetails,britam:d.britamDetails}[w.section]?.[w.word] || {};
  const record = {schemaVersion:2,source:'community',community:true,legacyCommunityId:legacyId,progressId,
    category:w.section === 'sayings' ? (w.origin || 'Other') : w.section === 'britam' ? 'vocab' : w.category || w.section,
    ...details,...w.enriched};
  const fields = {...objectToFields(record),...doc.fields,...(doc.fields.enriched?.mapValue.fields || {})};
  delete fields.enriched;
  planned.set('community_'+legacyId,{name:`${BASE}/words/community_${legacyId}`,fields,legacyUpdateTime:doc.updateTime});
}
const documents = [...planned.values()];
const counts = {};
for (const doc of documents) {
  const w = fieldsToObject(doc.fields);
  if (!w.word || !w.definition || !w.section || !w.progressId) throw new Error('Incomplete record: '+doc.name);
  counts[w.section]=(counts[w.section]||0)+1;
}
const presentNames = new Set(documents.filter(doc=>doc.fields.section.stringValue === 'vocabulary').map(doc=>doc.fields.word.stringValue));
const unmatchedDetails = Object.keys(d.wordDetails).filter(name=>!presentNames.has(name));
if (unmatchedDetails.length) throw new Error('Unmatched word details: ' + unmatchedDetails.join(', '));
fs.writeFileSync(process.argv[3],JSON.stringify({project:'mystery-machine-e6dc9',sourceCommit:SOURCE,counts,documents},null,2));
console.log(JSON.stringify({total:documents.length,counts,unmatchedDetails},null,2));
