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
          duration_label?: string | null
          id: string
          notes: string | null
          phone: string | null
          quoted_price_kes?: number | null
          requested_end_date?: string | null
          requested_slot_key: string | null
          requested_start_date?: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          business_name: string
          contact_email: string
          contact_name: string
          created_at?: string
          duration_days?: number | null
          duration_label?: string | null
          id?: string
          notes?: string | null
          phone?: string | null
          quoted_price_kes?: number | null
          requested_end_date?: string | null
          requested_slot_key?: string | null
          requested_start_date?: string | null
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
      ad_events: {
        Row: {
          ad_label: string | null
          advertiser_name?: string | null
          city?: string | null
          country_code?: string | null
          created_at: string
          device_type?: string | null
          event_type: string
          id: string
          path: string
          referrer_platform?: string | null
          session_hash: string
          slot_key: string
        }
        ComputedFields: never
        Insert: {
          ad_label?: string | null
          advertiser_name?: string | null
          city?: string | null
          country_code?: string | null
          created_at?: string
          device_type?: string | null
          event_type: string
          id?: string
          path: string
          referrer_platform?: string | null
          session_hash: string
          slot_key: string
        }
        Update: {
          ad_label?: string | null
          advertiser_name?: string | null
          city?: string | null
          country_code?: string | null
          created_at?: string
          device_type?: string | null
          event_type?: string
          id?: string
          path?: string
          referrer_platform?: string | null
          session_hash?: string
          slot_key?: string
        }
        Relationships: []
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
      article_reactions: {
        Row: {
          article_id: string
          created_at: string
          id: string
          reaction_type: string
          session_hash: string
        }
        ComputedFields: never
        Insert: {
          article_id: string
          created_at?: string
          id?: string
          reaction_type: string
          session_hash: string
        }
        Update: {
          article_id?: string
          created_at?: string
          id?: string
          reaction_type?: string
          session_hash?: string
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
      page_views: {
        Row: {
          article_id: string | null
          article_title: string | null
          city?: string | null
          country_code?: string | null
          created_at: string
          device_type?: string | null
          duration_seconds?: number | null
          id: string
          path: string
          referrer_host?: string | null
          referrer_platform?: string | null
          session_hash: string
          utm_source?: string | null
        }
        ComputedFields: never
        Insert: {
          article_id?: string | null
          article_title?: string | null
          city?: string | null
          country_code?: string | null
          created_at?: string
          device_type?: string | null
          duration_seconds?: number | null
          id?: string
          path: string
          referrer_host?: string | null
          referrer_platform?: string | null
          session_hash: string
          utm_source?: string | null
        }
        Update: {
          article_id?: string | null
          article_title?: string | null
          city?: string | null
          country_code?: string | null
          created_at?: string
          device_type?: string | null
          duration_seconds?: number | null
          id?: string
          path?: string
          referrer_host?: string | null
          referrer_platform?: string | null
          session_hash?: string
          utm_source?: string | null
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
          newsletter_opt_in: boolean
          role: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
          is_active?: boolean
          newsletter_opt_in?: boolean
          role?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          is_active?: boolean
          newsletter_opt_in?: boolean
          role?: string
        }
        Relationships: []
      }
      saved_articles: {
        Row: {
          article_id: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          article_id: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          article_id?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_articles_article_id_fkey"
            columns: ["article_id"]
            isOneToOne: false
            referencedRelation: "articles"
            referencedColumns: ["id"]
          },
        ]
      }
      site_settings: {
        Row: {
          key: string
          updated_at: string
          value: string
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value: string
        }
        Update: {
          key?: string
          updated_at?: string
          value?: string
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
      // Added by 007_ad_slots_and_scheduling.sql (may be missing until that migration runs).
      ad_slot_calendar: {
        Args: Record<PropertyKey, never>
        Returns: { slot_key: string; starts_at: string | null; ends_at: string | null; source: string }[]
      }
      trending_article_ids: {
        Args: { days_back?: number; max_items?: number }
        Returns: { article_id: string; view_count: number }[]
      }
      record_page_duration: {
        Args: { p_view_id: string; p_session_hash: string; p_seconds: number }
        Returns: undefined
      }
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
