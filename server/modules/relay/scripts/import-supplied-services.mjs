// Adds the supplied SMMQuality service list to Relay's database (only missing IDs).
//   MONGODB_URI_RELAY=... node modules/relay/scripts/import-supplied-services.mjs
import mongoose from '../db/mongoose.js';
import { readFile } from 'node:fs/promises';
import { Service } from '../service-model.js';
const data = JSON.parse(await readFile(new URL('../data/supplied-services.json', import.meta.url), 'utf8'));
if (!process.env.MONGODB_URI_RELAY) throw new Error('MONGODB_URI_RELAY is not configured.');
if (!Array.isArray(data) || data.length !== 185 || new Set(data.map(x => x.serviceId)).size !== data.length || data.some(x => !x.serviceId || !x.name || x.name.length > 200)) throw new Error('Invalid service list.');
try {
  await mongoose.connect(process.env.MONGODB_URI_RELAY, {serverSelectionTimeoutMS:10000});
  const existing = await Service.find({serviceId: {$in: data.map(x=>x.serviceId)}}).select('serviceId name active').lean();
  const byId = new Map(existing.map(item => [item.serviceId, item]));
  const fresh = data.filter(item => !byId.has(item.serviceId));
  let added=0;
  if (fresh.length) { const result=await Service.bulkWrite(fresh.map(item=>({updateOne:{filter:{serviceId:item.serviceId},update:{$setOnInsert:{...item,active:true}},upsert:true}})), {ordered:false}); added=result.upsertedCount; }
  const stored = await Service.find({serviceId: {$in:data.map(x=>x.serviceId)}}).select('serviceId').lean();
  console.log(JSON.stringify({supplied:data.length,alreadyPresent:existing.length,added,verified:stored.length,inactiveExisting:existing.filter(x=>!x.active).length,conflictingNames:existing.filter(x=>x.name!==data.find(d=>d.serviceId===x.serviceId)?.name).length}));
  if (stored.length !== data.length) process.exitCode=1;
} catch (error) { console.error(`Service import failed: ${error.name}`); process.exitCode=1; }
finally { await mongoose.disconnect(); }
