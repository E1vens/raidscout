import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/contexts/AuthContext";
import { canCreateServer } from "@/lib/supabase";

/** Whether the signed-in user may create a clan on this site; undefined while it loads. */
export function useCanCreateServer(): boolean | undefined {
  const { user } = useAuth();
  const { data } = useQuery({
    queryKey: ["can_create_server", user?.id ?? null],
    queryFn: canCreateServer,
    enabled: !!user,
    staleTime: 30_000,
  });
  return user ? data : false;
}
