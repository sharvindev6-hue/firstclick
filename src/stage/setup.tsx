"use client";

import { useId, useState, type FormEvent } from "react";
import { PERSONAS } from "@/agent/personas";
import { PRESETS } from "@/agent/provider";

const OTHER = "Another provider";
const SAVED = "Saved in .env.local";

export function Setup({
  savedModel,
  onStart,
  onClose,
}: {
  savedModel?: string;
  onStart: (id: string) => void;
  onClose: () => void;
}) {
  const [variant, setVariant] = useState<"a" | "b">("b");
  const [walkers, setWalkers] = useState(4);
  const [name, setName] = useState(savedModel ? SAVED : PRESETS[0]!.name);
  const [format, setFormat] = useState<"openai" | "anthropic">("openai");
  const [baseUrl, setBaseUrl] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [model, setModel] = useState("");
  const [models, setModels] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"" | "models" | "start">("");
  const listId = useId();
  const preset = PRESETS.find((p) => p.name === name);
  const provider = {
    format: preset?.format ?? format,
    baseUrl: preset?.baseUrl ?? baseUrl.trim(),
    apiKey,
  };

  async function post<T>(url: string, body: unknown): Promise<T | undefined> {
    setError("");
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await response.json();
      if (response.ok) return json as T;
      setError(json.error);
    } catch {
      setError("FirstClick isn’t responding. Check that it’s still running.");
    }
  }

  async function loadModels() {
    setBusy("models");
    const found = await post<{ models: string[] }>("/api/models", provider);
    if (found) setModels(found.models);
    setBusy("");
  }

  async function start(event: FormEvent) {
    event.preventDefault();
    setBusy("start");
    const run = await post<{ id: string }>("/api/runs", {
      variant,
      walkers,
      provider: name === SAVED ? undefined : { ...provider, model },
    });
    setBusy("");
    if (run) onStart(run.id);
  }

  return (
    <form className="panel setup" onSubmit={start}>
      <header>
        <h2>Send in AI users</h2>
        <button type="button" className="plain" onClick={onClose}>
          Close
        </button>
      </header>
      <fieldset>
        <legend>Shop to test</legend>
        <div className="segments">
          <label>
            <input
              type="radio"
              name="shop"
              checked={variant === "b"}
              onChange={() => setVariant("b")}
            />
            <span>With 5 flaws</span>
          </label>
          <label>
            <input
              type="radio"
              name="shop"
              checked={variant === "a"}
              onChange={() => setVariant("a")}
            />
            <span>Working</span>
          </label>
        </div>
        <a href={`/shop/${variant}`} target="_blank" rel="noreferrer">
          Open this shop yourself
        </a>
      </fieldset>
      <fieldset>
        <legend>AI users</legend>
        <div className="segments">
          {PERSONAS.map((p, i) => (
            <label key={p.id}>
              <input
                type="radio"
                name="walkers"
                checked={walkers === i + 1}
                onChange={() => setWalkers(i + 1)}
              />
              <span>{i + 1}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label>
        AI provider
        <select
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setApiKey("");
            setModel("");
            setModels([]);
            setError("");
          }}
        >
          {savedModel && <option>{SAVED}</option>}
          {PRESETS.map((p) => (
            <option key={p.name}>{p.name}</option>
          ))}
          <option>{OTHER}</option>
        </select>
      </label>
      {name === SAVED ? (
        <p className="note">Uses {savedModel}.</p>
      ) : (
        <>
          {name === OTHER && (
            <>
              <label>
                API address
                <input
                  type="url"
                  required
                  placeholder="https://api.example.com/v1"
                  value={baseUrl}
                  onChange={(e) => setBaseUrl(e.target.value)}
                />
              </label>
              <label>
                API format
                <select
                  value={format}
                  onChange={(e) => setFormat(e.target.value as typeof format)}
                >
                  <option value="openai">
                    OpenAI-compatible (most providers)
                  </option>
                  <option value="anthropic">Anthropic-compatible</option>
                </select>
              </label>
            </>
          )}
          {(preset?.needsKey ?? true) && (
            <label>
              API key
              <input
                type="password"
                required={!!preset}
                autoComplete="off"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
              />
              <small>
                Sent to your FirstClick server for this run only. It is never
                saved.
              </small>
            </label>
          )}
          <label>
            Model
            <input
              required
              list={listId}
              autoComplete="off"
              value={model}
              onChange={(e) => setModel(e.target.value)}
            />
            <datalist id={listId}>
              {models.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </label>
          <button
            type="button"
            className="plain"
            onClick={loadModels}
            disabled={!!busy}
          >
            {busy === "models"
              ? "Loading models…"
              : models.length
                ? `${models.length} models loaded. Load again`
                : "Load the model list"}
          </button>
        </>
      )}
      {error && (
        <p className="problem" role="alert">
          {error}
        </p>
      )}
      <button className="go" disabled={!!busy}>
        {busy === "start" ? "Starting…" : "Start the run"}
      </button>
    </form>
  );
}
