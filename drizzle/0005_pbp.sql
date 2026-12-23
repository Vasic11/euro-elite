CREATE TABLE "game_pbp" (
	"season_code" text NOT NULL,
	"game_code" integer NOT NULL,
	"format" smallint NOT NULL,
	"events" jsonb NOT NULL,
	"lineups_ok" boolean NOT NULL,
	"synced_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "game_pbp_season_code_game_code_pk" PRIMARY KEY("season_code","game_code")
);
--> statement-breakpoint
CREATE TABLE "player_game_periods" (
	"season_code" text NOT NULL,
	"game_code" integer NOT NULL,
	"person_code" text NOT NULL,
	"period" smallint NOT NULL,
	"club_code" text NOT NULL,
	"seconds" smallint NOT NULL,
	"points" smallint NOT NULL,
	"fg2_made" smallint NOT NULL,
	"fg2_att" smallint NOT NULL,
	"fg3_made" smallint NOT NULL,
	"fg3_att" smallint NOT NULL,
	"ft_made" smallint NOT NULL,
	"ft_att" smallint NOT NULL,
	"reb" smallint NOT NULL,
	"ast" smallint NOT NULL,
	"tov" smallint NOT NULL,
	"plus_minus" smallint NOT NULL,
	CONSTRAINT "player_game_periods_season_code_game_code_person_code_period_pk" PRIMARY KEY("season_code","game_code","person_code","period"),
	CONSTRAINT "player_game_periods_period_check" CHECK ("player_game_periods"."period" IN (1, 2, 3, 4, 5, 9))
);
--> statement-breakpoint
CREATE TABLE "shots" (
	"season_code" text NOT NULL,
	"game_code" integer NOT NULL,
	"num" smallint NOT NULL,
	"person_code" text NOT NULL,
	"club_code" text NOT NULL,
	"period" smallint NOT NULL,
	"sec" smallint NOT NULL,
	"x" smallint NOT NULL,
	"y" smallint NOT NULL,
	"points" smallint NOT NULL,
	"made" boolean NOT NULL,
	"fastbreak" boolean NOT NULL,
	"second_chance" boolean NOT NULL,
	"off_turnover" boolean NOT NULL,
	CONSTRAINT "shots_season_code_game_code_num_pk" PRIMARY KEY("season_code","game_code","num")
);
--> statement-breakpoint
ALTER TABLE "game_pbp" ADD CONSTRAINT "game_pbp_game_fk" FOREIGN KEY ("season_code","game_code") REFERENCES "public"."games"("season_code","game_code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_game_periods" ADD CONSTRAINT "player_game_periods_person_code_people_code_fk" FOREIGN KEY ("person_code") REFERENCES "public"."people"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_game_periods" ADD CONSTRAINT "player_game_periods_club_code_clubs_code_fk" FOREIGN KEY ("club_code") REFERENCES "public"."clubs"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "player_game_periods" ADD CONSTRAINT "player_game_periods_game_fk" FOREIGN KEY ("season_code","game_code") REFERENCES "public"."games"("season_code","game_code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shots" ADD CONSTRAINT "shots_person_code_people_code_fk" FOREIGN KEY ("person_code") REFERENCES "public"."people"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shots" ADD CONSTRAINT "shots_club_code_clubs_code_fk" FOREIGN KEY ("club_code") REFERENCES "public"."clubs"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shots" ADD CONSTRAINT "shots_game_fk" FOREIGN KEY ("season_code","game_code") REFERENCES "public"."games"("season_code","game_code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "player_game_periods_person_idx" ON "player_game_periods" USING btree ("person_code","season_code");--> statement-breakpoint
CREATE INDEX "shots_person_idx" ON "shots" USING btree ("person_code","season_code");