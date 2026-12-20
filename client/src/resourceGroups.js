const MEALS=['breakfast','lunch','dinner','snack'];
const SECTION_ORDER=['food','accommodation','coffee','chill_room'];

export function remaining(resource){
  return Math.max(0,(resource.total_quantity||0)-(resource.distributed_quantity||0));
}

export function canReturn(resource){
  return sectionKey(resource)==='accommodation';
}

export function sectionKey(resource){
  const category=String(resource.category||'other').toLowerCase();
  const name=String(resource.name||'').toLowerCase();
  if(category==='food'||/\b(breakfast|lunch|dinner|snack|meal)\b/.test(name))return 'food';
  if(category==='coffee'||name.includes('coffee'))return 'coffee';
  if(category==='accommodation'||/\b(sleeping\s*)?bags?\b/.test(name)||name.includes('sleep'))return 'accommodation';
  if(category==='chill_room')return 'chill_room';
  return category||'other';
}

export function sectionTitle(key){
  if(key==='food')return 'Food';
  if(key==='coffee')return 'Coffee';
  if(key==='accommodation')return 'Sleeping bag';
  if(key==='chill_room')return 'Chill room';
  if(key==='other')return 'Other resources';
  return String(key).replace(/[_-]+/g,' ').replace(/\b\w/g,letter=>letter.toUpperCase());
}

export function sectionHint(key){
  if(key==='food')return 'Issue the meal for the current day. Each meal is its own stock.';
  if(key==='coffee')return 'Coffee can be issued more than once, up to the claim limit.';
  if(key==='accommodation')return 'Issue a bag when a team arrives. Return it when they leave.';
  if(key==='chill_room')return 'Issue chill-room items from this desk.';
  return 'Issue this item after a badge tap.';
}

export function parseMeal(name){
  const text=String(name||'');
  const dayMatch=text.match(/day\s*(\d+)/i);
  const meal=MEALS.find(item=>text.toLowerCase().includes(item))||null;
  return {day:dayMatch?Number(dayMatch[1]):null,meal};
}

function mealRank(resource){
  const meal=resource.meal||parseMeal(resource.name).meal;
  const index=MEALS.indexOf(meal);
  return index===-1?MEALS.length:index;
}

function byName(a,b){
  return String(a.name).localeCompare(String(b.name),undefined,{numeric:true,sensitivity:'base'});
}

function sortMeals(items){
  return [...items].sort((a,b)=>mealRank(a)-mealRank(b)||byName(a,b));
}

export function groupResources(resources,query=''){
  const needle=String(query||'').trim().toLowerCase();
  const filtered=(resources||[]).filter(resource=>!needle||`${resource.name} ${resource.category}`.toLowerCase().includes(needle));
  const buckets=new Map();
  for(const resource of filtered){
    const key=sectionKey(resource);
    if(!buckets.has(key))buckets.set(key,[]);
    buckets.get(key).push(resource);
  }
  const keys=[...buckets.keys()].sort((a,b)=>{
    const left=SECTION_ORDER.indexOf(a);
    const right=SECTION_ORDER.indexOf(b);
    if(left===-1&&right===-1)return a.localeCompare(b);
    if(left===-1)return 1;
    if(right===-1)return -1;
    return left-right;
  });
  return keys.map(key=>{
    const items=buckets.get(key);
    if(key!=='food')return {key,title:sectionTitle(key),hint:sectionHint(key),items:[...items].sort(byName),days:null};
    const daysMap=new Map();
    const other=[];
    for(const item of items){
      const parsed=parseMeal(item.name);
      const tagged={...item,meal:parsed.meal};
      if(!parsed.day){other.push(tagged);continue;}
      if(!daysMap.has(parsed.day))daysMap.set(parsed.day,[]);
      daysMap.get(parsed.day).push(tagged);
    }
    const days=[...daysMap.keys()].sort((a,b)=>a-b).map(day=>({day,title:`Day ${day}`,items:sortMeals(daysMap.get(day))}));
    if(other.length)days.push({day:null,title:'Other meals',items:sortMeals(other)});
    return {key,title:sectionTitle(key),hint:sectionHint(key),items,days};
  });
}

export function foodResourceName(day,meal){
  return `Day ${day} ${meal}`;
}
