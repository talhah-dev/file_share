"use client";

import { createContext } from "react";

export const MessageSideContext = createContext<"start" | "end" | undefined>(
  undefined,
);
