-- CreateTable
CREATE TABLE "season_participations" (
    "id" TEXT NOT NULL,
    "league_membership_id" TEXT NOT NULL,
    "nfl_season_year" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "season_participations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "season_participations_league_membership_id_nfl_season_year_key" ON "season_participations"("league_membership_id", "nfl_season_year");

-- AddForeignKey
ALTER TABLE "season_participations" ADD CONSTRAINT "season_participations_league_membership_id_fkey" FOREIGN KEY ("league_membership_id") REFERENCES "league_memberships"("id") ON DELETE CASCADE ON UPDATE CASCADE;
