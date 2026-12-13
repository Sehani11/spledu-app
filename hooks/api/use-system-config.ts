import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

export interface SystemConfigData {
  restrict_enabled: string;
  whitelist_ips: string;
}

async function fetchSystemConfig(): Promise<SystemConfigData> {
  const res = await fetch("/api/v1/admin/system-config");
  if (!res.ok) throw new Error("Failed to fetch system config");
  const json = await res.json();
  return json.data;
}

async function updateSystemConfig(
  payload: Partial<SystemConfigData>
): Promise<{ updated: string[] }> {
  const res = await fetch("/api/v1/admin/system-config", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error?.userMessage ?? "Failed to update system config");
  }
  const json = await res.json();
  return json.data;
}

export function useSystemConfig() {
  return useQuery({
    queryKey: ["admin", "system-config"],
    queryFn: fetchSystemConfig,
  });
}

export function useUpdateSystemConfig() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateSystemConfig,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "system-config"] });
      toast.success("System configuration updated");
    },
    onError: (err: Error) => {
      toast.error(err.message ?? "Failed to update configuration");
    },
  });
}
