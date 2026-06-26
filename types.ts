export type Priority = 'HIGH' | 'MEDIUM' | 'LOW';

export interface Task {
  id: string;
  name: string;
  priority: Priority;
  deadline: string; // ISO String
  progress: number; // 0 - 100
}

export type AggressivenessLevel = 'passive-aggressive' | 'drill-sergeant' | 'existential-threat';

export interface SensingResult {
  is_emergency: boolean;
  active_emergency_task: Task | null;
  suppressed_task_ids: string[];
  execution_plan: [string, string, string] | string[];
  ai_coaching_nudge: string;
  crisis_rating: number; // 1 to 10
  analyzed_at: string;
  // Master Orchestration Engine Fields
  detected_profile?: string;
  urgency_style?: {
    theme_color_theme: 'CRIMSON_CRISIS' | 'AMBER_WARNING' | 'CALM_BLUE';
    notification_headline: string;
    tone_description: string;
  };
  action_layer?: {
    dashboard_title: string;
    steps: { step: number; action: string }[];
  };
}
