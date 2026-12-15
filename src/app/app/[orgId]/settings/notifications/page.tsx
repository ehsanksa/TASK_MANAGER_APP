"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  DEFAULT_NOTIFICATION_PREFS,
  NOTIFICATION_ROWS,
  type NotificationPrefs,
} from "@/lib/notification-prefs";

export default function NotificationSettingsPage() {
  const [prefs, setPrefs] = useState<NotificationPrefs>(DEFAULT_NOTIFICATION_PREFS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void fetch("/api/notification-preferences")
      .then(async (res) => {
        if (!res.ok) throw new Error("load");
        const data = await res.json();
        setPrefs(data.prefs);
      })
      .catch(() => toast.error("Could not load notification preferences"))
      .finally(() => setLoading(false));
  }, []);

  async function save() {
    setSaving(true);
    const res = await fetch("/api/notification-preferences", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(prefs),
    });
    setSaving(false);
    if (!res.ok) {
      toast.error("Could not save preferences");
      return;
    }
    toast.success("Notification preferences saved");
  }

  return (
    <div className="animate-fade-in space-y-4">
      <div>
        <h2 className="text-xl font-semibold">Notification preferences</h2>
        <p className="text-sm text-muted-foreground">
          In-app choices are saved to your account and applied to new notifications. Email delivery is stored for when mail is connected.
        </p>
      </div>
      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <table className="min-w-full text-sm">
          <thead className="bg-muted/40 text-left text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-3 py-2">Event</th>
              <th className="px-3 py-2">In-app</th>
              <th className="px-3 py-2">Email</th>
            </tr>
          </thead>
          <tbody>
            {NOTIFICATION_ROWS.map((row) => (
              <tr key={row.id} className="border-t border-border">
                <td className="px-3 py-2">
                  <Label>{row.label}</Label>
                </td>
                <td className="px-3 py-2">
                  <Checkbox
                    checked={prefs[row.id].inApp}
                    disabled={loading}
                    onCheckedChange={(checked) =>
                      setPrefs((prev) => ({
                        ...prev,
                        [row.id]: { ...prev[row.id], inApp: !!checked },
                      }))
                    }
                  />
                </td>
                <td className="px-3 py-2">
                  <Checkbox
                    checked={prefs[row.id].email}
                    disabled={loading}
                    onCheckedChange={(checked) =>
                      setPrefs((prev) => ({
                        ...prev,
                        [row.id]: { ...prev[row.id], email: !!checked },
                      }))
                    }
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Button onClick={() => void save()} disabled={loading || saving}>
        {saving ? "Saving..." : "Save preferences"}
      </Button>
    </div>
  );
}
