import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  DocumentData,
  QueryDocumentSnapshot,
} from "firebase/firestore";
import {
  ref,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject,
} from "firebase/storage";
import { db, storage, isFirebaseConfigured } from "@/lib/firebase";
import { PortfolioProject, ProjectInput } from "@/types/project";
import { DEFAULT_PROJECTS } from "@/data/defaultProjects";

const PROJECTS_COLLECTION = "projects";

function normalizeProject(snap: QueryDocumentSnapshot<DocumentData>): PortfolioProject {
  const data = snap.data();
  const rawImages = Array.isArray(data.images)
    ? data.images.filter((s: unknown): s is string => typeof s === "string" && s.trim().length > 0)
    : [];
  const coverImage =
    typeof data.image === "string" && data.image.trim().length > 0
      ? data.image.trim()
      : rawImages[0] ?? "";
  const images = rawImages.length > 0 ? rawImages : coverImage ? [coverImage] : [];

  return {
    docId: snap.id,
    legacyId: typeof data.legacyId === "number" ? data.legacyId : undefined,
    title: typeof data.title === "string" ? data.title : "Untitled Project",
    description: typeof data.description === "string" ? data.description : "",
    detailedDescription:
      typeof data.detailedDescription === "string" ? data.detailedDescription : "",
    features: Array.isArray(data.features)
      ? data.features.filter((f: unknown): f is string => typeof f === "string" && f.trim().length > 0)
      : [],
    image: coverImage,
    images,
    tags: Array.isArray(data.tags)
      ? data.tags.filter((t: unknown): t is string => typeof t === "string" && t.trim().length > 0)
      : [],
    githubUrl:
      typeof data.githubUrl === "string" && data.githubUrl.trim().length > 0
        ? data.githubUrl.trim()
        : undefined,
    liveUrl:
      typeof data.liveUrl === "string" && data.liveUrl.trim().length > 0
        ? data.liveUrl.trim()
        : undefined,
    accentHex:
      typeof data.accentHex === "string" && data.accentHex.trim().length > 0
        ? data.accentHex.trim()
        : undefined,
    altHex:
      typeof data.altHex === "string" && data.altHex.trim().length > 0
        ? data.altHex.trim()
        : undefined,
    sortOrder: typeof data.sortOrder === "number" ? data.sortOrder : 0,
    published: data.published !== false,
  };
}

function buildPayload(input: ProjectInput): Record<string, unknown> {
  const cleanImages = input.images
    .map((u) => u.trim())
    .filter((u) => u.length > 0);
  const coverImage = input.image.trim() || cleanImages[0] || "";
  const images =
    cleanImages.length > 0
      ? cleanImages.includes(coverImage)
        ? cleanImages
        : [coverImage, ...cleanImages]
      : coverImage
      ? [coverImage]
      : [];

  const payload: Record<string, unknown> = {
    title: input.title.trim(),
    description: input.description.trim(),
    detailedDescription: (input.detailedDescription ?? "").trim(),
    features: (input.features ?? []).map((f) => f.trim()).filter(Boolean),
    image: coverImage,
    images: images.slice(0, 20),
    tags: input.tags.map((t) => t.trim()).filter(Boolean).slice(0, 12),
    githubUrl: (input.githubUrl ?? "").trim(),
    liveUrl: (input.liveUrl ?? "").trim(),
    accentHex: (input.accentHex ?? "").trim(),
    altHex: (input.altHex ?? "").trim(),
    sortOrder: Number.isFinite(input.sortOrder) ? input.sortOrder : 0,
    published: Boolean(input.published),
    updatedAt: serverTimestamp(),
  };

  if (typeof input.legacyId === "number") {
    payload.legacyId = input.legacyId;
  }

  return payload;
}

/**
 * Subscribe to published projects for the public portfolio.
 * Falls back cleanly to DEFAULT_PROJECTS if Firebase isn't configured,
 * fails to load, or the collection is still empty.
 */
export function subscribePublishedProjects(
  onData: (projects: PortfolioProject[], source: "firebase" | "fallback") => void
): () => void {
  if (!isFirebaseConfigured || !db) {
    onData(DEFAULT_PROJECTS, "fallback");
    return () => {};
  }

  const q = query(
    collection(db, PROJECTS_COLLECTION),
    where("published", "==", true),
    orderBy("sortOrder", "asc")
  );

  const unsubscribe = onSnapshot(
    q,
    (snapshot) => {
      if (snapshot.empty) {
        onData(DEFAULT_PROJECTS, "fallback");
        return;
      }
      const docs = snapshot.docs.map(normalizeProject);
      onData(docs, "firebase");
    },
    (error) => {
      console.warn("[projectsService] Falling back to static projects:", error.message);
      onData(DEFAULT_PROJECTS, "fallback");
    }
  );

  return unsubscribe;
}

/**
 * Subscribe to ALL projects (published + drafts) for the authenticated admin dashboard.
 */
export function subscribeAllProjects(
  onData: (projects: PortfolioProject[]) => void,
  onError?: (err: Error) => void
): () => void {
  if (!db) {
    onData([]);
    return () => {};
  }

  const q = query(collection(db, PROJECTS_COLLECTION), orderBy("sortOrder", "asc"));
  return onSnapshot(
    q,
    (snapshot) => {
      onData(snapshot.docs.map(normalizeProject));
    },
    (err) => {
      onError?.(err);
    }
  );
}

export async function createProject(input: ProjectInput): Promise<string> {
  if (!db) throw new Error("Firebase Firestore is not configured.");
  const payload = buildPayload(input);
  payload.createdAt = serverTimestamp();
  const docRef = await addDoc(collection(db, PROJECTS_COLLECTION), payload);
  return docRef.id;
}

export async function updateProject(docId: string, input: ProjectInput): Promise<void> {
  if (!db) throw new Error("Firebase Firestore is not configured.");
  const payload = buildPayload(input);
  await updateDoc(doc(db, PROJECTS_COLLECTION, docId), payload);
}

export async function deleteProject(docId: string): Promise<void> {
  if (!db) throw new Error("Firebase Firestore is not configured.");
  await deleteDoc(doc(db, PROJECTS_COLLECTION, docId));
}

export async function reorderProjects(ordered: PortfolioProject[]): Promise<void> {
  if (!db) throw new Error("Firebase Firestore is not configured.");
  // Commit in small chunks to stay well under Firestore's per-request rules expression limit
  const CHUNK_SIZE = 5;
  for (let i = 0; i < ordered.length; i += CHUNK_SIZE) {
    const batch = writeBatch(db);
    ordered.slice(i, i + CHUNK_SIZE).forEach((proj, offset) => {
      batch.update(doc(db, PROJECTS_COLLECTION, proj.docId), {
        sortOrder: i + offset,
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  }
}

/**
 * One-click seed of the existing portfolio projects into Firestore.
 * Skips any project whose title already exists in Firestore.
 */
export async function seedDefaultProjects(): Promise<{ added: number; skipped: number }> {
  if (!db) throw new Error("Firebase Firestore is not configured.");

  const existingSnap = await getDocs(collection(db, PROJECTS_COLLECTION));
  const existingTitles = new Set(
    existingSnap.docs.map((d) => String(d.data().title ?? "").trim().toLowerCase())
  );

  let added = 0;
  let skipped = 0;
  const startOrder = existingSnap.size;
  const toCreate: Array<Record<string, unknown>> = [];

  DEFAULT_PROJECTS.forEach((proj, idx) => {
    if (existingTitles.has(proj.title.trim().toLowerCase())) {
      skipped += 1;
      return;
    }
    const { docId: _ignored, ...rest } = proj;
    const payload = buildPayload({
      ...rest,
      sortOrder: existingSnap.empty ? proj.sortOrder : startOrder + idx,
    });
    payload.createdAt = serverTimestamp();
    toCreate.push(payload);
    added += 1;
  });

  // Write individually so each project passes Firestore rules independently
  // and never exceeds the per-request expression evaluation limit.
  for (const payload of toCreate) {
    await addDoc(collection(db, PROJECTS_COLLECTION), payload);
  }

  return { added, skipped };
}

/**
 * Upload an image file to Firebase Storage under `projects/<timestamp>-<safeName>`.
 * Calls `onProgress` with 0..100 percentage.
 */
export async function uploadProjectImage(
  file: File,
  onProgress?: (percent: number) => void
): Promise<string> {
  if (!storage) {
    throw new Error("Firebase Storage is not configured.");
  }
  if (!file.type.startsWith("image/")) {
    throw new Error("Please select an image file.");
  }
  if (file.size >= 10 * 1024 * 1024) {
    throw new Error("Image must be smaller than 10 MB.");
  }

  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").toLowerCase();
  const storageRef = ref(storage, `projects/${Date.now()}-${safeName}`);
  const task = uploadBytesResumable(storageRef, file, {
    contentType: file.type,
    cacheControl: "public,max-age=31536000,immutable",
  });

  return new Promise((resolve, reject) => {
    task.on(
      "state_changed",
      (snapshot) => {
        if (snapshot.totalBytes > 0) {
          onProgress?.(Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100));
        }
      },
      (err) => {
        reject(err);
      },
      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          resolve(url);
        } catch (err) {
          reject(err);
        }
      }
    );
  });
}

/**
 * Best-effort delete of a Firebase Storage image URL (silently ignores external/local URLs).
 */
export async function tryDeleteStorageImage(url: string): Promise<void> {
  if (!storage || !url.includes("firebasestorage.googleapis.com")) return;
  try {
    const fileRef = ref(storage, url);
    await deleteObject(fileRef);
  } catch {
    // Non-fatal: file may already be deleted or external
  }
}
