export interface AuditLogEntry {
  id: string;
  createdAt: string;
  userId: string | null;
  userEmail: string | null;
  action: string;
  entityType: string;
  entityId: string;
  summary: string;
  ipAddress: string | null;
}

export type StoreSettingType = 'Integer' | 'Decimal' | 'Boolean' | 'Text';

export interface StoreSetting {
  key: string;
  group: string;
  label: string;
  description: string;
  type: StoreSettingType;
  value: string;
  defaultValue: string;
  min: number | null;
  max: number | null;
  updatedAt: string | null;
  updatedByEmail: string | null;
}

