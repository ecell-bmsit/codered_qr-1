const test=require('node:test');
const assert=require('node:assert/strict');
const nodemailer=require('nodemailer');
process.env.SUPABASE_URL='https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY='test-only';
process.env.JWT_SECRET='test-only';
const {sendOtp}=require('../src/otpEmail');

test('login mail has one selectable code and matching plain text',async t=>{
  const messages=[];
  t.mock.method(nodemailer,'createTransport',()=>({sendMail:async mail=>messages.push(mail)}));
  for(const code of ['012345','0123456','01234567']){
    await sendOtp('player@example.com',code);
    const mail=messages.at(-1);
    assert.equal(mail.to,'player@example.com');
    assert.equal(mail.subject,"Your Codered'26 login code");
    assert.equal(mail.html.split(code).length,2);
    assert.ok(mail.html.includes('>'+code+'</td>'));
    assert.ok(mail.text.includes(code));
    assert.doesNotMatch(mail.html,/\{\{|<script|<img|https?:\/\//i);
  }
  assert.equal(messages.length,3);
});

test('invalid codes never reach the mail transport',async t=>{
  const transport=t.mock.method(nodemailer,'createTransport',()=>{throw new Error('unexpected transport')});
  for(const input of ['12345','123456789','<b>123456</b>']){
    await assert.rejects(sendOtp('player@example.com',input),/Invalid login code format/);
  }
  assert.equal(transport.mock.callCount(),0);
});
