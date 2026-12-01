-- ============================================================================
-- Pitch Dynasty & Football Intelligence Platform
-- PostgreSQL Multi-Tenant Schema & Row-Level Security (RLS) Migration 001
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- A. PLATFORM AND ORGANISATION
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS platform_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  display_name TEXT NOT NULL,
  is_platform_admin BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS organisations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS clubs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  short_code VARCHAR(5) NOT NULL,
  primary_color VARCHAR(16) NOT NULL,
  secondary_color VARCHAR(16) NOT NULL,
  crest_id TEXT NOT NULL DEFAULT 'shield',
  crest_image_url TEXT,
  stadium_name TEXT NOT NULL,
  owner_user_id UUID REFERENCES platform_users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_clubs_org ON clubs(organisation_id);

CREATE TABLE IF NOT EXISTS user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT
);

CREATE TABLE IF NOT EXISTS permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  description TEXT
);

CREATE TABLE IF NOT EXISTS role_permissions (
  role_id UUID NOT NULL REFERENCES user_roles(id) ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE IF NOT EXISTS club_memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  club_id UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES platform_users(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES user_roles(id),
  assigned_team_ids UUID[] DEFAULT '{}',
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (club_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_memberships_org_user ON club_memberships(organisation_id, user_id);

CREATE TABLE IF NOT EXISTS subscription_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  max_players INT NOT NULL,
  max_coaches INT NOT NULL,
  ai_enabled BOOLEAN NOT NULL DEFAULT true,
  monthly_price_usd NUMERIC(10,2) NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  plan_id UUID NOT NULL REFERENCES subscription_plans(id),
  status TEXT NOT NULL CHECK (status IN ('ACTIVE', 'TRIAL', 'PAST_DUE', 'CANCELLED')),
  start_date DATE NOT NULL,
  end_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  table_name TEXT NOT NULL,
  record_id TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('INSERT', 'UPDATE', 'DELETE', 'EXPORT', 'AI_QUERY')),
  changed_by UUID REFERENCES platform_users(id),
  changed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  change_summary JSONB NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS idx_audit_org_time ON audit_logs(organisation_id, changed_at DESC);

-- ----------------------------------------------------------------------------
-- B. ACADEMY AND TEAMS
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS academy_locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  address TEXT,
  pitch_count INT NOT NULL DEFAULT 2,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS academies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  club_id UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  location_id UUID REFERENCES academy_locations(id),
  name TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS age_groups (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  stage TEXT NOT NULL CHECK (stage IN ('FOUNDATION', 'DEVELOPMENT', 'PERFORMANCE', 'ELITE', 'TRANSITION', 'SENIOR')),
  min_age INT NOT NULL,
  max_age INT NOT NULL,
  assessment_frequency_weeks INT NOT NULL DEFAULT 12
);

CREATE TABLE IF NOT EXISTS teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  club_id UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  age_group_id UUID REFERENCES age_groups(id),
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS team_seasons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  season_label TEXT NOT NULL,
  active BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS team_coaches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES platform_users(id) ON DELETE CASCADE,
  coach_role TEXT NOT NULL CHECK (coach_role IN ('HEAD_COACH', 'ASSISTANT_COACH', 'GK_COACH', 'FITNESS_COACH')),
  UNIQUE (team_id, user_id)
);

-- ----------------------------------------------------------------------------
-- C. PLAYER MANAGEMENT & SAFEGUARDING
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS player_positions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  framework_group TEXT NOT NULL CHECK (framework_group IN ('GK', 'DEF', 'MID', 'WING', 'STR'))
);

CREATE TABLE IF NOT EXISTS players (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  club_id UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  player_code TEXT NOT NULL,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  dob DATE NOT NULL,
  nationality TEXT NOT NULL,
  height_cm INT,
  weight_kg INT,
  preferred_foot TEXT CHECK (preferred_foot IN ('Right', 'Left', 'Both')),
  primary_position_id UUID REFERENCES player_positions(id),
  secondary_position_id UUID REFERENCES player_positions(id),
  photo_url TEXT,
  onboarding_stage TEXT NOT NULL DEFAULT 'PROGRAMME_ASSIGNED',
  active BOOLEAN NOT NULL DEFAULT true,
  anonymized_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (organisation_id, player_code)
);
CREATE INDEX IF NOT EXISTS idx_players_org ON players(organisation_id);

CREATE TABLE IF NOT EXISTS team_players (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  jersey_number INT,
  joined_at DATE NOT NULL DEFAULT CURRENT_DATE,
  UNIQUE (team_id, player_id)
);

CREATE TABLE IF NOT EXISTS player_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  player_id UUID NOT NULL UNIQUE REFERENCES players(id) ON DELETE CASCADE,
  contact_email TEXT,
  emergency_contact TEXT,
  school_or_education TEXT,
  ambition TEXT,
  retention_until DATE NOT NULL DEFAULT (CURRENT_DATE + INTERVAL '5 years')
);

CREATE TABLE IF NOT EXISTS player_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  from_club TEXT,
  to_club TEXT,
  start_date DATE,
  end_date DATE,
  notes TEXT
);

CREATE TABLE IF NOT EXISTS player_guardians (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  guardian_name TEXT NOT NULL,
  relation TEXT NOT NULL,
  contact_info TEXT NOT NULL,
  consent_obtained BOOLEAN NOT NULL DEFAULT false,
  consent_date TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS player_consents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  consent_type TEXT NOT NULL CHECK (consent_type IN ('DATA_PROCESSING', 'MEDICAL', 'MEDIA', 'TRANSFER')),
  given BOOLEAN NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  withdrawn_at TIMESTAMPTZ,
  notes TEXT
);

CREATE TABLE IF NOT EXISTS player_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  document_type TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  is_restricted BOOLEAN NOT NULL DEFAULT true,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS player_transfers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  from_org_id UUID NOT NULL REFERENCES organisations(id),
  to_org_id UUID NOT NULL REFERENCES organisations(id),
  transfer_date DATE NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED', 'COMPLETED')),
  guardian_approval BOOLEAN NOT NULL DEFAULT false
);

-- ----------------------------------------------------------------------------
-- D. PLAYER ASSESSMENT (VERSIONED & IMMUTABLE)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS assessment_frameworks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  position_group TEXT NOT NULL CHECK (position_group IN ('GK', 'DEF', 'MID', 'WING', 'STR')),
  version_number INT NOT NULL DEFAULT 1,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS assessment_weight_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  framework_id UUID NOT NULL REFERENCES assessment_frameworks(id) ON DELETE CASCADE,
  version_number INT NOT NULL,
  technical_max INT NOT NULL DEFAULT 25,
  tactical_max INT NOT NULL DEFAULT 25,
  physical_max INT NOT NULL DEFAULT 15,
  psychological_max INT NOT NULL DEFAULT 15,
  match_max INT NOT NULL DEFAULT 15,
  habits_max INT NOT NULL DEFAULT 5,
  created_by UUID REFERENCES platform_users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (technical_max + tactical_max + physical_max + psychological_max + match_max + habits_max = 100)
);

CREATE TABLE IF NOT EXISTS assessment_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  framework_id UUID NOT NULL REFERENCES assessment_frameworks(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  max_points INT NOT NULL
);

CREATE TABLE IF NOT EXISTS assessment_criteria (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES assessment_categories(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  weight INT NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS player_assessments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  framework_id UUID NOT NULL REFERENCES assessment_frameworks(id),
  weight_version_id UUID NOT NULL REFERENCES assessment_weight_versions(id),
  assessed_position_id UUID REFERENCES player_positions(id),
  assessed_by_user_id UUID REFERENCES platform_users(id),
  assessment_date DATE NOT NULL,
  player_age_at_assessment NUMERIC(4,1) NOT NULL,
  total_score NUMERIC(5,2) NOT NULL,
  rating_band TEXT NOT NULL,
  potential_projection NUMERIC(5,2),
  approval_status TEXT NOT NULL DEFAULT 'APPROVED' CHECK (approval_status IN ('DRAFT', 'SUBMITTED', 'APPROVED')),
  comments TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_assessments_org_player ON player_assessments(organisation_id, player_id, assessment_date DESC);

CREATE TABLE IF NOT EXISTS assessment_scores (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  assessment_id UUID NOT NULL REFERENCES player_assessments(id) ON DELETE CASCADE,
  criterion_id UUID NOT NULL REFERENCES assessment_criteria(id),
  score INT NOT NULL CHECK (score BETWEEN 1 AND 5),
  comments TEXT
);

CREATE TABLE IF NOT EXISTS assessment_evidence (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  assessment_id UUID NOT NULL REFERENCES player_assessments(id) ON DELETE CASCADE,
  evidence_type TEXT NOT NULL CHECK (evidence_type IN ('VIDEO', 'IMAGE', 'TEST_RESULT', 'DOCUMENT')),
  url_or_path TEXT NOT NULL,
  description TEXT
);

CREATE TABLE IF NOT EXISTS coach_observations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  coach_user_id UUID REFERENCES platform_users(id),
  observation_date DATE NOT NULL DEFAULT CURRENT_DATE,
  notes TEXT NOT NULL
);

-- ----------------------------------------------------------------------------
-- E. PLAYER DEVELOPMENT (IDPs)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS individual_development_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  baseline_assessment_id UUID REFERENCES player_assessments(id),
  period_type TEXT NOT NULL CHECK (period_type IN ('4_WEEKS', '8_WEEKS', '12_WEEKS', 'CUSTOM')),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  training_frequency_per_week INT NOT NULL DEFAULT 3,
  version_number INT NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'COMPLETED', 'ARCHIVED')),
  coach_comments TEXT,
  player_feedback TEXT,
  created_by UUID REFERENCES platform_users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS development_objectives (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  plan_id UUID NOT NULL REFERENCES individual_development_plans(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  target_metric TEXT NOT NULL,
  target_date DATE NOT NULL,
  achieved BOOLEAN NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS development_milestones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  objective_id UUID NOT NULL REFERENCES development_objectives(id) ON DELETE CASCADE,
  milestone_label TEXT NOT NULL,
  due_date DATE NOT NULL,
  completed BOOLEAN NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS development_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  plan_id UUID NOT NULL REFERENCES individual_development_plans(id) ON DELETE CASCADE,
  review_date DATE NOT NULL,
  notes TEXT NOT NULL,
  completed_objectives JSONB NOT NULL DEFAULT '[]'::jsonb
);

-- ----------------------------------------------------------------------------
-- F. TRAINING & DRILL KNOWLEDGE BASE
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS drill_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS training_drills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID REFERENCES organisations(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES drill_categories(id),
  name TEXT NOT NULL,
  age_suitability TEXT NOT NULL,
  position_suitability TEXT NOT NULL,
  technical_objective TEXT NOT NULL,
  tactical_objective TEXT NOT NULL,
  equipment TEXT NOT NULL,
  player_count INT NOT NULL,
  playing_area TEXT NOT NULL,
  duration_minutes INT NOT NULL,
  organisation_notes TEXT NOT NULL,
  instructions TEXT NOT NULL,
  coaching_points JSONB NOT NULL DEFAULT '[]'::jsonb,
  common_mistakes JSONB NOT NULL DEFAULT '[]'::jsonb,
  progression TEXT NOT NULL,
  regression TEXT NOT NULL,
  success_criteria TEXT NOT NULL,
  is_ai_proposed BOOLEAN NOT NULL DEFAULT false,
  approved_by_coach UUID REFERENCES platform_users(id)
);

CREATE TABLE IF NOT EXISTS training_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  team_id UUID REFERENCES teams(id),
  session_date DATE NOT NULL,
  title TEXT NOT NULL,
  objective TEXT NOT NULL,
  duration_minutes INT NOT NULL,
  created_by UUID REFERENCES platform_users(id)
);

CREATE TABLE IF NOT EXISTS training_session_players (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  session_id UUID NOT NULL REFERENCES training_sessions(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  UNIQUE (session_id, player_id)
);

CREATE TABLE IF NOT EXISTS player_training_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  session_id UUID REFERENCES training_sessions(id),
  drill_id UUID REFERENCES training_drills(id),
  completed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  outcome_notes TEXT
);

CREATE TABLE IF NOT EXISTS training_attendance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  session_id UUID NOT NULL REFERENCES training_sessions(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('PRESENT', 'ABSENT', 'MODIFIED', 'INJURED')),
  notes TEXT
);

CREATE TABLE IF NOT EXISTS training_evaluations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  session_id UUID NOT NULL REFERENCES training_sessions(id) ON DELETE CASCADE,
  coach_id UUID REFERENCES platform_users(id),
  notes TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS training_load_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  session_id UUID NOT NULL REFERENCES training_sessions(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  metric_type TEXT NOT NULL,
  value NUMERIC(8,2) NOT NULL
);

-- ----------------------------------------------------------------------------
-- G. MATCH ANALYSIS
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS competitions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  competition_type TEXT NOT NULL CHECK (competition_type IN ('LEAGUE', 'CUP', 'FRIENDLY')),
  season_number INT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS fixtures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  competition_id UUID NOT NULL REFERENCES competitions(id) ON DELETE CASCADE,
  matchweek INT NOT NULL,
  home_club_id UUID NOT NULL REFERENCES clubs(id),
  away_club_id UUID NOT NULL REFERENCES clubs(id),
  match_date DATE,
  venue TEXT,
  status TEXT NOT NULL DEFAULT 'SCHEDULED'
);

CREATE TABLE IF NOT EXISTS matches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  fixture_id UUID NOT NULL REFERENCES fixtures(id) ON DELETE CASCADE,
  competition_id UUID NOT NULL REFERENCES competitions(id) ON DELETE CASCADE,
  home_goals INT NOT NULL DEFAULT 0,
  away_goals INT NOT NULL DEFAULT 0,
  played_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS match_squads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  team_id UUID REFERENCES teams(id),
  player_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  position TEXT NOT NULL,
  minutes_played INT NOT NULL DEFAULT 0,
  starter BOOLEAN NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS player_match_statistics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  minutes INT NOT NULL DEFAULT 0,
  goals INT NOT NULL DEFAULT 0,
  assists INT NOT NULL DEFAULT 0,
  pass_accuracy NUMERIC(5,2),
  tackles INT NOT NULL DEFAULT 0,
  interceptions INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS match_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  coach_id UUID REFERENCES platform_users(id),
  summary TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS match_video (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  video_url TEXT NOT NULL,
  title TEXT
);

CREATE TABLE IF NOT EXISTS match_observations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  player_id UUID REFERENCES players(id),
  minute_marker INT,
  note TEXT NOT NULL
);

-- ----------------------------------------------------------------------------
-- H. SPORTS SCIENCE (CONFIDENTIAL / ROLE-RESTRICTED)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS physical_assessments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  assessment_date DATE NOT NULL,
  assessor_id UUID REFERENCES platform_users(id),
  maturation_stage TEXT
);

CREATE TABLE IF NOT EXISTS physical_test_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  physical_assessment_id UUID NOT NULL REFERENCES physical_assessments(id) ON DELETE CASCADE,
  test_name TEXT NOT NULL,
  value NUMERIC(8,2) NOT NULL,
  units TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS wellness_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  recorded_date DATE NOT NULL,
  sleep_hours NUMERIC(4,1),
  fatigue_level INT CHECK (fatigue_level BETWEEN 1 AND 10),
  recovery_pct INT CHECK (recovery_pct BETWEEN 0 AND 100),
  notes TEXT
);

CREATE TABLE IF NOT EXISTS injury_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  player_id UUID NOT NULL REFERENCES players(id) ON DELETE CASCADE,
  injury_type TEXT NOT NULL,
  date_injured DATE NOT NULL,
  date_returned DATE,
  status TEXT NOT NULL CHECK (status IN ('ACTIVE', 'REHAB', 'CLEARED')),
  is_confidential BOOLEAN NOT NULL DEFAULT true,
  details TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS recovery_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  injury_id UUID NOT NULL REFERENCES injury_records(id) ON DELETE CASCADE,
  session_date DATE NOT NULL,
  protocol TEXT NOT NULL,
  notes TEXT
);

CREATE TABLE IF NOT EXISTS return_to_play_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  injury_id UUID NOT NULL REFERENCES injury_records(id) ON DELETE CASCADE,
  stage TEXT NOT NULL,
  clearance_date DATE NOT NULL,
  cleared_by_user_id UUID REFERENCES platform_users(id),
  notes TEXT
);

-- ----------------------------------------------------------------------------
-- I. SCOUTING
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS scouting_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  dob DATE,
  current_club TEXT,
  position TEXT NOT NULL,
  scout_user_id UUID REFERENCES platform_users(id),
  stage TEXT NOT NULL,
  added_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS scouting_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  profile_id UUID NOT NULL REFERENCES scouting_profiles(id) ON DELETE CASCADE,
  scout_user_id UUID REFERENCES platform_users(id),
  report_date DATE NOT NULL,
  summary TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS scout_observations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  report_id UUID NOT NULL REFERENCES scouting_reports(id) ON DELETE CASCADE,
  criterion TEXT NOT NULL,
  score INT CHECK (score BETWEEN 1 AND 5),
  comment TEXT
);

CREATE TABLE IF NOT EXISTS trial_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  profile_id UUID NOT NULL REFERENCES scouting_profiles(id) ON DELETE CASCADE,
  trial_start DATE NOT NULL,
  trial_end DATE,
  invited_by UUID REFERENCES platform_users(id),
  outcome TEXT
);

CREATE TABLE IF NOT EXISTS recruitment_decisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  trial_id UUID NOT NULL REFERENCES trial_records(id) ON DELETE CASCADE,
  decision TEXT NOT NULL CHECK (decision IN ('SIGN', 'EXTEND_TRIAL', 'MONITOR', 'DECLINE')),
  approved_by UUID REFERENCES platform_users(id),
  decided_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- J. CLUB OPERATIONS
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS staff_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  user_id UUID REFERENCES platform_users(id),
  full_name TEXT NOT NULL,
  role_title TEXT NOT NULL,
  assigned_team_id UUID REFERENCES teams(id)
);

CREATE TABLE IF NOT EXISTS staff_qualifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  staff_id UUID NOT NULL REFERENCES staff_profiles(id) ON DELETE CASCADE,
  qualification TEXT NOT NULL,
  date_acquired DATE
);

CREATE TABLE IF NOT EXISTS attendance_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  user_id UUID REFERENCES platform_users(id),
  record_date DATE NOT NULL,
  status TEXT NOT NULL,
  notes TEXT
);

CREATE TABLE IF NOT EXISTS facilities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  facility_key TEXT NOT NULL,
  level INT NOT NULL DEFAULT 1,
  capacity INT NOT NULL DEFAULT 1000
);

CREATE TABLE IF NOT EXISTS equipment (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  quantity INT NOT NULL DEFAULT 0,
  location TEXT
);

CREATE TABLE IF NOT EXISTS announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  author_user_id UUID REFERENCES platform_users(id),
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  post_date TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  player_id UUID REFERENCES players(id),
  amount NUMERIC(10,2) NOT NULL,
  due_date DATE NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('DRAFT', 'SENT', 'PAID', 'OVERDUE'))
);

CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  invoice_id UUID NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
  amount NUMERIC(10,2) NOT NULL,
  paid_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reference TEXT
);

-- ----------------------------------------------------------------------------
-- ROW LEVEL SECURITY (TENANT ISOLATION)
-- ----------------------------------------------------------------------------

DO $$
DECLARE
  tbl TEXT;
  tenant_tables TEXT[] := ARRAY[
    'clubs', 'club_memberships', 'subscriptions', 'audit_logs',
    'academy_locations', 'academies', 'age_groups', 'teams', 'team_seasons', 'team_coaches',
    'players', 'team_players', 'player_profiles', 'player_history', 'player_guardians',
    'player_consents', 'player_documents', 'player_transfers',
    'assessment_frameworks', 'assessment_weight_versions', 'assessment_categories',
    'assessment_criteria', 'player_assessments', 'assessment_scores', 'assessment_evidence',
    'coach_observations', 'individual_development_plans', 'development_objectives',
    'development_milestones', 'development_reviews', 'training_sessions',
    'training_session_players', 'player_training_history', 'training_attendance',
    'training_evaluations', 'training_load_records', 'match_squads',
    'player_match_statistics', 'match_reports', 'match_video', 'match_observations',
    'physical_assessments', 'physical_test_results', 'wellness_records', 'injury_records',
    'recovery_records', 'return_to_play_records', 'scouting_profiles', 'scouting_reports',
    'scout_observations', 'trial_records', 'recruitment_decisions', 'staff_profiles',
    'staff_qualifications', 'attendance_records', 'facilities', 'equipment',
    'announcements', 'invoices', 'payments'
  ];
BEGIN
  FOREACH tbl IN ARRAY tenant_tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I;', tbl);
    EXECUTE format(
      'CREATE POLICY tenant_isolation ON %I FOR ALL USING (organisation_id = current_setting(''app.organization_id'', true)::uuid) WITH CHECK (organisation_id = current_setting(''app.organization_id'', true)::uuid);',
      tbl
    );
  END LOOP;
END $$;
