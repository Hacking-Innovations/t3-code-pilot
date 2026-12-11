/**
 * Database types for the `public` schema (Lane B).
 *
 * Hand-written to match supabase/migrations/20261211*_lane_b_*.sql because no
 * local Supabase stack was available in this run. Regenerate with
 * `pnpm db:types` once the migrations are applied to a local stack; the shape
 * below follows `supabase gen types typescript` so the regenerated file is a
 * drop-in replacement.
 */
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type PeopleRow = {
  id: string;
  display_name: string;
  initials: string;
  is_manager: boolean;
  is_demo: boolean;
  created_at: string;
};

type ToolsRow = {
  id: string;
  code: string;
  name: string;
  retired_at: string | null;
  created_by: string;
  created_at: string;
  is_demo: boolean;
};

type CheckoutsRow = {
  id: string;
  tool_id: string;
  person_id: string;
  checked_out_at: string;
  due_on: string;
  checked_in_at: string | null;
  checked_in_by: string | null;
  is_demo: boolean;
};

/** One open checkout with tool + person (v_who_has_what, v_overdue). */
type OpenCheckoutViewRow = {
  checkout_id: string;
  tool_id: string;
  tool_code: string;
  tool_name: string;
  person_id: string;
  person_name: string;
  person_initials: string;
  checked_out_at: string;
  due_on: string;
  /** 0 when not late; computed against yard_today(). */
  days_late: number;
};

export type Database = {
  public: {
    Tables: {
      people: {
        Row: PeopleRow;
        Insert: {
          id: string;
          display_name: string;
          initials: string;
          is_manager?: boolean;
          is_demo?: boolean;
          created_at?: string;
        };
        Update: Partial<PeopleRow>;
        Relationships: [];
      };
      app_sessions: {
        Row: {
          session_id: string;
          person_id: string;
          acting_role: "crew" | "manager";
          created_at: string;
        };
        Insert: {
          session_id: string;
          person_id: string;
          acting_role: "crew" | "manager";
          created_at?: string;
        };
        Update: {
          session_id?: string;
          person_id?: string;
          acting_role?: "crew" | "manager";
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "app_sessions_person_id_fkey";
            columns: ["person_id"];
            isOneToOne: false;
            referencedRelation: "people";
            referencedColumns: ["id"];
          },
        ];
      };
      tools: {
        Row: ToolsRow;
        /** `authenticated` may insert (code, name) only; the trigger forces the rest. */
        Insert: {
          code: string;
          name: string;
          id?: string;
          retired_at?: string | null;
          created_by?: string;
          created_at?: string;
          is_demo?: boolean;
        };
        Update: Partial<ToolsRow>;
        Relationships: [
          {
            foreignKeyName: "tools_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "people";
            referencedColumns: ["id"];
          },
        ];
      };
      checkouts: {
        Row: CheckoutsRow;
        /** `authenticated` may insert (tool_id, due_on) only; the trigger forces the rest. */
        Insert: {
          tool_id: string;
          due_on: string;
          id?: string;
          person_id?: string;
          checked_out_at?: string;
          checked_in_at?: string | null;
          checked_in_by?: string | null;
          is_demo?: boolean;
        };
        Update: Partial<CheckoutsRow>;
        Relationships: [
          {
            foreignKeyName: "checkouts_tool_id_fkey";
            columns: ["tool_id"];
            isOneToOne: false;
            referencedRelation: "tools";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "checkouts_person_id_fkey";
            columns: ["person_id"];
            isOneToOne: false;
            referencedRelation: "people";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "checkouts_checked_in_by_fkey";
            columns: ["checked_in_by"];
            isOneToOne: false;
            referencedRelation: "people";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      v_who_has_what: {
        Row: OpenCheckoutViewRow;
        Relationships: [];
      };
      v_overdue: {
        Row: OpenCheckoutViewRow;
        Relationships: [];
      };
      v_tool_history: {
        Row: {
          tool_id: string;
          /** 'added' | 'checked_out' | 'checked_in' */
          event: "added" | "checked_out" | "checked_in";
          event_at: string;
          actor_id: string;
          actor_name: string;
          actor_initials: string;
          /** null for 'added' */
          checkout_id: string | null;
          /** set on 'checked_out' events */
          due_on: string | null;
          /** true on the 'checked_out' event of the checkout that is still open */
          is_open: boolean;
        };
        Relationships: [];
      };
      v_crew: {
        Row: {
          id: string;
          display_name: string;
          initials: string;
          is_manager: boolean;
          /** 'Manager + Crew member' | 'Crew member' */
          role_label: string;
          created_at: string;
        };
        Relationships: [];
      };
      v_tools_admin: {
        Row: {
          id: string;
          code: string;
          name: string;
          retired_at: string | null;
          created_at: string;
          created_by: string;
          created_by_name: string;
          /** 'available' | 'checked_out' | 'overdue' | 'retired' */
          status: "available" | "checked_out" | "overdue" | "retired";
          holder_id: string | null;
          holder_name: string | null;
          holder_initials: string | null;
          checked_out_at: string | null;
          due_on: string | null;
          /** 0 when not late or not out */
          days_late: number;
          /** latest of created_at, retired_at, any checked_out_at / checked_in_at */
          last_moved_at: string;
          /** number of checkouts ever (open + closed) */
          times_out: number;
        };
        Relationships: [];
      };
    };
    Functions: {
      sign_in_roster: {
        Args: Record<PropertyKey, never>;
        Returns: { id: string; display_name: string; initials: string; is_manager: boolean }[];
      };
      is_manager: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      my_acting_role: {
        Args: Record<PropertyKey, never>;
        Returns: "crew" | "manager";
      };
      yard_today: {
        Args: Record<PropertyKey, never>;
        Returns: string;
      };
      crew_tools: {
        Args: { q?: string };
        Returns: { id: string; code: string; name: string; status: "available" | "checked_out" | "with_you" }[];
      };
      check_in_tool: {
        Args: { p_tool_id: string };
        Returns: CheckoutsRow;
      };
      retire_tool: {
        Args: { p_tool_id: string };
        Returns: ToolsRow;
      };
      create_first_manager: {
        Args: { p_person_id: string; p_display_name: string };
        Returns: PeopleRow;
      };
      add_crew_person: {
        Args: { p_person_id: string; p_display_name: string; p_added_by: string };
        Returns: PeopleRow;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
};

type PublicSchema = Database["public"];

export type Tables<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Row"];
export type TablesInsert<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Insert"];
export type Views<T extends keyof PublicSchema["Views"]> = PublicSchema["Views"][T]["Row"];
