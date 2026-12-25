import layout from './finalSeatingLayout.json';
import {SEATING_DATA} from './seatingData';

export const teamKey=value=>String(value||'').trim().toLocaleLowerCase().replace(/[^a-z0-9]+/g,'');

export const mainHallTeams=new Set(layout.flatMap(({rows})=>rows.flatMap(groups=>groups.map(([team])=>teamKey(team)).filter(Boolean))));

export function seatFor(team,seat){
  const key=teamKey(team);
  const seatId=String(seat||'').trim();
  if(key&&mainHallTeams.has(key))return {hallId:'Main Hall',team:String(team).trim(),seatId};
  const byTeam=key?SEATING_DATA.find(item=>item.hall==='Small Hall 2'&&teamKey(item.team)===key):null;
  if(byTeam)return {hallId:'Small Hall 2',team:byTeam.team,seatId:byTeam.seatId};
  const bySeat=seatId?SEATING_DATA.find(item=>item.seatId===seatId&&item.hall==='Small Hall 2'):null;
  if(bySeat)return {hallId:'Small Hall 2',team:bySeat.team,seatId:bySeat.seatId};
  return null;
}

export function hallIdFor(hall,team,seat){
  const located=seatFor(team,seat);
  if(located)return located.hallId;
  const value=String(hall||'').trim().toLowerCase();
  if(value.includes('main')||value.includes('apj')||value.includes('abdul'))return 'Main Hall';
  if(value.includes('kalpana')||value.includes('small hall 2'))return 'Small Hall 2';
  return '';
}

export function teamOnHall(hallId,team){
  const key=teamKey(team);
  if(!key)return false;
  if(hallId==='Main Hall')return mainHallTeams.has(key);
  if(hallId==='Small Hall 2')return SEATING_DATA.some(seat=>seat.hall==='Small Hall 2'&&teamKey(seat.team)===key);
  return false;
}
