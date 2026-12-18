// Local-only fixture server. Firebase is mocked here; production HTML has no test bypass.
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const {fieldsToObject} = require('./firestore.cjs');
const root = path.resolve(__dirname,'..');
const plan = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const records = plan.documents.map(doc => ({id:doc.name.split('/').pop(),data:fieldsToObject(doc.fields)}));
const snapshot = docs => ({docs:docs.map(d=>({id:d.id,exists:true,data:()=>d.data})),empty:!docs.length,size:docs.length,forEach(cb){this.docs.forEach(cb)}});
function fixture(records, scenario) {
    window.__testWrites = [];
    window.__records = records;
    const snapshot = docs => ({docs:docs.map(d=>({id:d.id,exists:true,data:()=>d.data})),empty:!docs.length,size:docs.length,forEach(cb){this.docs.forEach(cb)}});
    function reference(parts) {
        return {
            id:parts.at(-1), path:parts.join('/'),
            doc(id){return reference([...parts,id])},
            collection(id){return reference([...parts,id])},
            where(){return this},limit(){return this},
            async get(){
                if(parts.join('/')==='words') {
                    if(scenario==='error') throw new Error('Fixture unavailable');
                    return snapshot(scenario==='empty' ? [] : records);
                }
                if(parts[0]==='words') {const r=records.find(r=>r.id===parts[1]);return {exists:!!r,data:()=>r?.data};}
                if(parts[0]==='allowedUsers')return snapshot([{id:'allowed',data:{email:'fixture@example.test'}}]);
                if(parts.length===3)return snapshot([{id:'abdicate',data:{attempts:3,correct:2,starred:true}}]);
                return {exists:false,data:()=>({})};
            },
            async set(data,options){window.__testWrites.push({path:this.path,data,options})},
            async update(data){window.__testWrites.push({path:this.path,data});const r=records.find(r=>r.id===this.id);if(r)Object.assign(r.data,data);}
        };
    }
    const db = {collection:id=>reference([id]),enablePersistence:async()=>{},runTransaction:async fn=>fn({get:r=>r.get(),set(r,data){window.__testWrites.push({path:r.path,data}); records.push({id:r.id,data});}})};
    const user = {uid:'fixture-user',email:'fixture@example.test'};
    const auth = {currentUser:user,onAuthStateChanged(cb){setTimeout(()=>cb(user),0)},signOut:async()=>{},signInWithPopup:async()=>{}};
    window.firebase = {initializeApp(){},auth:()=>auth,firestore:()=>db};
    window.firebase.auth.GoogleAuthProvider = function(){};
    window.firebase.firestore.FieldValue = {serverTimestamp:()=>({fixtureTimestamp:true})};
    window.enrichWordWithAI = async(data,id)=>{
        const details = ContentStore.details(data.section,{etymology:'Fixture origin',examples:['A fixture example.'],synonyms:['test']});
        await db.collection('words').doc(id).update(details);
        window.updateContentDetails(id,details);
        return details;
    };
}
http.createServer((req,res)=>{
    const url = new URL(req.url,'http://localhost');
    if(url.pathname==='/' || url.pathname==='/index.html') {
        let html = fs.readFileSync(path.join(root,'index.html'),'utf8');
        html = html.replace(/<script src="https:\/\/www.gstatic.com[^>]*><\/script>/g,'')
            .replace(/<script type="module">[\s\S]*?<\/script>/g,'')
            .replace(/<link[^>]*href="https:[^>]*>/g,'')
            .replace('<script src="content-store.js"></script>', '<script src="content-store.js"></script><script>('+fixture.toString()+')('+JSON.stringify(records)+','+JSON.stringify(url.searchParams.get('scenario'))+');</script>')
            .replace("navigator.serviceWorker.register('sw.js')", "Promise.resolve({})");
        res.setHeader('Content-Type','text/html');res.end(html);return;
    }
    const file = path.resolve(root,'.'+decodeURIComponent(url.pathname));
    if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
    const mime = {'.js':'text/javascript','.json':'application/json','.png':'image/png','.mp3':'audio/mpeg'};
    res.setHeader('Content-Type',mime[path.extname(file)]||'text/plain');res.end(fs.readFileSync(file));
}).listen(8765,'127.0.0.1',()=>console.log('Fixture game: http://127.0.0.1:8765'));
