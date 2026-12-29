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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      account_listings: {
        Row: Omit<import("@/lib/catalog").Listing,"images"|"skins"> & {game:string;currency:string;sold_at:string|null}
        Insert: never
        Update: never
        Relationships: []
      }
      admin_invite_codes: {
        Row: {
          code: string
          created_at: string
          created_by: string | null
          expires_at: string | null
          id: string
          note: string | null
          redeemed_at: string | null
          redeemed_by: string | null
          target_role: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          note?: string | null
          redeemed_at?: string | null
          redeemed_by?: string | null
          target_role?: string
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string | null
          id?: string
          note?: string | null
          redeemed_at?: string | null
          redeemed_by?: string | null
          target_role?: string
        }
        Relationships: []
      }
      booster_applications: {
        Row: {
          created_at: string
          display_name: string
          id: string
          languages: string[]
          main_games: string[]
          peak_rank: string
          pitch: string
          proof_url: string | null
          reviewed_at: string | null
          reviewer_id: string | null
          reviewer_note: string | null
          status: Database["public"]["Enums"]["booster_application_status"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name: string
          id?: string
          languages?: string[]
          main_games?: string[]
          peak_rank: string
          pitch: string
          proof_url?: string | null
          reviewed_at?: string | null
          reviewer_id?: string | null
          reviewer_note?: string | null
          status?: Database["public"]["Enums"]["booster_application_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          display_name?: string
          id?: string
          languages?: string[]
          main_games?: string[]
          peak_rank?: string
          pitch?: string
          proof_url?: string | null
          reviewed_at?: string | null
          reviewer_id?: string | null
          reviewer_note?: string | null
          status?: Database["public"]["Enums"]["booster_application_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      booster_earnings: {
        Row: {
          booster_id: string
          created_at: string
          gross_amount: number
          id: string
          net_amount: number
          order_id: string
          paid_at: string | null
          payout_id: string | null
          platform_fee: number
          status: string
        }
        ComputedFields: never
        Insert: {
          booster_id: string
          created_at?: string
          gross_amount?: number
          id?: string
          net_amount?: number
          order_id: string
          paid_at?: string | null
          payout_id?: string | null
          platform_fee?: number
          status?: string
        }
        Update: {
          booster_id?: string
          created_at?: string
          gross_amount?: number
          id?: string
          net_amount?: number
          order_id?: string
          paid_at?: string | null
          payout_id?: string | null
          platform_fee?: number
          status?: string
        }
        Relationships: []
      }
      booster_regions: {
        Row: { user_id:string; region:Database["public"]["Enums"]["order_region"]; approved_at:string; approved_by:string|null }
        Insert: never
        Update: never
        Relationships: [{
          foreignKeyName: "booster_regions_user_id_fkey"
          columns: ["user_id"]
          isOneToOne: false
          referencedRelation: "booster_profiles"
          referencedColumns: ["user_id"]
        }]
      }
      booster_profiles: {
        Row: {
          specialties: string[]
          achievement_text: string
          achievement_url: string
          achievement_verified_at: string | null
          avatar_url: string | null
          bio: string | null
          created_at: string
          display_name: string
          id: string
          is_active: boolean
          is_verified: boolean
          languages: string[]
          main_games: string[]
          peak_rank: string | null
          updated_at: string
          user_id: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          specialties?: string[]
          achievement_text?: string
          achievement_url?: string
          achievement_verified_at?: string | null
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          display_name: string
          id?: string
          is_active?: boolean
          is_verified?: boolean
          languages?: string[]
          main_games?: string[]
          peak_rank?: string | null
          updated_at?: string
          user_id: string
          verified_at?: string | null
        }
        Update: {
          specialties?: string[]
          achievement_text?: string
          achievement_url?: string
          achievement_verified_at?: string | null
          avatar_url?: string | null
          bio?: string | null
          created_at?: string
          display_name?: string
          id?: string
          is_active?: boolean
          is_verified?: boolean
          languages?: string[]
          main_games?: string[]
          peak_rank?: string | null
          updated_at?: string
          user_id?: string
          verified_at?: string | null
        }
        Relationships: []
      }
      credit_ledger: {
        Row: {
          created_at: string
          delta: number
          id: string
          order_id: string | null
          reason: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delta: number
          id?: string
          order_id?: string | null
          reason: string
          user_id: string
        }
        Update: {
          created_at?: string
          delta?: number
          id?: string
          order_id?: string | null
          reason?: string
          user_id?: string
        }
        Relationships: []
      }
      friend_codes: {
        Row: {
          code: string
          created_at: string
          discount_percent: number
          id: string
          owner_id: string
          redeemed_at: string | null
          redeemed_by: string | null
          redeemed_order_id: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          discount_percent?: number
          id?: string
          owner_id: string
          redeemed_at?: string | null
          redeemed_by?: string | null
          redeemed_order_id?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          discount_percent?: number
          id?: string
          owner_id?: string
          redeemed_at?: string | null
          redeemed_by?: string | null
          redeemed_order_id?: string | null
        }
        Relationships: []
      }
      order_message_versions: {
        Row: {id:string; message_id:string; body:string; replaced_at:string}
        Insert: never
        Update: never
        Relationships: []
      }
      order_messages: {
        Row: {
          completion_image?: string | null
          reply_to: string | null
          edited_at: string | null
          admin_requested: boolean
          created_at: string
          id: string
          message: string
          order_id: string
          sender_id: string | null
          sender_role: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message: string
          order_id: string
          sender_id?: string | null
          sender_role: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          order_id?: string
          sender_id?: string | null
          sender_role?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_messages_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_status_events: {
        Row: {
          actor_id: string | null
          actor_role: string | null
          created_at: string
          id: string
          note: string | null
          order_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          actor_role?: string | null
          created_at?: string
          id?: string
          note?: string | null
          order_id: string
          status: string
        }
        Update: {
          actor_id?: string | null
          actor_role?: string | null
          created_at?: string
          id?: string
          note?: string | null
          order_id?: string
          status?: string
        }
        Relationships: []
      }
      orders: {
        Row: {
          checkout_selection: string | null
          account_password: string | null
          account_username: string | null
          add_ons: string[]
          base_price: number
          booster_id: string | null
          booster_payout: number
          cashback_awarded: number
          cashback_settled: boolean
          closed_at: string | null
          contact_email: string
          created_at: string
          credits_applied: number
          discord_handle: string | null
          eta_at: string | null
          friend_code_discount: number
          friend_code_used: string | null
          from_rank: string
          from_rank_index: number
          game: Database["public"]["Enums"]["order_game"]
          id: string
          member_discount: number
          mode: Database["public"]["Enums"]["order_mode"]
          notes: string | null
          order_number: string
          paid_at: string | null
          payment_cents: number | null
          payment_currency: string
          priority: boolean
          priority_via_membership: boolean
          progress_pct: number
          promo_discount: number
          promotion_id: string | null
          region: Database["public"]["Enums"]["order_region"]
          status: Database["public"]["Enums"]["order_status"]
          stripe_payment_intent_id: string | null
          stripe_session_id: string | null
          to_rank: string
          to_rank_index: number
          total_price: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_password?: string | null
          account_username?: string | null
          add_ons?: string[]
          base_price: number
          booster_id?: string | null
          booster_payout?: number
          cashback_awarded?: number
          cashback_settled?: boolean
          closed_at?: string | null
          contact_email: string
          created_at?: string
          credits_applied?: number
          discord_handle?: string | null
          eta_at?: string | null
          friend_code_discount?: number
          friend_code_used?: string | null
          from_rank: string
          from_rank_index: number
          game: Database["public"]["Enums"]["order_game"]
          id?: string
          member_discount?: number
          mode?: Database["public"]["Enums"]["order_mode"]
          notes?: string | null
          order_number?: string
          paid_at?: string | null
          payment_cents?: number | null
          payment_currency?: string
          priority?: boolean
          priority_via_membership?: boolean
          progress_pct?: number
          promo_discount?: number
          promotion_id?: string | null
          region?: Database["public"]["Enums"]["order_region"]
          status?: Database["public"]["Enums"]["order_status"]
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          to_rank: string
          to_rank_index: number
          total_price: number
          updated_at?: string
          user_id: string
        }
        Update: {
          account_password?: string | null
          account_username?: string | null
          add_ons?: string[]
          base_price?: number
          booster_id?: string | null
          booster_payout?: number
          cashback_awarded?: number
          cashback_settled?: boolean
          closed_at?: string | null
          contact_email?: string
          created_at?: string
          credits_applied?: number
          discord_handle?: string | null
          eta_at?: string | null
          friend_code_discount?: number
          friend_code_used?: string | null
          from_rank?: string
          from_rank_index?: number
          game?: Database["public"]["Enums"]["order_game"]
          id?: string
          member_discount?: number
          mode?: Database["public"]["Enums"]["order_mode"]
          notes?: string | null
          order_number?: string
          paid_at?: string | null
          payment_cents?: number | null
          payment_currency?: string
          priority?: boolean
          priority_via_membership?: boolean
          progress_pct?: number
          promo_discount?: number
          promotion_id?: string | null
          region?: Database["public"]["Enums"]["order_region"]
          status?: Database["public"]["Enums"]["order_status"]
          stripe_payment_intent_id?: string | null
          stripe_session_id?: string | null
          to_rank?: string
          to_rank_index?: number
          total_price?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      owner_monthly_codes: {
        Row: {
          code: string
          created_at: string
          created_by: string | null
          id: string
          year_month: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          created_by?: string | null
          id?: string
          year_month: string
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string | null
          id?: string
          year_month?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          credit_balance: number
          discord_handle: string | null
          display_name: string | null
          email: string | null
          id: string
          is_member: boolean
          member_renews_at: string | null
          member_since: string | null
          membership_cancel_at_period_end: boolean
          membership_status: string
          membership_tier: number
          priority_boosts_period_start: string | null
          priority_boosts_remaining: number
          referral_code: string | null
          referral_credits_earned: number
          referred_by: string | null
          referred_count: number
          region: string | null
          riot_id: string | null
          steam_id: string | null
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          token_balance: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          credit_balance?: number
          discord_handle?: string | null
          display_name?: string | null
          email?: string | null
          id?: string
          is_member?: boolean
          member_renews_at?: string | null
          member_since?: string | null
          membership_cancel_at_period_end?: boolean
          membership_status?: string
          membership_tier?: number
          priority_boosts_period_start?: string | null
          priority_boosts_remaining?: number
          referral_code?: string | null
          referral_credits_earned?: number
          referred_by?: string | null
          referred_count?: number
          region?: string | null
          riot_id?: string | null
          steam_id?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          token_balance?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          credit_balance?: number
          discord_handle?: string | null
          display_name?: string | null
          email?: string | null
          id?: string
          is_member?: boolean
          member_renews_at?: string | null
          member_since?: string | null
          membership_cancel_at_period_end?: boolean
          membership_status?: string
          membership_tier?: number
          priority_boosts_period_start?: string | null
          priority_boosts_remaining?: number
          referral_code?: string | null
          referral_credits_earned?: number
          referred_by?: string | null
          referred_count?: number
          region?: string | null
          riot_id?: string | null
          steam_id?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          token_balance?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      referrals: {
        Row: {
          created_at: string
          credit_amount: number
          id: string
          order_id: string | null
          referred_user_id: string
          referrer_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          credit_amount?: number
          id?: string
          order_id?: string | null
          referred_user_id: string
          referrer_id: string
          status?: string
        }
        Update: {
          created_at?: string
          credit_amount?: number
          id?: string
          order_id?: string | null
          referred_user_id?: string
          referrer_id?: string
          status?: string
        }
        Relationships: []
      }
      reviews: {
        Row: {
          booster_id: string | null
          comment: string | null
          comment_state: string
          moderated_at: string | null
          moderated_by: string | null
          created_at: string
          display_name: string | null
          id: string
          order_id: string
          rating: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          booster_id?: string | null
          comment?: string | null
          comment_state?: string
          moderated_at?: string | null
          moderated_by?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          order_id: string
          rating: number
          user_id: string
        }
        Update: {
          booster_id?: string | null
          comment?: string | null
          comment_state?: string
          moderated_at?: string | null
          moderated_by?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          order_id?: string
          rating?: number
          user_id?: string
        }
        Relationships: []
      }
      subscription_events: {
        Row: {
          amount: number | null
          created_at: string
          event_type: string
          id: string
          notes: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          created_at?: string
          event_type: string
          id?: string
          notes?: string | null
          user_id: string
        }
        Update: {
          amount?: number | null
          created_at?: string
          event_type?: string
          id?: string
          notes?: string | null
          user_id?: string
        }
        Relationships: []
      }
      support_messages: {
        Row: {
          created_at: string
          id: string
          message: string
          sender_id: string | null
          sender_role: string
          thread_id: string
        }
        ComputedFields: never
        Insert: {
          order_id?: string | null
          created_at?: string
          id?: string
          message: string
          sender_id?: string | null
          sender_role: string
          thread_id: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string
          sender_id?: string | null
          sender_role?: string
          thread_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_messages_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "support_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      support_threads: {
        Row: {
          assigned_to: string | null
          created_at: string
          guest_email: string | null
          guest_name: string | null
          id: string
          last_message_at: string
          status: string
          subject: string | null
          ticket_type: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          created_at?: string
          guest_email?: string | null
          guest_name?: string | null
          id?: string
          last_message_at?: string
          status?: string
          subject?: string | null
          ticket_type?: string
          user_id?: string | null
        }
        Update: {
          assigned_to?: string | null
          created_at?: string
          guest_email?: string | null
          guest_name?: string | null
          id?: string
          last_message_at?: string
          status?: string
          subject?: string | null
          ticket_type?: string
          user_id?: string | null
        }
        Relationships: []
      }
      token_ledger: {
        Row: {
          created_at: string
          delta: number
          id: string
          order_id: string | null
          reason: string
          redemption_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delta: number
          id?: string
          order_id?: string | null
          reason: string
          redemption_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          delta?: number
          id?: string
          order_id?: string | null
          reason?: string
          redemption_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      token_redemptions: {
        Row: {
          admin_note: string | null
          created_at: string
          delivery_info: NonNullable<Json>
          id: string
          reward_id: string
          reward_label: string
          status: string
          tokens_spent: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          created_at?: string
          delivery_info?: NonNullable<Json>
          id?: string
          reward_id: string
          reward_label: string
          status?: string
          tokens_spent: number
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_note?: string | null
          created_at?: string
          delivery_info?: NonNullable<Json>
          id?: string
          reward_id?: string
          reward_label?: string
          status?: string
          tokens_spent?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      my_booster_earnings: {
        Row: Database["public"]["Tables"]["booster_earnings"]["Row"] & { order_number: string | null }
        Relationships: []
      }
      order_receipts: {
        Row: Pick<Database["public"]["Tables"]["orders"]["Row"],
          "id" | "order_number" | "user_id" | "booster_id" | "game" | "region" | "mode" |
          "from_rank" | "to_rank" | "from_rank_index" | "to_rank_index" | "add_ons" | "priority" |
          "total_price" | "status" | "created_at" | "updated_at" | "paid_at" | "progress_pct" |
          "eta_at" | "closed_at" | "checkout_selection" | "payment_cents" | "payment_currency" |
          "contact_email" | "discord_handle">
        Relationships: []
      }
      admin_chat_reviews: {
        Row: {
          id: string
          order_id: string
          order_number: string
          message_id: string | null
          message: string | null
          sender_id: string | null
          sender_role: string
          reporter_id: string | null
          reason: "contact" | "credentials" | "payment" | "abuse" | "other"
          created_at: string
          decision: "reviewed" | "dismissed" | null
          reviewed_by: string | null
          reviewed_at: string | null
        }
        Relationships: []
      }
      my_order_tips: {
        Row: {
          id: string
          order_id: string
          recipient: "booster" | "team"
          amount_cents: number
          currency: string
          state: "open" | "processing" | "paid"
        }
        Relationships: []
      }
      account_listings_public: {
        Row: {slug:string;status:import("@/lib/catalog").Listing["status"];price_cents:number;created_at:string;details:Json;game:string;currency:string}
        Relationships: []
      }
      order_payment_issues: {
        Row: {
          hold_id: string | null
          order_id: string | null
          buyer_id: string | null
          work_status: string | null
          captured_cents: number | null
          amount_cents: number | null
          currency: string | null
          reason: string
          action: string
          deadline: string | null
          object_id: string
          updated_at: string
        }
        Relationships: []
      }
      public_stats: {
        Row: {
          active_boosters: number | null
          avg_rating: number | null
          orders_completed: number | null
          orders_total: number | null
          reviews_count: number | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      admin_order_reviews: {
        Args: { _state: string; _offset?: number }
        Returns: { id: string; order_id: string; order_number: string; booster_name: string | null; rating: number; comment: string; created_at: string; state: string; moderated_at: string | null }[]
      }
      moderate_order_review: {
        Args: { _review: string; _expected: string; _decision: string }
        Returns: boolean
      }
      published_order_reviews: {
        Args: { _game?: string | null; _service?: string | null }
        Returns: { id: string; rating: number; comment: string | null; display_name: string | null; created_at: string; game: string; service: string }[]
      }
      public_team_cards: {
        Args: { _profile?: string }
        Returns: { profile_id: string; regions: Database["public"]["Enums"]["order_region"][]; completed: number; rating: number | null; review_count: number }[]
      }
      published_booster_reviews: {
        Args: { _profile: string }
        Returns: { id: string; rating: number; comment: string | null; created_at: string }[]
      }
      my_order_review: {
        Args: { _order_id: string }
        Returns: { rating: number; comment: string | null; state: string }[]
      }
      submit_order_review: {
        Args: { _order_id: string; _rating: number; _comment: string | null }
        Returns: Database["public"]["Functions"]["my_order_review"]["Returns"]
      }
      public_team_stats: {
        Args: { _profile?: string }
        Returns: { profile_id: string; regions: Database["public"]["Enums"]["order_region"][]; completed: number }[]
      }
      order_has_login: { Args: {_order_id:string}; Returns:boolean }
      set_order_typing: { Args: {_order_id:string;_active:boolean}; Returns:undefined }
      admin_alert_settings: { Args: Record<PropertyKey, never>; Returns: Json }
      set_admin_alert: { Args: {_topic:string; _channel:string; _enabled:boolean}; Returns:undefined }
      test_admin_alert: { Args: {_endpoint?:string | null}; Returns:undefined }
      booster_alert_settings: { Args: Record<never,never>; Returns:Json }
      set_booster_alert: { Args: {_key:string;_enabled:boolean}; Returns:Json }
      booster_push_enabled: { Args: {_endpoint:string};Returns:boolean }
      register_booster_push: { Args: {_endpoint:string;_p256dh:string;_auth:string};Returns:undefined }
      remove_booster_push: { Args: {_endpoint:string};Returns:undefined }
      test_booster_alert: { Args: {_endpoint:string}; Returns:undefined }
      admin_ticket_context: {
        Args: {_thread_id:string}
        Returns: { email:string|null; order_id:string|null; order_number:string|null; summary:string|null; linked:boolean; first_question:string|null }[]
      }
      register_admin_push: { Args: {_endpoint:string;_p256dh:string;_auth:string};Returns:undefined }
      remove_admin_push: { Args: {_endpoint:string};Returns:undefined }
      admin_push_enabled: { Args: {_endpoint:string};Returns:boolean }
      edit_order_message: {
        Args: {_message_id:string;_message:string;_expected_edit:string|null}
        Returns: "sent" | "contact" | "credentials" | "payment" | "abuse" | "outdated"
      }
      send_order_message: {
        Args: { _order_id: string; _message: string; _reply_to?:string; _request_admin?:boolean }
        Returns: "sent" | "contact" | "credentials" | "payment" | "abuse"
      }
      report_order_message: {
        Args: { _message_id: string; _reason: Database["public"]["Views"]["admin_chat_reviews"]["Row"]["reason"] }
        Returns: undefined
      }
      review_chat_flag: {
        Args: { _flag_id: string; _decision: "reviewed" | "dismissed" }
        Returns: undefined
      }
      admin_booster_payouts: {
        Args: Record<never, never>
        Returns: {
          id: string
          booster_id: string
          booster_name: string | null
          order_id: string
          order_number: string | null
          gross_amount: number
          net_amount: number
          created_at: string
          paid_at: string | null
          state: "pending" | "held" | "paid"
          proof: string | null
          payout_id: string | null
          reference: string | null
          payout_amount: number | null
          recorded_by: string | null
        }[]
      }
      record_booster_payout: {
        Args: { _booster: string; _earnings: string[]; _expected_cents: number; _reference: string }
        Returns: string
      }
      admin_order_tips: {
        Args: Record<never, never>
        Returns: {
          id: string
          order_id: string
          order_number: string
          booster_id: string | null
          booster_name: string | null
          recipient: "booster" | "team"
          amount_cents: number
          currency: string
          paid_at: string
          intent_id: string
          decision: "kept" | "approved" | null
          payout_reference: string | null
          on_hold: boolean
        }[]
      }
      review_order_tip: {
        Args: { tid: string; action: "kept" | "approved" | "sent"; reference?: string }
        Returns: undefined
      }
      save_account_listing: {Args: {payload:Json}; Returns: undefined}
      review_payment_hold: {
        Args: { hold_id: string; decision: string; review_note: string }
        Returns: undefined
      }
      activate_membership:
        | { Args: { _user_id: string }; Returns: undefined }
        | { Args: { _tier?: number; _user_id: string }; Returns: undefined }
      approve_booster_for_regions: {
        Args: {_application_id:string;_regions:Database["public"]["Enums"]["order_region"][]}
        Returns: undefined
      }
      record_order_status: {
        Args: { _order_id: string; _status: string; _note?: string }
        Returns: undefined
      }
      set_booster_region: {
        Args: {_user_id:string;_region:Database["public"]["Enums"]["order_region"];_enabled:boolean}
        Returns: undefined
      }
      approve_booster_application: {
        Args: { _application_id: string; _note?: string }
        Returns: undefined
      }
      award_cashback: { Args: { _order_id: string }; Returns: number }
      award_referral_credit: { Args: { _order_id: string }; Returns: number }
      award_tokens: {
        Args: {
          _amount_eur: number
          _order_id: string
          _reason: string
          _user_id: string
        }
        Returns: number
      }
      cancel_membership: { Args: { _user_id: string }; Returns: undefined }
      claim_order: { Args: { _order_id: string }; Returns: undefined }
      admin_completion_boosters: {
        Args: { _order_id: string }
        Returns: { user_id: string; display_name: string }[]
      }
      admin_complete_order: {
        Args: { _order_id: string; _expected_booster: string | null; _booster_id: string | null; _manual: boolean; _message: string; _image_path: string | null }
        Returns: string
      }
      booster_complete_order: {
        Args: { _order_id: string; _message: string; _image_path: string }
        Returns: string
      }
      complete_order_with_payout: {
        Args: { _order_id: string }
        Returns: number
      }
      create_invite_code: {
        Args: { _expires_at: string; _note?: string; _target_role: string }
        Returns: string
      }
      ensure_current_owner_code: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      expire_membership: {
        Args: { _note?: string; _status?: string; _user_id: string }
        Returns: undefined
      }
      get_order_credentials: {
        Args: { _order_id: string }
        Returns: {
          account_password: string
          account_username: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      link_membership_subscription: {
        Args: {
          _customer_id: string
          _subscription_id: string
          _user_id: string
        }
        Returns: undefined
      }
      lookup_checkout_code: {
        Args: { _code: string }
        Returns: {
          kind: "friend" | "promo"
          discount_percent: number
          valid: boolean
          reason: string | null
        }[]
      }
      lookup_friend_code: {
        Args: { _code: string }
        Returns: {
          code: string
          discount_percent: number
          valid: boolean
        }[]
      }
      mark_membership_past_due: {
        Args: { _note?: string; _user_id: string }
        Returns: undefined
      }
      redeem_admin_code: { Args: { _code: string }; Returns: boolean }
      redeem_friend_code: {
        Args: { _code: string; _order_id: string; _redeemer: string }
        Returns: number
      }
      redeem_owner_monthly_code: { Args: { _code: string }; Returns: boolean }
      redeem_tokens: {
        Args: {
          _delivery_info: Json
          _reward_id: string
          _reward_label: string
          _tokens: number
        }
        Returns: string
      }
      reject_booster_application: {
        Args: { _application_id: string; _note?: string }
        Returns: undefined
      }
      release_order: {
        Args: { _order_id: string }
        Returns: undefined
      }
      renew_membership: {
        Args: {
          _period_end: string
          _subscription_id?: string
          _tier: number
          _user_id: string
        }
        Returns: undefined
      }
      set_membership_cancel_at_period_end: {
        Args: { _cancel: boolean; _user_id: string }
        Returns: undefined
      }
      spend_credits: {
        Args: { _amount: number; _order_id: string; _user_id: string }
        Returns: number
      }
    }
    Enums: {
      app_role: "customer" | "booster" | "admin" | "owner" | "support"
      booster_application_status: "pending" | "approved" | "rejected"
      order_game: "valorant" | "cs2"
      order_mode: "solo" | "duo"
      order_region: "EU" | "NA"
      order_status:
        | "pending"
        | "paid"
        | "in_progress"
        | "completed"
        | "cancelled"
        | "refunded"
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
      app_role: ["customer", "booster", "admin", "owner", "support"],
      booster_application_status: ["pending", "approved", "rejected"],
      order_game: ["valorant", "cs2"],
      order_mode: ["solo", "duo"],
      order_region: ["EU", "NA"],
      order_status: [
        "pending",
        "paid",
        "in_progress",
        "completed",
        "cancelled",
        "refunded",
      ],
    },
  },
} as const
