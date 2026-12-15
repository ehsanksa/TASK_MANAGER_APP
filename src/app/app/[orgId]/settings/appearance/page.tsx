"use client";

import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";

const THEMES = [
  ["light", "Light"],
  ["dark", "Dark"],
  ["system", "System"],
] as const;

const DENSITIES = [
  ["compact", "Compact"],
  ["comfortable", "Comfortable"],
  ["spacious", "Spacious"],
] as const;

function applyDensity(next: string) {
  document.body.classList.remove("density-compact", "density-comfortable", "density-spacious");
  document.body.classList.add(`density-${next}`);
  window.localStorage.setItem("tm-density", next);
}

export default function AppearanceSettingsPage() {
  const { theme, setTheme } = useTheme();
  const [density, setDensity] = useState("comfortable");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    void fetch("/api/profile")
      .then(async (res) => {
        if (!res.ok) return;
        const user = await res.json();
        const nextDensity = user.density || "comfortable";
        setDensity(nextDensity);
        applyDensity(nextDensity);
        if (user.theme) setTheme(user.theme);
      })
      .catch(() => undefined);
  }, [setTheme]);

  async function persist(next: { theme?: string; density?: string }) {
    const res = await fetch("/api/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(next),
    });
    if (!res.ok) toast.error("Could not save appearance");
  }

  if (!mounted) return null;

  return (
    <div className="animate-fade-in space-y-4">
      <div>
        <h2 className="text-xl font-semibold">Appearance</h2>
        <p className="text-sm text-muted-foreground">Theme and density are saved to your account.</p>
      </div>
      <div className="space-y-4 rounded-lg border border-border bg-card p-4">
        <div className="space-y-2">
          <Label>Theme</Label>
          <div className="flex flex-wrap gap-2">
            {THEMES.map(([value, label]) => (
              <Button
                key={value}
                variant={theme === value ? "default" : "outline"}
                onClick={() => {
                  setTheme(value);
                  void persist({ theme: value });
                }}
              >
                {label}
              </Button>
            ))}
          </div>
        </div>
        <div className="space-y-2">
          <Label>Display density</Label>
          <div className="flex flex-wrap gap-2">
            {DENSITIES.map(([value, label]) => (
              <Button
                key={value}
                variant={density === value ? "default" : "outline"}
                onClick={() => {
                  setDensity(value);
                  applyDensity(value);
                  void persist({ density: value });
                }}
              >
                {label}
              </Button>
            ))}
          </div>
        </div>
        <div className="rounded-md border border-border bg-muted/30 p-3">
          <div className="mb-2 text-sm font-medium">Interface preview</div>
          <div className="space-y-1 text-sm">
            <div className="rounded border border-border bg-card px-2 py-1">Review project plan</div>
            <div className="rounded border border-border bg-card px-2 py-1">Update requirements</div>
            <div className="rounded border border-border bg-card px-2 py-1">Prepare weekly report</div>
          </div>
        </div>
      </div>
    </div>
  );
}
