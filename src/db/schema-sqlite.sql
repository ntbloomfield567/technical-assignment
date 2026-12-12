PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS candidates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  job_role TEXT NOT NULL,
  job_experience TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_candidates_role_experience
  ON candidates(job_role, job_experience);
CREATE INDEX IF NOT EXISTS idx_candidates_created_at
  ON candidates(created_at);

CREATE TABLE IF NOT EXISTS questions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  question_text TEXT NOT NULL UNIQUE,
  option_a TEXT NOT NULL,
  option_b TEXT NOT NULL,
  option_c TEXT NOT NULL,
  option_d TEXT NOT NULL,
  correct_answer TEXT NOT NULL CHECK(correct_answer IN ('A', 'B', 'C', 'D')),
  explanation TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS exam_sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  candidate_id INTEGER NOT NULL,
  start_time TEXT NOT NULL,
  deadline TEXT NOT NULL,
  end_time TEXT,
  status TEXT NOT NULL DEFAULT 'in_progress'
    CHECK(status IN ('in_progress', 'submitted', 'expired')),
  submitted_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (candidate_id) REFERENCES candidates(id)
    ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_exam_sessions_candidate
  ON exam_sessions(candidate_id);
CREATE INDEX IF NOT EXISTS idx_exam_sessions_status_deadline
  ON exam_sessions(status, deadline);

CREATE TABLE IF NOT EXISTS candidate_answers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id INTEGER NOT NULL,
  question_id INTEGER NOT NULL,
  selected_answer TEXT NOT NULL
    CHECK(selected_answer IN ('A', 'B', 'C', 'D')),
  is_correct INTEGER NOT NULL DEFAULT 0 CHECK(is_correct IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(session_id, question_id),
  FOREIGN KEY (session_id) REFERENCES exam_sessions(id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  FOREIGN KEY (question_id) REFERENCES questions(id)
    ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_candidate_answers_question
  ON candidate_answers(question_id);

CREATE TABLE IF NOT EXISTS results (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  candidate_id INTEGER NOT NULL,
  session_id INTEGER NOT NULL UNIQUE,
  total_questions INTEGER NOT NULL,
  attempted_questions INTEGER NOT NULL,
  correct_answers INTEGER NOT NULL,
  incorrect_answers INTEGER NOT NULL,
  unattempted_questions INTEGER NOT NULL,
  obtained_marks INTEGER NOT NULL,
  total_marks INTEGER NOT NULL,
  percentage REAL NOT NULL,
  submission_status TEXT NOT NULL CHECK(submission_status IN ('submitted', 'expired')),
  submitted_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (candidate_id) REFERENCES candidates(id)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  FOREIGN KEY (session_id) REFERENCES exam_sessions(id)
    ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_results_candidate
  ON results(candidate_id);
CREATE INDEX IF NOT EXISTS idx_results_submitted_at
  ON results(submitted_at);
CREATE INDEX IF NOT EXISTS idx_results_percentage
  ON results(percentage);

CREATE TABLE IF NOT EXISTS admin_users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_login TEXT
);
