import { useEffect, useRef } from "react";
import { haptic } from "@/lib/haptics";
import type { ShopRequest } from "@/types";

/** Success when the DM approves one of these requests, warning on decline,
 * a light tap when the DM counters. */
export function useRequestStatusHaptics(requests: ShopRequest[]) {
  const known = useRef(new Map<string, ShopRequest["status"]>());
  useEffect(() => {
    for (const request of requests) {
      const before = known.current.get(request.id);
      const open = before === "pending" || before === "countered";
      if (open && request.status === "approved") haptic("success");
      if (open && request.status === "declined") haptic("warning");
      if (before === "pending" && request.status === "countered") haptic("light");
      known.current.set(request.id, request.status);
    }
  }, [requests]);
}
