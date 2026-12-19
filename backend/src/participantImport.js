const EMAIL=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ID=/^CR-(\d+)$/;
const COLUMNS={teamName:'team name',track:'track',role:'role',name:'member name',email:'email',mobile:'mobile',gender:'gender',location:'location',college:'college'};
const FIELDS=['name','team_id','track','team_role','mobile','gender','location','college'];

function parseCsv(text){
  const rows=[];let row=[];let cell='';let quoted=false;
  const input=String(text).replace(/^\uFEFF/,'');
  for(let i=0;i<input.length;i++){
    const char=input[i];
    if(quoted){
      if(char==='"'&&input[i+1]==='"'){cell+='"';i++;}
      else if(char==='"')quoted=false;
      else cell+=char;
    }else if(char==='"')quoted=true;
    else if(char===','){row.push(cell);cell='';}
    else if(char==='\n'||char==='\r'){
      if(char==='\r'&&input[i+1]==='\n')i++;
      row.push(cell);rows.push(row);row=[];cell='';
    }else cell+=char;
  }
  if(cell!==''||row.length){row.push(cell);rows.push(row);}
  return rows.filter(r=>r.some(value=>value.trim()!==''));
}

const clean=value=>String(value??'').trim().replace(/\s+/g,' ');
const teamKey=value=>clean(value).toLowerCase().replace(/[^a-z0-9]/g,'');
const formatId=number=>`CR-${String(number).padStart(3,'0')}`;

function readSheet(text){
  const [header,...body]=parseCsv(text);
  if(!header)return {rows:[],errors:['The CSV file is empty']};
  const positions=header.map(h=>clean(h).toLowerCase());
  const index={};const errors=[];
  for(const [key,label] of Object.entries(COLUMNS)){
    index[key]=positions.indexOf(label);
    if(index[key]<0)errors.push(`Missing column "${label}"`);
  }
  if(errors.length)return {rows:[],errors};
  const rows=body.map((cells,i)=>{
    const get=key=>clean(cells[index[key]]);
    return {
      line:i+2,
      team_id:get('teamName'),
      track:get('track')||null,
      team_role:/lead/i.test(get('role'))?'leader':'member',
      name:get('name'),
      email:get('email').toLowerCase(),
      mobile:get('mobile').slice(0,20)||null,
      gender:get('gender').slice(0,20)||null,
      location:get('location').slice(0,120)||null,
      college:get('college').slice(0,200)||null,
    };
  });
  return {rows,errors:[]};
}

function validate(rows,{expectedTeams=60}={}){
  const errors=[];const warnings=[];
  const seen=new Map();const teams=new Map();const keys=new Map();
  for(const row of rows){
    if(!row.team_id)errors.push(`Line ${row.line}: team name is missing`);
    if(!row.name)errors.push(`Line ${row.line}: member name is missing`);
    if(!EMAIL.test(row.email))errors.push(`Line ${row.line}: "${row.email}" is not a valid email`);
    else if(seen.has(row.email))errors.push(`Line ${row.line}: ${row.email} already appears on line ${seen.get(row.email)}`);
    else seen.set(row.email,row.line);
    if(!row.team_id)continue;
    if(!teams.has(row.team_id))teams.set(row.team_id,[]);
    teams.get(row.team_id).push(row);
    const key=teamKey(row.team_id);
    if(!keys.has(key))keys.set(key,new Set());
    keys.get(key).add(row.team_id);
  }
  for(const [team,members] of teams){
    if(members.length<3||members.length>4)errors.push(`Team "${team}" has ${members.length} members (expected 3–4)`);
    const leaders=members.filter(m=>m.team_role==='leader').length;
    if(leaders!==1)errors.push(`Team "${team}" has ${leaders} leaders (expected exactly 1)`);
  }
  for(const names of keys.values())if(names.size>1)errors.push(`Probable duplicate teams: ${[...names].map(n=>`"${n}"`).join(', ')}`);
  if(teams.size!==expectedTeams)warnings.push(`Sheet has ${teams.size} teams (expected ${expectedTeams})`);
  return {errors,warnings,teamCount:teams.size};
}

// Teams in order of first appearance, leader first, then sheet order.
function orderRows(rows){
  const teams=new Map();
  for(const row of rows){if(!teams.has(row.team_id))teams.set(row.team_id,[]);teams.get(row.team_id).push(row);}
  return [...teams.values()].flatMap(members=>[...members.filter(m=>m.team_role==='leader'),...members.filter(m=>m.team_role!=='leader')]);
}

function plan(rows,existing){
  const byEmail=new Map(existing.map(p=>[String(p.email).toLowerCase(),p]));
  const used=existing.map(p=>ID.exec(p.participant_id||'')).filter(Boolean).map(m=>Number(m[1]));
  let next=used.length?Math.max(...used)+1:1;
  const inserts=[];const updates=[];const unchanged=[];
  for(const row of orderRows(rows)){
    const fields=Object.fromEntries(FIELDS.map(key=>[key,row[key]]));
    const current=byEmail.get(row.email);
    if(!current){const participantId=formatId(next++);inserts.push({...fields,email:row.email,participant_id:participantId,qr_code:participantId});continue;}
    const changes=Object.fromEntries(FIELDS.filter(key=>(current[key]??null)!==(fields[key]??null)).map(key=>[key,fields[key]]));
    if(Object.keys(changes).length)updates.push({id:current.id,email:row.email,participant_id:current.participant_id,changes});
    else unchanged.push(current);
  }
  const sheetEmails=new Set(rows.map(r=>r.email));
  const missing=existing.filter(p=>!sheetEmails.has(String(p.email).toLowerCase()));
  return {inserts,updates,unchanged,missing};
}

module.exports={parseCsv,readSheet,validate,orderRows,plan,formatId};
