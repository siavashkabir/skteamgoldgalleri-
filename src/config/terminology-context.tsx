"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import {
  getTerminology,
  type TerminologyFn,
} from "@/config/terminology";

const TerminologyContext = createContext<TerminologyFn>(getTerminology(null));

export function TerminologyProvider({
  businessType,
  category,
  children,
}: {
  businessType: string | null | undefined;
  category?: string | null;
  children: ReactNode;
}) {
  const t = useMemo(
    () => getTerminology(businessType, category),
    [businessType, category],
  );
  return (
    <TerminologyContext.Provider value={t}>
      {children}
    </TerminologyContext.Provider>
  );
}

/** Returns t(key) for the current tenant's business_type (client components). */
export function useTerminology(): TerminologyFn {
  return useContext(TerminologyContext);
}
