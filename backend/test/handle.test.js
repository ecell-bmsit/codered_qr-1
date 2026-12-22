const test=require('node:test');
const assert=require('node:assert/strict');
process.env.SUPABASE_URL ||= 'https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY ||= 'test-service-role-key';
process.env.JWT_SECRET ||= 'test-jwt-secret-that-is-long-enough-for-tests';
const {handleFromName}=require('../src/handle');

test('handles are first_middle_last from the participant name',()=>{
  assert.equal(handleFromName('Tanishq S Vernekar'),'tanishq_s_vernekar');
  assert.equal(handleFromName('Priya T S'),'priya_t_s');
  assert.equal(handleFromName('Bhavya Arora'),'bhavya_arora');
  assert.equal(handleFromName('Sumukh.R'),'sumukh_r');
  assert.equal(handleFromName('  Aman  '),'aman');
});
