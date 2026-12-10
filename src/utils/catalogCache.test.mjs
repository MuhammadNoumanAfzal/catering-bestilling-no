import test from 'node:test';
import assert from 'node:assert/strict';
import { createCatalogCache } from './catalogCache.js';

test('deduplicates requests, expires entries and isolates authentication scopes', async () => {
 let time=0, calls=0; const cache=createCatalogCache(60,()=>time);
 const load=async()=>++calls;
 assert.deepEqual(await Promise.all([cache('v','user1',load),cache('v','user1',load)]),[1,1]);
 assert.equal(await cache('v','user1',load),1);
 time=61; assert.equal(await cache('v','user1',load),2);
 assert.equal(await cache('v','user2',load),3);
});
test('a failed request is never cached',async()=>{
 const cache=createCatalogCache(); let calls=0;
 await assert.rejects(cache('v','public',async()=>{calls++;throw Error('offline');}));
 assert.equal(await cache('v','public',async()=>++calls),2);
});
