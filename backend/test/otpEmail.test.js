const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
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
    assert.deepEqual(mail.attachments.map(a=>a.filename),['codered26.png']);
    assert.match(mail.html,/<a href="https:\/\/codered26\.xyz\/"[^>]*><img src="cid:codered26\.png@codered-portal"[^>]*><\/a>/);
    for(const image of mail.attachments){
      assert.equal(image.contentDisposition,'inline');
      assert.equal(image.contentType,'image/png');
      assert.ok(mail.html.includes('src="cid:'+image.cid+'"'));
      const bytes=fs.readFileSync(image.path);
      assert.equal(bytes.toString('ascii',1,4),'PNG');
    }
    const fonts=Array.from(mail.html.matchAll(/url\('https:\/\/codered-portal\.vercel\.app\/email\/fonts\/([\w-]+\.woff2)'\)/g));
    assert.deepEqual(fonts.map(match=>match[1]),['LilGrotesk-Regular.woff2','LilGrotesk-Bold.woff2','Valentine.woff2']);
    for(const [,file] of fonts){
      assert.equal(fs.readFileSync(require('node:path').join(__dirname,'../../client/public/email/fonts',file)).toString('ascii',0,4),'wOF2');
    }
    const withoutFonts=fonts.reduce((html,[url])=>html.replace(url,''),mail.html);
    assert.doesNotMatch(withoutFonts.replace('https://codered26.xyz/',''),/\{\{|<script|https?:\/\//i);
  }
  assert.equal(messages.length,3);
});

test('VentureX login mail uses its own template and subject',async t=>{
  const messages=[];
  t.mock.method(nodemailer,'createTransport',()=>({sendMail:async mail=>messages.push(mail)}));
  await sendOtp('player@example.com','012345','venturex26');
  const mail=messages[0];
  assert.equal(mail.subject,'Your VentureX 26 login code');
  assert.match(mail.text,/VentureX 26 login code is 012345/);
  assert.match(mail.html,/VENTUREX/);
  assert.ok(mail.html.includes('>012345</td>'));
  assert.doesNotMatch(mail.html,/Codered|flower|ribbon|\{\{/i);
  assert.deepEqual(mail.attachments,[]);
});

test('invalid codes never reach the mail transport',async t=>{
  const transport=t.mock.method(nodemailer,'createTransport',()=>{throw new Error('unexpected transport')});
  for(const input of ['12345','123456789','<b>123456</b>']){
    await assert.rejects(sendOtp('player@example.com',input),/Invalid login code format/);
  }
  assert.equal(transport.mock.callCount(),0);
});
