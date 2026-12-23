const fs=require('node:fs/promises');
const path=require('node:path');
const React=require('../client/node_modules/react');
const {renderToStaticMarkup}=require('../client/node_modules/react-dom/server');
const QRCode=require('../client/node_modules/react-qr-code').default;
const puppeteer=require('puppeteer');

async function main(){
  const out=path.resolve(__dirname,'../output/volunteer-qr-badges-vol001-vol070');
  await fs.mkdir(path.join(out,'png'),{recursive:true});
  await fs.mkdir(path.join(out,'svg'),{recursive:true});
  const rows=['badge_number,url,participant_id,participant_name,team'];
  const browser=await puppeteer.launch({headless:true});
  try{
    const page=await browser.newPage();
    await page.setViewport({width:1024,height:1024,deviceScaleFactor:1});
    for(let n=1;n<=70;n++){
      const number=`vol${String(n).padStart(3,'0')}`;
      const url=`https://ecell-bmsit-events.vercel.app/volunteer/qr/${number}`;
      // A 128-pixel white margin surrounds the entire symbol for reliable printing.
      const symbol=renderToStaticMarkup(React.createElement(QRCode,{value:url,size:768,level:'M'}));
      const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024"><rect width="1024" height="1024" fill="white"/><g transform="translate(128 128)">${symbol}</g></svg>`;
      await fs.writeFile(path.join(out,'svg',`${number}.svg`),svg);
      await page.setContent(`<html><body style="margin:0">${svg}</body></html>`);
      await page.screenshot({path:path.join(out,'png',`${number}.png`)});
      rows.push(`${number},${url},,,`);
    }
  }finally{await browser.close();}
  await fs.writeFile(path.join(out,'badge-mapping.csv'),rows.join('\r\n')+'\r\n');
  await fs.writeFile(path.join(out,'README.txt'),`Volunteer QR badges vol001-vol070\n\nPNG: 1024 x 1024 pixels. SVG: scalable vector artwork.\nEach image encodes https://ecell-bmsit-events.vercel.app/volunteer/qr/volNNN.\nKeep the white border intact. Print black on white; test a physical sample.\nFile names identify the badges; print the number alongside the QR on your badge layout.\nThese are unassigned badge numbers, not participant accounts or login credentials.\nThe /volunteer/qr route and volunteer badge assignment do not exist yet. These codes do not sign anyone in or grant staff permissions. Scans will not work until the route is deployed.\nFill participant details in badge-mapping.csv when the roster is available.\nWhen opening the CSV in a spreadsheet, import badge_number as text to keep leading zeros.\n`);
  console.log(`Created 70 PNGs, 70 SVGs, and mapping CSV in ${out}`);
}
main().catch(error=>{console.error(error);process.exitCode=1;});
