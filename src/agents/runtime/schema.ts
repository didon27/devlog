import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { z } from "zod";

type JsonSchema = { [key: string]: unknown };

/**
 * JSON Schema для API (structured outputs і strict tools) з Zod-схеми.
 * SDK прибирає непідтримувані обмеження (minLength тощо) і ставить additionalProperties: false;
 * ці обмеження все одно перевіряє наш safeParse.
 *
 * Конвенція (перевіряється тут, бо форма запиту не покрита mock-евалами):
 * корінь — `type: "object"` (не union: варіанти — через поле `kind` і nullable-поля),
 * усі властивості обовʼязкові (замість optional — `.nullable()`).
 */
export function toApiSchema(schema: z.ZodType, label: string): JsonSchema {
  const json = zodOutputFormat(schema).schema as JsonSchema;
  assertStrictObject(json, label);
  // Перевикористані підсхеми SDK виносить у $defs — їх теж перевіряємо.
  for (const key of ["$defs", "definitions"] as const) {
    const defs = json[key] as Record<string, JsonSchema> | undefined;
    for (const [name, def] of Object.entries(defs ?? {})) walk(def, `${label}.${key}.${name}`);
  }
  return json;
}

function assertStrictObject(node: JsonSchema, path: string) {
  if (node.type !== "object") {
    throw new Error(`${path}: корінь схеми має бути object (без union на корені)`);
  }
  const props = (node.properties ?? {}) as Record<string, JsonSchema>;
  // z.record / обʼєкт без полів: strict-схема дозволить моделі лише {} — замість цього масив обʼєктів.
  if (Object.keys(props).length === 0) {
    throw new Error(`${path}: обʼєкт без полів (z.record?) — використайте масив обʼєктів`);
  }
  const required = new Set((node.required ?? []) as string[]);
  for (const [key, child] of Object.entries(props)) {
    if (!required.has(key)) {
      throw new Error(
        `${path}.${key}: поле має бути обовʼязковим (використайте .nullable() замість .optional())`,
      );
    }
    walk(child, `${path}.${key}`);
  }
}

function walk(node: JsonSchema, path: string) {
  if (node.type === "object") assertStrictObject(node, path);
  if (node.items && typeof node.items === "object") walk(node.items as JsonSchema, `${path}[]`);
  for (const key of ["anyOf", "allOf"] as const) {
    const variants = node[key];
    if (Array.isArray(variants))
      variants.forEach((v, i) => walk(v as JsonSchema, `${path}.${key}[${i}]`));
  }
}
