import React, { useEffect, useState } from "react";
import { AlertTriangle, EyeOff, Loader2, ShieldAlert, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PortfolioProject } from "@/types/project";

interface DeleteProjectModalProps {
  project: PortfolioProject | null;
  deleting: boolean;
  onCancel: () => void;
  onConfirmDelete: (project: PortfolioProject) => Promise<void>;
  onHideInstead: (project: PortfolioProject) => Promise<void>;
}

/** Builds the strict confirmation string, e.g. "DOCKFLOW AI" -> "DELETEDOCKFLOWAI". */
function buildDeletePhrase(title: string): string {
  const cleaned = title.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return `DELETE${cleaned || "PROJECT"}`;
}

export default function DeleteProjectModal({
  project,
  deleting,
  onCancel,
  onConfirmDelete,
  onHideInstead,
}: DeleteProjectModalProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [typed, setTyped] = useState("");

  useEffect(() => {
    if (project) {
      setStep(1);
      setTyped("");
    }
  }, [project]);

  useEffect(() => {
    if (!project) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !deleting) {
        onCancel();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [project, deleting, onCancel]);

  if (!project) return null;

  const expectedPhrase = buildDeletePhrase(project.title);
  const isPhraseMatch = typed.trim() === expectedPhrase;

  const handleClose = () => {
    if (!deleting) onCancel();
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-modal-title"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-sm rounded-3xl border border-destructive/35 bg-white/80 dark:bg-zinc-950/80 backdrop-blur-2xl shadow-[0_24px_64px_-12px_rgba(0,0,0,0.3),inset_0_1px_0_rgba(255,255,255,0.8)] dark:shadow-[0_24px_64px_-12px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.08)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top danger header + 3-step indicator */}
        <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-border/60">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-xl bg-destructive/15 text-destructive">
              {step === 3 ? (
                <ShieldAlert className="w-4 h-4" />
              ) : (
                <AlertTriangle className="w-4 h-4" />
              )}
            </span>
            <span className="text-xs font-semibold text-destructive">
              Confirmation {step} of 3
            </span>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={deleting}
            className="p-1.5 rounded-full hover:bg-muted transition-colors disabled:opacity-40"
            aria-label="Cancel deletion"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 3-segment progress bar */}
        <div className="grid grid-cols-3 gap-1 px-5 pt-3">
          {[1, 2, 3].map((s) => (
            <span
              key={s}
              className={`h-1 rounded-full transition-colors ${
                s <= step ? "bg-destructive" : "bg-border/60"
              }`}
            />
          ))}
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* ── Step 1: Initial Warning ── */}
          {step === 1 && (
            <>
              <div className="space-y-1.5">
                <h2
                  id="delete-modal-title"
                  className="text-base font-bold leading-snug"
                >
                  Delete "{project.title}"?
                </h2>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  This will remove the project from your Firestore database and
                  live portfolio.
                </p>
              </div>

              {project.image && (
                <div className="flex items-center gap-3 rounded-2xl border border-border/70 bg-white/60 dark:bg-white/[0.03] p-2.5">
                  <img
                    src={project.image}
                    alt={project.title}
                    className="w-16 h-11 rounded-lg object-cover shrink-0 bg-zinc-900"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">
                      {project.title}
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      {project.published ? "Currently live" : "Draft"} ·{" "}
                      {project.images.length} img
                      {project.images.length === 1 ? "" : "s"}
                    </p>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1 rounded-full h-10"
                  onClick={handleClose}
                >
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  className="flex-1 rounded-full h-10 font-semibold"
                  onClick={() => setStep(2)}
                >
                  Continue
                </Button>
              </div>
            </>
          )}

          {/* ── Step 2: Second Confirmation + Hide Alternative ── */}
          {step === 2 && (
            <>
              <div className="space-y-1.5">
                <h2
                  id="delete-modal-title"
                  className="text-base font-bold leading-snug"
                >
                  Are you completely sure?
                </h2>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Deleting <strong className="text-foreground">{project.title}</strong>{" "}
                  is permanent and <strong>cannot be undone</strong>. All
                  screenshots and details for this entry will be wiped.
                </p>
              </div>

              {project.published && (
                <button
                  type="button"
                  disabled={deleting}
                  onClick={async () => {
                    await onHideInstead(project);
                  }}
                  className="w-full flex items-center gap-2.5 rounded-2xl border border-border/70 bg-white/60 dark:bg-white/[0.04] hover:bg-muted/70 px-3.5 py-3 text-left transition-colors"
                >
                  <EyeOff className="w-4 h-4 text-coral-adaptive shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold">Hide as Draft instead</p>
                    <p className="text-[11px] text-muted-foreground">
                      Removes from live site safely without losing data
                    </p>
                  </div>
                </button>
              )}

              <div className="flex items-center gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1 rounded-full h-10"
                  onClick={() => setStep(1)}
                >
                  Go Back
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  className="flex-1 rounded-full h-10 font-semibold"
                  onClick={() => setStep(3)}
                >
                  Yes, I'm Sure
                </Button>
              </div>
            </>
          )}

          {/* ── Step 3: Exact Word-String Confirmation ── */}
          {step === 3 && (
            <>
              <div className="space-y-1.5">
                <h2
                  id="delete-modal-title"
                  className="text-base font-bold leading-snug"
                >
                  Final verification
                </h2>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Type the exact phrase below to permanently delete{" "}
                  <strong className="text-foreground">{project.title}</strong>:
                </p>
              </div>

              <div className="rounded-xl border border-destructive/25 bg-destructive/10 px-3 py-2 text-center select-all">
                <code className="text-xs sm:text-sm font-mono font-bold tracking-wide text-destructive break-all">
                  {expectedPhrase}
                </code>
              </div>

              <Input
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && isPhraseMatch && !deleting) {
                    e.preventDefault();
                    void onConfirmDelete(project);
                  }
                }}
                placeholder={`Type ${expectedPhrase}`}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="characters"
                spellCheck={false}
                className={`h-11 rounded-xl font-mono text-xs sm:text-sm bg-white/80 dark:bg-black/50 ${
                  typed.length > 0 && !isPhraseMatch
                    ? "border-destructive/60 focus-visible:ring-destructive/40"
                    : ""
                }`}
                autoFocus
              />

              <div className="flex items-center gap-2 pt-1">
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1 rounded-full h-10"
                  disabled={deleting}
                  onClick={() => setStep(2)}
                >
                  Back
                </Button>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={!isPhraseMatch || deleting}
                  className="flex-1 rounded-full h-10 font-semibold"
                  onClick={() => void onConfirmDelete(project)}
                >
                  {deleting ? (
                    <>
                      <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                      Deleting...
                    </>
                  ) : (
                    <>
                      <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                      Delete Forever
                    </>
                  )}
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
