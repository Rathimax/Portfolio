import React, { useEffect, useState, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from "firebase/auth";
import {
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  Plus,
  Pencil,
  Trash2,
  Eye,
  EyeOff,
  Loader2,
  LogOut,
  Database,
  Check,
  X,
  ExternalLink,
  Github,
  ShieldAlert,
  Sparkles,
  Image as ImageIcon,
  Clock,
  Menu,
  Sun,
  Moon,
  LayoutGrid,
  Search,
  MoreHorizontal,
  Camera,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import ProjectEditorWizard, {
  ProjectFormState,
} from "@/components/admin/ProjectEditorWizard";
import DeleteProjectModal from "@/components/admin/DeleteProjectModal";
import ProfilePhotoModal from "@/components/admin/ProfilePhotoModal";
import {
  DEFAULT_PROFILE_PHOTO,
  ProfilePhotoState,
  resetProfilePhoto,
  saveProfilePhoto,
  subscribeProfilePhoto,
} from "@/lib/profileService";
import {
  ADMIN_EMAIL,
  auth,
  googleProvider,
  isFirebaseConfigured,
} from "@/lib/firebase";
import {
  createProject,
  updateProject,
  deleteProject,
  reorderProjects,
  seedDefaultProjects,
  subscribeAllProjects,
  uploadProjectImage,
  tryDeleteStorageImage,
} from "@/lib/projectsService";
import { PortfolioProject, ProjectInput } from "@/types/project";

/** Hard 12-hour safety login window (matches server-side Firestore/Storage rules). */
const SESSION_MAX_AGE_MS = 12 * 60 * 60 * 1000;

const EMPTY_FORM: ProjectFormState = {
  title: "",
  description: "",
  detailedDescription: "",
  featuresText: "",
  tagsText: "",
  image: "",
  images: [],
  githubUrl: "",
  liveUrl: "",
  accentHex: "#d4776b",
  altHex: "#0ea5e9",
  published: true,
};

function projectToForm(project: PortfolioProject): ProjectFormState {
  return {
    title: project.title,
    description: project.description,
    detailedDescription: project.detailedDescription ?? "",
    featuresText: (project.features ?? []).join("\n"),
    tagsText: project.tags.join(", "),
    image: project.image,
    images:
      project.images.length > 0
        ? [...project.images]
        : project.image
        ? [project.image]
        : [],
    githubUrl: project.githubUrl ?? "",
    liveUrl: project.liveUrl ?? "",
    accentHex: project.accentHex || "#d4776b",
    altHex: project.altHex || "#0ea5e9",
    published: project.published,
    legacyId: project.legacyId,
  };
}

function formatRemaining(ms: number): string {
  if (ms <= 0) return "Expired";
  const totalMinutes = Math.ceil(ms / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

async function getAuthTimeMs(u: User): Promise<number> {
  try {
    const tokenResult = await u.getIdTokenResult();
    const parsed = Date.parse(tokenResult.authTime);
    if (Number.isFinite(parsed)) return parsed;
  } catch {
    // Fallback to Firebase user metadata
  }
  const metaTime = u.metadata.lastSignInTime
    ? Date.parse(u.metadata.lastSignInTime)
    : NaN;
  return Number.isFinite(metaTime) ? metaTime : Date.now();
}

interface AdminPageProps {
  isDarkMode?: boolean;
  onToggleTheme?: () => void;
}

export default function AdminPage({
  isDarkMode = true,
  onToggleTheme,
}: AdminPageProps) {
  const navigate = useNavigate();

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authTimeMs, setAuthTimeMs] = useState<number | null>(null);
  const [remainingMs, setRemainingMs] = useState<number>(SESSION_MAX_AGE_MS);
  const [signingIn, setSigningIn] = useState(false);

  const [projects, setProjects] = useState<PortfolioProject[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [seeding, setSeeding] = useState(false);
  const [editingDocId, setEditingDocId] = useState<string | null>(null);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [form, setForm] = useState<ProjectFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [projectToDelete, setProjectToDelete] =
    useState<PortfolioProject | null>(null);
  const [deletingProject, setDeletingProject] = useState(false);

  // "Are you sure?" popup state for exiting panel or signing out
  const [exitModal, setExitModal] = useState<"leave" | "signout" | null>(null);
  // Slide-over burger menu drawer state
  const [menuOpen, setMenuOpen] = useState(false);
  // Mobile "..." bottom action sheet state
  const [actionSheetProject, setActionSheetProject] =
    useState<PortfolioProject | null>(null);
  // Portfolio profile photo state + modal
  const [profilePhoto, setProfilePhoto] = useState<ProfilePhotoState>({
    photoUrl: DEFAULT_PROFILE_PHOTO,
    isCustom: false,
  });
  const [photoModalOpen, setPhotoModalOpen] = useState(false);
  // Optional filter controlled from the burger menu or desktop toolbar
  const [visibilityFilter, setVisibilityFilter] = useState<
    "all" | "live" | "draft"
  >("all");
  const [searchQuery, setSearchQuery] = useState("");

  const isAdmin =
    Boolean(user) &&
    user?.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase() &&
    user?.emailVerified === true &&
    (authTimeMs === null || Date.now() - authTimeMs < SESSION_MAX_AGE_MS);

  const expireSession = useCallback(async () => {
    setIsEditorOpen(false);
    setEditingDocId(null);
    setExitModal(null);
    setProjects([]);
    setAuthTimeMs(null);
    setUser(null);
    setAuthError(
      "Your 12-hour admin session has expired for security. Please sign in again with Google."
    );
    if (auth) {
      try {
        await signOut(auth);
      } catch {
        // Already cleared client state
      }
    }
  }, []);

  const ensureActiveSession = useCallback(async (): Promise<boolean> => {
    if (!auth?.currentUser) {
      await expireSession();
      return false;
    }
    const loginTime = authTimeMs ?? (await getAuthTimeMs(auth.currentUser));
    if (Date.now() - loginTime >= SESSION_MAX_AGE_MS) {
      await expireSession();
      return false;
    }
    return true;
  }, [authTimeMs, expireSession]);

  // Listen to Firebase Auth state — immediately revoke non-admin or expired (>12h) sessions
  useEffect(() => {
    if (!auth) {
      setAuthReady(true);
      return;
    }
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      if (!currentUser) {
        setUser(null);
        setAuthTimeMs(null);
        setAuthReady(true);
        return;
      }

      const isOwner =
        currentUser.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase() &&
        currentUser.emailVerified === true;

      if (!isOwner) {
        await signOut(auth);
        setUser(null);
        setAuthTimeMs(null);
        setAuthError(
          "Access denied: this Google account is not authorized for the admin panel."
        );
        setAuthReady(true);
        return;
      }

      const loginTime = await getAuthTimeMs(currentUser);
      const elapsed = Date.now() - loginTime;
      if (elapsed >= SESSION_MAX_AGE_MS) {
        await expireSession();
        setAuthReady(true);
        return;
      }

      setAuthError(null);
      setAuthTimeMs(loginTime);
      setRemainingMs(SESSION_MAX_AGE_MS - elapsed);
      setUser(currentUser);
      setAuthReady(true);
    });
    return () => unsub();
  }, [expireSession]);

  // Live 12-hour countdown + auto kick on expiry or tab refocus
  useEffect(() => {
    if (!user || authTimeMs === null) return;

    const checkSession = () => {
      const left = SESSION_MAX_AGE_MS - (Date.now() - authTimeMs);
      if (left <= 0) {
        void expireSession();
      } else {
        setRemainingMs(left);
      }
    };

    checkSession();
    const interval = window.setInterval(checkSession, 30_000);
    const onVisibility = () => {
      if (document.visibilityState === "visible") checkSession();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [user, authTimeMs, expireSession]);

  // Close exit modal, burger menu, or editor on Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (exitModal) {
          setExitModal(null);
        } else if (actionSheetProject) {
          setActionSheetProject(null);
        } else if (menuOpen) {
          setMenuOpen(false);
        } else if (isEditorOpen && !saving && uploadProgress === null) {
          setIsEditorOpen(false);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [exitModal, actionSheetProject, menuOpen, isEditorOpen, saving, uploadProgress]);

  // Subscribe to current portfolio profile photo
  useEffect(() => {
    const unsub = subscribeProfilePhoto((state) => {
      setProfilePhoto(state);
    });
    return () => unsub();
  }, []);

  // Subscribe to all projects when signed in as active admin
  useEffect(() => {
    if (!isAdmin) {
      setProjects([]);
      return;
    }
    setLoadingProjects(true);
    const unsub = subscribeAllProjects(
      (list) => {
        setProjects(list);
        setLoadingProjects(false);
      },
      (err) => {
        setStatusMessage({
          type: "error",
          text: `Failed to load projects: ${err.message}`,
        });
        setLoadingProjects(false);
      }
    );
    return () => unsub();
  }, [isAdmin]);

  // Auto-dismiss success banners
  useEffect(() => {
    if (statusMessage?.type !== "success") return;
    const t = setTimeout(() => setStatusMessage(null), 4000);
    return () => clearTimeout(t);
  }, [statusMessage]);

  const handleSignIn = async () => {
    if (!auth || !googleProvider) return;
    setAuthError(null);
    setSigningIn(true);
    try {
      const credential = await signInWithPopup(auth, googleProvider);
      const signedInUser = credential.user;
      if (
        signedInUser.email?.toLowerCase() !== ADMIN_EMAIL.toLowerCase() ||
        !signedInUser.emailVerified
      ) {
        await signOut(auth);
        setUser(null);
        setAuthTimeMs(null);
        setAuthError(
          "Access denied: this Google account is not authorized for the admin panel."
        );
        return;
      }

      const loginTime = await getAuthTimeMs(signedInUser);
      setAuthTimeMs(loginTime);
      setRemainingMs(SESSION_MAX_AGE_MS - (Date.now() - loginTime));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Sign-in failed.";
      setAuthError(msg);
    } finally {
      setSigningIn(false);
    }
  };

  const handleConfirmSignOut = async () => {
    setExitModal(null);
    setIsEditorOpen(false);
    setEditingDocId(null);
    setAuthTimeMs(null);
    setAuthError(null);
    if (!auth) return;
    await signOut(auth);
  };

  const handleConfirmLeave = () => {
    setExitModal(null);
    navigate("/");
  };

  const openCreateEditor = () => {
    setEditingDocId(null);
    setForm(EMPTY_FORM);
    setUploadError(null);
    setUploadProgress(null);
    setIsEditorOpen(true);
  };

  const openEditEditor = (project: PortfolioProject) => {
    setEditingDocId(project.docId);
    setForm(projectToForm(project));
    setUploadError(null);
    setUploadProgress(null);
    setIsEditorOpen(true);
  };

  const closeEditor = () => {
    if (saving || uploadProgress !== null) return;
    setIsEditorOpen(false);
    setEditingDocId(null);
    setForm(EMPTY_FORM);
    setUploadError(null);
  };

  const handleSeed = async () => {
    if (!(await ensureActiveSession())) return;
    setSeeding(true);
    setStatusMessage(null);
    try {
      const { added, skipped } = await seedDefaultProjects();
      setStatusMessage({
        type: "success",
        text: `Imported ${added} project${added === 1 ? "" : "s"} into Firestore${
          skipped > 0 ? ` (${skipped} already existed)` : ""
        }.`,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to import projects.";
      setStatusMessage({ type: "error", text: msg });
    } finally {
      setSeeding(false);
    }
  };

  const addImageUrl = (rawUrl: string): boolean => {
    const url = rawUrl.trim();
    if (!url) return false;
    if (
      !url.startsWith("https://") &&
      !url.startsWith("http://") &&
      !url.startsWith("/images/")
    ) {
      setUploadError(
        "Image URL must start with https://, http://, or /images/."
      );
      return false;
    }
    setUploadError(null);
    setForm((prev) => {
      const nextImages = prev.images.includes(url)
        ? prev.images
        : [...prev.images, url];
      return {
        ...prev,
        images: nextImages,
        image: prev.image || url,
      };
    });
    return true;
  };

  const handleUploadFiles = async (files: File[]) => {
    if (!(await ensureActiveSession())) return;
    if (files.length === 0) return;
    setUploadError(null);

    for (const file of files) {
      try {
        setUploadProgress(0);
        const downloadUrl = await uploadProjectImage(file, (pct) => {
          setUploadProgress(pct);
        });
        setForm((prev) => {
          const nextImages = prev.images.includes(downloadUrl)
            ? prev.images
            : [...prev.images, downloadUrl];
          return {
            ...prev,
            images: nextImages,
            image: prev.image || downloadUrl,
          };
        });
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Upload failed.";
        const needsBlaze =
          msg.toLowerCase().includes("storage") ||
          msg.toLowerCase().includes("bucket") ||
          msg.toLowerCase().includes("unauthorized") ||
          msg.toLowerCase().includes("not found");
        setUploadError(
          needsBlaze
            ? `${msg} — Tip: Paste any Cloudinary / GitHub / Unsplash URL below instead.`
            : msg
        );
      } finally {
        setUploadProgress(null);
      }
    }
  };

  const removeImage = (url: string) => {
    setForm((prev) => {
      const remaining = prev.images.filter((item) => item !== url);
      return {
        ...prev,
        images: remaining,
        image: prev.image === url ? remaining[0] ?? "" : prev.image,
      };
    });
  };

  const setCoverImage = (url: string) => {
    setForm((prev) => ({
      ...prev,
      image: url,
      images: [url, ...prev.images.filter((item) => item !== url)],
    }));
  };

  const handleSave = async () => {
    if (!(await ensureActiveSession())) return;
    setStatusMessage(null);

    const title = form.title.trim();
    const description = form.description.trim();
    const cover = form.image.trim() || form.images[0] || "";

    if (!title || !description) {
      setStatusMessage({
        type: "error",
        text: "Title and short description are required.",
      });
      return;
    }
    if (!cover) {
      setStatusMessage({
        type: "error",
        text: "Please upload at least one image or paste a cover image URL.",
      });
      return;
    }

    const images = form.images.length > 0 ? form.images : [cover];
    const orderedImages = [cover, ...images.filter((u) => u !== cover)];

    const existingProject = editingDocId
      ? projects.find((p) => p.docId === editingDocId)
      : undefined;

    const payload: ProjectInput = {
      title,
      description,
      detailedDescription: form.detailedDescription.trim(),
      features: form.featuresText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean),
      tags: form.tagsText
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean),
      image: cover,
      images: orderedImages,
      githubUrl: form.githubUrl.trim(),
      liveUrl: form.liveUrl.trim(),
      accentHex: form.accentHex.trim(),
      altHex: form.altHex.trim(),
      published: form.published,
      sortOrder: existingProject ? existingProject.sortOrder : projects.length,
      ...(typeof form.legacyId === "number" ? { legacyId: form.legacyId } : {}),
    };

    setSaving(true);
    try {
      if (editingDocId) {
        await updateProject(editingDocId, payload);
        setStatusMessage({ type: "success", text: `Updated "${title}".` });
      } else {
        await createProject(payload);
        setStatusMessage({
          type: "success",
          text: `Added "${title}" — it's live!`,
        });
      }
      setIsEditorOpen(false);
      setEditingDocId(null);
      setForm(EMPTY_FORM);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Failed to save project.";
      setStatusMessage({ type: "error", text: msg });
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublished = async (project: PortfolioProject) => {
    if (!(await ensureActiveSession())) return;
    try {
      const { docId, ...rest } = project;
      await updateProject(docId, {
        ...rest,
        published: !project.published,
      });
      setStatusMessage({
        type: "success",
        text: `"${project.title}" is now ${
          !project.published ? "published" : "hidden as draft"
        }.`,
      });
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to update visibility.";
      setStatusMessage({ type: "error", text: msg });
    }
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    if (!(await ensureActiveSession())) return;
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= projects.length) return;
    const next = [...projects];
    const [moved] = next.splice(index, 1);
    next.splice(targetIndex, 0, moved);
    setProjects(next);
    try {
      await reorderProjects(next);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to reorder projects.";
      setStatusMessage({ type: "error", text: msg });
    }
  };

  const handleDelete = async (project: PortfolioProject) => {
    if (!(await ensureActiveSession())) return;
    setDeletingProject(true);
    try {
      await deleteProject(project.docId);
      for (const imgUrl of project.images) {
        await tryDeleteStorageImage(imgUrl);
      }
      setProjectToDelete(null);
      setStatusMessage({ type: "success", text: `Deleted "${project.title}".` });
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to delete project.";
      setStatusMessage({ type: "error", text: msg });
    } finally {
      setDeletingProject(false);
    }
  };

  const handleHideInsteadOfDelete = async (project: PortfolioProject) => {
    if (!(await ensureActiveSession())) return;
    setDeletingProject(true);
    try {
      const { docId, ...rest } = project;
      await updateProject(docId, { ...rest, published: false });
      setProjectToDelete(null);
      setStatusMessage({
        type: "success",
        text: `"${project.title}" hidden as draft safely.`,
      });
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Failed to hide project.";
      setStatusMessage({ type: "error", text: msg });
    } finally {
      setDeletingProject(false);
    }
  };

  const handleSaveProfilePhoto = async (photoUrl: string) => {
    if (!(await ensureActiveSession())) return;
    await saveProfilePhoto(photoUrl);
    setStatusMessage({
      type: "success",
      text: "Portfolio photo updated live!",
    });
  };

  const handleResetProfilePhoto = async () => {
    if (!(await ensureActiveSession())) return;
    await resetProfilePhoto();
    setStatusMessage({
      type: "success",
      text: "Portfolio photo reset to default.",
    });
  };

  // ── Not configured state ──
  if (!isFirebaseConfigured) {
    return (
      <div className="min-h-screen bg-cloud-dancer dark:bg-black text-foreground dotted-background flex items-center justify-center p-5">
        <div className="max-w-md w-full rounded-3xl border border-white/70 dark:border-white/15 bg-white/45 dark:bg-zinc-950/45 backdrop-blur-2xl p-7 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
          <ShieldAlert className="w-10 h-10 text-coral-adaptive mx-auto mb-4" />
          <h1 className="text-2xl font-bold mb-2">Firebase Not Configured</h1>
          <p className="text-sm text-muted-foreground mb-6">
            Add your <code>VITE_FIREBASE_*</code> environment variables in{" "}
            <code>.env.local</code> (and in Vercel Project Settings) to enable
            the admin dashboard.
          </p>
          <Button asChild variant="outline" className="rounded-full">
            <Link to="/">
              <ArrowLeft className="mr-2 h-4 w-4" /> Back to Portfolio
            </Link>
          </Button>
        </div>
      </div>
    );
  }

  // ── Loading auth state ──
  if (!authReady) {
    return (
      <div className="min-h-screen bg-cloud-dancer dark:bg-black text-foreground dotted-background flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-coral-adaptive" />
      </div>
    );
  }

  // ── Signed out / expired / unauthorized ──
  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-cloud-dancer dark:bg-black text-foreground dotted-background flex items-center justify-center p-5">
        <div className="max-w-md w-full rounded-3xl border border-white/70 dark:border-white/15 bg-white/45 dark:bg-zinc-950/45 backdrop-blur-2xl p-7 sm:p-8 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.8)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
          <div className="w-12 h-12 rounded-2xl bg-coral-adaptive/15 text-coral-adaptive flex items-center justify-center mx-auto mb-4">
            <Sparkles className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold mb-2">Portfolio Admin</h1>
          <p className="text-sm text-muted-foreground mb-4">
            Sign in with your authorized Google account to add, edit, reorder,
            or hide projects live.
          </p>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-border/70 bg-background/60 text-[11px] text-muted-foreground mb-6">
            <Clock className="w-3 h-3 text-coral-adaptive" />
            12-hour safety login window
          </div>

          {authError && (
            <div className="mb-5 rounded-2xl border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive leading-relaxed">
              {authError}
            </div>
          )}

          <div className="flex flex-col gap-3">
            <Button
              onClick={handleSignIn}
              disabled={signingIn}
              className="rounded-full h-11 bg-foreground text-background hover:opacity-90 font-semibold"
            >
              {signingIn ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : null}
              Continue with Google
            </Button>

            <Button asChild variant="ghost" className="rounded-full">
              <Link to="/">
                <ArrowLeft className="mr-2 h-4 w-4" /> Back to Portfolio
              </Link>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // ── Main Admin Dashboard ──
  const liveCount = projects.filter((p) => p.published).length;
  const draftCount = projects.length - liveCount;
  const trimmedQuery = searchQuery.trim().toLowerCase();
  const visibleProjects = projects.filter((p) => {
    if (visibilityFilter === "live" && !p.published) return false;
    if (visibilityFilter === "draft" && p.published) return false;
    if (trimmedQuery) {
      const hay = `${p.title} ${p.description} ${p.tags.join(" ")}`.toLowerCase();
      return hay.includes(trimmedQuery);
    }
    return true;
  });
  const canReorder = visibilityFilter === "all" && !trimmedQuery;
  const sessionProgressPct = Math.max(
    0,
    Math.min(100, (remainingMs / SESSION_MAX_AGE_MS) * 100)
  );

  return (
    <div className="min-h-screen bg-cloud-dancer dark:bg-black text-foreground dotted-background pb-[max(3rem,env(safe-area-inset-bottom))]">
      {/* Translucent Frosted Sticky Navbar */}
      <header className="sticky top-0 z-30 border-b border-white/60 dark:border-white/10 bg-white/40 dark:bg-zinc-950/45 backdrop-blur-2xl">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setExitModal("leave")}
              className="hidden md:inline-flex h-8 px-2.5 rounded-full text-muted-foreground hover:text-foreground shrink-0"
              aria-label="Back to portfolio"
            >
              <ArrowLeft className="h-3.5 w-3.5 mr-1.5" />
              Portfolio
            </Button>
            <span className="hidden md:block w-px h-5 bg-black/10 dark:bg-white/10" />
            <h1 className="text-[20px] sm:text-lg font-bold tracking-tight truncate">
              Projects
            </h1>
            <span className="hidden md:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border border-black/10 dark:border-white/10 bg-white/75 dark:bg-white/[0.05] text-[11px] font-medium text-muted-foreground shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              {liveCount}/{projects.length}
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <span
              className="hidden lg:inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-black/10 dark:border-white/10 bg-white/70 dark:bg-white/[0.04] text-[11px] font-medium text-muted-foreground tabular-nums"
              title="Auto sign-out after 12 hours for security"
            >
              <Clock className="h-3 w-3 text-coral-adaptive" />
              {formatRemaining(remainingMs)} left
            </span>

            {onToggleTheme && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={onToggleTheme}
                className="hidden md:inline-flex h-9 w-9 rounded-full"
                aria-label="Toggle theme"
                title={isDarkMode ? "Switch to light mode" : "Switch to dark mode"}
              >
                {isDarkMode ? (
                  <Sun className="h-4 w-4 text-amber-400" />
                ) : (
                  <Moon className="h-4 w-4 text-slate-700" />
                )}
              </Button>
            )}

            <Button
              type="button"
              onClick={openCreateEditor}
              size="sm"
              className="rounded-xl md:rounded-full h-9 px-3.5 sm:px-4 bg-coral hover:bg-coral-deep text-white md:text-black font-semibold text-xs sm:text-[13px] shadow-none"
            >
              <Plus className="mr-1 h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span className="sm:hidden">New</span>
              <span className="hidden sm:inline">New Project</span>
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setMenuOpen(true)}
              className="h-9 w-9 rounded-xl md:rounded-full"
              aria-label="Open admin menu"
              title="Menu"
            >
              <Menu className="h-5 w-5" />
            </Button>
          </div>
        </div>
      </header>

      <main className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-3.5 sm:pt-6 space-y-3 sm:space-y-4">
        {/* Mobile Search + 3 Equal Filter Pills ("B · Image cards" layout) */}
        {projects.length > 0 && (
          <div className="md:hidden space-y-2.5">
            <div className="relative">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search projects"
                className="w-full h-11 px-4 pr-9 rounded-xl border border-white/70 dark:border-white/15 bg-white/40 dark:bg-zinc-950/40 backdrop-blur-xl text-sm placeholder:text-muted-foreground/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] focus:outline-none focus:ring-2 focus:ring-coral/35 focus:border-coral/40 transition-all"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-full text-muted-foreground hover:text-foreground"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { key: "all", label: `All (${projects.length})` },
                  { key: "live", label: `Live (${liveCount})` },
                  { key: "draft", label: `Draft (${draftCount})` },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setVisibilityFilter(opt.key)}
                  className={`h-10 rounded-xl text-xs font-semibold transition-all backdrop-blur-xl ${
                    visibilityFilter === opt.key
                      ? "bg-coral text-white border border-transparent"
                      : "bg-white/40 dark:bg-zinc-950/40 text-foreground/85 border border-white/70 dark:border-white/15"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Desktop Toolbar: Segmented Filter + Search */}
        {projects.length > 0 && (
          <div className="hidden md:flex items-center justify-between gap-4">
            <div className="inline-flex items-center gap-1 p-1 rounded-full border border-white/70 dark:border-white/15 bg-white/40 dark:bg-zinc-950/40 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]">
              {(
                [
                  { key: "all", label: "All", count: projects.length },
                  { key: "live", label: "Live", count: liveCount },
                  { key: "draft", label: "Drafts", count: draftCount },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setVisibilityFilter(opt.key)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ${
                    visibilityFilter === opt.key
                      ? "bg-coral text-black font-semibold"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {opt.label}
                  <span
                    className={`text-[10px] tabular-nums ${
                      visibilityFilter === opt.key
                        ? "text-black/70"
                        : "text-muted-foreground/70"
                    }`}
                  >
                    {opt.count}
                  </span>
                </button>
              ))}
            </div>

            <div className="relative w-72 lg:w-80">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search projects or tags..."
                className="w-full h-9 pl-9 pr-8 rounded-full border border-white/70 dark:border-white/15 bg-white/40 dark:bg-zinc-950/40 backdrop-blur-xl text-xs placeholder:text-muted-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.75)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] focus:outline-none focus:ring-2 focus:ring-coral/40 focus:border-coral/40 transition-all"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 rounded-full text-muted-foreground hover:text-foreground"
                  aria-label="Clear search"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Status Toast Banner */}
        {statusMessage && (
          <div
            className={`rounded-2xl border px-3.5 py-2 text-xs flex items-center justify-between gap-2.5 ${
              statusMessage.type === "success"
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                : "border-destructive/30 bg-destructive/10 text-destructive"
            }`}
          >
            <span className="flex items-center gap-2 min-w-0">
              {statusMessage.type === "success" ? (
                <Check className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <ShieldAlert className="h-3.5 w-3.5 shrink-0" />
              )}
              <span className="break-words">{statusMessage.text}</span>
            </span>
            <button
              onClick={() => setStatusMessage(null)}
              className="p-0.5 opacity-70 hover:opacity-100 shrink-0"
              aria-label="Dismiss message"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* Loading state */}
        {loadingProjects ? (
          <div className="flex flex-col items-center justify-center py-24 text-muted-foreground gap-3">
            <Loader2 className="w-7 h-7 animate-spin text-coral-adaptive" />
            <p className="text-sm">Loading projects...</p>
          </div>
        ) : projects.length === 0 ? (
          /* Empty Firestore state -> One-click import */
          <div className="rounded-3xl border border-dashed border-border bg-white/65 dark:bg-zinc-950/65 backdrop-blur-xl p-7 sm:p-10 text-center">
            <Database className="w-10 h-10 text-coral-adaptive mx-auto mb-3" />
            <h2 className="text-lg sm:text-xl font-bold mb-2">
              Your Firestore database is ready!
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground max-w-md mx-auto mb-6 leading-relaxed">
              Import all 9 existing projects in one click so you can edit,
              reorder, or hide them anytime.
            </p>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 sm:gap-3">
              <Button
                onClick={handleSeed}
                disabled={seeding}
                className="rounded-full bg-coral hover:bg-coral-deep text-black font-semibold px-6 h-10"
              >
                {seeding ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Database className="mr-2 h-4 w-4" />
                )}
                Import Existing 9 Projects
              </Button>
              <Button
                onClick={openCreateEditor}
                variant="outline"
                className="rounded-full h-10"
              >
                <Plus className="mr-2 h-4 w-4" /> Start From Scratch
              </Button>
            </div>
          </div>
        ) : visibleProjects.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-white/50 dark:bg-zinc-950/50 py-12 px-4 text-center">
            <p className="text-sm font-medium text-muted-foreground">
              No {visibilityFilter} projects found.
            </p>
            <button
              type="button"
              onClick={() => setVisibilityFilter("all")}
              className="mt-2 text-xs font-semibold text-coral-adaptive hover:underline"
            >
              Reset filter
            </button>
          </div>
        ) : (
          /* Project Cards: Clean Image Cards on Mobile, Compact Rows on Desktop */
          <div className="space-y-3.5 sm:space-y-2.5">
            {visibleProjects.map((project, index) => (
              <article
                key={project.docId}
                className={`group rounded-2xl border bg-white/35 dark:bg-zinc-950/40 backdrop-blur-xl p-2.5 sm:p-3.5 transition-all duration-200 shadow-[0_8px_24px_-12px_rgba(0,0,0,0.12),inset_0_1px_0_rgba(255,255,255,0.82)] dark:shadow-[0_8px_28px_-12px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,255,255,0.08)] ${
                  project.published
                    ? "border-white/70 dark:border-white/15 hover:border-coral-adaptive/45 hover:bg-white/45 dark:hover:bg-zinc-950/50"
                    : "border-dashed border-black/20 dark:border-white/20 opacity-80 sm:opacity-75 hover:opacity-100"
                }`}
              >
                {/* ── Mobile Card ("B · Image cards") ── */}
                <div className="sm:hidden">
                  <div className="w-full aspect-[16/9] rounded-xl overflow-hidden bg-zinc-900">
                    {project.image ? (
                      <img
                        src={project.image}
                        alt={project.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                        <ImageIcon className="w-6 h-6" />
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-2.5 px-1 pb-0.5">
                    <div className="min-w-0 flex-1">
                      <h3 className="text-[15px] font-bold leading-tight truncate">
                        {project.title}
                      </h3>
                      <p className="text-xs text-muted-foreground truncate mt-0.5">
                        {project.tags[0] ? `${project.tags[0]} · ` : ""}
                        {project.published ? "Live" : "Draft"}
                      </p>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditEditor(project)}
                        className="h-9 px-3.5 rounded-xl border border-white/70 dark:border-white/15 bg-white/55 dark:bg-white/[0.08] backdrop-blur-md hover:bg-white/75 dark:hover:bg-white/[0.14] text-xs font-semibold transition-colors"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setActionSheetProject(project)}
                        className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-foreground/80 hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                        aria-label={`More actions for ${project.title}`}
                      >
                        <MoreHorizontal className="w-5 h-5" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* ── Desktop Horizontal Row Card ── */}
                <div className="hidden sm:flex items-center gap-4">
                  {/* Compact Thumbnail */}
                  <div className="relative w-32 h-[76px] rounded-xl overflow-hidden bg-zinc-900 shrink-0 ring-1 ring-black/10 dark:ring-white/10">
                    {project.image ? (
                      <img
                        src={project.image}
                        alt={project.title}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                        <ImageIcon className="w-4 h-4" />
                      </div>
                    )}
                  </div>

                  {/* Minimal Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-mono text-muted-foreground shrink-0">
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <h3 className="text-[15px] font-semibold truncate">
                        {project.title}
                      </h3>
                      <span
                        className={`hidden md:inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium shrink-0 ${
                          project.published
                            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25"
                            : "bg-black/5 dark:bg-white/10 text-muted-foreground"
                        }`}
                      >
                        {project.published ? "Live" : "Draft"}
                      </span>
                    </div>

                    <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">
                      {project.description}
                    </p>

                    <div className="hidden md:flex items-center gap-1.5 mt-2">
                      {project.tags.slice(0, 3).map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex items-center px-2 py-0.5 rounded-full bg-black/[0.04] dark:bg-white/[0.06] text-[10px] font-medium text-foreground/75 whitespace-nowrap"
                        >
                          {tag}
                        </span>
                      ))}
                      {project.tags.length > 3 && (
                        <span className="text-[10px] text-muted-foreground">
                          +{project.tags.length - 3}
                        </span>
                      )}
                      <span className="text-[10px] text-muted-foreground ml-1">
                        · {project.images.length} img
                        {project.images.length === 1 ? "" : "s"}
                      </span>
                    </div>
                  </div>

                  {/* Desktop inline grouped actions */}
                  <div className="flex items-center gap-2 shrink-0">
                    {(project.githubUrl || project.liveUrl) && (
                      <div className="inline-flex items-center gap-0.5 p-1 rounded-full border border-white/65 dark:border-white/15 bg-white/40 dark:bg-white/[0.05] backdrop-blur-md">
                        {project.githubUrl && (
                          <a
                            href={project.githubUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:text-foreground hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                            title="GitHub"
                            aria-label={`Open ${project.title} on GitHub`}
                          >
                            <Github className="w-3.5 h-3.5" />
                          </a>
                        )}
                        {project.liveUrl && (
                          <a
                            href={project.liveUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground hover:text-foreground hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
                            title="Live demo"
                            aria-label={`Open ${project.title} live demo`}
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    )}

                    <div className="inline-flex items-center gap-0.5 p-1 rounded-full border border-white/65 dark:border-white/15 bg-white/40 dark:bg-white/[0.05] backdrop-blur-md">
                      {canReorder && (
                        <>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 rounded-full"
                            disabled={index === 0}
                            onClick={() => handleMove(index, -1)}
                            title="Move up"
                            aria-label={`Move ${project.title} up`}
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 rounded-full"
                            disabled={index === visibleProjects.length - 1}
                            onClick={() => handleMove(index, 1)}
                            title="Move down"
                            aria-label={`Move ${project.title} down`}
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </Button>
                        </>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 rounded-full"
                        onClick={() => handleTogglePublished(project)}
                        title={project.published ? "Hide" : "Publish"}
                        aria-label={
                          project.published
                            ? `Hide ${project.title}`
                            : `Publish ${project.title}`
                        }
                      >
                        {project.published ? (
                          <Eye className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <EyeOff className="h-3.5 w-3.5 text-muted-foreground" />
                        )}
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 rounded-full"
                        onClick={() => openEditEditor(project)}
                        title="Edit"
                        aria-label={`Edit ${project.title}`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 rounded-full hover:text-destructive hover:bg-destructive/10"
                        onClick={() => setProjectToDelete(project)}
                        title="Delete"
                        aria-label={`Delete ${project.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>

      {/* Mobile "..." Bottom Action Sheet */}
      {actionSheetProject && (() => {
        const sheetIdx = visibleProjects.findIndex(
          (p) => p.docId === actionSheetProject.docId
        );
        return (
          <div
            className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-end justify-center sm:hidden"
            role="dialog"
            aria-modal="true"
            aria-label={`Actions for ${actionSheetProject.title}`}
            onClick={() => setActionSheetProject(null)}
          >
            <div
              className="w-full rounded-t-3xl border-t border-white/70 dark:border-white/15 bg-white/75 dark:bg-zinc-950/75 backdrop-blur-2xl px-4 pt-2.5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-[0_-12px_40px_rgba(0,0,0,0.18),inset_0_1px_0_rgba(255,255,255,0.75)] dark:shadow-[0_-12px_40px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.08)] space-y-1"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-center pb-2">
                <span className="w-10 h-1 rounded-full bg-border" />
              </div>

              <div className="flex items-center gap-3 px-2 pb-3 mb-1 border-b border-border/60">
                {actionSheetProject.image && (
                  <img
                    src={actionSheetProject.image}
                    alt={actionSheetProject.title}
                    className="w-12 h-8 rounded-lg object-cover bg-zinc-900 shrink-0"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold truncate">
                    {actionSheetProject.title}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {actionSheetProject.published ? "Live" : "Draft"} ·{" "}
                    {actionSheetProject.images.length} img
                    {actionSheetProject.images.length === 1 ? "" : "s"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActionSheetProject(null)}
                  className="p-1.5 rounded-full hover:bg-muted"
                  aria-label="Close actions"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {canReorder && sheetIdx >= 0 && (
                <div className="grid grid-cols-2 gap-2 pb-1">
                  <button
                    type="button"
                    disabled={sheetIdx === 0}
                    onClick={() => {
                      void handleMove(sheetIdx, -1);
                      setActionSheetProject(null);
                    }}
                    className="flex items-center justify-center gap-2 h-11 rounded-xl bg-white dark:bg-white/[0.05] border border-black/5 dark:border-white/10 text-xs font-semibold disabled:opacity-40"
                  >
                    <ArrowUp className="w-4 h-4" />
                    Move Up
                  </button>
                  <button
                    type="button"
                    disabled={sheetIdx === visibleProjects.length - 1}
                    onClick={() => {
                      void handleMove(sheetIdx, 1);
                      setActionSheetProject(null);
                    }}
                    className="flex items-center justify-center gap-2 h-11 rounded-xl bg-white dark:bg-white/[0.05] border border-black/5 dark:border-white/10 text-xs font-semibold disabled:opacity-40"
                  >
                    <ArrowDown className="w-4 h-4" />
                    Move Down
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={() => {
                  const p = actionSheetProject;
                  setActionSheetProject(null);
                  void handleTogglePublished(p);
                }}
                className="w-full flex items-center gap-3 px-3 h-11 rounded-xl text-sm font-medium hover:bg-black/5 dark:hover:bg-white/5"
              >
                {actionSheetProject.published ? (
                  <>
                    <EyeOff className="w-4 h-4 text-muted-foreground" />
                    Hide as Draft
                  </>
                ) : (
                  <>
                    <Eye className="w-4 h-4 text-emerald-500" />
                    Publish Live
                  </>
                )}
              </button>

              {actionSheetProject.githubUrl && (
                <a
                  href={actionSheetProject.githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setActionSheetProject(null)}
                  className="w-full flex items-center gap-3 px-3 h-11 rounded-xl text-sm font-medium hover:bg-black/5 dark:hover:bg-white/5"
                >
                  <Github className="w-4 h-4 text-muted-foreground" />
                  Open GitHub
                </a>
              )}

              {actionSheetProject.liveUrl && (
                <a
                  href={actionSheetProject.liveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setActionSheetProject(null)}
                  className="w-full flex items-center gap-3 px-3 h-11 rounded-xl text-sm font-medium hover:bg-black/5 dark:hover:bg-white/5"
                >
                  <ExternalLink className="w-4 h-4 text-muted-foreground" />
                  Open Live Demo
                </a>
              )}

              <div className="pt-1 mt-1 border-t border-border/60">
                <button
                  type="button"
                  onClick={() => {
                    const p = actionSheetProject;
                    setActionSheetProject(null);
                    setProjectToDelete(p);
                  }}
                  className="w-full flex items-center gap-3 px-3 h-11 rounded-xl text-sm font-semibold text-destructive hover:bg-destructive/10"
                >
                  <Trash2 className="w-4 h-4" />
                  Delete Project
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Slide-Over Burger Menu Drawer */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Admin menu"
          onClick={() => setMenuOpen(false)}
        >
          <div
            className="w-[300px] max-w-[85vw] h-full bg-white/75 dark:bg-zinc-950/75 backdrop-blur-2xl border-l border-white/70 dark:border-white/15 rounded-l-3xl shadow-[-16px_0_48px_rgba(0,0,0,0.18),inset_1px_0_0_rgba(255,255,255,0.75)] dark:shadow-[-16px_0_48px_rgba(0,0,0,0.7),inset_1px_0_0_rgba(255,255,255,0.08)] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drawer header */}
            <div className="flex items-center justify-between px-5 h-14 border-b border-border/60 shrink-0">
              <span className="font-bold text-sm tracking-tight">
                Admin Menu
              </span>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                className="p-1.5 rounded-full hover:bg-muted transition-colors"
                aria-label="Close menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Drawer body */}
            <div className="flex-1 overflow-y-auto p-4 space-y-5">
              {/* Account + 12h safety window */}
              <div className="rounded-2xl border border-border/70 bg-white/60 dark:bg-white/[0.03] p-3.5 space-y-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      setPhotoModalOpen(true);
                    }}
                    className="relative h-10 w-10 rounded-full overflow-hidden ring-2 ring-coral-adaptive/60 shrink-0 bg-zinc-900"
                    title="Change portfolio photo"
                    aria-label="Change portfolio photo"
                  >
                    <img
                      src={profilePhoto.photoUrl}
                      alt="Profile"
                      className={
                        profilePhoto.isCustom
                          ? "w-full h-full object-cover"
                          : "w-full h-full object-cover scale-[1.3] -translate-x-[10%] translate-y-[2%]"
                      }
                    />
                  </button>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">
                      {user?.displayName || "Admin"}
                    </p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {user?.email}
                    </p>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="inline-flex items-center gap-1 text-muted-foreground">
                      <Clock className="w-3 h-3 text-coral-adaptive" />
                      Session window
                    </span>
                    <span className="font-semibold tabular-nums">
                      {formatRemaining(remainingMs)} left
                    </span>
                  </div>
                  <div className="h-1 w-full rounded-full bg-border/60 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-coral transition-all"
                      style={{ width: `${sessionProgressPct}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Quick Filter */}
              <div className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground px-1">
                  Filter Projects
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { key: "all", label: `All (${projects.length})` },
                      { key: "live", label: `Live (${liveCount})` },
                      { key: "draft", label: `Draft (${draftCount})` },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => {
                        setVisibilityFilter(opt.key);
                        setMenuOpen(false);
                      }}
                      className={`rounded-xl py-2 px-1.5 text-[11px] font-medium transition-colors ${
                        visibilityFilter === opt.key
                          ? "bg-coral text-black font-semibold"
                          : "bg-white/60 dark:bg-white/[0.04] text-muted-foreground hover:text-foreground border border-border/60"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Preferences & Actions */}
              <div className="space-y-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground px-1 mb-1.5">
                  Controls
                </p>

                {onToggleTheme && (
                  <div className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl hover:bg-muted/60 transition-colors">
                    <span className="flex items-center gap-2.5 text-sm font-medium">
                      {isDarkMode ? (
                        <Moon className="w-4 h-4 text-coral-adaptive" />
                      ) : (
                        <Sun className="w-4 h-4 text-amber-500" />
                      )}
                      Dark Mode
                    </span>
                    <Switch
                      checked={isDarkMode}
                      onCheckedChange={onToggleTheme}
                      className="border border-black/15 dark:border-white/15 data-[state=unchecked]:bg-black/15 dark:data-[state=unchecked]:bg-white/15 data-[state=checked]:bg-coral"
                      aria-label="Toggle dark mode"
                    />
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setPhotoModalOpen(true);
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium hover:bg-muted/60 transition-colors text-left"
                >
                  <Camera className="w-4 h-4 text-coral-adaptive" />
                  Portfolio Photo
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    openCreateEditor();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium hover:bg-muted/60 transition-colors text-left"
                >
                  <Plus className="w-4 h-4 text-coral-adaptive" />
                  New Project
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    void handleSeed();
                  }}
                  disabled={seeding}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium hover:bg-muted/60 transition-colors text-left disabled:opacity-50"
                >
                  {seeding ? (
                    <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                  ) : (
                    <Database className="w-4 h-4 text-muted-foreground" />
                  )}
                  Seed Default Projects
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setExitModal("leave");
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium hover:bg-muted/60 transition-colors text-left"
                >
                  <LayoutGrid className="w-4 h-4 text-muted-foreground" />
                  Back to Portfolio
                </button>
              </div>
            </div>

            {/* Drawer footer: Sign Out */}
            <div className="p-4 border-t border-border/60 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <Button
                type="button"
                variant="outline"
                className="w-full rounded-full h-10 text-destructive border-destructive/30 hover:bg-destructive/10 hover:text-destructive font-semibold"
                onClick={() => {
                  setMenuOpen(false);
                  setExitModal("signout");
                }}
              >
                <LogOut className="mr-2 h-4 w-4" />
                Sign Out
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* "Are you sure?" Exit / Sign-Out Confirmation Popup */}
      {exitModal && (
        <div
          className="fixed inset-0 z-[60] bg-black/65 backdrop-blur-sm flex items-center justify-center p-5"
          role="dialog"
          aria-modal="true"
          aria-labelledby="exit-modal-title"
          onClick={() => setExitModal(null)}
        >
          <div
            className="w-full max-w-sm rounded-3xl border border-white/70 dark:border-white/15 bg-white/75 dark:bg-zinc-950/75 backdrop-blur-2xl p-6 shadow-[0_24px_64px_-12px_rgba(0,0,0,0.28),inset_0_1px_0_rgba(255,255,255,0.8)] dark:shadow-[0_24px_64px_-12px_rgba(0,0,0,0.8),inset_0_1px_0_rgba(255,255,255,0.08)] text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-11 h-11 rounded-2xl bg-coral-adaptive/15 text-coral-adaptive flex items-center justify-center mx-auto mb-3.5">
              {exitModal === "signout" ? (
                <LogOut className="w-5 h-5" />
              ) : (
                <ArrowLeft className="w-5 h-5" />
              )}
            </div>
            <h2 id="exit-modal-title" className="text-lg font-bold mb-1.5">
              {exitModal === "signout"
                ? "Sign out of Admin?"
                : "Exit Admin Panel?"}
            </h2>
            <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed mb-5">
              {exitModal === "signout"
                ? "You will need to sign back in with Google to make any further changes."
                : "Are you sure you want to leave the admin panel? Your 12-hour session stays active until it expires or you sign out."}
            </p>
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1 rounded-full h-10"
                  onClick={() => setExitModal(null)}
                >
                  Stay
                </Button>
                <Button
                  type="button"
                  className={`flex-1 rounded-full h-10 font-semibold ${
                    exitModal === "signout"
                      ? "bg-destructive text-destructive-foreground hover:bg-destructive/90"
                      : "bg-coral text-black hover:bg-coral-deep"
                  }`}
                  onClick={
                    exitModal === "signout"
                      ? handleConfirmSignOut
                      : handleConfirmLeave
                  }
                >
                  {exitModal === "signout" ? "Sign Out" : "Exit Panel"}
                </Button>
              </div>
              {exitModal === "leave" && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="rounded-full text-xs text-muted-foreground hover:text-destructive h-8"
                  onClick={async () => {
                    await handleConfirmSignOut();
                    navigate("/");
                  }}
                >
                  Exit & Sign Out
                </Button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Portfolio Profile Photo Crop & Adjust Modal */}
      <ProfilePhotoModal
        isOpen={photoModalOpen}
        currentPhotoUrl={profilePhoto.photoUrl}
        isCustomPhoto={profilePhoto.isCustom}
        onClose={() => setPhotoModalOpen(false)}
        onSave={handleSaveProfilePhoto}
        onResetToDefault={handleResetProfilePhoto}
      />

      {/* 3-Step Delete Confirmation Modal (with DELETE<PROJECTNAME> typing check) */}
      <DeleteProjectModal
        project={projectToDelete}
        deleting={deletingProject}
        onCancel={() => setProjectToDelete(null)}
        onConfirmDelete={handleDelete}
        onHideInstead={handleHideInsteadOfDelete}
      />

      {/* 4-Step Guided Project Upload / Edit Wizard */}
      <ProjectEditorWizard
        isOpen={isEditorOpen}
        isEditing={Boolean(editingDocId)}
        form={form}
        setForm={setForm}
        saving={saving}
        uploadProgress={uploadProgress}
        uploadError={uploadError}
        onClearUploadError={() => setUploadError(null)}
        onClose={closeEditor}
        onSubmit={handleSave}
        onUploadFiles={handleUploadFiles}
        onAddImageUrl={addImageUrl}
        onRemoveImage={removeImage}
        onSetCoverImage={setCoverImage}
      />
    </div>
  );
}
