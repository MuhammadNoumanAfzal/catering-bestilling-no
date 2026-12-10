import test from 'node:test';
import assert from 'node:assert/strict';
import { FETCH_HOME_DATA_QUERY } from './homeQueries.js';

test('homepage requests location-filtered vendors once without repeated service areas',()=>{
 assert.equal((FETCH_HOME_DATA_QUERY.match(/\bvendors\s*\(/g)||[]).length,1);
 assert.doesNotMatch(FETCH_HOME_DATA_QUERY,/\bserviceAreas\b|featured:\s*vendors|popularVendors:\s*vendors/);
 const productPart=FETCH_HOME_DATA_QUERY.split('popularProducts:')[1];
 assert.doesNotMatch(productPart,/serviceAreas|menuCategories|deliverySettings|businessSettings/);
 assert.match(FETCH_HOME_DATA_QUERY,/vendors\(postCode:\s*\$postCode,\s*areaName:\s*\$areaName\)/);
});
