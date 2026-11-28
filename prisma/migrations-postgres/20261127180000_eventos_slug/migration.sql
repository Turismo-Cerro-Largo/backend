ALTER TABLE "evento" ADD COLUMN "slug" VARCHAR(180);
CREATE UNIQUE INDEX "evento_slug_key" ON "evento"("slug");
