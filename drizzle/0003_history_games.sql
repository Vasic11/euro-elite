CREATE TABLE "history_games" (
	"season_code" text NOT NULL,
	"game_code" integer NOT NULL,
	"phase" text NOT NULL,
	"stage" text,
	"round" smallint NOT NULL,
	"utc_date" timestamp with time zone NOT NULL,
	"home_club_code" text NOT NULL,
	"away_club_code" text NOT NULL,
	"home_score" smallint NOT NULL,
	"away_score" smallint NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "history_games_season_code_game_code_pk" PRIMARY KEY("season_code","game_code")
);
