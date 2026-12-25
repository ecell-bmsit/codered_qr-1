const HOUSE_COUNT = 4;
const TASKS_PER_HOUSE = 5;

const HOUSE_NAMES = {
  1: 'Social',
  2: 'Creative',
  3: 'Riddles',
  4: 'Explore',
};

const HOUSE_SIGN_LABELS = {
  1: 'SOCIAL',
  2: 'CREATIVE',
  3: 'RIDDLES',
  4: 'EXPLORE',
};

const taskId = order => `c0260000-0000-4000-8000-${String(order).padStart(12, '0')}`;

// 20 non-project challenges assigned round-robin across 4 houses (5 tasks per house):
// House 1: 1, 5, 9, 13, 17 | House 2: 2, 6, 10, 14, 18 | House 3: 3, 7, 11, 15, 19 | House 4: 4, 8, 12, 16, 20
const RAW_TASKS = [
  // Slot 1 (Tasks 1–4)
  {
    order: 1,
    title: 'Meet a new neighbour',
    description: 'Start a conversation with a participant from another team. Share their participant ID, their hometown or favourite snack, and one hobby they enjoy.',
    points: 50,
    category: 'social',
  },
  {
    order: 2,
    title: 'Event haiku',
    description: 'Write an original 3-line haiku (5-7-5 syllables) about late-night snacks, sleepy eyes, or midnight campus vibes. Submit your poem.',
    points: 50,
    category: 'fun',
  },
  {
    order: 3,
    title: 'The silent echo',
    description: 'Solve this riddle: "I speak without a mouth and hear without ears. I have no body, but I come alive with wind. What am I?" Submit your answer and one sentence explaining why.',
    points: 50,
    category: 'general',
  },
  {
    order: 4,
    title: 'Village landmark check',
    description: 'Explore the village and list all three village worlds reachable through the stone portal, plus the final all-caps line written on the welcome town sign near spawn.',
    points: 50,
    category: 'general',
  },
  // Slot 2 (Tasks 5–8)
  {
    order: 5,
    title: 'Birthday twin hunt',
    description: 'Find another participant who shares your birth month (or the closest date you can find). Share both birth dates, their participant ID, and one fun fact about them.',
    points: 60,
    category: 'social',
  },
  {
    order: 6,
    title: 'Snack food critic',
    description: 'Review the last drink or snack you had today like a five-star restaurant critic. Give it a rating out of 10 and write a 3-to-5 sentence tasting review.',
    points: 60,
    category: 'fun',
  },
  {
    order: 7,
    title: 'Three switches puzzle',
    description: 'Outside a closed room are three light switches, all off; inside is one standard incandescent bulb. You may flip switches freely, then open the door once. Explain how you know which switch controls the bulb.',
    points: 60,
    category: 'general',
  },
  {
    order: 8,
    title: 'Alphabet scavenger hunt',
    description: 'Without leaving your hall area, spot five real-world objects starting with C, O, D, E, and R. List each letter, the object you saw, and where it is located.',
    points: 60,
    category: 'fun',
  },
  // Slot 3 (Tasks 9–12)
  {
    order: 9,
    title: 'Campus language exchange',
    description: 'Ask someone who speaks a different language or dialect than you to teach you a friendly greeting. Share their participant ID, the phrase, how to pronounce it, and what it means.',
    points: 75,
    category: 'social',
  },
  {
    order: 10,
    title: 'Six-word sci-fi story',
    description: 'Write a complete story set in the year 2126 in exactly six words, then add one sentence explaining the twist behind it.',
    points: 75,
    category: 'fun',
  },
  {
    order: 11,
    title: 'Pangram challenge',
    description: 'Write an original, grammatically sensible sentence that uses every letter of the English alphabet (A to Z) at least once—without reusing classic textbook examples like the brown fox.',
    points: 75,
    category: 'general',
  },
  {
    order: 12,
    title: 'Venue step count',
    description: 'Walk from the main hall entrance to the water or snack station and back. Share your step count each way, the difference between them, and one interesting sign or poster you passed.',
    points: 75,
    category: 'fun',
  },
  // Slot 4 (Tasks 13–16)
  {
    order: 13,
    title: 'Three-team high-five chain',
    description: 'Meet three participants from three different teams outside your own. Share all three participant IDs and one movie, book, or song all four of you agree on.',
    points: 90,
    category: 'social',
  },
  {
    order: 14,
    title: 'Invent a ridiculous holiday',
    description: 'Create a brand-new annual holiday for students. Share its name, calendar date, one bizarre tradition, and the official holiday food.',
    points: 90,
    category: 'fun',
  },
  {
    order: 15,
    title: 'Missing number sequence',
    description: 'Find the next two numbers in this sequence and state the exact rule: 1, 11, 21, 1211, 111221, ?, ? (Hint: read each term out loud.)',
    points: 90,
    category: 'general',
  },
  {
    order: 16,
    title: 'Hidden geometry',
    description: 'Find three different real-world patterns or repeating shapes in the venue architecture (tiles, window grids, railings, or stairs). Describe each location and count the repeating units you see.',
    points: 90,
    category: 'general',
  },
  // Slot 5 (Tasks 17–20)
  {
    order: 17,
    title: 'Hall of appreciation',
    description: 'Thank a volunteer, organizer, or venue staff member for something specific they did today. Share their name or role, what you appreciated, and one piece of advice they offered future participants.',
    points: 110,
    category: 'social',
  },
  {
    order: 18,
    title: 'Midnight broadcast script',
    description: 'Write a 60-to-120-word late-night radio announcer script hyping up tired participants without mentioning coding, laptops, or sleep. Include a catchy station sign-off.',
    points: 110,
    category: 'fun',
  },
  {
    order: 19,
    title: 'Create a village riddle',
    description: 'Write an original 4-line rhyming riddle whose answer is an everyday object you can carry in a backpack. Submit the riddle first, then write "Answer:" on the final line.',
    points: 110,
    category: 'general',
  },
  {
    order: 20,
    title: 'Time capsule postcard',
    description: 'Write a short postcard (4-to-6 sentences) to next year\'s participants describing the atmosphere, sounds, and your favourite non-work moment at the venue today. Sign it with the current time and your hall.',
    points: 110,
    category: 'fun',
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
  proof_type: 'text',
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
  if (!task || task.slot >= TASKS_PER_HOUSE) return null;
  return WINTER_TASKS.find(t => t.house === task.house && t.slot === task.slot + 1) || null;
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
  for (let house = 1; house <= HOUSE_COUNT; house++) {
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
  TASKS_PER_HOUSE,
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
