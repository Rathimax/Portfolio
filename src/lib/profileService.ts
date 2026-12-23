import {
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
import { db, isFirebaseConfigured } from "@/lib/firebase";

export const DEFAULT_PROFILE_PHOTO = "/images/profile-2.jpeg";
const PROFILE_DOC_PATH = ["siteSettings", "profile"] as const;

export interface ProfilePhotoState {
  /** URL or data URL to render */
  photoUrl: string;
  /** True if loaded from Firestore (already cropped/centered), false if default static photo */
  isCustom: boolean;
}

/**
 * Subscribe to the portfolio profile photo in real time.
 * Falls back cleanly to the static default photo if unconfigured or unset.
 */
export function subscribeProfilePhoto(
  onData: (state: ProfilePhotoState) => void
): () => void {
  if (!isFirebaseConfigured || !db) {
    onData({ photoUrl: DEFAULT_PROFILE_PHOTO, isCustom: false });
    return () => {};
  }

  const ref = doc(db, PROFILE_DOC_PATH[0], PROFILE_DOC_PATH[1]);
  return onSnapshot(
    ref,
    (snap) => {
      if (snap.exists()) {
        const raw = snap.data().photoUrl;
        if (typeof raw === "string" && raw.trim().length > 0) {
          onData({ photoUrl: raw.trim(), isCustom: true });
          return;
        }
      }
      onData({ photoUrl: DEFAULT_PROFILE_PHOTO, isCustom: false });
    },
    (err) => {
      console.warn("[profileService] Falling back to default photo:", err.message);
      onData({ photoUrl: DEFAULT_PROFILE_PHOTO, isCustom: false });
    }
  );
}

/**
 * Save a cropped/adjusted profile photo (compressed JPEG/WebP data URL or HTTPS URL) to Firestore.
 */
export async function saveProfilePhoto(photoUrl: string): Promise<void> {
  if (!db) throw new Error("Firebase Firestore is not configured.");
  const trimmed = photoUrl.trim();
  if (!trimmed) throw new Error("Profile photo cannot be empty.");
  if (trimmed.length > 450000) {
    throw new Error("Cropped photo is too large. Please try a smaller image.");
  }
  const ref = doc(db, PROFILE_DOC_PATH[0], PROFILE_DOC_PATH[1]);
  await setDoc(ref, {
    photoUrl: trimmed,
    updatedAt: serverTimestamp(),
  });
}

/**
 * Reset the portfolio photo back to the built-in default `/images/profile-2.jpeg`.
 */
export async function resetProfilePhoto(): Promise<void> {
  if (!db) throw new Error("Firebase Firestore is not configured.");
  const ref = doc(db, PROFILE_DOC_PATH[0], PROFILE_DOC_PATH[1]);
  await deleteDoc(ref);
}
