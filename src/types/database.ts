export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          username: string;
          display_name: string;
          avatar_url: string | null;
          role: "player" | "admin";
          created_at: string;
          updated_at: string;
        };

        Insert: {
          id: string;
          username: string;
          display_name: string;
          avatar_url?: string | null;
          role?: "player" | "admin";
          created_at?: string;
          updated_at?: string;
        };

        Update: {
          username?: string;
          display_name?: string;
          avatar_url?: string | null;
          updated_at?: string;
        };

        Relationships: [];
      };

      characters: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          gender: string;
          avatar_url: string | null;
          birthplace: string;
          nationality: string;
          city: string;
          biography: string;
          created_at: string;
          updated_at: string;
        };

        Insert: {
          id?: string;
          user_id: string;
          name: string;
          gender: string;
          avatar_url?: string | null;
          birthplace: string;
          nationality: string;
          city: string;
          biography?: string;
          created_at?: string;
          updated_at?: string;
        };

        Update: {
          name?: string;
          gender?: string;
          avatar_url?: string | null;
          birthplace?: string;
          nationality?: string;
          city?: string;
          biography?: string;
          updated_at?: string;
        };

        Relationships: [];
      };

      player_stats: {
        Row: {
          user_id: string;
          character_id: string;
          level: number;
          xp: number;
          reputation: number;
          health: number;
          fitness: number;
          created_at: string;
          updated_at: string;
        };

        Insert: {
          user_id: string;
          character_id: string;
          level?: number;
          xp?: number;
          reputation?: number;
          health?: number;
          fitness?: number;
          created_at?: string;
          updated_at?: string;
        };

        Update: {
          level?: number;
          xp?: number;
          reputation?: number;
          health?: number;
          fitness?: number;
          updated_at?: string;
        };

        Relationships: [];
      };
    };

    Views: {
      [_ in never]: never;
    };

    Functions: {
      health_check: {
        Args: Record<string, never>;
        Returns: string;
      };
    };

    Enums: {
      [_ in never]: never;
    };

    CompositeTypes: {
      [_ in never]: never;
    };
  };
};
