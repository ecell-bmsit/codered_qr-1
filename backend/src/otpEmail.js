const fs=require('node:fs');
const path=require('node:path');
const nodemailer=require('nodemailer');
const config=require('./config');

let template;
const artwork=['codered26.png','flower.gif','ribbon.png'].map(filename=>({
  filename,
  path:path.join(__dirname,'../../client/public/email',filename),
  contentType:filename.endsWith('.gif')?'image/gif':'image/png',
  contentDisposition:'inline',
  cid:filename+'@codered-portal',
}));

function hasSmtp(){
  return Boolean(config.smtpHost&&config.smtpUser&&config.smtpPass&&config.smtpFrom);
}

async function sendOtp(email,code){
  const token=String(code);
  if(!/^[0-9]{6,8}$/.test(token))throw new Error('Invalid login code format');
  // Keep the template usable in Supabase's email editor as well as SMTP.
  template??=fs.readFileSync(path.join(__dirname,'otpEmail.html'),'utf8');
  let html=template.replace('{{ .Token }}',token);
  for(const {filename,cid} of artwork){
    html=html.replaceAll('https://codered-portal.vercel.app/email/'+filename,'cid:'+cid);
  }
  const transport=nodemailer.createTransport({
    host:config.smtpHost,
    port:config.smtpPort,
    secure:config.smtpPort===465,
    auth:{user:config.smtpUser,pass:config.smtpPass},
  });
  await transport.sendMail({
    from:config.smtpFrom,
    to:email,
    subject:"Your Codered'26 login code",
    text:`Your Codered'26 login code is ${token}. Enter it on the player login screen. Keep this code private. If you did not request it, you can ignore this email.`,
    html,
    attachments:artwork.map(image=>({...image})),
  });
}

module.exports={hasSmtp,sendOtp};
