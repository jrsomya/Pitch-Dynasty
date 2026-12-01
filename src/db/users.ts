import { db, isSqlConfigured } from './index.ts';
import { users } from './schema.ts';

export async function getOrCreateUser(params: {
  uid: string;
  email: string;
  displayName?: string;
  photoUrl?: string;
}) {
  if (!isSqlConfigured()) {
    return null;
  }
  try {
    const result = await db
      .insert(users)
      .values({
        uid: params.uid,
        email: params.email,
        displayName: params.displayName || params.email.split('@')[0] || 'Manager',
        photoUrl: params.photoUrl || '',
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: params.email,
          displayName: params.displayName || params.email.split('@')[0] || 'Manager',
          photoUrl: params.photoUrl || '',
          updatedAt: new Date(),
        },
      })
      .returning();
    return result[0] ?? null;
  } catch (error) {
    console.error('SQL user upsert failed:', error);
    throw new Error('Failed to synchronize player profile to SQL database.', { cause: error });
  }
}
