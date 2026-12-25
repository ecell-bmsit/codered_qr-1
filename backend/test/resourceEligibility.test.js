const test=require('node:test');
const assert=require('node:assert/strict');
process.env.SUPABASE_URL='https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY='test-service-role-key';
process.env.JWT_SECRET='test-jwt-secret-that-is-long-enough';
const {resourceEligibility}=require('../src/routes/nfc');

const bag={id:'bag',name:'Sleeping bag',category:'accommodation',total_quantity:80,distributed_quantity:10};
const meal={id:'meal',name:'Day 1 lunch',category:'food',total_quantity:200,distributed_quantity:40};
const coffee={id:'coffee',name:'Coffee',category:'coffee',total_quantity:300,distributed_quantity:12};

test('a returned team sleeping bag can be issued again',()=>{
  const afterReturn=resourceEligibility(bag,1,1);
  assert.equal(afterReturn.claim_count,0);
  assert.equal(afterReturn.active_quantity,0);
  assert.equal(afterReturn.can_issue,true);
  assert.equal(afterReturn.can_return,false);
  assert.equal(afterReturn.team_scoped,true);
});

test('a team holding a sleeping bag cannot take another',()=>{
  const holding=resourceEligibility(bag,1,0);
  assert.equal(holding.claim_count,1);
  assert.equal(holding.can_issue,false);
  assert.equal(holding.can_return,true);
});

test('after a teammate takes the returned bag, the team cannot take a second one',()=>{
  const heldAgain=resourceEligibility(bag,2,1);
  assert.equal(heldAgain.active_quantity,1);
  assert.equal(heldAgain.can_issue,false);
  assert.equal(heldAgain.can_return,true);
});

test('food and coffee stay limited by lifetime claims',()=>{
  assert.equal(resourceEligibility(meal,1,0).can_issue,false);
  assert.equal(resourceEligibility(coffee,3,0).can_issue,false);
  assert.equal(resourceEligibility(coffee,2,0).can_issue,true);
});
