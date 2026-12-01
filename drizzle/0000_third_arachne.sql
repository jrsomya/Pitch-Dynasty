CREATE TABLE "club_actions_log" (
	"id" serial PRIMARY KEY NOT NULL,
	"room_code" text NOT NULL,
	"club_id" text NOT NULL,
	"actor_uid" text NOT NULL,
	"action_type" text NOT NULL,
	"payload_json" jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "clubs" (
	"id" serial PRIMARY KEY NOT NULL,
	"room_code" text NOT NULL,
	"club_id" text NOT NULL,
	"owner_uid" text DEFAULT '' NOT NULL,
	"is_human" boolean DEFAULT false NOT NULL,
	"brother_slot" integer,
	"name" text NOT NULL,
	"short_code" text NOT NULL,
	"public_stats_json" jsonb NOT NULL,
	"private_state_json" jsonb NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "room_players" (
	"id" serial PRIMARY KEY NOT NULL,
	"room_code" text NOT NULL,
	"user_uid" text NOT NULL,
	"display_name" text NOT NULL,
	"photo_url" text DEFAULT '' NOT NULL,
	"brother_slot" integer NOT NULL,
	"club_id" text NOT NULL,
	"online" boolean DEFAULT true NOT NULL,
	"last_seen_at" timestamp DEFAULT now() NOT NULL,
	"joined_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "rooms" (
	"id" serial PRIMARY KEY NOT NULL,
	"room_code" text NOT NULL,
	"name" text NOT NULL,
	"host_uid" text NOT NULL,
	"status" text DEFAULT 'LOBBY' NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"current_matchweek" integer DEFAULT 1 NOT NULL,
	"total_matchweeks" integer DEFAULT 10 NOT NULL,
	"league_config_json" jsonb NOT NULL,
	"fixtures_json" jsonb NOT NULL,
	"market_pool_json" jsonb NOT NULL,
	"trade_offers_json" jsonb NOT NULL,
	"maverick_feed_json" jsonb NOT NULL,
	"season_history_json" jsonb NOT NULL,
	"rivalry_history_json" jsonb NOT NULL,
	"last_season_summary_json" jsonb,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "rooms_room_code_unique" UNIQUE("room_code")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" serial PRIMARY KEY NOT NULL,
	"uid" text NOT NULL,
	"email" text NOT NULL,
	"display_name" text DEFAULT 'Manager' NOT NULL,
	"photo_url" text DEFAULT '' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "users_uid_unique" UNIQUE("uid")
);
--> statement-breakpoint
ALTER TABLE "clubs" ADD CONSTRAINT "clubs_room_code_rooms_room_code_fk" FOREIGN KEY ("room_code") REFERENCES "public"."rooms"("room_code") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "room_players" ADD CONSTRAINT "room_players_room_code_rooms_room_code_fk" FOREIGN KEY ("room_code") REFERENCES "public"."rooms"("room_code") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "clubs_room_club_idx" ON "clubs" USING btree ("room_code","club_id");--> statement-breakpoint
CREATE UNIQUE INDEX "room_players_room_uid_idx" ON "room_players" USING btree ("room_code","user_uid");--> statement-breakpoint
CREATE UNIQUE INDEX "room_players_room_slot_idx" ON "room_players" USING btree ("room_code","brother_slot");