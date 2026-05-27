export const API_URL = process.env.EXPO_PUBLIC_API_URL || "http://localhost:4000/api";

export type User = {
  userID: number;
  fullName: string;
  email: string;
  userRole: "Homeowner" | "Administrator";
  householdAddress: string;
  isActive: boolean;
};

export type Session = { token: string; user: User };

export async function api<T>(path: string, token?: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options?.headers || {})
    }
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "Request failed.");
  return data as T;
}

export const formatLiters = (liters: number) => `${liters.toFixed(1)} L`;
export const readableDate = (date: string) =>
  new Date(date).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
