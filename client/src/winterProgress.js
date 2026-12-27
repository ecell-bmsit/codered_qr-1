export const HOUSE_NUMBERS = [1, 2, 3];

export function groupByHouse(tasks = []) {
  const map = new Map(HOUSE_NUMBERS.map(house => [house, []]));
  for (const task of tasks) {
    const house = Number(task.house);
    if (!map.has(house)) map.set(house, []);
    map.get(house).push(task);
  }
  return [...map.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([house, list]) => {
      const sorted = [...list].sort((a, b) => (a.slot ?? a.order) - (b.slot ?? b.order));
      const submitted = sorted.filter(task => Boolean(task.submission)).length;
      const activeTask =
        sorted.find(task => task.active) ||
        sorted.find(task => !task.locked && !task.submission) ||
        null;
      return {
        house,
        name: sorted[0]?.houseName || `House ${house}`,
        tasks: sorted,
        total: sorted.length,
        submitted,
        complete: sorted.length > 0 && submitted === sorted.length,
        activeTask,
      };
    });
}

export function resolveSelectedHouse(houses, houseParam, selectedHouse) {
  if (houseParam != null && houseParam !== '') {
    const n = Number(houseParam);
    if (!Number.isInteger(n)) return null;
    return houses.find(group => group.house === n) || null;
  }
  return houses.find(group => group.house === selectedHouse) || houses[0] || null;
}

export function resolveSelectedTask(houseGroup, selectedTaskId) {
  if (!houseGroup || !houseGroup.tasks.length) return null;
  if (selectedTaskId) {
    const found = houseGroup.tasks.find(task => task.id === selectedTaskId);
    if (found) return found;
  }
  return houseGroup.activeTask || houseGroup.tasks[houseGroup.tasks.length - 1];
}

export function taskState(task) {
  if (task.submission) return task.submission.status;
  if (task.locked) return 'locked';
  return 'open';
}

export function taskStateLabel(task) {
  const state = taskState(task);
  if (state === 'approved') return 'Approved';
  if (state === 'rejected') return 'Rejected';
  if (state === 'pending') return 'Pending';
  if (state === 'locked') return 'Locked';
  return 'Open';
}

export function earnedPoints(tasks = []) {
  return tasks.reduce((sum, task) => task.submission?.status === 'approved'
    ? sum + (Number(task.submission.points) || 0)
    : sum, 0);
}
