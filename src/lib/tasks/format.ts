const DAY_MS = 86_400_000;

/** Північ локального календарного дня. */
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/**
 * Вік задачі в календарних днях (локальний час): «сьогодні», «1 дн.», «12 дн.».
 * Створена вчора о 23:00 — це «1 дн.» уже з півночі, а не через 24 години.
 */
export function formatAge(createdAt: string, now: Date = new Date()): string {
  // round: перехід на літній/зимовий час дає добу в 23 або 25 годин.
  const days = Math.max(
    0,
    Math.round((startOfDay(now) - startOfDay(new Date(createdAt))) / DAY_MS),
  );
  return days === 0 ? "сьогодні" : `${days} дн.`;
}

/** Форма слова після числа: plural(1, ["задачу", "задачі", "задач"]) → «задачу», 3 → «задачі», 5 → «задач». */
export function plural(n: number, [one, few, many]: [string, string, string]): string {
  const d = n % 10;
  const dd = n % 100;
  if (d === 1 && dd !== 11) return one;
  if (d >= 2 && d <= 4 && (dd < 12 || dd > 14)) return few;
  return many;
}
