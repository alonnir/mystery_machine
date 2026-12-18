const fs=require('node:fs');
const assert=require('node:assert/strict');
const {connect,list}=require('./firestore.cjs');
async function main(){
  const client=await connect();
  const users=await list(client,'userProgress');
  const docs=[...users];
  for(const user of users) docs.push(...await list(client,'userProgress/'+user.name.split('/').pop()+'/words'));
  docs.sort((a,b)=>a.name.localeCompare(b.name));
  const file=process.argv[2];
  if(process.argv.includes('--verify')) assert.deepEqual(docs,JSON.parse(fs.readFileSync(file,'utf8')),'User progress changed');
  else {if(fs.existsSync(file))throw new Error('Refusing to overwrite progress backup');fs.writeFileSync(file,JSON.stringify(docs,null,2));}
  console.log(`${process.argv.includes('--verify')?'Verified unchanged':'Backed up'} ${docs.length} progress documents.`);
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
