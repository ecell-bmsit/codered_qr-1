export const villages=[
  {id:'dune',label:'Dune fan',name:'Dune Village'},
  {id:'doom',label:'Doom fan',name:'Doom Village'},
  {id:'default',label:'Default',name:'Winter Village'}
];
export function villageName(theme){
  return villages.find(v=>v.id===theme)?.name||'Winter Village';
}
