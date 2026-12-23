import React, { useState, useRef, useEffect } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Github,
  Globe,
  Image as ImageIcon,
  Images,
  Link2,
  ListChecks,
  Loader2,
  ShieldAlert,
  Sparkles,
  Tag,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";

export interface ProjectFormState {
  title: string;
  description: string;
  detailedDescription: string;
  featuresText: string;
  tagsText: string;
  image: string;
  images: string[];
  githubUrl: string;
  liveUrl: string;
  accentHex: string;
  altHex: string;
  published: boolean;
  legacyId?: number;
}

interface ProjectEditorWizardProps {
  isOpen: boolean;
  isEditing: boolean;
  form: ProjectFormState;
  setForm: React.Dispatch<React.SetStateAction<ProjectFormState>>;
  saving: boolean;
  uploadProgress: number | null;
  uploadError: string | null;
  onClearUploadError: () => void;
  onClose: () => void;
  onSubmit: () => Promise<void>;
  onUploadFiles: (files: File[]) => Promise<void>;
  onAddImageUrl: (url: string) => boolean;
  onRemoveImage: (url: string) => void;
  onSetCoverImage: (url: string) => void;
}

const STEPS = [
  { id: 0, label: "Basics", icon: FileText },
  { id: 1, label: "Media", icon: Images },
  { id: 2, label: "Details", icon: ListChecks },
  { id: 3, label: "Review", icon: CheckCircle2 },
] as const;

function serializeForm(f: ProjectFormState): string {
  const cover = f.image.trim() || f.images[0]?.trim() || "";
  const images = f.images.map((u) => u.trim()).filter(Boolean);
  const orderedImages = cover
    ? [cover, ...images.filter((u) => u !== cover)]
    : images;
  return JSON.stringify({
    title: f.title.trim(),
    description: f.description.trim(),
    detailedDescription: f.detailedDescription.trim(),
    features: f.featuresText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean),
    tags: f.tagsText
      .split(",")
      .map((tag) => tag.trim())
      .filter(Boolean),
    image: cover,
    images: orderedImages,
    githubUrl: f.githubUrl.trim(),
    liveUrl: f.liveUrl.trim(),
    published: f.published,
  });
}

export default function ProjectEditorWizard({
  isOpen,
  isEditing,
  form,
  setForm,
  saving,
  uploadProgress,
  uploadError,
  onClearUploadError,
  onClose,
  onSubmit,
  onUploadFiles,
  onAddImageUrl,
  onRemoveImage,
  onSetCoverImage,
}: ProjectEditorWizardProps) {
  const [step, setStep] = useState(0);
  const [stepError, setStepError] = useState<string | null>(null);
  const [newImageUrl, setNewImageUrl] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollBodyRef = useRef<HTMLDivElement>(null);
  const initialSnapshotRef = useRef<string | null>(null);
  const wasOpenRef = useRef(false);

  // Reset to step 1 and snapshot original form values whenever modal opens
  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      setStep(0);
      setStepError(null);
      setNewImageUrl("");
      initialSnapshotRef.current = serializeForm(form);
    } else if (!isOpen) {
      initialSnapshotRef.current = null;
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, form]);

  // Scroll modal body to top on step change
  useEffect(() => {
    scrollBodyRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, [step]);

  if (!isOpen) return null;

  const parsedTags = form.tagsText
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);

  const parsedFeatures = form.featuresText
    .split("\n")
    .map((f) => f.trim())
    .filter(Boolean);

  const coverUrl = form.image.trim() || form.images[0] || "";
  const isBusy = saving || uploadProgress !== null;
  const hasChanges =
    !isEditing ||
    initialSnapshotRef.current === null ||
    serializeForm(form) !== initialSnapshotRef.current;

  const validateStep = (targetStep: number): string | null => {
    if (targetStep === 0) {
      if (!form.title.trim()) return "Please enter a project title.";
      if (!form.description.trim())
        return "Please enter a short description.";
    }
    if (targetStep === 1) {
      if (!coverUrl)
        return "Add at least one screenshot or cover image URL to continue.";
    }
    if (targetStep === 2) {
      const gh = form.githubUrl.trim();
      const live = form.liveUrl.trim();
      if (gh && !/^https?:\/\/.+/.test(gh))
        return "GitHub URL must start with https:// or http://.";
      if (live && !/^https?:\/\/.+/.test(live))
        return "Live Demo URL must start with https:// or http://.";
    }
    return null;
  };

  const handleNext = () => {
    const err = validateStep(step);
    if (err) {
      setStepError(err);
      return;
    }
    setStepError(null);
    onClearUploadError();
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  const handleBack = () => {
    setStepError(null);
    onClearUploadError();
    setStep((s) => Math.max(0, s - 1));
  };

  const handleStepJump = (target: number) => {
    if (isBusy) return;
    // Allow going backward freely; validate current step when moving forward
    if (target > step) {
      for (let s = step; s < target; s++) {
        const err = validateStep(s);
        if (err) {
          setStep(s);
          setStepError(err);
          return;
        }
      }
    }
    setStepError(null);
    onClearUploadError();
    setStep(target);
  };

  const handleAddUrl = () => {
    if (!newImageUrl.trim()) return;
    const ok = onAddImageUrl(newImageUrl);
    if (ok) {
      setNewImageUrl("");
      setStepError(null);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    setStepError(null);
    await onUploadFiles(files);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleFinalSubmit = async () => {
    if (isEditing && !hasChanges) return;
    for (let s = 0; s < 3; s++) {
      const err = validateStep(s);
      if (err) {
        setStep(s);
        setStepError(err);
        return;
      }
    }
    setStepError(null);
    await onSubmit();
  };

  const progressPct = ((step + 1) / STEPS.length) * 100;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-6"
      onClick={() => {
        if (!isBusy) onClose();
      }}
    >
      <div
        className="w-full sm:max-w-xl max-h-[94dvh] sm:max-h-[88vh] flex flex-col rounded-t-3xl sm:rounded-3xl border border-white/70 dark:border-white/15 bg-white/75 dark:bg-zinc-950/75 backdrop-blur-2xl shadow-[0_24px_64px_-12px_rgba(0,0,0,0.28),inset_0_1px_0_rgba(255,255,255,0.8)] dark:shadow-[0_24px_64px_-12px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.08)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile grab handle */}
        <div className="sm:hidden flex justify-center pt-2.5 pb-0.5 shrink-0">
          <span className="w-10 h-1 rounded-full bg-border" />
        </div>

        {/* Header */}
        <div className="px-5 pt-2.5 sm:pt-4 pb-3 border-b border-border/60 shrink-0">
          <div className="flex items-center justify-between gap-2 mb-3.5">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-xl bg-coral-adaptive/15 text-coral-adaptive shrink-0">
                  <Sparkles className="w-3.5 h-3.5" />
                </span>
                <h2 className="text-base sm:text-lg font-bold truncate">
                  {isEditing ? "Edit Project" : "New Project"}
                </h2>
              </div>
              <p className="text-[11px] text-muted-foreground mt-0.5 pl-9">
                Step {step + 1} of {STEPS.length} · {STEPS[step].label}
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={isBusy}
              className="p-2 rounded-full hover:bg-muted transition-colors disabled:opacity-40"
              aria-label="Close editor"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* 4-Step Icon Stepper */}
          <nav
            aria-label="Project upload steps"
            className="grid grid-cols-4 gap-1.5"
          >
            {STEPS.map((item) => {
              const Icon = item.icon;
              const isActive = step === item.id;
              const isDone = step > item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleStepJump(item.id)}
                  className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 rounded-xl px-1.5 py-2 text-[10px] sm:text-xs font-medium transition-all ${
                    isActive
                      ? "bg-coral text-black font-semibold"
                      : isDone
                      ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25"
                      : "bg-white/50 dark:bg-white/[0.04] text-muted-foreground border border-transparent hover:border-border"
                  }`}
                >
                  {isDone ? (
                    <Check className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Thin progress bar */}
          <div className="mt-3 h-1 w-full rounded-full bg-border/50 overflow-hidden">
            <div
              className="h-full rounded-full bg-coral transition-all duration-300 ease-out"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        {/* Scrollable Step Body */}
        <div
          ref={scrollBodyRef}
          className="flex-1 overflow-y-auto px-5 py-5 space-y-5"
        >
          {/* Inline validation error */}
          {stepError && (
            <div className="rounded-2xl border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-xs text-destructive flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{stepError}</span>
            </div>
          )}

          {/* ─────────── STEP 1: BASICS ─────────── */}
          {step === 0 && (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label
                  htmlFor="wiz-title"
                  className="flex items-center gap-1.5 text-xs font-semibold"
                >
                  <FileText className="w-3.5 h-3.5 text-coral-adaptive" />
                  Project Title *
                </Label>
                <Input
                  id="wiz-title"
                  value={form.title}
                  onChange={(e) => {
                    setForm((prev) => ({ ...prev, title: e.target.value }));
                    if (stepError) setStepError(null);
                  }}
                  placeholder="e.g. Nexus AI Workspace"
                  maxLength={120}
                  className="h-11 rounded-xl bg-white/70 dark:bg-white/[0.04]"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label
                    htmlFor="wiz-desc"
                    className="flex items-center gap-1.5 text-xs font-semibold"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-coral-adaptive" />
                    Short Description *
                  </Label>
                  <span className="text-[10px] text-muted-foreground tabular-nums">
                    {form.description.length}/400
                  </span>
                </div>
                <Textarea
                  id="wiz-desc"
                  rows={3}
                  value={form.description}
                  onChange={(e) => {
                    setForm((prev) => ({ ...prev, description: e.target.value }));
                    if (stepError) setStepError(null);
                  }}
                  placeholder="One or two crisp sentences shown on the project card."
                  maxLength={400}
                  className="rounded-xl bg-white/70 dark:bg-white/[0.04] resize-none"
                />
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="wiz-tags"
                  className="flex items-center gap-1.5 text-xs font-semibold"
                >
                  <Tag className="w-3.5 h-3.5 text-coral-adaptive" />
                  Tags
                  <span className="font-normal text-muted-foreground">
                    (comma-separated)
                  </span>
                </Label>
                <Input
                  id="wiz-tags"
                  value={form.tagsText}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, tagsText: e.target.value }))
                  }
                  placeholder="React, TypeScript, Firebase, AI"
                  className="h-11 rounded-xl bg-white/70 dark:bg-white/[0.04]"
                />
                {parsedTags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {parsedTags.slice(0, 12).map((tag, i) => (
                      <Badge
                        key={`${tag}-${i}`}
                        variant="secondary"
                        className="text-[10px] px-2.5 py-0.5 rounded-full"
                      >
                        {tag}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>

              {/* Clean visibility card */}
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-border/70 bg-white/60 dark:bg-white/[0.03] px-4 py-3.5">
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`inline-flex h-9 w-9 items-center justify-center rounded-xl shrink-0 ${
                      form.published
                        ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                        : "bg-muted text-muted-foreground"
                    }`}
                  >
                    {form.published ? (
                      <Eye className="w-4 h-4" />
                    ) : (
                      <EyeOff className="w-4 h-4" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold leading-tight">
                      {form.published ? "Published (Live)" : "Save as Draft"}
                    </p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {form.published
                        ? "Visible immediately on your portfolio"
                        : "Hidden from visitors until you publish"}
                    </p>
                  </div>
                </div>
                <Switch
                  checked={form.published}
                  onCheckedChange={(checked) =>
                    setForm((prev) => ({ ...prev, published: checked }))
                  }
                  aria-label="Toggle published visibility"
                />
              </div>
            </div>
          )}

          {/* ─────────── STEP 2: MEDIA ─────────── */}
          {step === 1 && (
            <div className="space-y-4">
              {/* Upload box */}
              <div className="rounded-2xl border border-dashed border-border bg-white/50 dark:bg-white/[0.02] p-4 space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-coral-adaptive/15 text-coral-adaptive shrink-0">
                      <UploadCloud className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-semibold">
                        Upload Screenshots
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        First image becomes the cover card
                      </p>
                    </div>
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={handleFileChange}
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="rounded-full h-9 px-3.5 text-xs shrink-0"
                    disabled={uploadProgress !== null}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {uploadProgress !== null ? (
                      <>
                        <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                        {uploadProgress}%
                      </>
                    ) : (
                      <>
                        <UploadCloud className="mr-1.5 h-3.5 w-3.5" />
                        Choose
                      </>
                    )}
                  </Button>
                </div>

                {/* Paste URL row */}
                <div className="flex gap-2">
                  <div className="relative flex-1 min-w-0">
                    <Link2 className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                    <Input
                      value={newImageUrl}
                      onChange={(e) => setNewImageUrl(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddUrl();
                        }
                      }}
                      placeholder="Paste image URL (https://...)"
                      className="pl-8 h-10 rounded-xl bg-white/80 dark:bg-black/40 text-xs"
                    />
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    className="h-10 px-4 rounded-xl bg-foreground text-background hover:opacity-90 shrink-0 text-xs font-semibold"
                    onClick={handleAddUrl}
                  >
                    Add
                  </Button>
                </div>

                <p className="text-[11px] text-muted-foreground leading-relaxed">
                  Cloudinary image links supported (also Unsplash, GitHub raw,
                  or any direct HTTPS image URL).
                </p>

                {uploadError && (
                  <p className="text-xs text-destructive leading-relaxed">
                    {uploadError}
                  </p>
                )}
              </div>

              {/* Gallery preview or empty state */}
              {form.images.length === 0 ? (
                <div className="rounded-2xl border border-border/60 bg-white/40 dark:bg-white/[0.02] py-8 px-4 text-center">
                  <ImageIcon className="w-8 h-8 text-muted-foreground/50 mx-auto mb-2" />
                  <p className="text-xs font-medium text-muted-foreground">
                    No screenshots added yet
                  </p>
                  <p className="text-[11px] text-muted-foreground/75 mt-0.5">
                    Add at least 1 cover image to continue.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground px-0.5">
                    <span>
                      {form.images.length} image
                      {form.images.length === 1 ? "" : "s"} added
                    </span>
                    <span>Tap Cover to feature on card</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    {form.images.map((url, idx) => {
                      const isCover =
                        form.image === url || (!form.image && idx === 0);
                      return (
                        <div
                          key={`${url}-${idx}`}
                          className={`relative rounded-2xl overflow-hidden aspect-[16/10] bg-zinc-900 ring-2 transition-all ${
                            isCover ? "ring-coral-adaptive" : "ring-border/40"
                          }`}
                        >
                          <img
                            src={url}
                            alt={`Screenshot ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-black/75 to-transparent" />

                          {isCover && (
                            <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-coral text-black text-[9px] font-bold uppercase tracking-wider">
                              Cover
                            </span>
                          )}

                          <div className="absolute inset-x-2 bottom-2 flex items-center justify-between gap-1.5">
                            {!isCover ? (
                              <button
                                type="button"
                                onClick={() => onSetCoverImage(url)}
                                className="px-2.5 py-1 rounded-full bg-white/95 text-black text-[10px] font-semibold shadow-sm"
                              >
                                Set Cover
                              </button>
                            ) : (
                              <span />
                            )}
                            <button
                              type="button"
                              onClick={() => onRemoveImage(url)}
                              className="p-1.5 rounded-full bg-destructive text-white shadow-sm"
                              aria-label="Remove image"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ─────────── STEP 3: LINKS & DETAILS ─────────── */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="space-y-3 rounded-2xl border border-border/70 bg-white/50 dark:bg-white/[0.02] p-4">
                <p className="text-xs font-semibold flex items-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5 text-coral-adaptive" />
                  Project Links
                  <span className="font-normal text-muted-foreground">
                    (optional)
                  </span>
                </p>

                <div className="space-y-1.5">
                  <Label htmlFor="wiz-gh" className="text-[11px] text-muted-foreground">
                    GitHub Repository
                  </Label>
                  <div className="relative">
                    <Github className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      id="wiz-gh"
                      value={form.githubUrl}
                      onChange={(e) => {
                        setForm((prev) => ({
                          ...prev,
                          githubUrl: e.target.value,
                        }));
                        if (stepError) setStepError(null);
                      }}
                      placeholder="https://github.com/Rathimax/..."
                      className="pl-9 h-10 rounded-xl bg-white/80 dark:bg-black/40 text-xs sm:text-sm"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="wiz-live" className="text-[11px] text-muted-foreground">
                    Live Demo URL
                  </Label>
                  <div className="relative">
                    <Globe className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      id="wiz-live"
                      value={form.liveUrl}
                      onChange={(e) => {
                        setForm((prev) => ({
                          ...prev,
                          liveUrl: e.target.value,
                        }));
                        if (stepError) setStepError(null);
                      }}
                      placeholder="https://your-project.vercel.app"
                      className="pl-9 h-10 rounded-xl bg-white/80 dark:bg-black/40 text-xs sm:text-sm"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="wiz-detail"
                  className="flex items-center gap-1.5 text-xs font-semibold"
                >
                  <FileText className="w-3.5 h-3.5 text-coral-adaptive" />
                  Detailed Overview
                  <span className="font-normal text-muted-foreground">
                    (optional)
                  </span>
                </Label>
                <Textarea
                  id="wiz-detail"
                  rows={2}
                  value={form.detailedDescription}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      detailedDescription: e.target.value,
                    }))
                  }
                  placeholder="Intro paragraph shown inside the expanded project modal."
                  maxLength={5000}
                  className="rounded-xl bg-white/70 dark:bg-white/[0.04] resize-none text-xs sm:text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label
                    htmlFor="wiz-features"
                    className="flex items-center gap-1.5 text-xs font-semibold"
                  >
                    <ListChecks className="w-3.5 h-3.5 text-coral-adaptive" />
                    Key Highlights
                  </Label>
                  <span className="text-[10px] text-muted-foreground">
                    {parsedFeatures.length} bullet
                    {parsedFeatures.length === 1 ? "" : "s"}
                  </span>
                </div>
                <Textarea
                  id="wiz-features"
                  rows={4}
                  value={form.featuresText}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      featuresText: e.target.value,
                    }))
                  }
                  placeholder={
                    "One highlight per line:\nBuilt with React, TypeScript & Firebase\nReal-time sync with zero redeploy"
                  }
                  className="rounded-xl bg-white/70 dark:bg-white/[0.04] resize-none text-xs sm:text-sm"
                />
              </div>
            </div>
          )}

          {/* ─────────── STEP 4: REVIEW ─────────── */}
          {step === 3 && (
            <div className="space-y-4">
              {/* Live card preview */}
              <div className="rounded-2xl border border-border bg-white/80 dark:bg-white/[0.04] overflow-hidden shadow-sm">
                <div className="relative aspect-[16/9] w-full bg-zinc-900">
                  {coverUrl ? (
                    <img
                      src={coverUrl}
                      alt={form.title || "Project preview"}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-muted-foreground">
                      <ImageIcon className="w-8 h-8" />
                    </div>
                  )}
                  <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/75 to-transparent" />
                  <span
                    className={`absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold backdrop-blur-sm ${
                      form.published
                        ? "bg-emerald-500/90 text-white"
                        : "bg-zinc-800/90 text-zinc-200"
                    }`}
                  >
                    {form.published ? "Will Publish Live" : "Saved as Draft"}
                  </span>
                  <div className="absolute bottom-2.5 left-3 right-3">
                    <h3 className="text-white font-bold text-base truncate drop-shadow">
                      {form.title || "Untitled Project"}
                    </h3>
                  </div>
                </div>
                <div className="p-3.5 space-y-2">
                  <p className="text-xs text-muted-foreground line-clamp-2 leading-relaxed">
                    {form.description || "No description provided."}
                  </p>
                  {parsedTags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {parsedTags.slice(0, 5).map((tag, i) => (
                        <Badge
                          key={`${tag}-${i}`}
                          variant="outline"
                          className="text-[10px] px-2 py-0"
                        >
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Quick summary checklist with Jump-to-Edit */}
              <div className="rounded-2xl border border-border/70 divide-y divide-border/60 bg-white/50 dark:bg-white/[0.02] overflow-hidden">
                <div className="flex items-center justify-between px-4 py-3 text-xs">
                  <span className="flex items-center gap-2.5 font-medium">
                    <FileText className="w-4 h-4 text-emerald-500" />
                    <span>
                      Basics{" "}
                      <span className="text-muted-foreground font-normal">
                        · {parsedTags.length} tag
                        {parsedTags.length === 1 ? "" : "s"}
                      </span>
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setStep(0)}
                    className="text-coral-adaptive font-semibold hover:underline"
                  >
                    Edit
                  </button>
                </div>

                <div className="flex items-center justify-between px-4 py-3 text-xs">
                  <span className="flex items-center gap-2.5 font-medium">
                    <Images className="w-4 h-4 text-emerald-500" />
                    <span>
                      Media{" "}
                      <span className="text-muted-foreground font-normal">
                        · {form.images.length} screenshot
                        {form.images.length === 1 ? "" : "s"}
                      </span>
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="text-coral-adaptive font-semibold hover:underline"
                  >
                    Edit
                  </button>
                </div>

                <div className="flex items-center justify-between px-4 py-3 text-xs">
                  <span className="flex items-center gap-2.5 font-medium">
                    <ListChecks className="w-4 h-4 text-emerald-500" />
                    <span>
                      Links & Story{" "}
                      <span className="text-muted-foreground font-normal">
                        · {parsedFeatures.length} bullet
                        {parsedFeatures.length === 1 ? "" : "s"}
                        {form.githubUrl.trim() ? " · GitHub" : ""}
                        {form.liveUrl.trim() ? " · Live" : ""}
                      </span>
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="text-coral-adaptive font-semibold hover:underline"
                  >
                    Edit
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Footer Controls */}
        <div className="flex items-center justify-between gap-2.5 px-5 pt-3 pb-[max(0.85rem,env(safe-area-inset-bottom))] border-t border-white/50 dark:border-white/10 bg-white/45 dark:bg-zinc-950/55 backdrop-blur-xl shrink-0">
          {step === 0 ? (
            <Button
              type="button"
              variant="ghost"
              className="rounded-full h-10 px-4"
              onClick={onClose}
              disabled={isBusy}
            >
              Cancel
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              className="rounded-full h-10 px-4"
              onClick={handleBack}
              disabled={isBusy}
            >
              <ArrowLeft className="mr-1.5 h-4 w-4" />
              Back
            </Button>
          )}

          {step < STEPS.length - 1 ? (
            <Button
              type="button"
              className="rounded-full h-10 px-6 bg-coral hover:bg-coral-deep text-black font-semibold"
              onClick={handleNext}
              disabled={uploadProgress !== null}
            >
              Next
              <ArrowRight className="ml-1.5 h-4 w-4" />
            </Button>
          ) : (
            <Button
              type="button"
              disabled={isBusy || (isEditing && !hasChanges)}
              onClick={handleFinalSubmit}
              className="rounded-full h-10 px-6 bg-coral hover:bg-coral-deep text-black font-semibold disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-coral"
              title={isEditing && !hasChanges ? "Make a change to save" : undefined}
            >
              {saving ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : isEditing ? (
                <>
                  <Check className="mr-1.5 h-4 w-4" />
                  Save Changes
                </>
              ) : form.published ? (
                <>
                  <ExternalLink className="mr-1.5 h-4 w-4" />
                  Publish Project
                </>
              ) : (
                <>
                  <Check className="mr-1.5 h-4 w-4" />
                  Save Draft
                </>
              )}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
