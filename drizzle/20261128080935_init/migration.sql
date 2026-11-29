CREATE TYPE "bathroom_lock" AS ENUM('key', 'code');--> statement-breakpoint
CREATE TYPE "cafe_location_type" AS ENUM('cafe', 'restaurant', 'coworking space', 'patio', 'other');--> statement-breakpoint
CREATE TABLE "cafes" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "cafes_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"public_id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"created_by_user_id" integer,
	"updated_by_user_id" integer,
	"name" varchar(255) NOT NULL,
	"address" varchar(500) NOT NULL,
	"latitude" double precision NOT NULL,
	"longitude" double precision NOT NULL,
	"location_type" "cafe_location_type" NOT NULL,
	"wifi_available" boolean DEFAULT false NOT NULL,
	"wifi_name" varchar(255) DEFAULT '' NOT NULL,
	"wifi_password" varchar(255) DEFAULT '' NOT NULL,
	"wifi_fast" boolean DEFAULT false NOT NULL,
	"outlet" boolean DEFAULT false NOT NULL,
	"bathroom_available" boolean DEFAULT false NOT NULL,
	"bathroom_clean" boolean DEFAULT false NOT NULL,
	"bathroom_lock" "bathroom_lock",
	"seating" boolean DEFAULT false NOT NULL,
	"clean" boolean DEFAULT false NOT NULL,
	"busy_morning" boolean DEFAULT false NOT NULL,
	"busy_afternoon" boolean DEFAULT false NOT NULL,
	"busy_evening" boolean DEFAULT false NOT NULL,
	"parking" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp,
	"created_at" timestamp DEFAULT now(),
	"deleted_at" timestamp,
	CONSTRAINT "cafes_latitude_check" CHECK ("latitude" >= -90 AND "latitude" <= 90),
	CONSTRAINT "cafes_longitude_check" CHECK ("longitude" >= -180 AND "longitude" <= 180)
);
--> statement-breakpoint
CREATE TABLE "refresh_tokens" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "refresh_tokens_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"user_id" integer NOT NULL,
	"jti" uuid NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "user_favorite_cafes" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "user_favorite_cafes_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"user_id" integer NOT NULL,
	"cafe_id" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "users_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"public_id" uuid DEFAULT gen_random_uuid() NOT NULL CONSTRAINT "unique_user" UNIQUE,
	"name" varchar(255) NOT NULL,
	"email" varchar(255) NOT NULL CONSTRAINT "unique_user_email" UNIQUE,
	"google_sub" varchar(255) UNIQUE,
	"image" varchar(2048),
	"preferences" jsonb DEFAULT '{"colorMode":"light","displayName":"","performanceMode":false}' NOT NULL,
	"updated_at" timestamp,
	"created_at" timestamp DEFAULT now(),
	"deleted_at" timestamp
);
--> statement-breakpoint
CREATE UNIQUE INDEX "cafes_public_id_unique" ON "cafes" ("public_id");--> statement-breakpoint
CREATE INDEX "cafes_created_by_user_id_idx" ON "cafes" ("created_by_user_id");--> statement-breakpoint
CREATE INDEX "cafes_coordinates_idx" ON "cafes" ("latitude","longitude");--> statement-breakpoint
CREATE UNIQUE INDEX "refresh_tokens_jti_unique" ON "refresh_tokens" ("jti");--> statement-breakpoint
CREATE INDEX "refresh_tokens_user_id_idx" ON "refresh_tokens" ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "user_favorite_cafes_user_cafe_unique" ON "user_favorite_cafes" ("user_id","cafe_id");--> statement-breakpoint
CREATE INDEX "user_favorite_cafes_cafe_id_idx" ON "user_favorite_cafes" ("cafe_id");--> statement-breakpoint
ALTER TABLE "cafes" ADD CONSTRAINT "cafes_created_by_user_id_users_id_fkey" FOREIGN KEY ("created_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "cafes" ADD CONSTRAINT "cafes_updated_by_user_id_users_id_fkey" FOREIGN KEY ("updated_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL;--> statement-breakpoint
ALTER TABLE "refresh_tokens" ADD CONSTRAINT "refresh_tokens_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "user_favorite_cafes" ADD CONSTRAINT "user_favorite_cafes_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "user_favorite_cafes" ADD CONSTRAINT "user_favorite_cafes_cafe_id_cafes_id_fkey" FOREIGN KEY ("cafe_id") REFERENCES "cafes"("id") ON DELETE CASCADE;