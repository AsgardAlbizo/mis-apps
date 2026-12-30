import { z } from "zod";
export const types = ["Compra", "Pago", "Ahorro", "Viaje", "Proyecto"] as const;
export const priorities = ["Alta", "Media", "Flexible"] as const;
export const symbols = [
  "Casa",
  "Tarjeta",
  "Laptop",
  "Herramientas",
  "Viaje",
  "Ahorro",
  "Compras",
  "Estudios",
  "Auto",
  "Celular",
  "Regalo",
  "Salud",
  "Música",
  "Cámara",
  "Meta",
] as const;
const date = z.string().date();
const amount = z.number().int().min(1).max(99999999999);
const schema = z
  .object({
    id: z.string().min(1).max(64),
    name: z.string().trim().min(1).max(64),
    type: z.enum(types),
    priority: z.enum(priorities),
    icon: z.enum(symbols),
    target: amount,
    due: z.union([date, z.literal("")]),
    note: z.string().max(500),
    entries: z
      .array(z.object({ amount, date, note: z.string().max(100) }))
      .max(2000),
  })
  .refine((g) => saved(g) <= g.target);
export type Goal = z.infer<typeof schema>;
export function saved(g: { entries: { amount: number }[] }) {
  return g.entries.reduce((s, e) => s + e.amount, 0);
}
export const update = z.object({
  version: z.number().int().nonnegative(),
  goals: z
    .array(schema)
    .max(500)
    .refine((gs) => new Set(gs.map((g) => g.id)).size === gs.length),
});
export const left = (g: Goal) => g.target - saved(g);
export const percent = (s: number, t: number) =>
  t ? (s === t ? 100 : Math.min(99, Math.round((100 * s) / t))) : 0;
export const money = (n: number) =>
  "$" +
  (n / 100).toLocaleString("en-US", {
    minimumFractionDigits: n % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  });
export function today() {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Mexico_City",
  }).format(new Date());
}
export function shift(date: string, n: number) {
  const d = new Date(date + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export function examples(now: string): Goal[] {
  function goal(
    name: string,
    icon: Goal["icon"],
    type: Goal["type"],
    priority: Goal["priority"],
    target: number,
    initial: number,
    days: number,
  ): Goal {
    return {
      name,
      icon,
      type,
      priority,
      target: target * 100,
      id: icon,
      due: shift(now, days),
      note: "",
      entries: [{ amount: initial * 100, date: now, note: "Saldo inicial" }],
    };
  }
  return [
    goal("Mejoras en casa", "Casa", "Pago", "Alta", 8000, 4500, 47),
    goal("Curso de idiomas", "Tarjeta", "Pago", "Alta", 1500, 500, 23),
    goal("Laptop nueva", "Laptop", "Compra", "Flexible", 10000, 2000, 122),
    goal("Reparaciones", "Herramientas", "Pago", "Alta", 3000, 500, 16),
  ];
}
