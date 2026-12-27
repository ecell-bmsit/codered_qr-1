import test from 'node:test';
import assert from 'node:assert/strict';
import {DESIGNS,designAfter} from '../src/timerDesign.js';

test('the CR logo steps through all three timer designs and returns to the first',()=>{
  const seen=[DESIGNS[0]];
  for(let i=0;i<3;i++)seen.push(designAfter(seen.at(-1)));
  assert.deepEqual(seen,['cabinet','doomsday','desert','cabinet']);
});
