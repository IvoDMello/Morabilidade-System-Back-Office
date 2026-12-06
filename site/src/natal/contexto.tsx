"use client";

import { createContext, useContext } from "react";

/**
 * Leva a decisão do servidor (temaNatalAtivo) até os componentes de cliente,
 * como a Navbar. Decidir no navegador faria os enfeites piscarem na carga.
 */
const NatalContext = createContext(false);

export function ProvedorNatal({ ativo, children }: { ativo: boolean; children: React.ReactNode }) {
  return <NatalContext.Provider value={ativo}>{children}</NatalContext.Provider>;
}

export function useNatal(): boolean {
  return useContext(NatalContext);
}
