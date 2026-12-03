"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import {
  getTerminology,
  type TerminologyFn,
  type Terminology,
} from "@/config/terminology";

const TerminologyContext = createContext<TerminologyFn>(getTerminology(null));

export function TerminologyProvider({
  businessType,
  category,
  overrides,
  children,
}: {
  businessType: string | null | undefined;
  category?: string | null;
  overrides?: Partial<Terminology>;
  children: ReactNode;
}) {
  const t = useMemo(
    () => getTerminology(businessType, category, overrides),
    [businessType, category, overrides],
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
