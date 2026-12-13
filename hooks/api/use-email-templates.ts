"use client";

import { useQuery } from "@tanstack/react-query";
import type { EmailTemplateMetadata } from "@/lib/constants/email-templates";

export const emailTemplateKeys = {
  all: ["admin", "email-templates"] as const,
  list: () => ["admin", "email-templates", "list"] as const,
  preview: (templateKey: string) =>
    ["admin", "email-templates", templateKey, "preview"] as const,
};

export function useEmailTemplates() {
  return useQuery({
    queryKey: emailTemplateKeys.list(),
    queryFn: async () => {
      const res = await fetch("/api/v1/admin/email-templates");
      if (!res.ok) throw new Error("Failed to fetch templates");
      const json = await res.json();
      return json.data as { templates: EmailTemplateMetadata[] };
    },
  });
}

export function useEmailTemplatePreview(templateKey: string | null) {
  return useQuery({
    queryKey: emailTemplateKeys.preview(templateKey ?? ""),
    queryFn: async () => {
      const res = await fetch(
        `/api/v1/admin/email-templates/${templateKey}/preview`
      );
      if (!res.ok) throw new Error("Failed to fetch preview");
      const json = await res.json();
      return json.data as { templateKey: string; html: string };
    },
    enabled: !!templateKey,
  });
}
