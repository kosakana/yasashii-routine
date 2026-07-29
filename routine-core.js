// Data-only functions are kept separate so future cloud sync can replace
// storage without rewriting the screen logic.

export const STORAGE_KEY = "yasashii-routine-v1";
export const BASE_CATEGORIES = ["朝", "昼", "夜", "仕事", "家事"];
export const DAY_LABELS = ["日", "月", "火", "水", "木", "金", "土"];
export const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
export const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];

export function makeId() {
  return globalThis.crypto?.randomUUID?.()
    ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function sample(id, title, category, order) {
  return {
    id,
    title,
    category,
    days: [...ALL_DAYS],
    order,
    createdAt: new Date().toISOString(),
  };
}

export function createInitialData() {
  return {
    version: 1,
    routines: [
      sample("sample-curtain", "カーテンを開ける", "朝", 0),
      sample("sample-water", "お水をひと口飲む", "朝", 1),
      sample("sample-plan", "今日の予定をひとつ見る", "仕事", 2),
      sample("sample-table", "テーブルをさっと整える", "家事", 3),
      sample("sample-note", "明日の自分にひとこと", "夜", 4),
    ],
    logs: {},
    customCategories: [],
    settings: {
      theme: "rose",
      colorMode: "system",
      fontScale: "normal",
      viewMode: "all",
      visibleCount: "all",
      effectLevel: "normal",
      sound: false,
      vibration: true,
      confetti: true,
      messages: true,
    },
  };
}

export function localDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getTodayRoutines(data, date = new Date()) {
  return [...data.routines]
    .filter((routine) => routine.days.includes(date.getDay()))
    .sort((a, b) => a.order - b.order);
}

export function getDayLog(data, key) {
  return data.logs[key] ?? { completedIds: [], stopped: false };
}

export function setDayLog(data, key, completedIds, stopped = false) {
  return {
    ...data,
    logs: {
      ...data.logs,
      [key]: {
        completedIds,
        stopped,
        ...(stopped ? { stoppedAt: new Date().toISOString() } : {}),
      },
    },
  };
}

export function toggleCompleted(data, key, routineId) {
  const log = getDayLog(data, key);
  const completedIds = log.completedIds.includes(routineId)
    ? log.completedIds.filter((id) => id !== routineId)
    : [...log.completedIds, routineId];
  return setDayLog(data, key, completedIds, false);
}

export function reorderRoutines(data, sourceId, targetId) {
  if (sourceId === targetId) return data;
  const sorted = [...data.routines].sort((a, b) => a.order - b.order);
  const sourceIndex = sorted.findIndex((item) => item.id === sourceId);
  const targetIndex = sorted.findIndex((item) => item.id === targetId);
  if (sourceIndex < 0 || targetIndex < 0) return data;
  const [moved] = sorted.splice(sourceIndex, 1);
  sorted.splice(targetIndex, 0, moved);
  return {
    ...data,
    routines: sorted.map((item, index) => ({ ...item, order: index })),
  };
}

export function validateBackup(value) {
  if (
    !value
    || value.version !== 1
    || !Array.isArray(value.routines)
    || typeof value.logs !== "object"
    || !value.settings
  ) {
    return false;
  }
  return value.routines.every(
    (routine) =>
      typeof routine.id === "string"
      && typeof routine.title === "string"
      && typeof routine.category === "string"
      && Array.isArray(routine.days)
      && routine.days.every((day) => Number.isInteger(day) && day >= 0 && day <= 6),
  );
}
