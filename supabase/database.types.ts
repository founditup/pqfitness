export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      app_activity: {
        Row: {
          minute_at: string
          platform: string
          screen: string
          session_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          minute_at: string
          platform: string
          screen: string
          session_id: string
          user_id: string
        }
        Update: {
          minute_at?: string
          platform?: string
          screen?: string
          session_id?: string
          user_id?: string
        }
        Relationships: []
      }
      character_levels: {
        Row: {
          focus: string
          level: number
          minimum_exercises: number
          name: string
        }
        ComputedFields: never
        Insert: {
          focus: string
          level: number
          minimum_exercises: number
          name: string
        }
        Update: {
          focus?: string
          level?: number
          minimum_exercises?: number
          name?: string
        }
        Relationships: []
      }
      character_showcase_settings: {
        Row: {
          audience_scope: string
          is_enabled: boolean
          member_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          audience_scope?: string
          is_enabled?: boolean
          member_id: string
          updated_at?: string
        }
        Update: {
          audience_scope?: string
          is_enabled?: boolean
          member_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      character_unlock_presentations: {
        Row: {
          created_at: string
          dismissed_at: string | null
          id: string
          member_id: string
          presented_at: string | null
          status: string
          unlock_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dismissed_at?: string | null
          id?: string
          member_id: string
          presented_at?: string | null
          status?: string
          unlock_id: string
        }
        Update: {
          created_at?: string
          dismissed_at?: string | null
          id?: string
          member_id?: string
          presented_at?: string | null
          status?: string
          unlock_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "character_unlock_presentations_unlock_id_fkey"
            columns: ["unlock_id"]
            isOneToOne: true
            referencedRelation: "character_unlocks"
            referencedColumns: ["id"]
          },
        ]
      }
      character_unlocks: {
        Row: {
          id: string
          member_id: string
          rank_level: number
          source_event_id: string | null
          threshold: number
          unlocked_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          member_id: string
          rank_level: number
          source_event_id?: string | null
          threshold: number
          unlocked_at?: string
        }
        Update: {
          id?: string
          member_id?: string
          rank_level?: number
          source_event_id?: string | null
          threshold?: number
          unlocked_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "character_unlocks_source_event_id_fkey"
            columns: ["source_event_id"]
            isOneToOne: false
            referencedRelation: "exercise_verifications"
            referencedColumns: ["id"]
          },
        ]
      }
      exercise_instances: {
        Row: {
          created_at: string
          exercise_id: string
          exercise_name_snapshot: string
          gym_id: string
          id: string
          instructions: string | null
          load_target: string | null
          member_feedback: string | null
          member_id: string
          plan_exercise_id: string
          plan_version_id: string
          planned_sets: number
          pq_eligible: boolean
          reps_target: string
          rest_seconds: number
          scheduled_date: string
          sequence: number
          session_id: string
          status: string
          verification_reason: string | null
          verified_at: string | null
          verified_by: string | null
          verified_sets: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          exercise_id: string
          exercise_name_snapshot: string
          gym_id: string
          id?: string
          instructions?: string | null
          load_target?: string | null
          member_feedback?: string | null
          member_id: string
          plan_exercise_id: string
          plan_version_id: string
          planned_sets: number
          pq_eligible?: boolean
          reps_target: string
          rest_seconds: number
          scheduled_date: string
          sequence: number
          session_id: string
          status?: string
          verification_reason?: string | null
          verified_at?: string | null
          verified_by?: string | null
          verified_sets?: number
        }
        Update: {
          created_at?: string
          exercise_id?: string
          exercise_name_snapshot?: string
          gym_id?: string
          id?: string
          instructions?: string | null
          load_target?: string | null
          member_feedback?: string | null
          member_id?: string
          plan_exercise_id?: string
          plan_version_id?: string
          planned_sets?: number
          pq_eligible?: boolean
          reps_target?: string
          rest_seconds?: number
          scheduled_date?: string
          sequence?: number
          session_id?: string
          status?: string
          verification_reason?: string | null
          verified_at?: string | null
          verified_by?: string | null
          verified_sets?: number
        }
        Relationships: [
          {
            foreignKeyName: "exercise_instances_exercise_id_fkey"
            columns: ["exercise_id"]
            isOneToOne: false
            referencedRelation: "exercise_library"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exercise_instances_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exercise_instances_plan_exercise_id_fkey"
            columns: ["plan_exercise_id"]
            isOneToOne: false
            referencedRelation: "workout_plan_exercises"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exercise_instances_plan_version_id_fkey"
            columns: ["plan_version_id"]
            isOneToOne: false
            referencedRelation: "workout_plan_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exercise_instances_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "workout_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      exercise_library: {
        Row: {
          created_at: string
          created_by: string | null
          demo_url: string | null
          difficulty: string
          equipment: string[]
          exercise_type: string
          gym_id: string | null
          id: string
          instructions: string | null
          is_active: boolean
          movement_pattern: string
          name: string
          primary_muscle: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          demo_url?: string | null
          difficulty?: string
          equipment?: string[]
          exercise_type?: string
          gym_id?: string | null
          id?: string
          instructions?: string | null
          is_active?: boolean
          movement_pattern: string
          name: string
          primary_muscle: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          demo_url?: string | null
          difficulty?: string
          equipment?: string[]
          exercise_type?: string
          gym_id?: string | null
          id?: string
          instructions?: string | null
          is_active?: boolean
          movement_pattern?: string
          name?: string
          primary_muscle?: string
        }
        Relationships: [
          {
            foreignKeyName: "exercise_library_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
        ]
      }
      exercise_set_records: {
        Row: {
          actual_load: number | null
          actual_reps: number | null
          corrected_from_id: string | null
          created_at: string
          distance_meters: number | null
          duration_seconds: number | null
          entry_source: string
          gym_id: string
          id: string
          instance_id: string
          load_context: string | null
          load_unit: string | null
          recorded_by: string
          set_number: number
          variation: string | null
          verification_status: string
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          actual_load?: number | null
          actual_reps?: number | null
          corrected_from_id?: string | null
          created_at?: string
          distance_meters?: number | null
          duration_seconds?: number | null
          entry_source: string
          gym_id: string
          id?: string
          instance_id: string
          load_context?: string | null
          load_unit?: string | null
          recorded_by: string
          set_number: number
          variation?: string | null
          verification_status?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          actual_load?: number | null
          actual_reps?: number | null
          corrected_from_id?: string | null
          created_at?: string
          distance_meters?: number | null
          duration_seconds?: number | null
          entry_source?: string
          gym_id?: string
          id?: string
          instance_id?: string
          load_context?: string | null
          load_unit?: string | null
          recorded_by?: string
          set_number?: number
          variation?: string | null
          verification_status?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "exercise_set_records_corrected_from_id_fkey"
            columns: ["corrected_from_id"]
            isOneToOne: false
            referencedRelation: "exercise_load_records"
            referencedColumns: ["record_id"]
          },
          {
            foreignKeyName: "exercise_set_records_corrected_from_id_fkey"
            columns: ["corrected_from_id"]
            isOneToOne: false
            referencedRelation: "exercise_performance_history"
            referencedColumns: ["record_id"]
          },
          {
            foreignKeyName: "exercise_set_records_corrected_from_id_fkey"
            columns: ["corrected_from_id"]
            isOneToOne: false
            referencedRelation: "exercise_set_records"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exercise_set_records_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exercise_set_records_instance_id_fkey"
            columns: ["instance_id"]
            isOneToOne: false
            referencedRelation: "exercise_instances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exercise_set_records_instance_id_fkey"
            columns: ["instance_id"]
            isOneToOne: false
            referencedRelation: "exercise_load_records"
            referencedColumns: ["exercise_instance_id"]
          },
          {
            foreignKeyName: "exercise_set_records_instance_id_fkey"
            columns: ["instance_id"]
            isOneToOne: false
            referencedRelation: "exercise_performance_history"
            referencedColumns: ["exercise_instance_id"]
          },
        ]
      }
      exercise_verifications: {
        Row: {
          event_version: number
          exercise_instance_id: string
          gym_id: string
          id: string
          member_id: string
          pq_eligible: boolean
          scheduled_date: string
          session_id: string
          status: string
          trainer_id: string
          verified_at: string
        }
        ComputedFields: never
        Insert: {
          event_version?: number
          exercise_instance_id: string
          gym_id: string
          id?: string
          member_id: string
          pq_eligible: boolean
          scheduled_date: string
          session_id: string
          status: string
          trainer_id: string
          verified_at?: string
        }
        Update: {
          event_version?: number
          exercise_instance_id?: string
          gym_id?: string
          id?: string
          member_id?: string
          pq_eligible?: boolean
          scheduled_date?: string
          session_id?: string
          status?: string
          trainer_id?: string
          verified_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "exercise_verifications_exercise_instance_id_fkey"
            columns: ["exercise_instance_id"]
            isOneToOne: true
            referencedRelation: "exercise_instances"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exercise_verifications_exercise_instance_id_fkey"
            columns: ["exercise_instance_id"]
            isOneToOne: true
            referencedRelation: "exercise_load_records"
            referencedColumns: ["exercise_instance_id"]
          },
          {
            foreignKeyName: "exercise_verifications_exercise_instance_id_fkey"
            columns: ["exercise_instance_id"]
            isOneToOne: true
            referencedRelation: "exercise_performance_history"
            referencedColumns: ["exercise_instance_id"]
          },
          {
            foreignKeyName: "exercise_verifications_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exercise_verifications_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "workout_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      groot_category_preferences: {
        Row: {
          category: string
          cooldown_minutes: number
          enabled: boolean
          preferred_time: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          category: string
          cooldown_minutes?: number
          enabled?: boolean
          preferred_time?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          category?: string
          cooldown_minutes?: number
          enabled?: boolean
          preferred_time?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      groot_consent_events: {
        Row: {
          channel: string
          consent_action: string
          id: string
          occurred_at: string
          policy_version: string
          source: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          channel?: string
          consent_action: string
          id?: string
          occurred_at?: string
          policy_version?: string
          source?: string
          user_id: string
        }
        Update: {
          channel?: string
          consent_action?: string
          id?: string
          occurred_at?: string
          policy_version?: string
          source?: string
          user_id?: string
        }
        Relationships: []
      }
      groot_notifications: {
        Row: {
          body: string
          category: string
          created_at: string
          expires_at: string | null
          gym_id: string | null
          id: string
          idempotency_key: string
          opened_at: string | null
          sent_at: string | null
          source_ref: string | null
          status: string
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          category: string
          created_at?: string
          expires_at?: string | null
          gym_id?: string | null
          id?: string
          idempotency_key: string
          opened_at?: string | null
          sent_at?: string | null
          source_ref?: string | null
          status?: string
          title: string
          user_id: string
        }
        Update: {
          body?: string
          category?: string
          created_at?: string
          expires_at?: string | null
          gym_id?: string | null
          id?: string
          idempotency_key?: string
          opened_at?: string | null
          sent_at?: string | null
          source_ref?: string | null
          status?: string
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "groot_notifications_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
        ]
      }
      groot_user_settings: {
        Row: {
          created_at: string
          daily_cap: number
          master_opt_in: boolean
          pause_until: string | null
          quiet_hours_end: string
          quiet_hours_start: string
          timezone: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          daily_cap?: number
          master_opt_in?: boolean
          pause_until?: string | null
          quiet_hours_end?: string
          quiet_hours_start?: string
          timezone?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          daily_cap?: number
          master_opt_in?: boolean
          pause_until?: string | null
          quiet_hours_end?: string
          quiet_hours_start?: string
          timezone?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      gym_checkins: {
        Row: {
          booking_id: string | null
          checked_in_at: string
          checked_in_by: string
          checked_in_on: string
          gym_id: string
          id: string
          member_id: string
        }
        ComputedFields: never
        Insert: {
          booking_id?: string | null
          checked_in_at?: string
          checked_in_by: string
          checked_in_on: string
          gym_id: string
          id?: string
          member_id: string
        }
        Update: {
          booking_id?: string | null
          checked_in_at?: string
          checked_in_by?: string
          checked_in_on?: string
          gym_id?: string
          id?: string
          member_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gym_checkins_booking_id_fkey"
            columns: ["booking_id"]
            isOneToOne: false
            referencedRelation: "slot_bookings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gym_checkins_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "gym_checkins_gym_id_member_id_fkey"
            columns: ["gym_id", "member_id"]
            isOneToOne: false
            referencedRelation: "gym_memberships"
            referencedColumns: ["gym_id", "user_id"]
          },
          {
            foreignKeyName: "gym_checkins_gym_id_member_id_fkey"
            columns: ["gym_id", "member_id"]
            isOneToOne: false
            referencedRelation: "member_progress_with_rank"
            referencedColumns: ["gym_id", "member_id"]
          },
        ]
      }
      gym_member_records: {
        Row: {
          claim_status: string
          claim_user_id: string | null
          created_at: string
          email: string | null
          full_name: string
          gym_id: string
          id: string
          legacy_member_id: string | null
          phone: string | null
          source: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          claim_status?: string
          claim_user_id?: string | null
          created_at?: string
          email?: string | null
          full_name: string
          gym_id: string
          id?: string
          legacy_member_id?: string | null
          phone?: string | null
          source?: string
          updated_at?: string
        }
        Update: {
          claim_status?: string
          claim_user_id?: string | null
          created_at?: string
          email?: string | null
          full_name?: string
          gym_id?: string
          id?: string
          legacy_member_id?: string | null
          phone?: string | null
          source?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "gym_member_records_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
        ]
      }
      gym_memberships: {
        Row: {
          gym_id: string
          id: string
          joined_at: string
          role: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          gym_id: string
          id?: string
          joined_at?: string
          role: string
          status?: string
          user_id: string
        }
        Update: {
          gym_id?: string
          id?: string
          joined_at?: string
          role?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "gym_memberships_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
        ]
      }
      gym_slots: {
        Row: {
          capacity: number
          created_at: string
          ends_at: string
          gym_id: string
          id: string
          starts_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          capacity: number
          created_at?: string
          ends_at: string
          gym_id: string
          id?: string
          starts_at: string
          status?: string
        }
        Update: {
          capacity?: number
          created_at?: string
          ends_at?: string
          gym_id?: string
          id?: string
          starts_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "gym_slots_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
        ]
      }
      gyms: {
        Row: {
          city: string | null
          created_at: string
          id: string
          name: string
          slug: string
          timezone: string
        }
        ComputedFields: never
        Insert: {
          city?: string | null
          created_at?: string
          id?: string
          name: string
          slug: string
          timezone?: string
        }
        Update: {
          city?: string | null
          created_at?: string
          id?: string
          name?: string
          slug?: string
          timezone?: string
        }
        Relationships: []
      }
      member_challenges: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          category: string
          completed_at: string | null
          created_at: string
          created_by: string
          ends_on: string
          gym_id: string
          id: string
          member_id: string
          paused_reason: string | null
          plan_id: string
          starts_on: string
          status: string
          target_verified_exercises: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          category?: string
          completed_at?: string | null
          created_at?: string
          created_by: string
          ends_on: string
          gym_id: string
          id?: string
          member_id: string
          paused_reason?: string | null
          plan_id: string
          starts_on: string
          status?: string
          target_verified_exercises: number
          title: string
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          category?: string
          completed_at?: string | null
          created_at?: string
          created_by?: string
          ends_on?: string
          gym_id?: string
          id?: string
          member_id?: string
          paused_reason?: string | null
          plan_id?: string
          starts_on?: string
          status?: string
          target_verified_exercises?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_challenges_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_challenges_gym_id_member_id_fkey"
            columns: ["gym_id", "member_id"]
            isOneToOne: false
            referencedRelation: "gym_memberships"
            referencedColumns: ["gym_id", "user_id"]
          },
          {
            foreignKeyName: "member_challenges_gym_id_member_id_fkey"
            columns: ["gym_id", "member_id"]
            isOneToOne: false
            referencedRelation: "member_progress_with_rank"
            referencedColumns: ["gym_id", "member_id"]
          },
          {
            foreignKeyName: "member_challenges_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "workout_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      member_character_preferences: {
        Row: {
          character_style: string
          member_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          character_style?: string
          member_id: string
          updated_at?: string
        }
        Update: {
          character_style?: string
          member_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      member_character_state: {
        Row: {
          member_id: string
          rank_level: number
          total_verified_exercises: number
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          member_id: string
          rank_level?: number
          total_verified_exercises?: number
          updated_at?: string
          version?: number
        }
        Update: {
          member_id?: string
          rank_level?: number
          total_verified_exercises?: number
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      member_entitlements: {
        Row: {
          amount_paid_minor: number | null
          created_at: string
          created_by: string | null
          expiry_date: string
          gym_id: string
          gym_member_id: string
          id: string
          payment_status: string
          plan_name_snapshot: string
          plan_version_id: string | null
          source: string
          source_reference: string | null
          start_date: string
          status: string
        }
        ComputedFields: never
        Insert: {
          amount_paid_minor?: number | null
          created_at?: string
          created_by?: string | null
          expiry_date: string
          gym_id: string
          gym_member_id: string
          id?: string
          payment_status?: string
          plan_name_snapshot: string
          plan_version_id?: string | null
          source: string
          source_reference?: string | null
          start_date: string
          status: string
        }
        Update: {
          amount_paid_minor?: number | null
          created_at?: string
          created_by?: string | null
          expiry_date?: string
          gym_id?: string
          gym_member_id?: string
          id?: string
          payment_status?: string
          plan_name_snapshot?: string
          plan_version_id?: string | null
          source?: string
          source_reference?: string | null
          start_date?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_entitlements_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_entitlements_gym_member_id_fkey"
            columns: ["gym_member_id"]
            isOneToOne: false
            referencedRelation: "gym_member_records"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_entitlements_plan_version_id_fkey"
            columns: ["plan_version_id"]
            isOneToOne: false
            referencedRelation: "membership_plan_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      member_fitness_profiles: {
        Row: {
          days_per_week: number
          equipment: string[]
          experience: string
          focus_parts: string[]
          goal: string
          gym_id: string
          limitations: string | null
          member_id: string
          preferred_weekdays: number[]
          schedule_effective_from: string
          session_minutes: number
          updated_at: string
          workout_weekdays: number[]
        }
        ComputedFields: never
        Insert: {
          days_per_week: number
          equipment?: string[]
          experience?: string
          focus_parts?: string[]
          goal?: string
          gym_id: string
          limitations?: string | null
          member_id: string
          preferred_weekdays?: number[]
          schedule_effective_from: string
          session_minutes?: number
          updated_at?: string
          workout_weekdays: number[]
        }
        Update: {
          days_per_week?: number
          equipment?: string[]
          experience?: string
          focus_parts?: string[]
          goal?: string
          gym_id?: string
          limitations?: string | null
          member_id?: string
          preferred_weekdays?: number[]
          schedule_effective_from?: string
          session_minutes?: number
          updated_at?: string
          workout_weekdays?: number[]
        }
        Relationships: [
          {
            foreignKeyName: "member_fitness_profiles_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_fitness_profiles_gym_id_member_id_fkey"
            columns: ["gym_id", "member_id"]
            isOneToOne: true
            referencedRelation: "gym_memberships"
            referencedColumns: ["gym_id", "user_id"]
          },
          {
            foreignKeyName: "member_fitness_profiles_gym_id_member_id_fkey"
            columns: ["gym_id", "member_id"]
            isOneToOne: true
            referencedRelation: "member_progress_with_rank"
            referencedColumns: ["gym_id", "member_id"]
          },
        ]
      }
      member_step_counts: {
        Row: { gym_id: string; member_id: string; local_date: string; steps: number; source: string; updated_at: string }
        Insert: { gym_id: string; member_id: string; local_date: string; steps: number; source?: string; updated_at?: string }
        Update: { gym_id?: string; member_id?: string; local_date?: string; steps?: number; source?: string; updated_at?: string }
        Relationships: []
      }
      member_hydration_entries: {
        Row: {
          amount_ml: number
          client_created_at: string
          gym_id: string
          id: string
          idempotency_key: string
          local_date: string
          member_id: string
          received_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          amount_ml: number
          client_created_at: string
          gym_id: string
          id?: string
          idempotency_key: string
          local_date: string
          member_id: string
          received_at?: string
          status?: string
        }
        Update: {
          amount_ml?: number
          client_created_at?: string
          gym_id?: string
          id?: string
          idempotency_key?: string
          local_date?: string
          member_id?: string
          received_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_hydration_entries_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_hydration_entries_gym_id_member_id_fkey"
            columns: ["gym_id", "member_id"]
            isOneToOne: false
            referencedRelation: "gym_memberships"
            referencedColumns: ["gym_id", "user_id"]
          },
          {
            foreignKeyName: "member_hydration_entries_gym_id_member_id_fkey"
            columns: ["gym_id", "member_id"]
            isOneToOne: false
            referencedRelation: "member_progress_with_rank"
            referencedColumns: ["gym_id", "member_id"]
          },
        ]
      }
      member_hydration_target_history: {
        Row: {
          assigned_at: string
          assigned_by: string
          effective_from: string
          gym_id: string
          id: string
          member_id: string
          target_ml: number
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string
          assigned_by: string
          effective_from: string
          gym_id: string
          id?: string
          member_id: string
          target_ml: number
        }
        Update: {
          assigned_at?: string
          assigned_by?: string
          effective_from?: string
          gym_id?: string
          id?: string
          member_id?: string
          target_ml?: number
        }
        Relationships: [
          {
            foreignKeyName: "member_hydration_target_history_gym_id_member_id_fkey"
            columns: ["gym_id", "member_id"]
            isOneToOne: false
            referencedRelation: "member_hydration_targets"
            referencedColumns: ["gym_id", "member_id"]
          },
        ]
      }
      member_hydration_targets: {
        Row: {
          assigned_at: string
          assigned_by: string
          gym_id: string
          member_id: string
          target_ml: number
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string
          assigned_by: string
          gym_id: string
          member_id: string
          target_ml: number
        }
        Update: {
          assigned_at?: string
          assigned_by?: string
          gym_id?: string
          member_id?: string
          target_ml?: number
        }
        Relationships: [
          {
            foreignKeyName: "member_hydration_targets_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_hydration_targets_gym_id_member_id_fkey"
            columns: ["gym_id", "member_id"]
            isOneToOne: true
            referencedRelation: "gym_memberships"
            referencedColumns: ["gym_id", "user_id"]
          },
          {
            foreignKeyName: "member_hydration_targets_gym_id_member_id_fkey"
            columns: ["gym_id", "member_id"]
            isOneToOne: true
            referencedRelation: "member_progress_with_rank"
            referencedColumns: ["gym_id", "member_id"]
          },
        ]
      }
      member_meal_assignments: {
        Row: {
          assigned_at: string
          assigned_by: string
          gym_id: string
          id: string
          meal_reference: string
          meal_type: string
          member_id: string
          plan_version: number
          scheduled_date: string
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string
          assigned_by: string
          gym_id: string
          id?: string
          meal_reference: string
          meal_type: string
          member_id: string
          plan_version?: number
          scheduled_date: string
        }
        Update: {
          assigned_at?: string
          assigned_by?: string
          gym_id?: string
          id?: string
          meal_reference?: string
          meal_type?: string
          member_id?: string
          plan_version?: number
          scheduled_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_meal_assignments_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_meal_assignments_gym_id_member_id_fkey"
            columns: ["gym_id", "member_id"]
            isOneToOne: false
            referencedRelation: "gym_memberships"
            referencedColumns: ["gym_id", "user_id"]
          },
          {
            foreignKeyName: "member_meal_assignments_gym_id_member_id_fkey"
            columns: ["gym_id", "member_id"]
            isOneToOne: false
            referencedRelation: "member_progress_with_rank"
            referencedColumns: ["gym_id", "member_id"]
          },
        ]
      }
      member_meal_captures: {
        Row: {
          assignment_id: string
          captured_at: string
          gym_id: string
          id: string
          member_id: string
          received_at: string
          rejection_reason: string | null
          review_status: string
          reviewed_at: string | null
          reviewer_id: string | null
          storage_key: string
          submission_id: string
        }
        ComputedFields: never
        Insert: {
          assignment_id: string
          captured_at: string
          gym_id: string
          id?: string
          member_id: string
          received_at?: string
          rejection_reason?: string | null
          review_status?: string
          reviewed_at?: string | null
          reviewer_id?: string | null
          storage_key: string
          submission_id: string
        }
        Update: {
          assignment_id?: string
          captured_at?: string
          gym_id?: string
          id?: string
          member_id?: string
          received_at?: string
          rejection_reason?: string | null
          review_status?: string
          reviewed_at?: string | null
          reviewer_id?: string | null
          storage_key?: string
          submission_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_meal_captures_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "member_meal_assignments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_meal_captures_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_meal_captures_gym_id_member_id_fkey"
            columns: ["gym_id", "member_id"]
            isOneToOne: false
            referencedRelation: "gym_memberships"
            referencedColumns: ["gym_id", "user_id"]
          },
          {
            foreignKeyName: "member_meal_captures_gym_id_member_id_fkey"
            columns: ["gym_id", "member_id"]
            isOneToOne: false
            referencedRelation: "member_progress_with_rank"
            referencedColumns: ["gym_id", "member_id"]
          },
        ]
      }
      member_progress: {
        Row: {
          gym_id: string
          member_id: string
          score: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          gym_id: string
          member_id: string
          score?: number
          updated_at?: string
        }
        Update: {
          gym_id?: string
          member_id?: string
          score?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_progress_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_progress_gym_id_member_id_fkey"
            columns: ["gym_id", "member_id"]
            isOneToOne: true
            referencedRelation: "gym_memberships"
            referencedColumns: ["gym_id", "user_id"]
          },
          {
            foreignKeyName: "member_progress_gym_id_member_id_fkey"
            columns: ["gym_id", "member_id"]
            isOneToOne: true
            referencedRelation: "member_progress_with_rank"
            referencedColumns: ["gym_id", "member_id"]
          },
        ]
      }
      member_schedule_history: {
        Row: {
          actor_id: string
          effective_from: string
          gym_id: string
          id: string
          member_id: string
          recorded_at: string
          workout_weekdays: number[]
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          effective_from: string
          gym_id: string
          id?: string
          member_id: string
          recorded_at?: string
          workout_weekdays: number[]
        }
        Update: {
          actor_id?: string
          effective_from?: string
          gym_id?: string
          id?: string
          member_id?: string
          recorded_at?: string
          workout_weekdays?: number[]
        }
        Relationships: [
          {
            foreignKeyName: "member_schedule_history_gym_id_member_id_fkey"
            columns: ["gym_id", "member_id"]
            isOneToOne: false
            referencedRelation: "member_fitness_profiles"
            referencedColumns: ["gym_id", "member_id"]
          },
          {
            foreignKeyName: "member_schedule_history_gym_id_member_id_fkey"
            columns: ["gym_id", "member_id"]
            isOneToOne: false
            referencedRelation: "member_pq_summary"
            referencedColumns: ["gym_id", "member_id"]
          },
          {
            foreignKeyName: "member_schedule_history_gym_id_member_id_fkey"
            columns: ["gym_id", "member_id"]
            isOneToOne: false
            referencedRelation: "pq_daily_breakdown"
            referencedColumns: ["gym_id", "member_id"]
          },
        ]
      }
      member_workout_assignments: {
        Row: {
          assigned_at: string
          assigned_by: string
          completed_at: string | null
          gym_id: string
          id: string
          member_id: string
          plan_id: string
          plan_version_id: string | null
          scheduled_date: string
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string
          assigned_by: string
          completed_at?: string | null
          gym_id: string
          id?: string
          member_id: string
          plan_id: string
          plan_version_id?: string | null
          scheduled_date: string
        }
        Update: {
          assigned_at?: string
          assigned_by?: string
          completed_at?: string | null
          gym_id?: string
          id?: string
          member_id?: string
          plan_id?: string
          plan_version_id?: string | null
          scheduled_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "member_workout_assignments_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_workout_assignments_gym_id_member_id_fkey"
            columns: ["gym_id", "member_id"]
            isOneToOne: false
            referencedRelation: "gym_memberships"
            referencedColumns: ["gym_id", "user_id"]
          },
          {
            foreignKeyName: "member_workout_assignments_gym_id_member_id_fkey"
            columns: ["gym_id", "member_id"]
            isOneToOne: false
            referencedRelation: "member_progress_with_rank"
            referencedColumns: ["gym_id", "member_id"]
          },
          {
            foreignKeyName: "member_workout_assignments_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "workout_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_workout_assignments_plan_version_id_fkey"
            columns: ["plan_version_id"]
            isOneToOne: false
            referencedRelation: "workout_plan_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      membership_import_batches: {
        Row: {
          confirmed_at: string | null
          confirmed_by: string | null
          created_at: string
          file_checksum: string
          file_name: string
          gym_id: string
          id: string
          status: string
          uploaded_by: string
        }
        ComputedFields: never
        Insert: {
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          file_checksum: string
          file_name: string
          gym_id: string
          id?: string
          status?: string
          uploaded_by: string
        }
        Update: {
          confirmed_at?: string | null
          confirmed_by?: string | null
          created_at?: string
          file_checksum?: string
          file_name?: string
          gym_id?: string
          id?: string
          status?: string
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "membership_import_batches_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
        ]
      }
      membership_import_rows: {
        Row: {
          amount_paid_minor: number | null
          batch_id: string
          created_at: string
          email: string | null
          error_message: string | null
          expiry_date: string
          full_name: string
          gym_id: string
          id: string
          legacy_member_id: string | null
          membership_status: string
          payment_status: string
          phone: string | null
          plan_name: string
          resolution: string
          row_number: number
          start_date: string
          target_gym_member_id: string | null
          validation_status: string
        }
        ComputedFields: never
        Insert: {
          amount_paid_minor?: number | null
          batch_id: string
          created_at?: string
          email?: string | null
          error_message?: string | null
          expiry_date: string
          full_name: string
          gym_id: string
          id?: string
          legacy_member_id?: string | null
          membership_status?: string
          payment_status?: string
          phone?: string | null
          plan_name: string
          resolution?: string
          row_number: number
          start_date: string
          target_gym_member_id?: string | null
          validation_status?: string
        }
        Update: {
          amount_paid_minor?: number | null
          batch_id?: string
          created_at?: string
          email?: string | null
          error_message?: string | null
          expiry_date?: string
          full_name?: string
          gym_id?: string
          id?: string
          legacy_member_id?: string | null
          membership_status?: string
          payment_status?: string
          phone?: string | null
          plan_name?: string
          resolution?: string
          row_number?: number
          start_date?: string
          target_gym_member_id?: string | null
          validation_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "membership_import_rows_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "membership_import_batches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "membership_import_rows_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "membership_import_rows_target_gym_member_id_fkey"
            columns: ["target_gym_member_id"]
            isOneToOne: false
            referencedRelation: "gym_member_records"
            referencedColumns: ["id"]
          },
        ]
      }
      membership_payments: {
        Row: {
          amount_minor: number
          created_at: string
          currency: string
          external_reference: string
          gym_id: string
          id: string
          member_id: string
          paid_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          amount_minor: number
          created_at?: string
          currency?: string
          external_reference: string
          gym_id: string
          id?: string
          member_id: string
          paid_at?: string | null
          status: string
        }
        Update: {
          amount_minor?: number
          created_at?: string
          currency?: string
          external_reference?: string
          gym_id?: string
          id?: string
          member_id?: string
          paid_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "membership_payments_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "membership_payments_gym_id_member_id_fkey"
            columns: ["gym_id", "member_id"]
            isOneToOne: false
            referencedRelation: "gym_memberships"
            referencedColumns: ["gym_id", "user_id"]
          },
          {
            foreignKeyName: "membership_payments_gym_id_member_id_fkey"
            columns: ["gym_id", "member_id"]
            isOneToOne: false
            referencedRelation: "member_progress_with_rank"
            referencedColumns: ["gym_id", "member_id"]
          },
        ]
      }
      membership_plan_versions: {
        Row: {
          benefits: string[]
          branch_scope: string
          created_at: string
          created_by: string
          currency: string
          duration_unit: string
          duration_value: number
          gym_id: string
          id: string
          plan_id: string
          price_minor: number
          renewal_allowed: boolean
          sale_end: string | null
          sale_start: string | null
          terms_summary: string | null
          terms_version: string
          version_no: number
        }
        ComputedFields: never
        Insert: {
          benefits?: string[]
          branch_scope?: string
          created_at?: string
          created_by: string
          currency?: string
          duration_unit: string
          duration_value: number
          gym_id: string
          id?: string
          plan_id: string
          price_minor: number
          renewal_allowed?: boolean
          sale_end?: string | null
          sale_start?: string | null
          terms_summary?: string | null
          terms_version?: string
          version_no: number
        }
        Update: {
          benefits?: string[]
          branch_scope?: string
          created_at?: string
          created_by?: string
          currency?: string
          duration_unit?: string
          duration_value?: number
          gym_id?: string
          id?: string
          plan_id?: string
          price_minor?: number
          renewal_allowed?: boolean
          sale_end?: string | null
          sale_start?: string | null
          terms_summary?: string | null
          terms_version?: string
          version_no?: number
        }
        Relationships: [
          {
            foreignKeyName: "membership_plan_versions_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "membership_plan_versions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "membership_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      membership_plans: {
        Row: {
          created_at: string
          created_by: string
          current_version_id: string | null
          description: string | null
          gym_id: string
          id: string
          name: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          current_version_id?: string | null
          description?: string | null
          gym_id: string
          id?: string
          name: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          current_version_id?: string | null
          description?: string | null
          gym_id?: string
          id?: string
          name?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "membership_plans_current_version_fk"
            columns: ["current_version_id"]
            isOneToOne: false
            referencedRelation: "membership_plan_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "membership_plans_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
        ]
      }
      nutrition_logs: {
        Row: {
          calories: number | null
          created_at: string
          gym_id: string
          id: string
          logged_on: string
          meal_type: string
          member_id: string
          protein_g: number | null
          title: string
        }
        ComputedFields: never
        Insert: {
          calories?: number | null
          created_at?: string
          gym_id: string
          id?: string
          logged_on?: string
          meal_type: string
          member_id: string
          protein_g?: number | null
          title: string
        }
        Update: {
          calories?: number | null
          created_at?: string
          gym_id?: string
          id?: string
          logged_on?: string
          meal_type?: string
          member_id?: string
          protein_g?: number | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "nutrition_logs_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "nutrition_logs_gym_id_member_id_fkey"
            columns: ["gym_id", "member_id"]
            isOneToOne: false
            referencedRelation: "gym_memberships"
            referencedColumns: ["gym_id", "user_id"]
          },
          {
            foreignKeyName: "nutrition_logs_gym_id_member_id_fkey"
            columns: ["gym_id", "member_id"]
            isOneToOne: false
            referencedRelation: "member_progress_with_rank"
            referencedColumns: ["gym_id", "member_id"]
          },
        ]
      }
      pq_daily_score_snapshots: {
        Row: {
          breakdown: NonNullable<Json>
          calculated_at: string
          formula_version: string
          gym_id: string
          id: string
          local_date: string
          max_points: number
          member_id: string
          normalized_daily_pq: number | null
          raw_points: number
          revision: number
          status: string
        }
        ComputedFields: never
        Insert: {
          breakdown: NonNullable<Json>
          calculated_at?: string
          formula_version: string
          gym_id: string
          id?: string
          local_date: string
          max_points: number
          member_id: string
          normalized_daily_pq?: number | null
          raw_points: number
          revision: number
          status: string
        }
        Update: {
          breakdown?: NonNullable<Json>
          calculated_at?: string
          formula_version?: string
          gym_id?: string
          id?: string
          local_date?: string
          max_points?: number
          member_id?: string
          normalized_daily_pq?: number | null
          raw_points?: number
          revision?: number
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "pq_daily_score_snapshots_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string
          id: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      score_events: {
        Row: {
          gym_id: string
          id: string
          idempotency_key: string
          member_id: string
          metadata: NonNullable<Json>
          occurred_at: string
          points: number
          source: string
        }
        ComputedFields: never
        Insert: {
          gym_id: string
          id?: string
          idempotency_key: string
          member_id: string
          metadata?: NonNullable<Json>
          occurred_at?: string
          points: number
          source: string
        }
        Update: {
          gym_id?: string
          id?: string
          idempotency_key?: string
          member_id?: string
          metadata?: NonNullable<Json>
          occurred_at?: string
          points?: number
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "score_events_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "score_events_gym_id_member_id_fkey"
            columns: ["gym_id", "member_id"]
            isOneToOne: false
            referencedRelation: "gym_memberships"
            referencedColumns: ["gym_id", "user_id"]
          },
          {
            foreignKeyName: "score_events_gym_id_member_id_fkey"
            columns: ["gym_id", "member_id"]
            isOneToOne: false
            referencedRelation: "member_progress_with_rank"
            referencedColumns: ["gym_id", "member_id"]
          },
        ]
      }
      slot_bookings: {
        Row: {
          cancelled_at: string | null
          created_at: string
          gym_id: string
          id: string
          slot_id: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cancelled_at?: string | null
          created_at?: string
          gym_id: string
          id?: string
          slot_id: string
          status?: string
          user_id: string
        }
        Update: {
          cancelled_at?: string | null
          created_at?: string
          gym_id?: string
          id?: string
          slot_id?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "slot_bookings_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "slot_bookings_gym_id_user_id_fkey"
            columns: ["gym_id", "user_id"]
            isOneToOne: false
            referencedRelation: "gym_memberships"
            referencedColumns: ["gym_id", "user_id"]
          },
          {
            foreignKeyName: "slot_bookings_gym_id_user_id_fkey"
            columns: ["gym_id", "user_id"]
            isOneToOne: false
            referencedRelation: "member_progress_with_rank"
            referencedColumns: ["gym_id", "member_id"]
          },
          {
            foreignKeyName: "slot_bookings_slot_id_fkey"
            columns: ["slot_id"]
            isOneToOne: false
            referencedRelation: "gym_slots"
            referencedColumns: ["id"]
          },
        ]
      }
      trainer_assignments: {
        Row: {
          assigned_at: string
          gym_id: string
          member_id: string
          trainer_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_at?: string
          gym_id: string
          member_id: string
          trainer_id: string
        }
        Update: {
          assigned_at?: string
          gym_id?: string
          member_id?: string
          trainer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trainer_assignments_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trainer_assignments_gym_id_member_id_fkey"
            columns: ["gym_id", "member_id"]
            isOneToOne: false
            referencedRelation: "gym_memberships"
            referencedColumns: ["gym_id", "user_id"]
          },
          {
            foreignKeyName: "trainer_assignments_gym_id_member_id_fkey"
            columns: ["gym_id", "member_id"]
            isOneToOne: false
            referencedRelation: "member_progress_with_rank"
            referencedColumns: ["gym_id", "member_id"]
          },
          {
            foreignKeyName: "trainer_assignments_gym_id_trainer_id_fkey"
            columns: ["gym_id", "trainer_id"]
            isOneToOne: false
            referencedRelation: "gym_memberships"
            referencedColumns: ["gym_id", "user_id"]
          },
          {
            foreignKeyName: "trainer_assignments_gym_id_trainer_id_fkey"
            columns: ["gym_id", "trainer_id"]
            isOneToOne: false
            referencedRelation: "member_progress_with_rank"
            referencedColumns: ["gym_id", "member_id"]
          },
        ]
      }
      trainer_notes: {
        Row: {
          created_at: string
          gym_id: string
          id: string
          member_id: string
          note: string
          trainer_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          gym_id: string
          id?: string
          member_id: string
          note: string
          trainer_id: string
        }
        Update: {
          created_at?: string
          gym_id?: string
          id?: string
          member_id?: string
          note?: string
          trainer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trainer_notes_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trainer_notes_gym_id_member_id_fkey"
            columns: ["gym_id", "member_id"]
            isOneToOne: false
            referencedRelation: "gym_memberships"
            referencedColumns: ["gym_id", "user_id"]
          },
          {
            foreignKeyName: "trainer_notes_gym_id_member_id_fkey"
            columns: ["gym_id", "member_id"]
            isOneToOne: false
            referencedRelation: "member_progress_with_rank"
            referencedColumns: ["gym_id", "member_id"]
          },
          {
            foreignKeyName: "trainer_notes_gym_id_trainer_id_fkey"
            columns: ["gym_id", "trainer_id"]
            isOneToOne: false
            referencedRelation: "gym_memberships"
            referencedColumns: ["gym_id", "user_id"]
          },
          {
            foreignKeyName: "trainer_notes_gym_id_trainer_id_fkey"
            columns: ["gym_id", "trainer_id"]
            isOneToOne: false
            referencedRelation: "member_progress_with_rank"
            referencedColumns: ["gym_id", "member_id"]
          },
        ]
      }
      trainer_progress_reviews: {
        Row: {
          created_at: string
          gym_id: string
          id: string
          member_id: string
          next_review_at: string | null
          observations: string
          period_end: string
          period_start: string
          recommendations: string | null
          trainer_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          gym_id: string
          id?: string
          member_id: string
          next_review_at?: string | null
          observations: string
          period_end: string
          period_start: string
          recommendations?: string | null
          trainer_id: string
        }
        Update: {
          created_at?: string
          gym_id?: string
          id?: string
          member_id?: string
          next_review_at?: string | null
          observations?: string
          period_end?: string
          period_start?: string
          recommendations?: string | null
          trainer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "trainer_progress_reviews_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trainer_progress_reviews_gym_id_member_id_fkey"
            columns: ["gym_id", "member_id"]
            isOneToOne: false
            referencedRelation: "gym_memberships"
            referencedColumns: ["gym_id", "user_id"]
          },
          {
            foreignKeyName: "trainer_progress_reviews_gym_id_member_id_fkey"
            columns: ["gym_id", "member_id"]
            isOneToOne: false
            referencedRelation: "member_progress_with_rank"
            referencedColumns: ["gym_id", "member_id"]
          },
        ]
      }
      workout_plan_exercises: {
        Row: {
          created_at: string
          exercise_id: string
          gym_id: string
          id: string
          instructions: string | null
          load_target: string | null
          pq_eligible: boolean
          reps_target: string
          rest_seconds: number
          sequence: number
          sets_target: number
          version_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          exercise_id: string
          gym_id: string
          id?: string
          instructions?: string | null
          load_target?: string | null
          pq_eligible?: boolean
          reps_target?: string
          rest_seconds?: number
          sequence: number
          sets_target: number
          version_id: string
        }
        Update: {
          created_at?: string
          exercise_id?: string
          gym_id?: string
          id?: string
          instructions?: string | null
          load_target?: string | null
          pq_eligible?: boolean
          reps_target?: string
          rest_seconds?: number
          sequence?: number
          sets_target?: number
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "workout_plan_exercises_exercise_id_fkey"
            columns: ["exercise_id"]
            isOneToOne: false
            referencedRelation: "exercise_library"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workout_plan_exercises_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workout_plan_exercises_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "workout_plan_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      workout_plan_versions: {
        Row: {
          approved_by: string | null
          change_summary: string | null
          created_at: string
          created_by: string
          gym_id: string
          id: string
          plan_id: string
          published_at: string | null
          status: string
          version_no: number
        }
        ComputedFields: never
        Insert: {
          approved_by?: string | null
          change_summary?: string | null
          created_at?: string
          created_by: string
          gym_id: string
          id?: string
          plan_id: string
          published_at?: string | null
          status?: string
          version_no: number
        }
        Update: {
          approved_by?: string | null
          change_summary?: string | null
          created_at?: string
          created_by?: string
          gym_id?: string
          id?: string
          plan_id?: string
          published_at?: string | null
          status?: string
          version_no?: number
        }
        Relationships: [
          {
            foreignKeyName: "workout_plan_versions_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workout_plan_versions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "workout_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      workout_plans: {
        Row: {
          created_at: string
          created_by: string
          description: string | null
          difficulty: string | null
          duration_minutes: number | null
          gym_id: string
          id: string
          is_published: boolean
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          description?: string | null
          difficulty?: string | null
          duration_minutes?: number | null
          gym_id: string
          id?: string
          is_published?: boolean
          title: string
        }
        Update: {
          created_at?: string
          created_by?: string
          description?: string | null
          difficulty?: string | null
          duration_minutes?: number | null
          gym_id?: string
          id?: string
          is_published?: boolean
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "workout_plans_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
        ]
      }
      workout_sessions: {
        Row: {
          completed_at: string | null
          gym_id: string
          id: string
          member_id: string
          notes: string | null
          plan_id: string | null
          plan_version_id: string | null
          scheduled_date: string | null
          started_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          gym_id: string
          id?: string
          member_id: string
          notes?: string | null
          plan_id?: string | null
          plan_version_id?: string | null
          scheduled_date?: string | null
          started_at?: string
          status?: string
        }
        Update: {
          completed_at?: string | null
          gym_id?: string
          id?: string
          member_id?: string
          notes?: string | null
          plan_id?: string | null
          plan_version_id?: string | null
          scheduled_date?: string | null
          started_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "workout_sessions_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workout_sessions_gym_id_member_id_fkey"
            columns: ["gym_id", "member_id"]
            isOneToOne: false
            referencedRelation: "gym_memberships"
            referencedColumns: ["gym_id", "user_id"]
          },
          {
            foreignKeyName: "workout_sessions_gym_id_member_id_fkey"
            columns: ["gym_id", "member_id"]
            isOneToOne: false
            referencedRelation: "member_progress_with_rank"
            referencedColumns: ["gym_id", "member_id"]
          },
          {
            foreignKeyName: "workout_sessions_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "workout_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "workout_sessions_plan_version_id_fkey"
            columns: ["plan_version_id"]
            isOneToOne: false
            referencedRelation: "workout_plan_versions"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      character_showcase: {
        Row: {
          character_name: string | null
          character_style: string | null
          member_id: string | null
          next_threshold: number | null
          progress_percent: number | null
          rank_level: number | null
          remaining_exercises: number | null
          total_verified_exercises: number | null
          visual_stage: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      exercise_load_records: {
        Row: {
          best_load: number | null
          created_at: string | null
          entry_source: string | null
          exercise_id: string | null
          exercise_instance_id: string | null
          exercise_name_snapshot: string | null
          gym_id: string | null
          load_context: string | null
          load_unit: string | null
          member_id: string | null
          plan_version_id: string | null
          record_id: string | null
          reps_at_best_load: number | null
          session_id: string | null
          variation: string | null
          verification_status: string | null
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "exercise_instances_exercise_id_fkey"
            columns: ["exercise_id"]
            isOneToOne: false
            referencedRelation: "exercise_library"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exercise_instances_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exercise_instances_plan_version_id_fkey"
            columns: ["plan_version_id"]
            isOneToOne: false
            referencedRelation: "workout_plan_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exercise_instances_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "workout_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      exercise_performance_history: {
        Row: {
          actual_load: number | null
          actual_reps: number | null
          corrected_from_id: string | null
          created_at: string | null
          distance_meters: number | null
          duration_seconds: number | null
          entry_source: string | null
          exercise_id: string | null
          exercise_instance_id: string | null
          exercise_name_snapshot: string | null
          gym_id: string | null
          load_context: string | null
          load_unit: string | null
          member_id: string | null
          plan_version_id: string | null
          record_id: string | null
          recorded_by: string | null
          scheduled_date: string | null
          session_id: string | null
          set_number: number | null
          variation: string | null
          verification_status: string | null
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "exercise_instances_exercise_id_fkey"
            columns: ["exercise_id"]
            isOneToOne: false
            referencedRelation: "exercise_library"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exercise_instances_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exercise_instances_plan_version_id_fkey"
            columns: ["plan_version_id"]
            isOneToOne: false
            referencedRelation: "workout_plan_versions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exercise_instances_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "workout_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exercise_set_records_corrected_from_id_fkey"
            columns: ["corrected_from_id"]
            isOneToOne: false
            referencedRelation: "exercise_load_records"
            referencedColumns: ["record_id"]
          },
          {
            foreignKeyName: "exercise_set_records_corrected_from_id_fkey"
            columns: ["corrected_from_id"]
            isOneToOne: false
            referencedRelation: "exercise_performance_history"
            referencedColumns: ["record_id"]
          },
          {
            foreignKeyName: "exercise_set_records_corrected_from_id_fkey"
            columns: ["corrected_from_id"]
            isOneToOne: false
            referencedRelation: "exercise_set_records"
            referencedColumns: ["id"]
          },
        ]
      }
      member_challenge_progress: {
        Row: {
          approved_at: string | null
          category: string | null
          completed_at: string | null
          created_at: string | null
          effective_status: string | null
          ends_on: string | null
          gym_id: string | null
          id: string | null
          member_id: string | null
          percent_complete: number | null
          plan_id: string | null
          starts_on: string | null
          status: string | null
          target_verified_exercises: number | null
          title: string | null
          verified_exercises: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "member_challenges_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_challenges_gym_id_member_id_fkey"
            columns: ["gym_id", "member_id"]
            isOneToOne: false
            referencedRelation: "gym_memberships"
            referencedColumns: ["gym_id", "user_id"]
          },
          {
            foreignKeyName: "member_challenges_gym_id_member_id_fkey"
            columns: ["gym_id", "member_id"]
            isOneToOne: false
            referencedRelation: "member_progress_with_rank"
            referencedColumns: ["gym_id", "member_id"]
          },
          {
            foreignKeyName: "member_challenges_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "workout_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      member_character_progress: {
        Row: {
          character_name: string | null
          gym_id: string | null
          member_id: string | null
          next_threshold: number | null
          progress_percent: number | null
          rank_level: number | null
          rank_start: number | null
          remaining_exercises: number | null
          total_verified_exercises: number | null
          updated_at: string | null
          visual_end: number | null
          visual_stage: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "gym_memberships_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
        ]
      }
      member_pq_summary: {
        Row: {
          daily_pq: number | null
          eligible_days_28: number | null
          formula_version: string | null
          gym_id: string | null
          main_pq: number | null
          member_id: string | null
          status: string | null
          weekly_pq: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "member_fitness_profiles_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_fitness_profiles_gym_id_member_id_fkey"
            columns: ["gym_id", "member_id"]
            isOneToOne: true
            referencedRelation: "gym_memberships"
            referencedColumns: ["gym_id", "user_id"]
          },
          {
            foreignKeyName: "member_fitness_profiles_gym_id_member_id_fkey"
            columns: ["gym_id", "member_id"]
            isOneToOne: true
            referencedRelation: "member_progress_with_rank"
            referencedColumns: ["gym_id", "member_id"]
          },
        ]
      }
      member_progress_with_rank: {
        Row: {
          character_name: string | null
          daily_pq: number | null
          eligible_days_28: number | null
          gym_id: string | null
          level: number | null
          member_id: string | null
          next_threshold: number | null
          progress_percent: number | null
          remaining_exercises: number | null
          score: number | null
          score_status: string | null
          total_verified_exercises: number | null
          updated_at: string | null
          visual_stage: string | null
          weekly_pq: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "gym_memberships_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
        ]
      }
      pq_daily_breakdown: {
        Row: {
          steps_count: number | null
          steps_points: number | null
          accepted_meals: number | null
          attendance_applicable: boolean | null
          attendance_points: number | null
          completed_exercises: number | null
          diet_applicable: boolean | null
          diet_points: number | null
          eligible_exercises: number | null
          expected_meals: number | null
          formula_version: string | null
          gym_id: string | null
          hydration_applicable: boolean | null
          hydration_points: number | null
          hydration_target_ml: number | null
          local_date: string | null
          max_points: number | null
          member_id: string | null
          normalized_daily_pq: number | null
          raw_points: number | null
          status: string | null
          timezone: string | null
          water_ml: number | null
          workout_applicable: boolean | null
          workout_points: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "member_fitness_profiles_gym_id_fkey"
            columns: ["gym_id"]
            isOneToOne: false
            referencedRelation: "gyms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "member_fitness_profiles_gym_id_member_id_fkey"
            columns: ["gym_id", "member_id"]
            isOneToOne: true
            referencedRelation: "gym_memberships"
            referencedColumns: ["gym_id", "user_id"]
          },
          {
            foreignKeyName: "member_fitness_profiles_gym_id_member_id_fkey"
            columns: ["gym_id", "member_id"]
            isOneToOne: true
            referencedRelation: "member_progress_with_rank"
            referencedColumns: ["gym_id", "member_id"]
          },
        ]
      }
    }
    Functions: {
      record_device_steps: {
        Args: { p_gym_id: string; p_local_date: string; p_steps: number; p_source: 'ios_pedometer' | 'android_health_connect' }
        Returns: number
      }
      accept_gym_invite: { Args: { p_code: string }; Returns: string }
      create_gym_invite: {
        Args: {
          p_expires_hours?: number
          p_gym_id: string
          p_max_uses?: number
          p_role: string
        }
        Returns: {
          expires_at: string
          invite_code: string
          invite_id: string
        }[]
      }
      create_my_gym: {
        Args: {
          p_city?: string
          p_name: string
          p_slug: string
          p_timezone?: string
        }
        Returns: string
      }
      finalize_verified_workout: {
        Args: { p_session_id: string }
        Returns: string
      }
      get_admin_analytics: { Args: Record<PropertyKey, never>; Returns: Json }
      get_gym_owner_summary: {
        Args: { p_gym_id: string }
        Returns: {
          active_members: number
          active_trainers: number
          checkins_today: number
          paid_minor: number
          pending_minor: number
          refunded_minor: number
          reservations_today: number
        }[]
      }
      get_my_access: {
        Args: Record<PropertyKey, never>
        Returns: {
          is_super_admin: boolean
        }[]
      }
      get_slot_availability: {
        Args: { p_gym_id: string }
        Returns: {
          available: number
          capacity: number
          confirmed_count: number
          slot_id: string
        }[]
      }
      list_gym_invites: {
        Args: { p_gym_id: string }
        Returns: {
          created_at: string
          expires_at: string
          id: string
          max_uses: number
          revoked_at: string
          role: string
          use_count: number
        }[]
      }
      record_app_activity: {
        Args: { p_platform: string; p_screen: string; p_session_id: string }
        Returns: undefined
      }
      revoke_gym_invite: { Args: { p_invite_id: string }; Returns: boolean }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
