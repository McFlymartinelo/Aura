export type Device = "phone" | "tablet" | "desktop"

/** La hauteur minimale écarte les téléphones couchés, larges mais trop bas. */
export function deviceFor(width: number, height: number): Device {
  if (width < 600 || height < 450) return "phone"
  return width < 1280 ? "tablet" : "desktop"
}
