export const EXERCISES = [
  'Back Squat',
  'Press Banca',
  'Deadlift',
  'Snatch',
  'Clean',
  'Clean & Jerk',
  'Front Squat',
  'Push Press', 
  'Press Strict',
  'Split Jerk',
] as const;

export type ExerciseName = (typeof EXERCISES)[number];

export interface Coach {
  id: string;
  name: string;
  pin: string;
}

export interface Athlete {
  id: string;
  full_name: string;
  created_by: string | null;
  created_at: string;
  height_cm?: number | null;
  weight_kg?: number | null;
}

export interface GymRecord {
  id: string;
  athlete_id: string | null;
  coach_owner_id: string | null;
  exercise: ExerciseName;
  pr_kg: number | null;
  rm_kg: number | null;
  recorded_at: string;
  logged_by_coach_id: string | null;
  created_at: string;
}