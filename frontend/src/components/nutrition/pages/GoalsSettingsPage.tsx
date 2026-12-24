import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  connectGarmin,
  disconnectGarmin,
  fetchAiSettings,
  fetchExternalApiKeyStatus,
  fetchGarminSettings,
  fetchModelOptions,
  generateExternalApiKey,
  revokeExternalApiKey,
  updateAiSettings,
  type ModelOption,
} from "../../../lib/api";
import type { DailyGoal } from "../../../types/nutrition";
import { useConfirm } from "../../../context/useConfirm";
import { PageShell } from "../../layout/PageShell";
import { DailyGoalFields } from "../shared/DailyGoalFields";
import {
  dailyGoalFromFieldValues,
  fieldValuesFromDailyGoal,
  isValidDailyGoal,
  type DailyGoalFieldValues,
} from "../shared/dailyGoalFieldUtils";

export interface SettingsSavePayload {
  goal: DailyGoal;
  ai: {
    textModel: string;
    imageModel: string;
  };
}

interface GoalsSettingsPageProps {
  initialGoal: DailyGoal;
  onBack: () => void;
  onSave: (payload: SettingsSavePayload) => void | Promise<void>;
  onApiKeyChange?: (hasApiKey: boolean) => void;
}

export function GoalsSettingsPage({
  initialGoal,
  onBack,
  onSave,
  onApiKeyChange,
}: GoalsSettingsPageProps) {
  const confirm = useConfirm();
  const [goalFields, setGoalFields] = useState<DailyGoalFieldValues>(() =>
    fieldValuesFromDailyGoal(initialGoal),
  );
  const [textModel, setTextModel] = useState(DEFAULT_FOOD_MODEL);
  const [imageModel, setImageModel] = useState(DEFAULT_FOOD_MODEL);
  const [hasApiKey, setHasApiKey] = useState(false);
  const [modelOptions, setModelOptions] = useState<ModelOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [keyDialog, setKeyDialog] = useState<"closed" | "input">("closed");
  const [keyInput, setKeyInput] = useState("");
  const [keySaving, setKeySaving] = useState(false);
  const [keyError, setKeyError] = useState<string | null>(null);

  const [garminConnected, setGarminConnected] = useState(false);
  const [garminEmail, setGarminEmail] = useState<string | null>(null);
  const [garminDialog, setGarminDialog] = useState<"closed" | "input">("closed");
  const [garminEmailInput, setGarminEmailInput] = useState("");
  const [garminPasswordInput, setGarminPasswordInput] = useState("");
  const [garminSaving, setGarminSaving] = useState(false);
  const [garminError, setGarminError] = useState<string | null>(null);
  const [externalHasKey, setExternalHasKey] = useState(false);
  const [externalPrefix, setExternalPrefix] = useState<string | null>(null);
  const [externalRevealedKey, setExternalRevealedKey] = useState<string | null>(null);
  const [externalBusy, setExternalBusy] = useState(false);
  const [externalError, setExternalError] = useState<string | null>(null);
  const [externalKeyCopied, setExternalKeyCopied] = useState(false);
  const [externalCopyError, setExternalCopyError] = useState<string | null>(null);
  const externalKeyInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetchAiSettings(),
      fetchModelOptions(),
      fetchGarminSettings(),
      fetchExternalApiKeyStatus(),
    ])
      .then(([ai, models, garmin, externalKey]) => {
        if (cancelled) return;
        setTextModel(ai.textModel);
        setImageModel(ai.imageModel);
        setHasApiKey(ai.hasApiKey);
        setModelOptions(models);
        setGarminConnected(garmin.connected);
        setGarminEmail(garmin.email);
        setExternalHasKey(externalKey.hasKey);
        setExternalPrefix(externalKey.prefix);
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const goal = dailyGoalFromFieldValues(goalFields);

  const isValid = isValidDailyGoal(goal) && textModel && imageModel;

  const handleSave = async () => {
    if (!isValid) return;
    setSaving(true);
    setError(null);
    try {
      await onSave({
        goal,
        ai: {
          textModel,
          imageModel,
        },
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save settings");
    } finally {
      setSaving(false);
    }
  };

  const visionModels = modelOptions.filter((model) => model.supportsVision);
  const selectableModels = visionModels.length > 0 ? visionModels : modelOptions;

  const openKeyInput = () => {
    setKeyInput("");
    setKeyError(null);
    setKeyDialog("input");
  };

  const closeKeyDialog = () => {
    if (keySaving) return;
    setKeyDialog("closed");
    setKeyInput("");
    setKeyError(null);
  };

  const handleSaveKey = async () => {
    const trimmed = keyInput.trim();
    if (!trimmed) {
      setKeyError("Enter an API key.");
      return;
    }
    setKeySaving(true);
    setKeyError(null);
    try {
      const saved = await updateAiSettings({ apiKey: trimmed, textModel, imageModel });
      setHasApiKey(saved.hasApiKey);
      onApiKeyChange?.(saved.hasApiKey);
      setKeyDialog("closed");
      setKeyInput("");
    } catch (err) {
      setKeyError(err instanceof Error ? err.message : "Could not save API key");
    } finally {
      setKeySaving(false);
    }
  };

  const handleDeleteKey = async () => {
    setKeySaving(true);
    setKeyError(null);
    try {
      const saved = await updateAiSettings({ clearApiKey: true, textModel, imageModel });
      setHasApiKey(saved.hasApiKey);
      onApiKeyChange?.(saved.hasApiKey);
    } catch (err) {
      setKeyError(err instanceof Error ? err.message : "Could not remove API key");
    } finally {
      setKeySaving(false);
    }
  };

  const requestDeleteKey = () => {
    setKeyError(null);
    void (async () => {
      const ok = await confirm({
        title: "Remove API key?",
        message: "AI food estimates will stop working until you add a new key.",
        confirmLabel: "Delete key",
        destructive: true,
      });
      if (ok) await handleDeleteKey();
    })();
  };

  const openGarminInput = () => {
    setGarminEmailInput("");
    setGarminPasswordInput("");
    setGarminError(null);
    setGarminDialog("input");
  };

  const closeGarminDialog = () => {
    if (garminSaving) return;
    setGarminDialog("closed");
    setGarminEmailInput("");
    setGarminPasswordInput("");
    setGarminError(null);
  };

  const handleConnectGarmin = async () => {
    const email = garminEmailInput.trim();
    const password = garminPasswordInput;
    if (!email || !password) {
      setGarminError("Enter your Garmin email and password.");
      return;
    }
    setGarminSaving(true);
    setGarminError(null);
    try {
      const saved = await connectGarmin({ email, password });
      setGarminConnected(saved.connected);
      setGarminEmail(saved.email);
      setGarminDialog("closed");
      setGarminEmailInput("");
      setGarminPasswordInput("");
    } catch (err) {
      setGarminError(err instanceof Error ? err.message : "Could not connect Garmin");
    } finally {
      setGarminSaving(false);
    }
  };

  const handleDisconnectGarmin = async () => {
    setGarminSaving(true);
    setGarminError(null);
    try {
      const saved = await disconnectGarmin();
      setGarminConnected(saved.connected);
      setGarminEmail(saved.email);
    } catch (err) {
      setGarminError(err instanceof Error ? err.message : "Could not disconnect Garmin");
    } finally {
      setGarminSaving(false);
    }
  };

  const requestDisconnectGarmin = () => {
    setGarminError(null);
    void (async () => {
      const ok = await confirm({
        title: "Disconnect Garmin?",
        message: "Saved Garmin tokens will be removed from this account.",
        confirmLabel: "Disconnect",
        destructive: true,
      });
      if (ok) await handleDisconnectGarmin();
    })();
  };

  const handleGenerateExternalKey = async () => {
    setExternalBusy(true);
    setExternalError(null);
    try {
      const created = await generateExternalApiKey();
      setExternalHasKey(true);
      setExternalPrefix(created.prefix);
      setExternalKeyCopied(false);
      setExternalCopyError(null);
      setExternalRevealedKey(created.apiKey);
    } catch (err) {
      setExternalError(err instanceof Error ? err.message : "Could not generate API key");
    } finally {
      setExternalBusy(false);
    }
  };

  const requestRegenerateExternalKey = () => {
    setExternalError(null);
    void (async () => {
      const ok = await confirm({
        title: "Regenerate API key?",
        message: "The current key stops working immediately.",
        confirmLabel: "Regenerate",
        destructive: true,
      });
      if (ok) await handleGenerateExternalKey();
    })();
  };

  const requestRevokeExternalKey = () => {
    setExternalError(null);
    void (async () => {
      const ok = await confirm({
        title: "Revoke API key?",
        message: "Grok will no longer be able to call this account until you generate a new key.",
        confirmLabel: "Revoke",
        destructive: true,
      });
      if (!ok) return;
      setExternalBusy(true);
      try {
        await revokeExternalApiKey();
        setExternalHasKey(false);
        setExternalPrefix(null);
        setExternalRevealedKey(null);
      } catch (err) {
        setExternalError(err instanceof Error ? err.message : "Could not revoke API key");
      } finally {
        setExternalBusy(false);
      }
    })();
  };

  const closeExternalKeyDialog = () => {
    setExternalRevealedKey(null);
    setExternalKeyCopied(false);
    setExternalCopyError(null);
  };

  const copyExternalKey = async () => {
    if (!externalRevealedKey) return;
    setExternalCopyError(null);
    const input = externalKeyInputRef.current;
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("clipboard unavailable");
      }
      await navigator.clipboard.writeText(externalRevealedKey);
      setExternalKeyCopied(true);
    } catch {
      if (input) {
        input.focus();
        input.select();
        if (document.execCommand("copy")) {
          setExternalKeyCopied(true);
          return;
        }
      }
      setExternalKeyCopied(false);
      setExternalCopyError("Could not copy the key. Select it and copy it manually.");
    }
  };

  return (
    <PageShell
      title="Settings"
      subtitle="Daily targets, AI estimation, Garmin, and external API"
      onBack={onBack}
      wide
      footer={
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-10 flex justify-center bg-gradient-to-t from-surface via-surface/95 to-transparent px-4 pb-6 pt-10">
          <button
            type="button"
            disabled={!isValid || saving || loading}
            onClick={handleSave}
            className="whoop-btn-primary pointer-events-auto w-full max-w-[1016px] py-3.5 shadow-xl shadow-black/70"
          >
            {saving ? "Saving…" : "Save settings"}
          </button>
        </div>
      }
    >
      <div className="space-y-5 pb-28">
        {error && (
          <p className="rounded-lg border border-whoop-red/35 bg-whoop-red/10 px-4 py-3 text-sm text-[#ff7085]">
            {error}
          </p>
        )}

        {loading ? (
          <div className="whoop-card px-6 py-16 text-center">
            <p className="whoop-eyebrow">Loading settings…</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-start">
            <div className="space-y-5">
              <section className="whoop-card p-5">
                <h2 className="whoop-eyebrow mb-1 text-whoop-teal">Daily Goals</h2>
                <p className="mb-4 text-xs leading-relaxed text-[#8e96a3]">
                  These targets drive your calorie gauge, macro bars, and remaining budget.
                </p>
                <DailyGoalFields values={goalFields} onChange={setGoalFields} />
              </section>

              <section className="whoop-card p-5">
                <h2 className="whoop-eyebrow mb-1 text-white">AI Estimation</h2>
                <p className="mb-4 text-xs leading-relaxed text-[#8e96a3]">
                  Your OpenRouter key is stored encrypted on the server and used for AI food
                  estimates. Gemini 2.5 Flash is the default for both text and photos.
                </p>

                <div className="whoop-tile px-3.5 py-3">
                  {hasApiKey ? (
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-whoop-teal/35 bg-whoop-teal/10 text-whoop-teal">
                          <CheckIcon />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white">API key saved</p>
                          <p className="text-xs text-[#6b7380]">Stored encrypted on server</p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={openKeyInput}
                          className="whoop-btn-secondary px-3 py-1.5 text-[11px]"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={keySaving}
                          onClick={requestDeleteKey}
                          className="whoop-btn-danger px-3 py-1.5 text-[11px]"
                        >
                          {keySaving ? "Removing…" : "Delete"}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-white">No API key</p>
                        <p className="text-xs text-[#6b7380]">
                          Add a key to enable AI food estimates
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={openKeyInput}
                        className="whoop-btn-primary shrink-0 px-3.5 py-2 text-[11px]"
                      >
                        Add key
                      </button>
                    </div>
                  )}
                </div>

                {keyError && keyDialog === "closed" && (
                  <p className="mt-3 rounded-lg border border-whoop-red/35 bg-whoop-red/10 px-3 py-2 text-sm text-[#ff7085]">
                    {keyError}
                  </p>
                )}

                <div className="mt-4 space-y-3">
                  <Field label="Text model">
                    <ModelSelect
                      value={textModel}
                      models={selectableModels}
                      onChange={setTextModel}
                    />
                  </Field>
                  <Field label="Image model">
                    <ModelSelect
                      value={imageModel}
                      models={selectableModels}
                      onChange={setImageModel}
                    />
                  </Field>
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-[#6b7380]">
                  Both lists are OpenRouter models that accept images and return structured JSON.
                </p>
              </section>
            </div>

            <div className="space-y-5">
              <section className="whoop-card p-5">
                <h2 className="whoop-eyebrow mb-1 text-whoop-blue">Garmin Telemetry</h2>
                <p className="mb-4 text-xs leading-relaxed text-[#8e96a3]">
                  Connect your Garmin account to sync steps, sleep, resting heart rate, HRV, and
                  activities. OAuth tokens are stored encrypted on the server.
                </p>

                <div className="whoop-tile px-3.5 py-3">
                  {garminConnected ? (
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-whoop-teal/35 bg-whoop-teal/10 text-whoop-teal">
                          <CheckIcon />
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white">Connected</p>
                          <p className="truncate text-xs text-[#6b7380]">{garminEmail}</p>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          onClick={openGarminInput}
                          className="whoop-btn-secondary px-3 py-1.5 text-[11px]"
                        >
                          Reconnect
                        </button>
                        <button
                          type="button"
                          disabled={garminSaving}
                          onClick={requestDisconnectGarmin}
                          className="whoop-btn-danger px-3 py-1.5 text-[11px]"
                        >
                          {garminSaving ? "Removing…" : "Disconnect"}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-white">Not connected</p>
                        <p className="text-xs text-[#6b7380]">
                          Link Garmin to stream live health telemetry
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={openGarminInput}
                        className="whoop-btn-primary shrink-0 px-3.5 py-2 text-[11px]"
                      >
                        Connect Garmin
                      </button>
                    </div>
                  )}
                </div>

                {garminError && garminDialog === "closed" && (
                  <p className="mt-3 rounded-lg border border-whoop-red/35 bg-whoop-red/10 px-3 py-2 text-sm text-[#ff7085]">
                    {garminError}
                  </p>
                )}
              </section>

              <section className="whoop-card p-5">
                <h2 className="whoop-eyebrow mb-1 text-white">External API Key</h2>
                <p className="mb-4 text-xs leading-relaxed text-[#8e96a3]">
                  Use this key so Grok can read and log your nutrition, activity, and weight. It is
                  shown once. Send it as{" "}
                  <span className="font-mono text-[#d5dae2]">Authorization: Bearer ht_…</span>
                </p>
                <div className="whoop-tile px-3.5 py-3">
                  {externalHasKey ? (
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-white">Key active</p>
                        <p className="truncate font-mono text-xs text-[#6b7380]">
                          {externalPrefix}…
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <button
                          type="button"
                          disabled={externalBusy}
                          onClick={requestRegenerateExternalKey}
                          className="whoop-btn-secondary px-3 py-1.5 text-[11px]"
                        >
                          Regenerate
                        </button>
                        <button
                          type="button"
                          disabled={externalBusy}
                          onClick={requestRevokeExternalKey}
                          className="whoop-btn-danger px-3 py-1.5 text-[11px]"
                        >
                          Revoke
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-white">No key</p>
                        <p className="text-xs text-[#6b7380]">Generate one to connect Grok</p>
                      </div>
                      <button
                        type="button"
                        disabled={externalBusy}
                        onClick={() => void handleGenerateExternalKey()}
                        className="whoop-btn-primary shrink-0 px-3.5 py-2 text-[11px]"
                      >
                        {externalBusy ? "Generating…" : "Generate key"}
                      </button>
                    </div>
                  )}
                </div>
                <a
                  href="/api/external/docs"
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3.5 inline-block text-xs font-bold uppercase tracking-[0.12em] text-whoop-teal transition hover:text-white"
                >
                  View API docs →
                </a>
                {externalError && (
                  <p className="mt-3 rounded-lg border border-whoop-red/35 bg-whoop-red/10 px-3 py-2 text-sm text-[#ff7085]">
                    {externalError}
                  </p>
                )}
              </section>
            </div>
          </div>
        )}
      </div>

      {keyDialog === "input" && (
        <Modal
          title={hasApiKey ? "Update OpenRouter key" : "Add OpenRouter key"}
          onClose={closeKeyDialog}
        >
          <p className="mb-4 text-xs leading-relaxed text-[#8e96a3]">
            Paste a key from openrouter.ai. It is encrypted before storage and never shown again
            after saving.
          </p>
          {keyError && (
            <p className="mb-3 rounded-lg border border-whoop-red/35 bg-whoop-red/10 px-3 py-2 text-sm text-[#ff7085]">
              {keyError}
            </p>
          )}
          <input
            type="password"
            autoComplete="off"
            autoFocus
            value={keyInput}
            onChange={(e) => setKeyInput(e.target.value)}
            placeholder="sk-or-v1-…"
            className="whoop-input"
            onKeyDown={(e) => {
              if (e.key === "Enter") void handleSaveKey();
            }}
          />
          <div className="mt-4 flex gap-2.5">
            <button
              type="button"
              disabled={keySaving}
              onClick={closeKeyDialog}
              className="whoop-btn-secondary flex-1 py-2.5"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={keySaving}
              onClick={() => void handleSaveKey()}
              className="whoop-btn-primary flex-1 py-2.5"
            >
              {keySaving ? "Saving…" : "Save key"}
            </button>
          </div>
        </Modal>
      )}

      {garminDialog === "input" && (
        <Modal
          title={garminConnected ? "Reconnect Garmin" : "Connect Garmin"}
          onClose={closeGarminDialog}
        >
          <p className="mb-4 text-xs leading-relaxed text-[#8e96a3]">
            Sign in with your Garmin Connect email and password. We store OAuth tokens encrypted —
            not your password.
          </p>
          {garminError && (
            <p className="mb-3 rounded-lg border border-whoop-red/35 bg-whoop-red/10 px-3 py-2 text-sm text-[#ff7085]">
              {garminError}
            </p>
          )}
          <div className="space-y-3">
            <input
              type="email"
              autoComplete="username"
              autoFocus
              value={garminEmailInput}
              onChange={(e) => setGarminEmailInput(e.target.value)}
              placeholder="Garmin email"
              className="whoop-input"
            />
            <input
              type="password"
              autoComplete="current-password"
              value={garminPasswordInput}
              onChange={(e) => setGarminPasswordInput(e.target.value)}
              placeholder="Password"
              className="whoop-input"
              onKeyDown={(e) => {
                if (e.key === "Enter") void handleConnectGarmin();
              }}
            />
          </div>
          <div className="mt-4 flex gap-2.5">
            <button
              type="button"
              disabled={garminSaving}
              onClick={closeGarminDialog}
              className="whoop-btn-secondary flex-1 py-2.5"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={garminSaving}
              onClick={() => void handleConnectGarmin()}
              className="whoop-btn-primary flex-1 py-2.5"
            >
              {garminSaving ? "Connecting…" : "Connect"}
            </button>
          </div>
        </Modal>
      )}

      {externalRevealedKey && (
        <Modal title="Copy your API key" onClose={closeExternalKeyDialog}>
          <p className="mb-4 text-xs leading-relaxed text-[#8e96a3]">
            This is the only time the full key is shown. Store it in Grok. Regenerating it later
            invalidates this one.
          </p>
          <input
            ref={externalKeyInputRef}
            readOnly
            value={externalRevealedKey}
            className="whoop-input font-mono"
            onFocus={(event) => event.currentTarget.select()}
          />
          {externalKeyCopied && (
            <p className="mt-3 text-xs font-bold uppercase tracking-[0.12em] text-whoop-teal">
              Copied to clipboard
            </p>
          )}
          {externalCopyError && (
            <p className="mt-3 rounded-lg border border-whoop-red/35 bg-whoop-red/10 px-3 py-2 text-sm text-[#ff7085]">
              {externalCopyError}
            </p>
          )}
          <div className="mt-4 flex gap-2.5">
            <button
              type="button"
              onClick={closeExternalKeyDialog}
              className="whoop-btn-secondary flex-1 py-2.5"
            >
              Done
            </button>
            <button
              type="button"
              onClick={() => void copyExternalKey()}
              className="whoop-btn-primary flex-1 py-2.5"
            >
              {externalKeyCopied ? "Copied" : "Copy"}
            </button>
          </div>
        </Modal>
      )}
    </PageShell>
  );
}

const modelSelectClass =
  "w-full rounded-lg border border-border-strong bg-surface-raised px-3 py-2.5 text-base text-white outline-none transition focus:border-whoop-teal sm:text-xs";

const DEFAULT_FOOD_MODEL = "google/gemini-2.5-flash";

function ModelSelect({
  value,
  models,
  onChange,
}: {
  value: string;
  models: ModelOption[];
  onChange: (modelId: string) => void;
}) {
  const options =
    value && !models.some((model) => model.id === value)
      ? [{ id: value, label: `${value} (saved)`, supportsVision: true }, ...models]
      : models;
  const recommended = options.filter((model) => model.recommended);
  const grouped = new Map<string, ModelOption[]>();
  for (const model of options) {
    if (model.recommended) continue;
    const provider = model.id.includes("/") ? model.id.split("/")[0] : "saved";
    const group = grouped.get(provider) ?? [];
    group.push(model);
    grouped.set(provider, group);
  }
  const providers = [...grouped.keys()].sort((a, b) => a.localeCompare(b));

  return (
    <select
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className={modelSelectClass}
    >
      {recommended.map((model) => (
        <option key={model.id} value={model.id}>
          {formatModelLabel(model)}
        </option>
      ))}
      {providers.map((provider) => (
        <optgroup key={provider} label={provider}>
          {(grouped.get(provider) ?? []).map((model) => (
            <option key={model.id} value={model.id}>
              {model.label}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="whoop-eyebrow mb-2 block">{label}</span>
      {children}
    </label>
  );
}

function formatModelLabel(model: ModelOption): string {
  if (model.recommended || model.recommendedFor) {
    return `${model.label} (recommended)`;
  }
  return model.label;
}

function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center">
      <button
        type="button"
        aria-label="Close dialog"
        className="absolute inset-0 bg-black/80 backdrop-blur-sm"
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-dialog-title"
        className="relative w-full max-w-sm rounded-xl border border-border-strong bg-surface-elevated p-5 shadow-2xl shadow-black/80"
      >
        <h3
          id="settings-dialog-title"
          className="text-sm font-extrabold uppercase tracking-[0.12em] text-white"
        >
          {title}
        </h3>
        <div className="mt-3">{children}</div>
      </div>
    </div>
  );
}

function CheckIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
      <path d="M20 6L9 17l-5-5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
