export type UserRole = "admin" | "member";

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  isActive: boolean;
  mustChangePassword: boolean;
  tempPasswordHint?: string;
  createdAt: string;
  lastActiveAt?: string;
}

export interface City {
  id: number;
  name: string;
  slug: string;
}

export interface Area {
  id: number;
  cityId: number;
  name: string;
  slug: string;
  sqftPerMarla: number;
}

export interface Block {
  id: number;
  areaId: number;
  name: string;
  slug: string;
}

export interface SizePreset {
  id: string;
  label: string;
  marlaValue: number;
  lengthFt: number;
  widthFt: number;
  dimensionLabel: string;
}

export type PlotStatus = "available" | "sold";

export interface PlotFeatures {
  corner: boolean;
  parkFacing: boolean;
  mainRoad: boolean;
}

export interface PriceHistoryEntry {
  id: string;
  price: number;
  recordedAt: string;
  note?: string;
}

export interface PlotListing {
  id: number;
  cityId: number;
  areaId: number;
  blockId: number;
  plotNumber: string;
  lengthFt: number;
  widthFt: number;
  sqFt: number;
  marlaLabel: string;
  price: number;
  askingPrice?: number;
  status: PlotStatus;
  features: PlotFeatures;
  contact: string;
  notes: string;
  photos: string[];
  createdBy: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
  priceHistory: PriceHistoryEntry[];
}

export interface AuditLogEntry {
  id: string;
  actorName: string;
  action: string;
  targetLabel: string;
  timestamp: string;
}

export type SortOption =
  | "newest"
  | "price_asc"
  | "price_desc"
  | "size_asc"
  | "size_desc";

export interface PlotFilterState {
  q: string;
  cityId: number | null;
  areaId: number | null;
  blockId: number | null;
  size: string | null;
  status: PlotStatus | "all";
  minPriceLac: number | null;
  maxPriceLac: number | null;
  corner: boolean;
  parkFacing: boolean;
  mainRoad: boolean;
  mineOnly: boolean;
  sort: SortOption;
  page: number;
}
