"use client";

import { useActionState } from "react";
import { login, type LoginState } from "../actions";

export default function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});

  return (
    <form action={action} className="space-y-4 border-2 border-line bg-panel p-6">
      <label htmlFor="password" className="block font-mono text-sm text-muted">
        Password
      </label>
      <input
        id="password"
        name="password"
        type="password"
        required
        autoFocus
        autoComplete="current-password"
        className="w-full border-2 border-line bg-bg px-3 py-2 font-mono text-sm text-fg outline-none focus:border-accent"
      />
      {state.error && (
        <p role="alert" className="font-mono text-sm text-red-500">
          {state.error}
        </p>
      )}
      <button
        disabled={pending}
        className="pixel-btn w-full border-2 border-accent bg-accent px-3 py-2 font-mono text-sm text-on-accent disabled:opacity-50"
      >
        {pending ? "Checking…" : "Log in"}
      </button>
    </form>
  );
}
