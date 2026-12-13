"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  profilePhotoUrl: string | null;
  role: string;
  createdAt: string;
}

export type DbRole = "LEARNER" | "TUTOR" | "ADMIN";

export const userKeys = {
  all: ["users"] as const,
  me: ["users", "me"] as const,
  list: () => ["users", "list"] as const,
  detail: (id: string) => ["users", id] as const,
};

async function fetchCurrentUser(): Promise<UserProfile> {
  const res = await fetch("/api/v1/users/me");
  if (!res.ok) {
    throw new Error(`Failed to fetch profile: ${res.status}`);
  }
  const json = await res.json();
  return json.data;
}

export function useCurrentUser(enabled = true) {
  return useQuery({
    queryKey: userKeys.me,
    queryFn: fetchCurrentUser,
    enabled,
  });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: { fullName?: string; phone?: string | null }) => {
      const res = await fetch("/api/v1/users/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error?.userMessage || "Failed to update profile");
      }
      const json = await res.json();
      return json.data as UserProfile;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: userKeys.me });
    },
  });
}

export function useUploadAvatar() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/v1/users/me/avatar", {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error?.userMessage || "Failed to upload photo");
      }
      const json = await res.json();
      return json.data as UserProfile;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: userKeys.me });
    },
  });
}

export function useChangeUserRole() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      userId,
      role,
    }: {
      userId: string;
      role: DbRole;
    }): Promise<{ id: string; email: string; role: DbRole; uiRole: string; supabaseSynced: boolean }> => {
      const res = await fetch(`/api/v1/users/${userId}/role`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error?.userMessage || "Failed to change role");
      }
      const json = await res.json();
      return json.data;
    },
    onSuccess: (_data, { userId }) => {
      // Invalidate user list and this specific user's cache
      queryClient.invalidateQueries({ queryKey: userKeys.list() });
      queryClient.invalidateQueries({ queryKey: userKeys.detail(userId) });
    },
  });
}

export function useDeleteAvatar() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/v1/users/me/avatar", {
        method: "DELETE",
      });
      if (!res.ok) {
        const json = await res.json();
        throw new Error(json.error?.userMessage || "Failed to remove photo");
      }
      const json = await res.json();
      return json.data as UserProfile;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: userKeys.me });
    },
  });
}

export interface UserListItem {
  id: string;
  name: string;
  email: string;
  role: string;
}

export function useUsers() {
  return useQuery({
    queryKey: userKeys.list(),
    queryFn: async () => {
      const res = await fetch("/api/v1/users?pageSize=500");
      if (!res.ok) throw new Error("Failed to fetch users");
      const json = await res.json();
      return (json.data?.items ?? json.data) as UserListItem[];
    },
  });
}
