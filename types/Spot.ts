// types/Spot.ts
export type SpotStatus = "empty" | "occupied";

export interface Spot {
  id: string;                 // e.g. "A1"
  status: SpotStatus;         // "empty" | "occupied"
  occupiedSince?: string | null; // ISO 字串 or null
}
