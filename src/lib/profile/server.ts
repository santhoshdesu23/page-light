import { getUserProfilesCollection } from "@/lib/mongodb";
import {
  DEFAULT_USER_PROFILE_PREFERENCES,
  type UserProfileDoc,
  type UserProfileDTO,
} from "./types";
import type { ValidatedProfilePatch } from "./validation";

export function toUserProfileDTO(doc: UserProfileDoc): UserProfileDTO {
  return {
    userId: doc.userId,
    displayName: doc.displayName,
    bio: doc.bio,
    avatarPreset: doc.avatarPreset,
    favoriteGenres: doc.favoriteGenres,
    preferences: {
      ...DEFAULT_USER_PROFILE_PREFERENCES,
      ...doc.preferences,
    },
    createdAt:
      doc.createdAt instanceof Date
        ? doc.createdAt.toISOString()
        : String(doc.createdAt),
    updatedAt:
      doc.updatedAt instanceof Date
        ? doc.updatedAt.toISOString()
        : String(doc.updatedAt),
  };
}

export async function getOrCreateUserProfile(input: {
  userId: string;
  fallbackDisplayName: string;
}): Promise<UserProfileDTO> {
  const collection = await getUserProfilesCollection();
  const existing = await collection.findOne({ userId: input.userId });
  if (existing) {
    return toUserProfileDTO(existing);
  }

  const now = new Date();
  const doc: UserProfileDoc = {
    userId: input.userId,
    displayName: input.fallbackDisplayName.trim().slice(0, 60) || "PageLight Reader",
    bio: "",
    avatarPreset: "forest",
    favoriteGenres: [],
    preferences: { ...DEFAULT_USER_PROFILE_PREFERENCES },
    createdAt: now,
    updatedAt: now,
  };

  try {
    await collection.insertOne(doc);
    return toUserProfileDTO(doc);
  } catch {
    // Handle race condition on unique userId index
    const retried = await collection.findOne({ userId: input.userId });
    if (retried) return toUserProfileDTO(retried);
    throw new Error("Failed to initialize user profile.");
  }
}

export async function updateUserProfile(
  userId: string,
  fallbackDisplayName: string,
  patch: ValidatedProfilePatch
): Promise<UserProfileDTO> {
  const current = await getOrCreateUserProfile({
    userId,
    fallbackDisplayName,
  });
  const collection = await getUserProfilesCollection();

  const nextPreferences = patch.preferences
    ? { ...current.preferences, ...patch.preferences }
    : current.preferences;

  const updateFields: Partial<UserProfileDoc> = {
    updatedAt: new Date(),
  };

  if (patch.displayName !== undefined) {
    updateFields.displayName = patch.displayName;
  }
  if (patch.bio !== undefined) {
    updateFields.bio = patch.bio;
  }
  if (patch.avatarPreset !== undefined) {
    updateFields.avatarPreset = patch.avatarPreset;
  }
  if (patch.favoriteGenres !== undefined) {
    updateFields.favoriteGenres = patch.favoriteGenres;
  }
  if (patch.preferences !== undefined) {
    updateFields.preferences = nextPreferences;
  }

  const updated = await collection.findOneAndUpdate(
    { userId },
    { $set: updateFields },
    { returnDocument: "after" }
  );

  if (!updated) {
    throw new Error("User profile not found after update.");
  }

  return toUserProfileDTO(updated);
}

/**
 * Transfers profile metadata when an anonymous/guest Better Auth user
 * upgrades to or links with a registered account, preventing duplicate records.
 */
export async function migrateAnonymousUserProfile(input: {
  anonymousUserId: string;
  newUserId: string;
  newDisplayName?: string | null;
}): Promise<void> {
  const collection = await getUserProfilesCollection();
  const [anonProfile, targetProfile] = await Promise.all([
    collection.findOne({ userId: input.anonymousUserId }),
    collection.findOne({ userId: input.newUserId }),
  ]);

  if (!anonProfile) {
    return;
  }

  const now = new Date();

  if (!targetProfile) {
    await collection.updateOne(
      { userId: input.anonymousUserId },
      {
        $set: {
          userId: input.newUserId,
          displayName:
            input.newDisplayName?.trim() || anonProfile.displayName,
          updatedAt: now,
        },
      }
    );
    return;
  }

  const mergedGenres = Array.from(
    new Set([...targetProfile.favoriteGenres, ...anonProfile.favoriteGenres])
  );

  await collection.updateOne(
    { userId: input.newUserId },
    {
      $set: {
        favoriteGenres: mergedGenres,
        bio: targetProfile.bio || anonProfile.bio,
        preferences: {
          ...anonProfile.preferences,
          ...targetProfile.preferences,
        },
        updatedAt: now,
      },
    }
  );

  await collection.deleteOne({ userId: input.anonymousUserId });
}
