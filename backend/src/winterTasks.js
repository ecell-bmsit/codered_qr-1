const HOUSE_COUNT = 3;
const CHALLENGE_HOUSES = [1, 2, 3];
const GAMING_HOUSE = 4;

const HOUSE_NAMES = {
  1: 'Social',
  2: 'Creative',
  3: 'Action',
};

const HOUSE_SIGN_LABELS = {
  1: 'SOCIAL',
  2: 'CREATIVE',
  3: 'ACTION',
  4: 'GAMES',
};

const taskId = order => `c0260000-0000-4000-8000-${String(order).padStart(12, '0')}`;

// 20 un-Googleable IRL/media challenges distributed round-robin across Houses 1–3
// (House 4 is wired to Gaming Corner /games):
// House 1 (7): 1, 4, 7, 10, 13, 16, 19
// House 2 (7): 2, 5, 8, 11, 14, 17, 20
// House 3 (6): 3, 6, 9, 12, 15, 18
const RAW_TASKS = [
  // Slot 1 (Tasks 1–3)
  {
    order: 1,
    title: 'Fellow participant selfie',
    description: 'Take 1–2 selfies with a participant from another team (both faces clearly visible). Upload the photo(s) to Google Drive with link sharing on and submit the link along with their participant ID and one fun fact about them.',
    points: 50,
    category: 'social',
    proof_type: 'link',
  },
  {
    order: 2,
    title: 'Desk mascot portrait',
    description: 'Pick any object on your table (water bottle, headphones, mug, or keychain), pose it next to your event badge, and give it a dramatic superhero nickname. Upload a photo to Google Drive (anyone with the link) and submit the link plus the nickname.',
    points: 50,
    category: 'fun',
    proof_type: 'link',
  },
  {
    order: 3,
    title: 'Peace-sign desk check',
    description: 'Take a quick photo of your table or workspace right now with you making a peace sign and your badge or participant ID visible. Upload it to Google Drive (anyone with the link) and submit the link.',
    points: 50,
    category: 'fun',
    proof_type: 'link',
  },
  // Slot 2 (Tasks 4–6)
  {
    order: 4,
    title: 'Village landmark check',
    description: 'Explore the village and list all three village worlds reachable through the stone portal, plus the final all-caps line written on the welcome town sign near spawn.',
    points: 50,
    category: 'general',
    proof_type: 'text',
  },
  {
    order: 5,
    title: 'Birthday twin hunt',
    description: 'Find another participant who shares your birth month (or the closest date you can find). Share both birth dates, their participant ID, and one fun fact about them.',
    points: 60,
    category: 'social',
    proof_type: 'text',
  },
  {
    order: 6,
    title: 'Hand-drawn village mascot',
    description: 'Sketch an original CodeRed village mascot on paper (no digital or AI art) with your participant ID written beside the drawing. Upload a clear photo to Google Drive (view access on) and submit the link.',
    points: 60,
    category: 'fun',
    proof_type: 'link',
  },
  // Slot 3 (Tasks 7–9)
  {
    order: 7,
    title: 'Secret handshake clip',
    description: 'Film a 5–15 second video inventing a creative secret handshake with another participant (from your team or another). Upload it to Google Drive or unlisted YouTube and submit the link along with their participant ID.',
    points: 60,
    category: 'social',
    proof_type: 'link',
  },
  {
    order: 8,
    title: 'C-O-D-E-R photo hunt',
    description: 'Spot five real-world objects in your hall starting with C, O, D, E, and R. Upload a photo showing at least three of them to Google Drive (anyone with the link) and submit the link plus all five object names and locations.',
    points: 60,
    category: 'fun',
    proof_type: 'link',
  },
  {
    order: 9,
    title: 'Campus language exchange',
    description: 'Ask someone who speaks a different language or dialect than you to teach you a friendly greeting. Share their participant ID, the phrase, how to pronounce it, and what it means.',
    points: 75,
    category: 'social',
    proof_type: 'text',
  },
  // Slot 4 (Tasks 10–12)
  {
    order: 10,
    title: 'Table snack commercial',
    description: 'Record a fun 15–30 second mini-ad on your phone reviewing any snack or drink at your table like a TV host. Upload it to Google Drive or unlisted YouTube and submit the link.',
    points: 75,
    category: 'fun',
    proof_type: 'link',
  },
  {
    order: 11,
    title: 'Build update video',
    description: 'Record a 30–60 second video on camera sharing what you are building, why you picked it, and what you are tackling next. Upload it to unlisted YouTube or Google Drive (link sharing on) and submit the link.',
    points: 75,
    category: 'technical',
    proof_type: 'link',
  },
  {
    order: 12,
    title: 'Venue step count',
    description: 'Walk from the main hall entrance to the water or snack station and back. Share your step count each way, the difference between them, and one interesting sign or poster you passed.',
    points: 75,
    category: 'fun',
    proof_type: 'text',
  },
  // Slot 5 (Tasks 13–15)
  {
    order: 13,
    title: 'Three-team high-five selfie',
    description: 'Gather three participants from three different teams outside your own and snap a group selfie or high-five photo. Upload it to Google Drive (anyone with the link) and submit the link plus all three participant IDs.',
    points: 90,
    category: 'social',
    proof_type: 'link',
  },
  {
    order: 14,
    title: 'Ask-a-stranger mini clip',
    description: 'Record a 15–30 second video asking another participant a fun non-tech question (like their weirdest midnight food combo or dream superpower) and capturing their answer. Upload to Google Drive or unlisted YouTube (link sharing on) and submit the link plus their participant ID.',
    points: 90,
    category: 'social',
    proof_type: 'link',
  },
  {
    order: 15,
    title: 'Group cheer selfie',
    description: 'Take 1–2 selfies or a 10-second video with at least two fellow participants cheering together and holding up your event badges. Upload to Google Drive or unlisted YouTube and submit the link plus their participant IDs.',
    points: 90,
    category: 'social',
    proof_type: 'link',
  },
  // Slot 6 (Tasks 16–18)
  {
    order: 16,
    title: 'Hidden geometry snapshot',
    description: 'Find a repeating geometric pattern in the venue architecture (tiles, window grids, railings, or stairs). Take a photo with your hand in the frame, upload it to Google Drive, and submit the link plus the location and unit count.',
    points: 90,
    category: 'general',
    proof_type: 'link',
  },
  {
    order: 17,
    title: 'Hall of appreciation',
    description: 'Thank a volunteer, organizer, or venue staff member for something specific they did today. Share their name or role, what you appreciated, and one piece of advice they offered future participants.',
    points: 110,
    category: 'social',
    proof_type: 'text',
  },
  {
    order: 18,
    title: 'Midnight hype video',
    description: 'Record a 20–40 second video delivering a late-night pep talk or radio-style shoutout for everyone in your hall (say "CodeRed" and your hall name on camera). Upload to Google Drive or unlisted YouTube and submit the link.',
    points: 110,
    category: 'fun',
    proof_type: 'link',
  },
  // Slot 7 (Tasks 19–20)
  {
    order: 19,
    title: '60-second demo teaser',
    description: 'Record a 45–60 second video giving a sneak peek of one thing you are proud of from today (your build, sketch, or prototype). Upload it to unlisted YouTube or Google Drive (view access on) and submit the link.',
    points: 110,
    category: 'technical',
    proof_type: 'link',
  },
  {
    order: 20,
    title: 'Video time capsule',
    description: 'Record a 20–40 second video message to next year\'s participants describing the vibe, sounds, and your favourite moment at the venue today. Upload it to unlisted YouTube or Google Drive (link sharing on) and submit the link plus your hall.',
    points: 110,
    category: 'fun',
    proof_type: 'link',
  },
];

const WINTER_TASKS = RAW_TASKS.map(task => ({
  id: taskId(task.order),
  order: task.order,
  house: ((task.order - 1) % HOUSE_COUNT) + 1,
  slot: Math.floor((task.order - 1) / HOUSE_COUNT) + 1,
  title: task.title,
  description: task.description,
  points: task.points,
  category: task.category,
  proof_type: task.proof_type,
  requires_proof: true,
  is_active: false,
}));

const TASK_IDS = WINTER_TASKS.map(task => task.id);
const TASKS_BY_ID = new Map(WINTER_TASKS.map(task => [task.id, task]));

function tasksForHouse(house) {
  return WINTER_TASKS.filter(task => task.house === house);
}

function firstMissingPrerequisite(taskIdToCheck, submittedIds) {
  const task = TASKS_BY_ID.get(taskIdToCheck);
  if (!task || task.slot === 1) return null;
  for (let slot = 1; slot < task.slot; slot++) {
    const earlier = WINTER_TASKS.find(t => t.house === task.house && t.slot === slot);
    if (earlier && !submittedIds.has(earlier.id)) return earlier;
  }
  return null;
}

function nextInHouse(taskIdToCheck) {
  const task = TASKS_BY_ID.get(taskIdToCheck);
  if (!task) return null;
  const chain = tasksForHouse(task.house);
  return chain.find(t => t.slot === task.slot + 1) || null;
}

function toTaskRow(task) {
  return {
    id: task.id,
    title: task.title,
    description: task.description,
    points: task.points,
    category: task.category,
    proof_type: task.proof_type,
    requires_proof: task.requires_proof,
    is_active: false,
  };
}

function houseTasks(rows, results, userId, { revealAll = false } = {}) {
  const byId = new Map((rows || []).map(row => [row.id, row]));
  const userSubs = new Map();
  for (const row of results || []) {
    if (row.user_id === userId) userSubs.set(row.task_id, row);
  }
  const ordered = [];
  for (const house of CHALLENGE_HOUSES) {
    const chain = tasksForHouse(house);
    let priorDone = true;
    let activeAssigned = false;
    for (let i = 0; i < chain.length; i++) {
      const def = chain[i];
      const prev = i > 0 ? chain[i - 1] : null;
      const dbRow = byId.get(def.id);
      const merged = dbRow
        ? {
            ...def,
            title: dbRow.title ?? def.title,
            description: dbRow.description ?? def.description,
            points: dbRow.points ?? def.points,
            category: dbRow.category ?? def.category,
          }
        : { ...def };
      const submission = userSubs.get(def.id) || null;
      const unlocked = priorDone || Boolean(submission);
      const locked = !unlocked;
      const active = !submission && unlocked && !activeAssigned;
      if (active) activeAssigned = true;
      priorDone = priorDone && Boolean(submission);
      ordered.push({
        id: merged.id,
        order: def.order,
        house: def.house,
        houseName: HOUSE_NAMES[def.house],
        slot: def.slot,
        title: locked && !revealAll ? `Locked challenge #${def.order}` : merged.title,
        description: locked && !revealAll ? '' : merged.description,
        points: merged.points,
        category: merged.category,
        locked,
        active,
        prerequisiteTaskId: prev ? prev.id : null,
        prerequisiteOrder: prev ? prev.order : null,
        submission,
      });
    }
  }
  return ordered.sort((a, b) => a.order - b.order);
}

module.exports = {
  HOUSE_COUNT,
  CHALLENGE_HOUSES,
  GAMING_HOUSE,
  HOUSE_NAMES,
  HOUSE_SIGN_LABELS,
  WINTER_TASKS,
  TASK_IDS,
  TASKS_BY_ID,
  tasksForHouse,
  firstMissingPrerequisite,
  nextInHouse,
  toTaskRow,
  houseTasks,
};
