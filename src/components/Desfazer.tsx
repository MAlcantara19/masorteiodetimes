"use client";
// Desenha o "Feito · Desfazer" (no topo, some sozinho) e a janela de "Tem certeza?" (ver lib/desfazer.ts).
import { useEffect } from "react";
import { encerrarDesfazer, executarDesfazer, useConfirmacao, useDesfazerAtivo } from "@/lib/desfazer";

export default function Desfazer() {
  const ativo = useDesfazerAtivo();
  const pergunta = useConfirmacao();

  // Fechou a aba ou saiu do app com o aviso na tela: vale como feito.
  useEffect(() => {
    window.addEventListener("pagehide", encerrarDesfazer);
    return () => window.removeEventListener("pagehide", encerrarDesfazer);
  }, []);

  useEffect(() => {
    if (!pergunta) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && pergunta.responder(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [pergunta]);

  return (
    <>
      {ativo && (
        <div className="pointer-events-none fixed inset-x-0 top-3 z-[70] flex justify-center px-4">
          <div key={ativo.id} role="status" className="pointer-events-auto relative flex w-full max-w-md items-center gap-3 overflow-hidden rounded-2xl bg-noite py-3 pr-2 pl-4 text-sm text-white shadow-2xl">
            <span className="flex-1">{ativo.texto}</span>
            <button type="button" onClick={executarDesfazer} className="shrink-0 rounded-xl bg-white/15 px-3 py-2 font-bold text-roxo-claro">
              Desfazer
            </button>
            <button type="button" onClick={encerrarDesfazer} aria-label="Fechar aviso" className="shrink-0 px-1.5 text-white/60">
              ×
            </button>
            <span aria-hidden="true" className="barra-desfazer absolute bottom-0 left-0 h-[3px] bg-roxo-claro" style={{ animationDuration: `${ativo.segundos}s` }} />
          </div>
        </div>
      )}

      {pergunta && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-noite/60 p-4 sm:items-center" onClick={() => pergunta.responder(false)}>
          <div role="alertdialog" aria-modal="true" aria-label={pergunta.titulo} onClick={(e) => e.stopPropagation()} className="flex w-full max-w-md flex-col gap-3 rounded-3xl bg-white p-5 pb-[calc(20px+env(safe-area-inset-bottom))]">
            <span className="font-display text-xl leading-tight font-bold">{pergunta.titulo}</span>
            {pergunta.texto && <span className="text-[15px] text-apagado">{pergunta.texto}</span>}
            <div className="mt-2 flex flex-col gap-2">
              <button type="button" autoFocus onClick={() => pergunta.responder(true)} className={`h-12 rounded-2xl font-semibold text-white ${pergunta.perigo ? "bg-alerta" : "bg-roxo"}`}>
                {pergunta.sim ?? "Sim, continuar"}
              </button>
              <button type="button" onClick={() => pergunta.responder(false)} className="h-12 rounded-2xl border border-borda font-semibold">
                {pergunta.nao ?? "Cancelar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
