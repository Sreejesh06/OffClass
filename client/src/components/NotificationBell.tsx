import { useState, useEffect, useRef } from "react";
import { Bell, Trash2, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../lib/api";
import { useAuth } from "../contexts/AuthContext";
import { cn } from "@/lib/utils";

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export function NotificationBell({ className }: { className?: string }) {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const queryClient = useQueryClient();
  const prefersReducedMotion = useReducedMotion();

  const { data: notifications = [] } = useQuery<NotificationItem[]>({
    queryKey: ["notifications"],
    queryFn: async () => {
      const res = await api.get("/notifications");
      return res.data.notifications || [];
    },
    enabled: !!user,
    refetchInterval: 30000,
  });

  const markAsReadMutation = useMutation({
    mutationFn: async () => api.put("/notifications/read"),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });

  const deleteOneMutation = useMutation({
    mutationFn: async (id: string) => api.delete(`/notifications/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });

  const deleteAllMutation = useMutation({
    mutationFn: async () => api.delete("/notifications"),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["notifications"] }),
  });

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  useEffect(() => {
    if (isOpen && unreadCount > 0) {
      markAsReadMutation.mutate();
    }
  }, [isOpen, unreadCount]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  if (!user) return null;

  return (
    <div className={cn("relative", className)} ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={unreadCount > 0 ? `Notifications (${unreadCount} unread)` : "Notifications"}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        className="relative inline-flex size-8 xl:size-9 items-center justify-center rounded-full border border-border bg-card/95 backdrop-blur-md text-foreground transition-[transform,scale,background-color,color,border-color] duration-150 ease-[var(--ease-out)] hover-fine:hover:bg-secondary hover-fine:hover:border-foreground/20 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:border-primary"
      >
        <Bell className="size-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-primary px-1 font-mono text-[10px] font-semibold text-primary-foreground tabular-nums ring-2 ring-background">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            role="dialog"
            aria-label="Notifications panel"
            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
            animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1 }}
            exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
            className="absolute top-full right-0 z-50 mt-2.5 flex max-h-[26rem] w-[19.5rem] sm:w-[22rem] origin-top-right flex-col overflow-hidden rounded-2xl border border-border bg-popover text-popover-foreground shadow-lg"
          >
            <div className="flex items-center justify-between border-b border-border bg-muted/40 px-4 py-3">
              <div className="flex items-center gap-2">
                <h3 className="font-sans text-sm font-semibold tracking-tight text-foreground">
                  Notifications
                </h3>
                <span className="rounded-full bg-secondary px-2 py-0.5 font-mono text-[11px] font-medium text-muted-foreground tabular-nums">
                  {notifications.length}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {notifications.length > 0 && (
                  <button
                    type="button"
                    onClick={() => deleteAllMutation.mutate()}
                    className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-xs font-medium text-muted-foreground transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:bg-destructive/10 hover-fine:hover:text-destructive focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
                  >
                    <Trash2 className="size-3" />
                    Clear all
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  aria-label="Close notifications"
                  className="inline-flex size-6 items-center justify-center rounded-full text-muted-foreground transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:bg-secondary hover-fine:hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-border">
              {notifications.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-1.5 px-6 py-10 text-center">
                  <p className="text-sm font-medium text-foreground">All caught up</p>
                  <p className="text-xs text-muted-foreground">
                    Points approvals, perk updates, and house notices appear here.
                  </p>
                </div>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    className={cn(
                      "group relative px-4 py-3.5 transition-colors duration-150 ease-[var(--ease-out)] hover-fine:hover:bg-muted/40",
                      !n.isRead && "bg-primary/[0.05]"
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => deleteOneMutation.mutate(n.id)}
                      aria-label={`Dismiss notification: ${n.title}`}
                      className="absolute top-3 right-3 inline-flex size-6 items-center justify-center rounded-full text-muted-foreground opacity-70 sm:opacity-0 transition-[opacity,color,background-color] duration-150 ease-[var(--ease-out)] hover-fine:group-hover:opacity-100 hover-fine:hover:bg-destructive/10 hover-fine:hover:text-destructive focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35"
                    >
                      <Trash2 className="size-3.5" />
                    </button>

                    <div className="flex items-center gap-2 pr-7">
                      {!n.isRead && (
                        <span
                          className="size-1.5 shrink-0 rounded-full bg-primary"
                          aria-hidden="true"
                        />
                      )}
                      <h4 className="text-sm font-semibold text-foreground leading-snug">
                        {n.title}
                      </h4>
                    </div>

                    <p className="mt-1 text-xs text-muted-foreground leading-relaxed pr-4">
                      {n.message}
                    </p>

                    <div className="mt-2 font-mono text-[10px] font-medium uppercase tracking-wider text-muted-foreground tabular-nums">
                      {new Date(n.createdAt).toLocaleDateString()}{" "}
                      {new Date(n.createdAt).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </div>
                  </div>
                ))
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
