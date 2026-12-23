import type { InputHTMLAttributes, ReactNode } from "react";

export function TextField({
  label,
  ...props
}: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex flex-col gap-1.5 text-sm">
      <span className="font-medium">{label}</span>
      <input
        {...props}
        className="rounded-lg border border-border bg-background px-3 py-2 text-base outline-none focus:border-accent"
      />
    </label>
  );
}

/** `required` alone would accept a name made of spaces. Trim the value on submit. */
export function NameField({ defaultValue }: { defaultValue?: string }) {
  return (
    <TextField
      label="Name"
      name="name"
      defaultValue={defaultValue}
      required
      pattern=".*\S.*"
      title="Enter your name"
      autoComplete="name"
    />
  );
}

export function SubmitButton({ pending, children }: { pending: boolean; children: ReactNode }) {
  return (
    <button
      type="submit"
      disabled={pending}
      className="mt-2 rounded-full bg-accent px-8 py-3 font-semibold text-white transition hover:opacity-90 active:scale-95 disabled:opacity-60"
    >
      {pending ? "Please wait…" : children}
    </button>
  );
}

export function FormMessage({ tone, children }: { tone: "error" | "info"; children: ReactNode }) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={`text-sm ${tone === "error" ? "text-danger" : "text-success"}`}
    >
      {children}
    </p>
  );
}

export const linkClass = "text-accent hover:underline";

export const secondaryButton =
  "self-start rounded-full border border-border px-5 py-2 text-sm font-medium transition-colors hover:bg-accent-soft disabled:opacity-60";
