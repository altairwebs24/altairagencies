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
      attempts: {
        Row: {
          key: string
          ts: string
        }
        ComputedFields: never
        Insert: {
          key: string
          ts?: string
        }
        Update: {
          key?: string
          ts?: string
        }
        Relationships: []
      }
      conversions: {
        Row: {
          amount_zar: number
          created_at: string
          id: string
          lead_id: string
          partner_id: string
          seq: number
          status: string
        }
        ComputedFields: never
        Insert: {
          amount_zar: number
          created_at?: string
          id?: string
          lead_id: string
          partner_id: string
          seq: number
          status?: string
        }
        Update: {
          amount_zar?: number
          created_at?: string
          id?: string
          lead_id?: string
          partner_id?: string
          seq?: number
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "conversions_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: true
            referencedRelation: "leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "conversions_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      leads: {
        Row: {
          business_type: string | null
          created_at: string
          email: string
          id: string
          message: string
          name: string
          partner_id: string | null
          phone: string
          ref_captured_at: string | null
          ref_code: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          business_type?: string | null
          created_at?: string
          email: string
          id?: string
          message: string
          name: string
          partner_id?: string | null
          phone: string
          ref_captured_at?: string | null
          ref_code?: string | null
          status?: string
        }
        Update: {
          business_type?: string | null
          created_at?: string
          email?: string
          id?: string
          message?: string
          name?: string
          partner_id?: string | null
          phone?: string
          ref_captured_at?: string | null
          ref_code?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "leads_partner_id_fkey"
            columns: ["partner_id"]
            isOneToOne: false
            referencedRelation: "partners"
            referencedColumns: ["id"]
          },
        ]
      }
      partners: {
        Row: {
          channel: string
          code: string | null
          created_at: string
          email: string
          id: string
          name: string
          payout_method: string
          phone: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          channel: string
          code?: string | null
          created_at?: string
          email: string
          id?: string
          name: string
          payout_method: string
          phone: string
          status?: string
          user_id: string
        }
        Update: {
          channel?: string
          code?: string | null
          created_at?: string
          email?: string
          id?: string
          name?: string
          payout_method?: string
          phone?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      projects: {
        Row: {
          created_at: string
          id: string
          name: string
          sort_order: number
          thumb_key: string | null
          url: string
          visible: boolean
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
          name: string
          sort_order: number
          thumb_key?: string | null
          url: string
          visible?: boolean
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          sort_order?: number
          thumb_key?: string | null
          url?: string
          visible?: boolean
        }
        Relationships: []
      }
      settings: {
        Row: {
          key: string
          value: string
        }
        ComputedFields: never
        Insert: {
          key: string
          value: string
        }
        Update: {
          key?: string
          value?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_valid_referral_code: { Args: { p_code: string }; Returns: boolean }
      mask_lead_name: { Args: { p_name: string }; Returns: string }
      partner_dashboard: { Args: Record<PropertyKey, never>; Returns: Json }
      partner_dashboard_for_user: { Args: { p_user_id: string }; Returns: Json }
      record_lead_deposit: { Args: { p_lead_id: string }; Returns: string }
      record_lead_deposit_for_admin: {
        Args: { p_admin_user_id: string; p_lead_id: string }
        Returns: string
      }
      register_partner: {
        Args: {
          p_channel: string
          p_name: string
          p_payout_method: string
          p_phone: string
        }
        Returns: string
      }
      register_partner_for_user: {
        Args: {
          p_channel: string
          p_name: string
          p_payout_method: string
          p_phone: string
          p_user_id: string
        }
        Returns: string
      }
      reorder_projects: { Args: { p_ids: string[] }; Returns: boolean }
      reorder_projects_for_admin: {
        Args: { p_admin_user_id: string; p_ids: string[] }
        Returns: boolean
      }
      reverse_conversion: {
        Args: { p_conversion_id: string }
        Returns: boolean
      }
      reverse_conversion_for_admin: {
        Args: { p_admin_user_id: string; p_conversion_id: string }
        Returns: boolean
      }
      submit_quote: {
        Args: {
          p_business_type: string
          p_email: string
          p_message: string
          p_name: string
          p_phone: string
          p_rate_key: string
          p_ref_captured_at: string
          p_ref_code: string
          p_website: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "partner"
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
    Enums: {
      app_role: ["admin", "partner"],
    },
  },
} as const
