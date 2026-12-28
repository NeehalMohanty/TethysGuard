export type Severity = "low" | "medium" | "high" | "critical";
export type AlertStatus = "open" | "investigating" | "resolved";
export type DetectionSource = "rule" | "correlation" | "anomaly";

export interface SecurityEvent {
  id: number;
  source_ip: string;
  destination_ip: string | null;
  event_type: string;
  username: string | null;
  host: string | null;
  severity: Severity;
  message: string | null;
  timestamp: string;
}

export interface RelatedSecurityEvent extends SecurityEvent {
  relationship: "trigger" | "related" | "grouped";
}

export interface Alert {
  priority?: { policy: string; score: number; label: string; factors: Record<string, number> } | null;
  assigned_to: string | null;
  resolution: "false_positive" | null;
  id: number;
  event_id: number;
  title: string;
  description: string;
  severity: Severity;
  status: AlertStatus;
  timestamp: string;
  rule_id: string | null;
  rule_name: string | null;
  category: string | null;
  confidence: number | null;
  risk_score: number | null;
  evidence: Record<string, unknown> | null;
  mitre_tactic: string | null;
  mitre_technique_id: string | null;
  mitre_technique_name: string | null;
  detected_at: string | null;
  detection_source: DetectionSource | null;
  related_event_ids: number[];
}

export interface PaginatedResponse<T> {
  count: number;
  total: number;
  limit: number;
  offset: number;
  events?: T[];
  alerts?: T[];
}

export interface DashboardStats {
  total_events: number;
  total_alerts: number;
  alert_status: Record<AlertStatus, number>;
  severity: Record<Severity, number>;
}

export interface RelatedEventsResponse {
  count: number;
  events: RelatedSecurityEvent[];
}

export interface AlertUpdatedResponse {
  message: string;
  alert: Alert;
}

export interface ListParams {
  limit?: number;
  offset?: number;
  severity?: Severity | "";
  search?: string;
  sort_by?: string;
  sort_order?: "asc" | "desc";
}

export interface EventListParams extends ListParams {
  event_type?: string;
  source_ip?: string;
}

export interface AlertListParams extends ListParams {
  status?: AlertStatus | "";
}

export interface AlertActivity {
  actor_user_id?: number | null;
  id: number;
  alert_id: number;
  action: "created" | "status_changed" | "assigned" | "note_added";
  actor: string;
  details: Record<string, string | null>;
  created_at: string;
}

export interface AlertTimeline {
  count: number;
  total: number;
  limit: number;
  offset: number;
  activities: AlertActivity[];
}

export type Role = "viewer" | "analyst" | "admin";
export interface User {
  id: number;
  username: string;
  role: Role;
  active: boolean;
}
export interface Session {
  user: User;
  csrf_token: string;
}

export interface AnomalyModel {
  id: number; algorithm: string; enabled: boolean; sample_count: number;
  threshold: number; trained_at: string; trained_by: number; training_event_ids: number[];
}
export interface AnomalyPreview {
  model_id: number; score: number; threshold: number; unusual: boolean;
  factors: Record<string, number>; unseen_features: string[];
}
