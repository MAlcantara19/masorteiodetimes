"use client";
// "Feito · Desfazer" e "Tem certeza?" do app inteiro (quem desenha é o components/Desfazer.tsx, no layout).
//
// mostrarDesfazer: depois de apagar/tirar algo, aparece no topo por alguns segundos com o botão Desfazer.
//   `depois` roda quando o aviso some sem desfazer (ex.: só avisa a galera no push quando ninguém desfez).
// confirmar: janela do próprio app (no lugar do confirm() do navegador, que mostra "localhost diz").
import { useSyncExternalStore } from "react";

export type PedidoDesfazer = { texto: string; desfazer: () => void | Promise<void>; depois?: () => void; segundos?: number };
type Ativo = PedidoDesfazer & { id: number; segundos: number };
export type PedidoConfirmar = { titulo: string; texto?: string; sim?: string; nao?: string; perigo?: boolean };
type ConfirmarAtivo = PedidoConfirmar & { responder: (ok: boolean) => void };

let atual: Ativo | null = null;
let pergunta: ConfirmarAtivo | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;
let seq = 0;
const ouvintes = new Set<() => void>();
const avisar = () => ouvintes.forEach((f) => f());

function parar() {
  if (timer) clearTimeout(timer);
  timer = null;
}

// O aviso sumiu sem desfazer: confirma de vez.
export function encerrarDesfazer() {
  if (!atual) return;
  const a = atual;
  atual = null;
  parar();
  avisar();
  a.depois?.();
}

export function mostrarDesfazer(p: PedidoDesfazer) {
  encerrarDesfazer(); // um de cada vez: o anterior vale como feito
  const segundos = p.segundos ?? 8;
  atual = { ...p, segundos, id: ++seq };
  timer = setTimeout(encerrarDesfazer, segundos * 1000);
  avisar();
}

export async function executarDesfazer() {
  if (!atual) return;
  const a = atual;
  atual = null;
  parar();
  avisar();
  await a.desfazer();
}

export function confirmar(p: PedidoConfirmar): Promise<boolean> {
  pergunta?.responder(false);
  return new Promise((resolve) => {
    pergunta = {
      ...p,
      responder: (ok) => {
        pergunta = null;
        avisar();
        resolve(ok);
      },
    };
    avisar();
  });
}

function assinar(f: () => void) {
  ouvintes.add(f);
  return () => {
    ouvintes.delete(f);
  };
}

export function useDesfazerAtivo(): Ativo | null {
  return useSyncExternalStore(assinar, () => atual, () => null);
}

export function useConfirmacao(): ConfirmarAtivo | null {
  return useSyncExternalStore(assinar, () => pergunta, () => null);
}
