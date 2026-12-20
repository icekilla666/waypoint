ALTER TABLE "places" ADD COLUMN     "article_fetched_at" TIMESTAMPTZ(3),
ADD COLUMN     "article_source_url" TEXT,
ADD COLUMN     "article_text" TEXT;
