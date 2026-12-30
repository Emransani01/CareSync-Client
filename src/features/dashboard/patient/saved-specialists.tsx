"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/providers/auth-provider";
import { toast } from "sonner";
import { useAuthorizedRequest } from "@/lib/hooks/use-authorized-request";

interface FavoriteItem {
  targetId: string;
  targetType: string;
  createdAt: Date;
}

interface FavoritesResponse {
  items?: { targetId: string; targetType: string; createdAt: string }[];
}

/**
 * SavedSpecialists lets an authenticated patient view and manage their
 * favorite/ saved specialists (doctor targets).  Only doctor targets
 * (targetType === "doctor") are supported.
 */
export function SavedSpecialists() {
  const { user } = useAuth();
  const [favorites, setFavorites] = useState<FavoriteItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Authorized fetch helper
  const authorized = useAuthorizedRequest();

  // Load favorites from server
  useEffect(() => {
    if (!user) {
      return;
    }
    let isMounted = true;
    authorized((token) =>
      fetch("/api/favorites", {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
      })
        .then((res) => {
          if (!res.ok) throw new Error("Failed to load favorites");
          return res.json();
        })
        .then((data: FavoritesResponse) => {
          if (!isMounted) return;
          // Filter to only doctor favorites
          const doctorFavorites = (data.items ?? [])
            .filter((f) => f.targetType === "doctor")
            .map<FavoriteItem>((f) => ({
              targetId: f.targetId,
              targetType: f.targetType,
              createdAt: new Date(f.createdAt),
            }));
          setFavorites(doctorFavorites);
          setLoading(false);
        })
        .catch((error) => {
          if (!isMounted) return;
          console.error("Failed to load favorites:", error);
          setLoading(false);
        }),
    );
    return () => {
      isMounted = false;
    };
  }, [user, authorized]);

  const handleToggle = useCallback(
    async (doctorId: string) => {
      if (!user) {
        toast.error("Sign in to save specialists.");
        return;
      }
      try {
        const result = await authorized((token) =>
          fetch("/api/favorites/doctor/" + doctorId, {
            method: favorites.some((f) => f.targetId === doctorId)
              ? "DELETE"
              : "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
          }).then((r) => {
            if (!r.ok) throw new Error("Failed to update favorite");
            return r.json();
          }),
        );
        setFavorites(
          result.isFavorite
            ? [
                ...favorites,
                {
                  targetId: doctorId,
                  targetType: "doctor",
                  createdAt: new Date(),
                },
              ]
            : favorites.filter((f) => f.targetId !== doctorId),
        );
        toast.success(
          result.isFavorite
            ? "Doctor saved to favorites."
            : "Removed from favorites.",
        );
      } catch {
        toast.error("Failed to update favorite specialist.");
      }
    },
    [user, favorites, authorized],
  );

  const isFavorite = useCallback(
    (doctorId: string) => favorites.some((f) => f.targetId === doctorId),
    [favorites],
  );

  if (!user) {
    return (
      <div className="px-6 py-8 text-center">
        <p className="text-slate-600">
          Sign in to save and view your favorite specialists.
        </p>
      </div>
    );
  }

  if (loading) {
    return <p className="text-slate-500">Loading saved specialists…</p>;
  }

  return (
    <div className="px-6 py-8">
      <h2 className="text-xl font-heading font-bold text-slate-900 mb-4">
        My saved specialists
      </h2>

      {/* Summary stats */}
      <div className="mb-4 text-sm text-slate-500">
        {favorites.length} specialist{favorites.length !== 1 ? "s" : ""} saved
      </div>

      {/* No favorites message */}
      {favorites.length === 0 ? (
        <p className="text-slate-500">
          No specialists saved yet. Find a doctor and add them to your favorites.
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {favorites.map((fav) => (
            <div
              key={fav.targetId}
              className="p-4 rounded-2xl border border-slate-200/50 bg-white/50 backdrop-blur-sm"
            >
              <div className="h-24 rounded-2xl bg-slate-100 flex items-center justify-center">
                <svg
                  aria-hidden="true"
                  className="size-6 text-slate-400"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    className="stroke-width-2"
                    d="M19 21V5a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v14m14 0h2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-2a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2z"
                  />
                </svg>
              </div>
              <p className="mt-2 text-sm text-slate-700 line-clamp-1">
                Doctor {fav.targetId}
              </p>
              <button
                onClick={() => handleToggle(fav.targetId)}
                className="mt-2 text-xs font-medium text-emerald-600 hover:text-emerald-800"
              >
                {isFavorite(fav.targetId) ? "Unsave" : "Save"}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
