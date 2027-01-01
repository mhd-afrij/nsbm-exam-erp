-- NSBM Exam & Grading ERP — Initial v1 Schema Migration
-- PostgreSQL 16

-- Extensions
CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- ============================================================================
-- 5.2 Authentication
-- ============================================================================

CREATE TABLE "users" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "email" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "mfa_secret" TEXT,
    "mfa_required" BOOLEAN NOT NULL DEFAULT false,
    "status" TEXT NOT NULL DEFAULT 'active',
    "failed_login_count" INTEGER NOT NULL DEFAULT 0,
    "locked_until" TIMESTAMPTZ,
    "last_login_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "users_email_idx" ON "users"("email");
CREATE UNIQUE INDEX "users_email_active_uq" ON "users"(lower("email")) WHERE "deleted_at" IS NULL;

CREATE TABLE "sessions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "last_seen_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "ip_address" INET,
    "user_agent" TEXT,
    "revoked_at" TIMESTAMPTZ,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "sessions_token_hash_key" ON "sessions"("token_hash");
CREATE INDEX "sessions_user_id_idx" ON "sessions"("user_id");

CREATE TABLE "password_reset_tokens" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ NOT NULL,
    "used_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "password_reset_tokens_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "password_reset_tokens_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "password_reset_tokens_token_hash_key" ON "password_reset_tokens"("token_hash");
CREATE INDEX "password_reset_tokens_user_id_idx" ON "password_reset_tokens"("user_id");

-- ============================================================================
-- 5.3 Roles, Permissions & Scope
-- ============================================================================

CREATE TABLE "roles" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "roles_code_key" ON "roles"("code");

CREATE TABLE "permissions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" TEXT NOT NULL,
    "description" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "permissions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "permissions_code_key" ON "permissions"("code");

CREATE TABLE "role_permissions" (
    "role_id" UUID NOT NULL,
    "permission_id" UUID NOT NULL,
    "access_scope" TEXT NOT NULL DEFAULT 'full',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("role_id", "permission_id"),
    CONSTRAINT "role_permissions_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "role_permissions_permission_id_fkey" FOREIGN KEY ("permission_id") REFERENCES "permissions"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE TABLE "user_roles" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "role_id" UUID NOT NULL,
    "scope_type" TEXT NOT NULL DEFAULT 'university',
    "scope_id" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "user_roles_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "user_roles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "user_roles_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "user_roles_user_id_role_id_scope_type_scope_id_key" ON "user_roles"("user_id", "role_id", "scope_type", "scope_id");
CREATE INDEX "user_roles_user_id_idx" ON "user_roles"("user_id");

-- ============================================================================
-- 5.4 Academic Structure
-- ============================================================================

CREATE TABLE "faculties" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "faculties_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "faculties_code_idx" ON "faculties"("code");
CREATE UNIQUE INDEX "faculties_code_active_uq" ON "faculties"("code") WHERE "deleted_at" IS NULL;

CREATE TABLE "departments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "faculty_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "departments_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "departments_faculty_id_fkey" FOREIGN KEY ("faculty_id") REFERENCES "faculties"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "departments_faculty_id_idx" ON "departments"("faculty_id");
CREATE INDEX "departments_code_idx" ON "departments"("code");
CREATE UNIQUE INDEX "departments_code_active_uq" ON "departments"("code") WHERE "deleted_at" IS NULL;

CREATE TABLE "programmes" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "department_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "degree_type" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "programmes_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "programmes_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "departments"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "programmes_department_id_idx" ON "programmes"("department_id");
CREATE INDEX "programmes_code_idx" ON "programmes"("code");
CREATE UNIQUE INDEX "programmes_code_active_uq" ON "programmes"("code") WHERE "deleted_at" IS NULL;

CREATE TABLE "academic_years" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "year_label" TEXT NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "academic_years_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "academic_years_date_range_chk" CHECK ("end_date" > "start_date")
);

CREATE UNIQUE INDEX "academic_years_year_label_key" ON "academic_years"("year_label");
ALTER TABLE "academic_years"
    ADD CONSTRAINT "academic_years_no_overlap"
    EXCLUDE USING gist (daterange("start_date", "end_date", '[]') WITH &&)
    WHERE ("deleted_at" IS NULL);

CREATE TABLE "semesters" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "academic_year_id" UUID NOT NULL,
    "semester_number" INTEGER NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "semesters_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "semesters_date_range_chk" CHECK ("end_date" > "start_date"),
    CONSTRAINT "semesters_academic_year_id_fkey" FOREIGN KEY ("academic_year_id") REFERENCES "academic_years"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "semesters_academic_year_id_semester_number_key" ON "semesters"("academic_year_id", "semester_number");

-- ============================================================================
-- 5.5 People & Courses
-- ============================================================================

CREATE TABLE "students" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "registration_no" TEXT NOT NULL,
    "programme_id" UUID NOT NULL,
    "current_year" INTEGER NOT NULL DEFAULT 1,
    "status" TEXT NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "students_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "students_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "students_programme_id_fkey" FOREIGN KEY ("programme_id") REFERENCES "programmes"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "students_user_id_key" ON "students"("user_id");
CREATE INDEX "students_programme_id_idx" ON "students"("programme_id");
CREATE INDEX "students_registration_no_idx" ON "students"("registration_no");
CREATE UNIQUE INDEX "students_registration_no_active_uq" ON "students"("registration_no") WHERE "deleted_at" IS NULL;

CREATE TABLE "lecturers" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "staff_no" TEXT NOT NULL,
    "department_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "lecturers_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "lecturers_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "lecturers_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "departments"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "lecturers_user_id_key" ON "lecturers"("user_id");
CREATE INDEX "lecturers_department_id_idx" ON "lecturers"("department_id");
CREATE INDEX "lecturers_staff_no_idx" ON "lecturers"("staff_no");
CREATE UNIQUE INDEX "lecturers_staff_no_active_uq" ON "lecturers"("staff_no") WHERE "deleted_at" IS NULL;

CREATE TABLE "courses" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "credits" INTEGER NOT NULL,
    "department_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "courses_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "courses_credits_pos_chk" CHECK ("credits" > 0),
    CONSTRAINT "courses_department_id_fkey" FOREIGN KEY ("department_id") REFERENCES "departments"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "courses_department_id_idx" ON "courses"("department_id");
CREATE INDEX "courses_code_idx" ON "courses"("code");
CREATE UNIQUE INDEX "courses_code_active_uq" ON "courses"("code") WHERE "deleted_at" IS NULL;

CREATE TABLE "course_prerequisites" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "course_id" UUID NOT NULL,
    "prerequisite_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "course_prerequisites_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "course_prerequisites_not_self_chk" CHECK ("course_id" <> "prerequisite_id"),
    CONSTRAINT "course_prerequisites_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "course_prerequisites_prerequisite_id_fkey" FOREIGN KEY ("prerequisite_id") REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "course_prerequisites_course_id_prerequisite_id_key" ON "course_prerequisites"("course_id", "prerequisite_id");

CREATE TABLE "course_offerings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "course_id" UUID NOT NULL,
    "semester_id" UUID NOT NULL,
    "lecturer_id" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "course_offerings_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "course_offerings_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "course_offerings_semester_id_fkey" FOREIGN KEY ("semester_id") REFERENCES "semesters"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "course_offerings_lecturer_id_fkey" FOREIGN KEY ("lecturer_id") REFERENCES "lecturers"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "course_offerings_course_id_semester_id_key" ON "course_offerings"("course_id", "semester_id");

CREATE TABLE "student_enrollments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "student_id" UUID NOT NULL,
    "course_offering_id" UUID NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'enrolled',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "student_enrollments_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "student_enrollments_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "student_enrollments_course_offering_id_fkey" FOREIGN KEY ("course_offering_id") REFERENCES "course_offerings"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "student_enrollments_student_id_course_offering_id_key" ON "student_enrollments"("student_id", "course_offering_id");

CREATE TABLE "attendance_records" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "enrolment_id" UUID NOT NULL,
    "session_date" DATE NOT NULL,
    "present" BOOLEAN NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "attendance_records_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "attendance_records_enrolment_id_fkey" FOREIGN KEY ("enrolment_id") REFERENCES "student_enrollments"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "attendance_records_enrolment_id_idx" ON "attendance_records"("enrolment_id");

-- ============================================================================
-- 5.6 Examinations
-- ============================================================================

CREATE TABLE "exam_sessions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" TEXT NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "exam_sessions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "exam_sessions_status_chk" CHECK ("status" IN ('draft', 'open', 'closed')),
    CONSTRAINT "exam_sessions_date_range_chk" CHECK ("end_date" >= "start_date")
);

CREATE TABLE "exam_schedules" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "exam_session_id" UUID NOT NULL,
    "course_offering_id" UUID NOT NULL,
    "starts_at" TIMESTAMPTZ NOT NULL,
    "ends_at" TIMESTAMPTZ NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "exam_schedules_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "exam_schedules_time_range_chk" CHECK ("ends_at" > "starts_at"),
    CONSTRAINT "exam_schedules_status_chk" CHECK ("status" IN ('draft', 'scheduled', 'approved', 'completed', 'cancelled')),
    CONSTRAINT "exam_schedules_exam_session_id_fkey" FOREIGN KEY ("exam_session_id") REFERENCES "exam_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "exam_schedules_course_offering_id_fkey" FOREIGN KEY ("course_offering_id") REFERENCES "course_offerings"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "exam_schedules_exam_session_id_idx" ON "exam_schedules"("exam_session_id");
CREATE INDEX "exam_schedules_course_offering_id_idx" ON "exam_schedules"("course_offering_id");
CREATE INDEX "exam_schedules_starts_at_idx" ON "exam_schedules"("starts_at");

CREATE TABLE "halls" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" TEXT NOT NULL,
    "building" TEXT NOT NULL,
    "capacity" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "halls_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "halls_capacity_pos_chk" CHECK ("capacity" > 0)
);

CREATE TABLE "hall_allocations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "exam_schedule_id" UUID NOT NULL,
    "hall_id" UUID NOT NULL,
    "allocated_capacity" INTEGER NOT NULL,
    "starts_at" TIMESTAMPTZ NOT NULL,
    "ends_at" TIMESTAMPTZ NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "hall_allocations_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "hall_allocations_time_range_chk" CHECK ("ends_at" > "starts_at"),
    CONSTRAINT "hall_allocations_capacity_pos_chk" CHECK ("allocated_capacity" > 0),
    CONSTRAINT "hall_allocations_exam_schedule_id_fkey" FOREIGN KEY ("exam_schedule_id") REFERENCES "exam_schedules"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "hall_allocations_hall_id_fkey" FOREIGN KEY ("hall_id") REFERENCES "halls"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "hall_allocations_exam_schedule_id_hall_id_key" ON "hall_allocations"("exam_schedule_id", "hall_id");
CREATE INDEX "hall_allocations_starts_at_hall_id_idx" ON "hall_allocations"("starts_at", "hall_id");
ALTER TABLE "hall_allocations"
    ADD CONSTRAINT "hall_allocations_no_overlap"
    EXCLUDE USING gist (
        "hall_id" WITH =,
        tstzrange("starts_at", "ends_at", '[)') WITH &&
    )
    WHERE ("deleted_at" IS NULL);

CREATE TABLE "exam_registrations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "exam_schedule_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "registered_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "exam_registrations_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "exam_registrations_exam_schedule_id_fkey" FOREIGN KEY ("exam_schedule_id") REFERENCES "exam_schedules"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "exam_registrations_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "exam_registrations_student_id_status_idx" ON "exam_registrations"("student_id", "status");
CREATE UNIQUE INDEX "exam_registrations_active_uq" ON "exam_registrations"("exam_schedule_id", "student_id") WHERE "status" <> 'cancelled' AND "deleted_at" IS NULL;

CREATE TABLE "eligibility_records" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "student_id" UUID NOT NULL,
    "exam_schedule_id" UUID NOT NULL,
    "result" BOOLEAN NOT NULL,
    "reasons" JSONB NOT NULL,
    "evaluated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "eligibility_records_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "eligibility_records_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "eligibility_records_exam_schedule_id_fkey" FOREIGN KEY ("exam_schedule_id") REFERENCES "exam_schedules"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "eligibility_records_student_id_exam_schedule_id_idx" ON "eligibility_records"("student_id", "exam_schedule_id");

CREATE TABLE "admission_cards" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "exam_registration_id" UUID NOT NULL,
    "file_key" TEXT NOT NULL,
    "issued_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "admission_cards_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "admission_cards_exam_registration_id_fkey" FOREIGN KEY ("exam_registration_id") REFERENCES "exam_registrations"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "admission_cards_exam_registration_id_idx" ON "admission_cards"("exam_registration_id");
CREATE UNIQUE INDEX "admission_cards_active_uq" ON "admission_cards"("exam_registration_id") WHERE "revoked_at" IS NULL AND "deleted_at" IS NULL;

CREATE TABLE "seating_allocations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "exam_schedule_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "hall_id" UUID NOT NULL,
    "seat_no" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "seating_allocations_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "seating_allocations_exam_schedule_id_fkey" FOREIGN KEY ("exam_schedule_id") REFERENCES "exam_schedules"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "seating_allocations_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "seating_allocations_hall_id_fkey" FOREIGN KEY ("hall_id") REFERENCES "halls"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "seating_allocations_exam_schedule_id_hall_id_seat_no_key" ON "seating_allocations"("exam_schedule_id", "hall_id", "seat_no");
CREATE UNIQUE INDEX "seating_allocations_exam_schedule_id_student_id_key" ON "seating_allocations"("exam_schedule_id", "student_id");

CREATE TABLE "invigilator_assignments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "exam_schedule_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "hall_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "invigilator_assignments_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "invigilator_assignments_exam_schedule_id_fkey" FOREIGN KEY ("exam_schedule_id") REFERENCES "exam_schedules"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "invigilator_assignments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "invigilator_assignments_hall_id_fkey" FOREIGN KEY ("hall_id") REFERENCES "halls"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "invigilator_assignments_exam_schedule_id_user_id_hall_id_key" ON "invigilator_assignments"("exam_schedule_id", "user_id", "hall_id");

CREATE TABLE "exam_attendance" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "exam_schedule_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "present" BOOLEAN NOT NULL,
    "recorded_by" UUID NOT NULL,
    "recorded_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "exam_attendance_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "exam_attendance_exam_schedule_id_fkey" FOREIGN KEY ("exam_schedule_id") REFERENCES "exam_schedules"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "exam_attendance_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "exam_attendance_recorded_by_fkey" FOREIGN KEY ("recorded_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "exam_attendance_exam_schedule_id_student_id_key" ON "exam_attendance"("exam_schedule_id", "student_id");

CREATE TABLE "exam_incidents" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "exam_schedule_id" UUID NOT NULL,
    "hall_id" UUID NOT NULL,
    "description" TEXT NOT NULL,
    "reported_by" UUID NOT NULL,
    "reported_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "exam_incidents_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "exam_incidents_exam_schedule_id_fkey" FOREIGN KEY ("exam_schedule_id") REFERENCES "exam_schedules"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "exam_incidents_hall_id_fkey" FOREIGN KEY ("hall_id") REFERENCES "halls"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "exam_incidents_reported_by_fkey" FOREIGN KEY ("reported_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "exam_incidents_exam_schedule_id_idx" ON "exam_incidents"("exam_schedule_id");

-- ============================================================================
-- 5.7 Papers
-- ============================================================================

CREATE TABLE "question_papers" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "course_offering_id" UUID NOT NULL,
    "exam_schedule_id" UUID NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "question_papers_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "question_papers_status_chk" CHECK ("status" IN ('draft', 'submitted', 'under_review', 'approved', 'rejected', 'printed')),
    CONSTRAINT "question_papers_course_offering_id_fkey" FOREIGN KEY ("course_offering_id") REFERENCES "course_offerings"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "question_papers_exam_schedule_id_fkey" FOREIGN KEY ("exam_schedule_id") REFERENCES "exam_schedules"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "question_papers_course_offering_id_idx" ON "question_papers"("course_offering_id");
CREATE INDEX "question_papers_exam_schedule_id_idx" ON "question_papers"("exam_schedule_id");

CREATE TABLE "question_paper_versions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "question_paper_id" UUID NOT NULL,
    "version_no" INTEGER NOT NULL,
    "file_key" TEXT NOT NULL,
    "checksum" TEXT NOT NULL,
    "submitted_by" UUID NOT NULL,
    "submitted_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "question_paper_versions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "question_paper_versions_question_paper_id_fkey" FOREIGN KEY ("question_paper_id") REFERENCES "question_papers"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "question_paper_versions_submitted_by_fkey" FOREIGN KEY ("submitted_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "question_paper_versions_question_paper_id_version_no_key" ON "question_paper_versions"("question_paper_id", "version_no");

CREATE TABLE "paper_reviews" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "paper_version_id" UUID NOT NULL,
    "reviewer_id" UUID NOT NULL,
    "decision" TEXT NOT NULL,
    "comment" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "paper_reviews_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "paper_reviews_paper_version_id_fkey" FOREIGN KEY ("paper_version_id") REFERENCES "question_paper_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "paper_reviews_reviewer_id_fkey" FOREIGN KEY ("reviewer_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "paper_reviews_paper_version_id_idx" ON "paper_reviews"("paper_version_id");

CREATE TABLE "paper_approvals" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "paper_version_id" UUID NOT NULL,
    "approver_id" UUID NOT NULL,
    "decision" TEXT NOT NULL,
    "comment" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "paper_approvals_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "paper_approvals_paper_version_id_fkey" FOREIGN KEY ("paper_version_id") REFERENCES "question_paper_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "paper_approvals_approver_id_fkey" FOREIGN KEY ("approver_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "paper_approvals_paper_version_id_idx" ON "paper_approvals"("paper_version_id");

CREATE TABLE "print_authorisations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "question_paper_id" UUID NOT NULL,
    "authorised_by" UUID NOT NULL,
    "quantity" INTEGER NOT NULL,
    "authorised_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "print_authorisations_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "print_authorisations_quantity_pos_chk" CHECK ("quantity" > 0),
    CONSTRAINT "print_authorisations_question_paper_id_fkey" FOREIGN KEY ("question_paper_id") REFERENCES "question_papers"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "print_authorisations_authorised_by_fkey" FOREIGN KEY ("authorised_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "print_authorisations_question_paper_id_idx" ON "print_authorisations"("question_paper_id");

-- ============================================================================
-- 5.8 Grading
-- ============================================================================

CREATE TABLE "grade_scales" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" TEXT NOT NULL,
    "version_no" INTEGER NOT NULL,
    "valid_from" DATE NOT NULL,
    "valid_to" DATE,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "grade_scales_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "grade_scales_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "grade_scales_name_version_no_key" ON "grade_scales"("name", "version_no");
ALTER TABLE "grade_scales"
    ADD CONSTRAINT "grade_scales_no_overlap"
    EXCLUDE USING gist (
        "name" WITH =,
        daterange("valid_from", COALESCE("valid_to", 'infinity'::date), '[]') WITH &&
    )
    WHERE ("deleted_at" IS NULL);

CREATE TABLE "grade_scale_entries" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "grade_scale_id" UUID NOT NULL,
    "grade_letter" TEXT NOT NULL,
    "min_mark" NUMERIC(6,2) NOT NULL,
    "max_mark" NUMERIC(6,2) NOT NULL,
    "grade_points" NUMERIC(3,2) NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "grade_scale_entries_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "grade_scale_entries_range_chk" CHECK ("max_mark" >= "min_mark"),
    CONSTRAINT "grade_scale_entries_grade_scale_id_fkey" FOREIGN KEY ("grade_scale_id") REFERENCES "grade_scales"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "grade_scale_entries_grade_scale_id_grade_letter_key" ON "grade_scale_entries"("grade_scale_id", "grade_letter");

CREATE TABLE "marks" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "exam_registration_id" UUID NOT NULL,
    "raw_mark" NUMERIC(6,2) NOT NULL,
    "entered_by" UUID NOT NULL,
    "entered_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "marks_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "marks_raw_mark_chk" CHECK ("raw_mark" >= 0 AND "raw_mark" <= 100),
    CONSTRAINT "marks_exam_registration_id_fkey" FOREIGN KEY ("exam_registration_id") REFERENCES "exam_registrations"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "marks_entered_by_fkey" FOREIGN KEY ("entered_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "marks_exam_registration_id_idx" ON "marks"("exam_registration_id");

CREATE TABLE "grade_sheets" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "course_offering_id" UUID NOT NULL,
    "version_no" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "locked_at" TIMESTAMPTZ,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "grade_sheets_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "grade_sheets_status_chk" CHECK ("status" IN ('draft', 'submitted', 'verified', 'approved', 'locked')),
    CONSTRAINT "grade_sheets_course_offering_id_fkey" FOREIGN KEY ("course_offering_id") REFERENCES "course_offerings"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "grade_sheets_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "grade_sheets_course_offering_id_version_no_key" ON "grade_sheets"("course_offering_id", "version_no");

CREATE TABLE "grade_sheet_rows" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "grade_sheet_id" UUID NOT NULL,
    "student_id" UUID NOT NULL,
    "raw_mark" NUMERIC(6,2) NOT NULL,
    "grade_letter" TEXT NOT NULL,
    "grade_points" NUMERIC(3,2) NOT NULL,
    "scale_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "grade_sheet_rows_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "grade_sheet_rows_grade_sheet_id_fkey" FOREIGN KEY ("grade_sheet_id") REFERENCES "grade_sheets"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "grade_sheet_rows_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "grade_sheet_rows_scale_id_fkey" FOREIGN KEY ("scale_id") REFERENCES "grade_scales"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "grade_sheet_rows_grade_sheet_id_student_id_key" ON "grade_sheet_rows"("grade_sheet_id", "student_id");
CREATE INDEX "grade_sheet_rows_grade_sheet_id_idx" ON "grade_sheet_rows"("grade_sheet_id");

CREATE TABLE "grade_verifications" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "grade_sheet_id" UUID NOT NULL,
    "verifier_id" UUID NOT NULL,
    "decision" TEXT NOT NULL,
    "comment" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "grade_verifications_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "grade_verifications_grade_sheet_id_fkey" FOREIGN KEY ("grade_sheet_id") REFERENCES "grade_sheets"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "grade_verifications_verifier_id_fkey" FOREIGN KEY ("verifier_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "grade_verifications_grade_sheet_id_idx" ON "grade_verifications"("grade_sheet_id");

CREATE TABLE "grade_approvals" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "grade_sheet_id" UUID NOT NULL,
    "approver_id" UUID NOT NULL,
    "decision" TEXT NOT NULL,
    "comment" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "grade_approvals_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "grade_approvals_grade_sheet_id_fkey" FOREIGN KEY ("grade_sheet_id") REFERENCES "grade_sheets"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "grade_approvals_approver_id_fkey" FOREIGN KEY ("approver_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "grade_approvals_grade_sheet_id_idx" ON "grade_approvals"("grade_sheet_id");

CREATE TABLE "grade_corrections" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "grade_sheet_id" UUID NOT NULL,
    "from_version_no" INTEGER NOT NULL,
    "to_version_no" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "requested_by" UUID NOT NULL,
    "approved_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "grade_corrections_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "grade_corrections_reason_chk" CHECK (length(trim("reason")) > 0),
    CONSTRAINT "grade_corrections_grade_sheet_id_fkey" FOREIGN KEY ("grade_sheet_id") REFERENCES "grade_sheets"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "grade_corrections_requested_by_fkey" FOREIGN KEY ("requested_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "grade_corrections_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "grade_corrections_grade_sheet_id_idx" ON "grade_corrections"("grade_sheet_id");

-- ============================================================================
-- 5.9 Results, GPA & Publication
-- ============================================================================

CREATE TABLE "results" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "student_id" UUID NOT NULL,
    "course_offering_id" UUID NOT NULL,
    "grade_sheet_id" UUID NOT NULL,
    "grade_letter" TEXT NOT NULL,
    "grade_points" NUMERIC(3,2) NOT NULL,
    "credits" INTEGER NOT NULL,
    "published_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "results_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "results_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "results_course_offering_id_fkey" FOREIGN KEY ("course_offering_id") REFERENCES "course_offerings"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "results_grade_sheet_id_fkey" FOREIGN KEY ("grade_sheet_id") REFERENCES "grade_sheets"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "results_student_id_course_offering_id_grade_sheet_id_key" ON "results"("student_id", "course_offering_id", "grade_sheet_id");

CREATE TABLE "gpa_calculations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "student_id" UUID NOT NULL,
    "semester_id" UUID NOT NULL,
    "gpa" NUMERIC(3,2) NOT NULL,
    "cgpa" NUMERIC(3,2) NOT NULL,
    "grade_scale_id" UUID NOT NULL,
    "total_credits" INTEGER NOT NULL,
    "total_grade_points" NUMERIC(8,2) NOT NULL,
    "calculated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "gpa_calculations_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "gpa_calculations_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "gpa_calculations_semester_id_fkey" FOREIGN KEY ("semester_id") REFERENCES "semesters"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "gpa_calculations_grade_scale_id_fkey" FOREIGN KEY ("grade_scale_id") REFERENCES "grade_scales"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "gpa_calculations_student_id_semester_id_idx" ON "gpa_calculations"("student_id", "semester_id");

CREATE TABLE "class_rank_snapshots" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "cohort_key" TEXT NOT NULL,
    "student_id" UUID NOT NULL,
    "rank" INTEGER NOT NULL,
    "cohort_size" INTEGER NOT NULL,
    "calculated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "class_rank_snapshots_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "class_rank_snapshots_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "class_rank_snapshots_cohort_key_student_id_idx" ON "class_rank_snapshots"("cohort_key", "student_id");

CREATE TABLE "result_publications" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "semester_id" UUID NOT NULL,
    "published_by" UUID NOT NULL,
    "published_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "checklist_snapshot" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "result_publications_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "result_publications_semester_id_fkey" FOREIGN KEY ("semester_id") REFERENCES "semesters"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "result_publications_published_by_fkey" FOREIGN KEY ("published_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "result_publications_semester_id_idx" ON "result_publications"("semester_id");

CREATE TABLE "publication_checklist_items" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "result_publication_id" UUID NOT NULL,
    "item_code" TEXT NOT NULL,
    "passed" BOOLEAN NOT NULL,
    "checked_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "publication_checklist_items_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "publication_checklist_items_result_publication_id_fkey" FOREIGN KEY ("result_publication_id") REFERENCES "result_publications"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "publication_checklist_items_result_publication_id_idx" ON "publication_checklist_items"("result_publication_id");

-- ============================================================================
-- 5.10 Appeals
-- ============================================================================

CREATE TABLE "result_appeals" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "student_id" UUID NOT NULL,
    "result_id" UUID NOT NULL,
    "appeal_type" TEXT NOT NULL,
    "justification" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'submitted',
    "deadline_at" TIMESTAMPTZ NOT NULL,
    "submitted_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "result_appeals_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "result_appeals_status_chk" CHECK ("status" IN ('submitted', 'under_review', 'info_requested', 'approved', 'rejected')),
    CONSTRAINT "result_appeals_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "result_appeals_result_id_fkey" FOREIGN KEY ("result_id") REFERENCES "results"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "result_appeals_status_deadline_at_idx" ON "result_appeals"("status", "deadline_at");

CREATE TABLE "appeal_attachments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "appeal_id" UUID NOT NULL,
    "file_key" TEXT NOT NULL,
    "file_name" TEXT NOT NULL,
    "mime_type" TEXT NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "checksum" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "appeal_attachments_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "appeal_attachments_size_chk" CHECK ("size_bytes" > 0 AND "size_bytes" <= 10485760),
    CONSTRAINT "appeal_attachments_appeal_id_fkey" FOREIGN KEY ("appeal_id") REFERENCES "result_appeals"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "appeal_attachments_appeal_id_idx" ON "appeal_attachments"("appeal_id");

CREATE TABLE "appeal_assignments" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "appeal_id" UUID NOT NULL,
    "reviewer_id" UUID NOT NULL,
    "assigned_by" UUID NOT NULL,
    "assigned_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "appeal_assignments_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "appeal_assignments_appeal_id_fkey" FOREIGN KEY ("appeal_id") REFERENCES "result_appeals"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "appeal_assignments_reviewer_id_fkey" FOREIGN KEY ("reviewer_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "appeal_assignments_assigned_by_fkey" FOREIGN KEY ("assigned_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "appeal_assignments_appeal_id_key" ON "appeal_assignments"("appeal_id");

CREATE TABLE "appeal_info_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "appeal_id" UUID NOT NULL,
    "requested_by" UUID NOT NULL,
    "message" TEXT NOT NULL,
    "requested_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "answered_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "appeal_info_requests_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "appeal_info_requests_appeal_id_fkey" FOREIGN KEY ("appeal_id") REFERENCES "result_appeals"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "appeal_info_requests_requested_by_fkey" FOREIGN KEY ("requested_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "appeal_info_requests_appeal_id_idx" ON "appeal_info_requests"("appeal_id");

CREATE TABLE "appeal_decisions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "appeal_id" UUID NOT NULL,
    "decided_by" UUID NOT NULL,
    "outcome" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "decided_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "appeal_decisions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "appeal_decisions_reason_chk" CHECK (length(trim("reason")) > 0),
    CONSTRAINT "appeal_decisions_appeal_id_fkey" FOREIGN KEY ("appeal_id") REFERENCES "result_appeals"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "appeal_decisions_decided_by_fkey" FOREIGN KEY ("decided_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "appeal_decisions_appeal_id_idx" ON "appeal_decisions"("appeal_id");

-- ============================================================================
-- 5.11 Documents, Resources & Notifications
-- ============================================================================

CREATE TABLE "transcript_requests" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "student_id" UUID NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'requested',
    "requested_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "issued_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "transcript_requests_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "transcript_requests_status_chk" CHECK ("status" IN ('requested', 'processing', 'issued', 'rejected')),
    CONSTRAINT "transcript_requests_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "transcript_requests_student_id_idx" ON "transcript_requests"("student_id");

CREATE TABLE "transcripts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "student_id" UUID NOT NULL,
    "transcript_request_id" UUID NOT NULL,
    "file_key" TEXT NOT NULL,
    "issued_by" UUID NOT NULL,
    "issued_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "transcripts_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "transcripts_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "transcripts_transcript_request_id_fkey" FOREIGN KEY ("transcript_request_id") REFERENCES "transcript_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "transcripts_issued_by_fkey" FOREIGN KEY ("issued_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "transcripts_student_id_idx" ON "transcripts"("student_id");

CREATE TABLE "certificates" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "student_id" UUID NOT NULL,
    "certificate_type" TEXT NOT NULL,
    "file_key" TEXT NOT NULL,
    "issued_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "certificates_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "certificates_student_id_fkey" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "certificates_student_id_idx" ON "certificates"("student_id");

CREATE TABLE "past_papers" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "course_id" UUID NOT NULL,
    "year" INTEGER NOT NULL,
    "version_no" INTEGER NOT NULL,
    "file_key" TEXT NOT NULL,
    "uploaded_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "past_papers_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "past_papers_course_id_fkey" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "past_papers_uploaded_by_fkey" FOREIGN KEY ("uploaded_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "past_papers_course_id_year_version_no_key" ON "past_papers"("course_id", "year", "version_no");

CREATE TABLE "notifications" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "read_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "notifications_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "notifications_user_id_created_at_idx" ON "notifications"("user_id", "created_at");

CREATE TABLE "notification_queue" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "recipient" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "last_error" TEXT,
    "sent_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notification_queue_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "notification_queue_status_idx" ON "notification_queue"("status");

-- ============================================================================
-- 5.12 Audit & Settings
-- ============================================================================

CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "actor_id" UUID,
    "action" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" UUID,
    "before" JSONB,
    "after" JSONB,
    "ip_address" INET,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "audit_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX "audit_logs_entity_type_entity_id_created_at_idx" ON "audit_logs"("entity_type", "entity_id", "created_at");

CREATE TABLE "system_settings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "effective_from" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_by" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deleted_at" TIMESTAMPTZ,

    CONSTRAINT "system_settings_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "system_settings_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "system_settings_key_effective_from_key" ON "system_settings"("key", "effective_from");

-- ============================================================================
-- Triggers
-- ============================================================================

-- 1. Enforce hall capacity on hall_allocations
CREATE OR REPLACE FUNCTION check_hall_allocation_capacity()
RETURNS TRIGGER AS $$
DECLARE
    v_hall_capacity INTEGER;
BEGIN
    IF NEW.deleted_at IS NOT NULL THEN
        RETURN NEW;
    END IF;

    SELECT capacity INTO v_hall_capacity
    FROM "halls"
    WHERE id = NEW.hall_id AND deleted_at IS NULL;

    IF v_hall_capacity IS NULL THEN
        RAISE EXCEPTION 'Hall % does not exist or is soft-deleted', NEW.hall_id;
    END IF;

    IF NEW.allocated_capacity > v_hall_capacity THEN
        RAISE EXCEPTION 'Allocated capacity (%) exceeds hall capacity (%) for hall %',
            NEW.allocated_capacity, v_hall_capacity, NEW.hall_id;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_hall_allocations_capacity
BEFORE INSERT OR UPDATE ON "hall_allocations"
FOR EACH ROW
EXECUTE FUNCTION check_hall_allocation_capacity();

-- 2. Enforce allocated hall capacity on seating_allocations
CREATE OR REPLACE FUNCTION check_seating_allocation_capacity()
RETURNS TRIGGER AS $$
DECLARE
    v_max_capacity INTEGER;
    v_current_count INTEGER;
BEGIN
    IF NEW.deleted_at IS NOT NULL THEN
        RETURN NEW;
    END IF;

    SELECT allocated_capacity INTO v_max_capacity
    FROM "hall_allocations"
    WHERE exam_schedule_id = NEW.exam_schedule_id
      AND hall_id = NEW.hall_id
      AND deleted_at IS NULL;

    IF v_max_capacity IS NULL THEN
        RAISE EXCEPTION 'Hall % is not allocated to exam schedule %', NEW.hall_id, NEW.exam_schedule_id;
    END IF;

    SELECT COUNT(*) INTO v_current_count
    FROM "seating_allocations"
    WHERE exam_schedule_id = NEW.exam_schedule_id
      AND hall_id = NEW.hall_id
      AND deleted_at IS NULL
      AND id <> NEW.id;

    IF (v_current_count + 1) > v_max_capacity THEN
        RAISE EXCEPTION 'Seating allocation exceeds allocated capacity (%) for hall % on schedule %',
            v_max_capacity, NEW.hall_id, NEW.exam_schedule_id;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_seating_allocations_capacity
BEFORE INSERT OR UPDATE ON "seating_allocations"
FOR EACH ROW
EXECUTE FUNCTION check_seating_allocation_capacity();

-- 3. Enforce immutability of grade_sheet_rows when parent grade_sheet is approved or locked
CREATE OR REPLACE FUNCTION prevent_locked_grade_sheet_row_mutation()
RETURNS TRIGGER AS $$
DECLARE
    v_status TEXT;
    v_sheet_id UUID;
BEGIN
    v_sheet_id := COALESCE(NEW.grade_sheet_id, OLD.grade_sheet_id);

    SELECT status INTO v_status
    FROM "grade_sheets"
    WHERE id = v_sheet_id;

    IF v_status IN ('approved', 'locked') THEN
        RAISE EXCEPTION 'Cannot modify grade_sheet_rows when parent grade_sheet % is %', v_sheet_id, v_status;
    END IF;

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_grade_sheet_rows_immutable
BEFORE INSERT OR UPDATE OR DELETE ON "grade_sheet_rows"
FOR EACH ROW
EXECUTE FUNCTION prevent_locked_grade_sheet_row_mutation();
