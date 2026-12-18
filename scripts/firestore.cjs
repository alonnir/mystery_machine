// Uses the Firebase CLI's existing login; never writes credentials to a file.
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const PROJECT = 'mystery-machine-e6dc9';
const BASE = `projects/${PROJECT}/databases/(default)/documents`;
async function connect() {
  const root = process.env.FIREBASE_TOOLS_PATH || path.join(execFileSync('npm', ['root', '-g'], {encoding:'utf8'}).trim(), 'firebase-tools');
  const auth = require(path.join(root, 'lib/auth'));
  const options = {project:PROJECT, nonInteractive:true};
  auth.setActiveAccount(options, auth.selectAccount(undefined, process.cwd()));
  await require(path.join(root, 'lib/requireAuth')).requireAuth(options);
  const {Client} = require(path.join(root, 'lib/apiv2'));
  return new Client({urlPrefix:'https://firestore.googleapis.com', apiVersion:'v1'});
}
async function list(client, collection) {
  const docs = [];
  let pageToken;
  do {
    const result = (await client.get(`${BASE}/${collection}`, {queryParams:{pageSize:1000,...(pageToken ? {pageToken} : {})}})).body;
    docs.push(...(result.documents || []));
    pageToken = result.nextPageToken;
  } while (pageToken);
  return docs;
}
function decode(value) {
  if ('stringValue' in value) return value.stringValue;
  if ('integerValue' in value) return Number(value.integerValue);
  if ('doubleValue' in value) return value.doubleValue;
  if ('booleanValue' in value) return value.booleanValue;
  if ('nullValue' in value) return null;
  if ('timestampValue' in value) return value.timestampValue;
  if ('arrayValue' in value) return (value.arrayValue.values || []).map(decode);
  if ('mapValue' in value) return fieldsToObject(value.mapValue.fields || {});
  throw new Error('Unsupported Firestore type: ' + Object.keys(value));
}
const fieldsToObject = fields => Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,decode(v)]));
function encode(value) {
  if (value === null) return {nullValue:null};
  if (typeof value === 'string') return {stringValue:value};
  if (typeof value === 'boolean') return {booleanValue:value};
  if (typeof value === 'number') return Number.isInteger(value) ? {integerValue:String(value)} : {doubleValue:value};
  if (Array.isArray(value)) {
    if (value.some(Array.isArray)) throw new Error('Firestore does not support nested arrays');
    return {arrayValue:{values:value.map(encode)}};
  }
  if (value && typeof value === 'object') return {mapValue:{fields:objectToFields(value)}};
  throw new Error('Unsupported value: ' + value);
}
const objectToFields = value => Object.fromEntries(Object.entries(value).map(([k,v])=>[k,encode(v)]));
function normalizeValue(value) {
  if ('arrayValue' in value) return {arrayValue:{values:(value.arrayValue.values || []).map(normalizeValue)}};
  if ('mapValue' in value) return {mapValue:{fields:normalizeFields(value.mapValue.fields || {})}};
  return value;
}
const normalizeFields = fields => Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,normalizeValue(v)]));
module.exports = {PROJECT, BASE, connect, list, decode, encode, fieldsToObject, objectToFields, normalizeFields};
