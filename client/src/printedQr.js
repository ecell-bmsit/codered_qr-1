function printedNumber(raw,prefix,min,max,pathPrefix){
  const value=String(raw||'').trim();
  const origin=typeof window!=='undefined'?window.location.origin:'https://ecell-bmsit-events.vercel.app';
  try{
    const parsed=new URL(value,origin);
    if(parsed.origin!==origin)return null;
    const numbered=parsed.pathname.match(new RegExp(`^${pathPrefix}/(${prefix}\\d{3})/?$`));
    if(numbered){
      const n=Number(numbered[1].slice(prefix.length));
      if(n>=min&&n<=max)return numbered[1];
    }
  }catch{}
  const numbered=value.match(new RegExp(`^(${prefix}\\d{3})$`));
  if(numbered){
    const n=Number(numbered[1].slice(prefix.length));
    if(n>=min&&n<=max)return numbered[1];
  }
  return null;
}

export function coderedBadgeNumber(raw){
  return printedNumber(raw,'CR26',1,250,'/qr');
}

export function venturexBadgeNumber(raw){
  return printedNumber(raw,'VX26',1,130,'/venturex/qr');
}

export function volunteerCardCode(raw){
  const value=String(raw||'').trim();
  return printedNumber(value,'vol',1,70,'/volunteer/qr')||printedNumber(value.toLowerCase(),'vol',1,70,'/volunteer/qr');
}

export function coderedBadgePath(raw){
  const number=coderedBadgeNumber(raw);
  return number?`/qr/${number}`:null;
}

export function venturexBadgePath(raw){
  const number=venturexBadgeNumber(raw);
  return number?`/venturex/qr/${number}`:null;
}
