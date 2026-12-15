"use client";

import { createContext, useContext, useState } from "react";

const Ctx = createContext<{ selected: string; setSelected: (id: string) => void } | null>(null);

/** 「選択中の部署」を指示欄・フロア・右の列で共有する */
export function SelectionProvider({ initial, children }: { initial: string; children: React.ReactNode }) {
  const [selected, setSelected] = useState(initial);
  return <Ctx.Provider value={{ selected, setSelected }}>{children}</Ctx.Provider>;
}

export function useSelection() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useSelection must be used inside SelectionProvider");
  return v;
}
