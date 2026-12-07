// Generated via Supabase MCP generate_typescript_types (project idilbvqmdksgfbngnnym). Regenerate after schema changes.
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
      ad_bookings: {
        Row: {
          business_name: string
          contact_email: string
          contact_name: string
          created_at: string
          duration_days: number | null
          id: string
          notes: string | null
          phone: string | null
          requested_slot_key: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          business_name: string
          contact_email: string
          contact_name: string
          created_at?: string
          duration_days?: number | null
          id?: string
          notes?: string | null
          phone?: string | null
          requested_slot_key?: string | null
          status?: string
        }
        Update: {
          business_name?: string
          contact_email?: string
          contact_name?: string
          created_at?: string
          duration_days?: number | null
          id?: string
          notes?: string | null
          phone?: string | null
          requested_slot_key?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "ad_bookings_requested_slot_key_fkey"
            columns: ["requested_slot_key"]
            isOneToOne: false
            referencedRelation: "ad_slots"
            referencedColumns: ["slot_key"]
          },
        ]
      }
      ad_slots: {
        Row: {
          adsense_slot_id: string | null
          created_at: string
          desktop_image_url: string | null
          ends_at: string | null
          id: string
          label: string
          mobile_image_url: string | null
          mode: string
          slot_key: string
          sponsor_name: string | null
          starts_at: string | null
          target_url: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          adsense_slot_id?: string | null
          created_at?: string
          desktop_image_url?: string | null
          ends_at?: string | null
          id?: string
          label: string
          mobile_image_url?: string | null
          mode?: string
          slot_key: string
          sponsor_name?: string | null
          starts_at?: string | null
          target_url?: string | null
          updated_at?: string
        }
        Update: {
          adsense_slot_id?: string | null
          created_at?: string
          desktop_image_url?: string | null
          ends_at?: string | null
          id?: string
          label?: string
          mobile_image_url?: string | null
          mode?: string
          slot_key?: string
          sponsor_name?: string | null
          starts_at?: string | null
          target_url?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      articles: {
        Row: {
          author_id: string | null
          author_name: string | null
          category: string
          content: string | null
          cover_image_url: string | null
          created_at: string
          edition: string
          excerpt: string | null
          id: string
          is_breaking: boolean
          is_trending: boolean
          placement: string
          published_at: string | null
          read_time_label: string | null
          shares_count: number
          slug: string
          status: string
          title: string
          updated_at: string
          views_count: number
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          author_name?: string | null
          category: string
          content?: string | null
          cover_image_url?: string | null
          created_at?: string
          edition?: string
          excerpt?: string | null
          id?: string
          is_breaking?: boolean
          is_trending?: boolean
          placement?: string
          published_at?: string | null
          read_time_label?: string | null
          shares_count?: number
          slug: string
          status?: string
          title: string
          updated_at?: string
          views_count?: number
        }
        Update: {
          author_id?: string | null
          author_name?: string | null
          category?: string
          content?: string | null
          cover_image_url?: string | null
          created_at?: string
          edition?: string
          excerpt?: string | null
          id?: string
          is_breaking?: boolean
          is_trending?: boolean
          placement?: string
          published_at?: string | null
          read_time_label?: string | null
          shares_count?: number
          slug?: string
          status?: string
          title?: string
          updated_at?: string
          views_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "articles_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      briefings: {
        Row: {
          audio_url: string
          briefing_type: string
          cover_image_url: string | null
          created_at: string
          duration_label: string | null
          host_name: string | null
          id: string
          published_at: string | null
          status: string
          summary: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          audio_url: string
          briefing_type?: string
          cover_image_url?: string | null
          created_at?: string
          duration_label?: string | null
          host_name?: string | null
          id?: string
          published_at?: string | null
          status?: string
          summary?: string | null
          title: string
        }
        Update: {
          audio_url?: string
          briefing_type?: string
          cover_image_url?: string | null
          created_at?: string
          duration_label?: string | null
          host_name?: string | null
          id?: string
          published_at?: string | null
          status?: string
          summary?: string | null
          title?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          is_active: boolean
          role: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
          is_active?: boolean
          role?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          is_active?: boolean
          role?: string
        }
        Relationships: []
      }
      videos: {
        Row: {
          author_label: string | null
          category: string | null
          created_at: string
          duration_label: string | null
          format: string
          id: string
          is_featured_live: boolean
          published_at: string | null
          status: string
          thumbnail_url: string | null
          title: string
          views_label: string | null
          youtube_id: string
          youtube_url: string
        }
        ComputedFields: never
        Insert: {
          author_label?: string | null
          category?: string | null
          created_at?: string
          duration_label?: string | null
          format?: string
          id?: string
          is_featured_live?: boolean
          published_at?: string | null
          status?: string
          thumbnail_url?: string | null
          title: string
          views_label?: string | null
          youtube_id: string
          youtube_url: string
        }
        Update: {
          author_label?: string | null
          category?: string | null
          created_at?: string
          duration_label?: string | null
          format?: string
          id?: string
          is_featured_live?: boolean
          published_at?: string | null
          status?: string
          thumbnail_url?: string | null
          title?: string
          views_label?: string | null
          youtube_id?: string
          youtube_url?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_admin_role: { Args: { roles: string[] }; Returns: boolean }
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
  T extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"]),
> = (DefaultSchema["Tables"] & DefaultSchema["Views"])[T] extends { Row: infer R } ? R : never

export type TablesInsert<T extends keyof DefaultSchema["Tables"]> =
  DefaultSchema["Tables"][T] extends { Insert: infer I } ? I : never

export type TablesUpdate<T extends keyof DefaultSchema["Tables"]> =
  DefaultSchema["Tables"][T] extends { Update: infer U } ? U : never
