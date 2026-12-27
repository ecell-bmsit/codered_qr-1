export function downloadCsv(rows,filename){
  const cell=value=>`"${String(value??'').replaceAll('"','""')}"`;
  const blob=new Blob([rows.map(row=>row.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
  const href=URL.createObjectURL(blob);
  const link=document.createElement('a');
  link.href=href;
  link.download=filename;
  link.click();
  URL.revokeObjectURL(href);
}
