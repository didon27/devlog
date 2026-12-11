import { z } from "zod";
import { PRIORITIES, STATUSES } from "./constants";

const title = z.string().trim().min(1, "Назва обовʼязкова").max(200, "Назва до 200 символів");
export const DESCRIPTION_MAX = 5000;
const description = z.string().max(DESCRIPTION_MAX, `Опис до ${DESCRIPTION_MAX} символів`);

export const createTaskSchema = z.object({
  title,
  description: description.default(""),
  status: z.enum(STATUSES).default("todo"),
  priority: z.enum(PRIORITIES).default("medium"),
  parentId: z.number().int().positive().nullish(),
});

export const updateTaskSchema = z
  .object({
    title,
    description,
    status: z.enum(STATUSES),
    priority: z.enum(PRIORITIES),
    parentId: z.number().int().positive().nullable(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Немає полів для оновлення");

export const listQuerySchema = z.object({
  status: z.enum(STATUSES).optional(),
  sort: z.enum(["priority", "createdAt"]).default("createdAt"),
  order: z.enum(["asc", "desc"]).default("desc"),
});

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type ListQuery = z.infer<typeof listQuerySchema>;
