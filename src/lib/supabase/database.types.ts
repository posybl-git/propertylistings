export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          name: string;
          email: string;
          role: "admin" | "member";
          is_active: boolean;
          must_change_password: boolean;
          team_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          name: string;
          email: string;
          role?: "admin" | "member";
          is_active?: boolean;
          must_change_password?: boolean;
          team_id?: string | null;
        };
        Update: {
          name?: string;
          role?: "admin" | "member";
          is_active?: boolean;
          must_change_password?: boolean;
          team_id?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      cities: {
        Row: { id: number; name: string; slug: string; sort_order: number };
        Insert: { name: string; slug: string; sort_order?: number };
        Update: { name?: string; slug?: string; sort_order?: number };
        Relationships: [];
      };
      areas: {
        Row: {
          id: number;
          city_id: number;
          name: string;
          slug: string;
          sqft_per_marla: number;
          sort_order: number;
        };
        Insert: {
          city_id: number;
          name: string;
          slug: string;
          sqft_per_marla?: number;
          sort_order?: number;
        };
        Update: {
          city_id?: number;
          name?: string;
          slug?: string;
          sqft_per_marla?: number;
          sort_order?: number;
        };
        Relationships: [];
      };
      blocks: {
        Row: {
          id: number;
          area_id: number;
          name: string;
          slug: string;
          sort_order: number;
        };
        Insert: {
          area_id: number;
          name: string;
          slug: string;
          sort_order?: number;
        };
        Update: {
          area_id?: number;
          name?: string;
          slug?: string;
          sort_order?: number;
        };
        Relationships: [];
      };
      plots: {
        Row: {
          id: number;
          city_id: number;
          area_id: number;
          block_id: number;
          plot_number: string;
          length_ft: number;
          width_ft: number;
          sq_ft: number;
          marla_label: string;
          price: number;
          asking_price: number | null;
          price_per_sqft: number;
          status: "available" | "sold";
          features: {
            corner: boolean;
            parkFacing: boolean;
            mainRoad: boolean;
          };
          contact: string | null;
          notes: string | null;
          photos: string[];
          created_by: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          city_id: number;
          area_id: number;
          block_id: number;
          plot_number: string;
          length_ft: number;
          width_ft: number;
          marla_label: string;
          price: number;
          asking_price?: number | null;
          status?: "available" | "sold";
          features?: {
            corner: boolean;
            parkFacing: boolean;
            mainRoad: boolean;
          };
          contact?: string | null;
          notes?: string | null;
          photos?: string[];
          created_by: string;
        };
        Update: Partial<Database["public"]["Tables"]["plots"]["Insert"]> & {
          updated_at?: string;
        };
        Relationships: [];
      };
      price_history: {
        Row: {
          id: number;
          plot_id: number;
          price: number;
          recorded_at: string;
        };
        Insert: {
          plot_id: number;
          price: number;
          recorded_at?: string;
        };
        Update: Record<string, never>;
        Relationships: [];
      };
      market_stats_daily: {
        Row: {
          area_id: number;
          size_bucket: string;
          day: string;
          listing_count: number;
          available_count: number;
          sold_count: number;
          avg_ppsf: number;
          median_ppsf: number;
          p25_ppsf: number;
          p75_ppsf: number;
        };
        Insert: Record<string, never>;
        Update: Record<string, never>;
        Relationships: [];
      };
      audit_log: {
        Row: {
          id: number;
          actor_id: string;
          action: string;
          target_id: string | null;
          metadata: Json;
          created_at: string;
        };
        Insert: {
          actor_id: string;
          action: string;
          target_id?: string | null;
          metadata?: Json;
        };
        Update: Record<string, never>;
        Relationships: [];
      };
    };
    Views: {
      v_area_size_market_summary: {
        Row: {
          area_id: number;
          area_name: string;
          city_name: string;
          sqft_per_marla: number;
          size_bucket: string;
          listing_count: number;
          available_count: number;
          sold_count: number;
          avg_price_per_marla: number;
          median_price_per_marla: number;
          avg_price_per_sqft: number;
        };
        Relationships: [];
      };
    };
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
