// Among participants, Day 1 Breakfast is only for the outstation teams on the organisers' "Outstation Teams" sheet.
// Volunteers can take it too: their cards are issued through routes/volunteerQr.js, which does not use this list.
// Every other item stays open to everyone.
const DAY_1_BREAKFAST=/^\s*day\s*1\s+breakfast\s*$/i;
const ALLOWED_IDS=new Set([
  'CR-016','CR-017','CR-018',          // Enthos
  'CR-019','CR-020','CR-021','CR-022', // ThinkSync
  'CR-030','CR-032','CR-033',          // Naanga Naalu Per (CR-031 is not on the sheet)
  'CR-113','CR-114','CR-115','CR-116', // RootTrace
  'CR-155','CR-156','CR-157',          // Cipher
  'CR-023','CR-024','CR-025','CR-026', // Degrees of Freedom
  'CR-070','CR-071','CR-072','CR-073'  // Doomsday
]);
// On the sheet but not on the roster yet, so there is no participant ID to list.
const ALLOWED_PEOPLE=new Set(['naanga naalu per|vedikka k']);
const BLOCKED_MESSAGE='Not on the Day 1 Breakfast list. This meal is only for outstation teams and volunteers.';
const clean=value=>String(value||'').trim().replace(/\s+/g,' ').toLowerCase();

// Returns why this person cannot take the item, or null. A missing participant is refused.
function mealBlock(resource,participant){
  if(!DAY_1_BREAKFAST.test(String(resource?.name||'')))return null;
  if(participant){
    if(ALLOWED_IDS.has(String(participant.participant_id||'').trim().toUpperCase()))return null;
    if(ALLOWED_PEOPLE.has(`${clean(participant.team_id)}|${clean(participant.name)}`))return null;
  }
  return BLOCKED_MESSAGE;
}
function withMealAccess(checked,participant){
  const reason=mealBlock(checked,participant);
  return reason?{...checked,can_issue:false,blocked_reason:reason}:checked;
}
module.exports={mealBlock,withMealAccess,ALLOWED_IDS,BLOCKED_MESSAGE};
