import { and, eq, getColumns, isNull } from "drizzle-orm";
import { db } from "../../db/index.ts";
import { type InsertPublicUser, type InsertUser, userTable } from "../../db/schemas/user.schema.ts";

const { googleSub: _googleSub, ...publicUserColumns } = getColumns(userTable);

export const getUserById = async (userId: number) => {
  try {
    return await db.query.userTable.findFirst({
      columns: { googleSub: false },
      where: { id: userId },
    });
  } catch (error) {
    throw new Error("Error getting user", { cause: error });
  }
};

export const getUserByEmail = async (email?: string) => {
  if (!email) return;
  try {
    return await db.query.userTable.findFirst({ where: { email } });
  } catch (error) {
    throw new Error("Error getting user", { cause: error });
  }
};

export const getUserByGoogleSub = (googleSub: string) =>
  db.query.userTable.findFirst({ where: { googleSub } });

/**
 * Creates the Google user, or links a verified email to the unlinked account it belongs to (seeded users).
 * Reads back by Google ID, so a concurrent first login sees the same row.
 */
export const insertGoogleUser = async (
  user: Pick<InsertUser, "email" | "name" | "image"> & { googleSub: string },
) => {
  // No conflict target: a concurrent login can collide on email or Google ID.
  await db.insert(userTable).values(user).onConflictDoNothing();
  await db
    .update(userTable)
    .set({ googleSub: user.googleSub })
    .where(and(eq(userTable.email, user.email), isNull(userTable.googleSub)));
  return getUserByGoogleSub(user.googleSub);
};

// TODO: validate the update body with zod, like cafe.validation.ts
export const updateUser = async (userId: number, updatedUser: InsertPublicUser) => {
  // Only profile fields; identity fields (email, Google ID) never change from the client.
  const { name, image, preferences } = updatedUser;
  try {
    return await db
      .update(userTable)
      .set({ name, image, preferences })
      .where(eq(userTable.id, userId))
      .returning(publicUserColumns);
  } catch (error) {
    throw new Error("Error updating user", { cause: error });
  }
};
