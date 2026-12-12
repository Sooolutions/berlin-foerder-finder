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
    PostgrestVersion: "12.2.3 (519615d)"
  }
  public: {
    Tables: {
      funding: {
        Row: {
          amount: string | null
          benefit_type: string | null
          application_deadline: string | null
          application_process: string | null
          categories: Database["public"]["Enums"]["funding_category"][] | null
          contact_email: string | null
          contact_phone: string | null
          created_at: string | null
          description: string
          district: string[] | null
          education_level: string[] | null
          employment_status: string[] | null
          id: string
          income_max: number | null
          income_min: number | null
          max_age: number | null
          min_age: number | null
          organization: string
          requires_children: boolean | null
          requires_marriage: boolean | null
          requires_benefits: string[] | null
          "Soft Tags": string[] | null
          tags: string[] | null
          title: string
          unterlagen: Json | null
          updated_at: string | null
          url: string
          valid_until: string | null
        }
        Insert: {
          amount?: string | null
          benefit_type?: string | null
          application_deadline?: string | null
          application_process?: string | null
          categories?: Database["public"]["Enums"]["funding_category"][] | null
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string | null
          description: string
          district?: string[] | null
          education_level?: string[] | null
          employment_status?: string[] | null
          id?: string
          income_max?: number | null
          income_min?: number | null
          max_age?: number | null
          min_age?: number | null
          organization: string
          requires_children?: boolean | null
          requires_marriage?: boolean | null
          requires_benefits?: string[] | null
          "Soft Tags"?: string[] | null
          tags?: string[] | null
          title: string
          unterlagen?: Json | null
          updated_at?: string | null
          url: string
          valid_until?: string | null
        }
        Update: {
          amount?: string | null
          benefit_type?: string | null
          application_deadline?: string | null
          application_process?: string | null
          categories?: Database["public"]["Enums"]["funding_category"][] | null
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string | null
          description?: string
          district?: string[] | null
          education_level?: string[] | null
          employment_status?: string[] | null
          id?: string
          income_max?: number | null
          income_min?: number | null
          max_age?: number | null
          min_age?: number | null
          organization?: string
          requires_children?: boolean | null
          requires_marriage?: boolean | null
          requires_benefits?: string[] | null
          "Soft Tags"?: string[] | null
          tags?: string[] | null
          title?: string
          unterlagen?: Json | null
          updated_at?: string | null
          url?: string
          valid_until?: string | null
        }
        Relationships: []
      }
      funding_translations: {
        Row: {
          amount: string | null
          application_process: string | null
          created_at: string
          description: string
          funding_id: string
          lang: string
          source_hash: string
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          amount?: string | null
          application_process?: string | null
          created_at?: string
          description: string
          funding_id: string
          lang: string
          source_hash: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          amount?: string | null
          application_process?: string | null
          created_at?: string
          description?: string
          funding_id?: string
          lang?: string
          source_hash?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "funding_translations_funding_id_fkey"
            columns: ["funding_id"]
            isOneToOne: false
            referencedRelation: "funding"
            referencedColumns: ["id"]
          },
        ]
      }
      tester_feedback: {
        Row: {
          id: string
          created_at: string
          rolle: string | null
          hilfreich: number | null
          einfach: number | null
          nutzen: string | null
          gut: string | null
          fehler_arten: string[]
          fehler: string | null
          fehlt: string | null
          sonstiges: string | null
          name: string | null
          kontakt: string | null
          zitieren: boolean
          quelle: string | null
        }
        Insert: {
          id?: string
          created_at?: string
          rolle?: string | null
          hilfreich?: number | null
          einfach?: number | null
          nutzen?: string | null
          gut?: string | null
          fehler_arten?: string[]
          fehler?: string | null
          fehlt?: string | null
          sonstiges?: string | null
          name?: string | null
          kontakt?: string | null
          zitieren?: boolean
          quelle?: string | null
        }
        Update: {
          id?: string
          created_at?: string
          rolle?: string | null
          hilfreich?: number | null
          einfach?: number | null
          nutzen?: string | null
          gut?: string | null
          fehler_arten?: string[]
          fehler?: string | null
          fehlt?: string | null
          sonstiges?: string | null
          name?: string | null
          kontakt?: string | null
          zitieren?: boolean
          quelle?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      [_ in never]: never
    }
    Enums: {
      funding_category:
        | "Bildung"
        | "Arbeit"
        | "Wohnen"
        | "Familie"
        | "Gesundheit"
        | "Integration"
        | "Kultur"
        | "Soziales"
        | "Sport"
        | "Wirtschaft"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      funding_category: [
        "Bildung",
        "Arbeit",
        "Wohnen",
        "Familie",
        "Gesundheit",
        "Integration",
        "Kultur",
        "Soziales",
        "Sport",
        "Wirtschaft",
      ],
    },
  },
} as const
