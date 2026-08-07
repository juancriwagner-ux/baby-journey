/**
 * Tipos del esquema de Supabase.
 *
 * Escritos a mano porque el proyecto de Supabase no está conectado al MCP.
 * Cuando lo esté, se regeneran con:
 *   npx supabase gen types typescript --project-id <ref> > lib/types/database.ts
 */

export type Plan = 'free' | 'premium_monthly' | 'premium_yearly';
export type SubscriptionStatus = 'active' | 'pending' | 'paused' | 'cancelled' | 'past_due';
export type VisitType = 'control' | 'enfermedad' | 'urgencia' | 'especialista' | 'vacunas' | 'otro';
export type Priority = 'esencial' | 'recomendado' | 'opcional';
export type Phase = 'antes_de_nacer' | 'primeros_meses' | 'mas_adelante';
export type Gender = 'male' | 'female' | 'other';
export type MemberRole = 'owner' | 'partner';

export interface Profile {
  id: string;
  email: string | null;
  full_name: string | null;
  avatar_url: string | null;
  country_code: string;
  onboarded_at: string | null;
  created_at: string;
}

export interface Family {
  id: string;
  name: string;
  owner_id: string;
  country_code: string;
  created_at: string;
}

export interface FamilyMember {
  family_id: string;
  user_id: string;
  role: MemberRole;
  created_at: string;
}

export interface FamilyInvite {
  id: string;
  family_id: string;
  email: string;
  token: string;
  invited_by: string | null;
  expires_at: string;
  accepted_at: string | null;
  created_at: string;
}

export interface Child {
  id: string;
  user_id: string | null;
  family_id: string;
  name: string;
  birth_date: string;
  gender: Gender;
  avatar_emoji: string;
  photo_url: string | null;
  birth_weight_kg: number | null;
  birth_height_cm: number | null;
  created_at: string;
}

export interface Photo {
  id: string;
  family_id: string;
  child_id: string | null;
  user_id: string | null;
  month: number;
  url: string | null;
  storage_path: string | null;
  caption: string | null;
  taken_at: string | null;
  date: string | null;
  is_legacy_public: boolean;
  created_at: string;
}

export interface ChecklistItem {
  id: string;
  family_id: string;
  child_id: string | null;
  user_id: string | null;
  item_name: string;
  category: string | null;
  is_checked: boolean;
  is_custom: boolean;
  notes: string | null;
}

export interface EssentialCatalogItem {
  id: string;
  country_code: string | null;
  category: string;
  name: string;
  priority: Priority;
  phase: Phase;
  tip: string | null;
  sort_order: number;
}

export interface DoctorVisit {
  id: string;
  family_id: string;
  child_id: string;
  visit_date: string;
  visit_type: VisitType;
  doctor_name: string | null;
  clinic: string | null;
  reason: string | null;
  diagnosis: string | null;
  indications: string | null;
  next_visit: string | null;
  notes: string | null;
  attachments: Attachment[];
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface Attachment {
  path: string;
  name: string;
  size: number;
}

export interface Measurement {
  id: string;
  family_id: string;
  child_id: string;
  measured_at: string;
  weight_kg: number | null;
  height_cm: number | null;
  head_cm: number | null;
  visit_id: string | null;
  notes: string | null;
  created_at: string;
}

export interface VaccineScheduleRow {
  id: string;
  schedule_key: string;
  age_months: number;
  vaccine: string;
  dose_label: string | null;
  protects: string | null;
  sort_order: number;
}

export interface Vaccination {
  id: string;
  family_id: string;
  child_id: string;
  schedule_id: string | null;
  vaccine: string;
  dose_label: string | null;
  applied_at: string | null;
  lot: string | null;
  place: string | null;
  notes: string | null;
  created_at: string;
}

export interface MilestoneCatalogItem {
  id: string;
  name: string;
  area: 'motor' | 'social' | 'lenguaje' | 'cognitivo';
  typical_month: number;
  range_label: string | null;
  emoji: string | null;
  sort_order: number;
}

export interface Milestone {
  id: string;
  family_id: string;
  child_id: string;
  catalog_id: string | null;
  name: string;
  achieved_at: string;
  note: string | null;
  photo_id: string | null;
  created_at: string;
}

export interface Subscription {
  id: string;
  family_id: string;
  provider: 'mercadopago' | 'stripe' | 'manual';
  provider_ref: string | null;
  plan: Plan;
  status: SubscriptionStatus;
  currency: string | null;
  amount: number | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  created_at: string;
  updated_at: string;
}

export interface Country {
  code: string;
  name: string;
  currency: string;
  price_monthly: number | null;
  price_yearly: number | null;
  vaccine_schedule_key: string;
  is_active: boolean;
}

export interface BlogPost {
  id: string;
  user_id: string | null;
  title: string;
  slug: string | null;
  content: string;
  category: string;
  image_url: string | null;
  created_at: string;
}

/**
 * Tipado mínimo para `createClient<Database>()`. No describe cada relación —
 * las consultas se tipan en la capa de datos (`lib/data/*`), que es donde
 * realmente importa.
 */
export interface Database {
  public: {
    Tables: Record<string, { Row: Record<string, unknown>; Insert: Record<string, unknown>; Update: Record<string, unknown> }>;
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
