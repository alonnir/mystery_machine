// Export the live canonical content using your Firebase CLI login.
// --audio emits just the fields required by the pronunciation generator.
const {connect,list,fieldsToObject}=require('./firestore.cjs');
(async()=>{
  const docs=await list(await connect(),'words');
  const records=docs.map(doc=>({firestoreId:doc.name.split('/').pop(),...fieldsToObject(doc.fields)}));
  const result=process.argv.includes('--audio')
    ? records.filter(w=>['vocabulary','latin'].includes(w.section)).map(({word,section})=>({word,section}))
    : records;
  process.stdout.write(JSON.stringify(result,null,2)+'\n');
})().catch(e=>{console.error(e.message);process.exitCode=1});
