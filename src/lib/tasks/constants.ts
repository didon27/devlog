// Без імпортів драйвера БД: безпечно для клієнтського бандла.
export const STATUSES = ["todo", "in-progress", "done"] as const;
export const PRIORITIES = ["low", "medium", "high"] as const;

export type Status = (typeof STATUSES)[number];
export type Priority = (typeof PRIORITIES)[number];

export const STATUS_LABEL: Record<Status, string> = {
  todo: "До виконання",
  "in-progress": "В роботі",
  done: "Готово",
};

export const PRIORITY_LABEL: Record<Priority, string> = {
  low: "Низький",
  medium: "Середній",
  high: "Високий",
};
