// A cor de cada pelada no app (Início, faixa da pelada, menu e o tema das telas da pelada).
// Uma regra só, pra cor nunca ficar "meio lá, meio cá":
// - a pelada escolheu uma cor (e o plano libera "Cores e camisa") → essa cor;
// - senão → uma cor automática da lista, sem repetir a de outra pelada da pessoa.
import { COR_PADRAO, corLegivel } from "./cores";
import { temRecurso } from "./planos";

type ComCor = { id: string; cor_banner?: string | null; plano?: string | null; recursos?: Record<string, boolean> | null; plano_ate?: string | null };

const AUTOMATICAS = ["#7444D6", "#0B6E4F", "#1B6FD6", "#C2185B", "#B4460B", "#00897B", "#0D2C6B", "#D62828"];

function propria(p: ComCor): string | null {
  const c = p.cor_banner;
  if (!c || !/^#[0-9a-f]{6}$/i.test(c) || c.toUpperCase() === COR_PADRAO) return null;
  return temRecurso(p, "cores") ? corLegivel(c) : null;
}

// Cor de todas as peladas da pessoa, de uma vez (as automáticas pulam as cores já usadas).
export function coresDasPeladas(peladas: ComCor[]): Map<string, string> {
  const m = new Map<string, string>();
  const usadas = new Set<string>();
  for (const p of peladas) {
    const c = propria(p);
    if (c) {
      m.set(p.id, c);
      usadas.add(c.toUpperCase());
    }
  }
  let i = 0;
  for (const p of peladas) {
    if (m.has(p.id)) continue;
    let c = AUTOMATICAS[i % AUTOMATICAS.length];
    for (let n = 0; n < AUTOMATICAS.length && usadas.has(c.toUpperCase()); n++) c = AUTOMATICAS[++i % AUTOMATICAS.length];
    i++;
    usadas.add(c.toUpperCase());
    m.set(p.id, c);
  }
  return m;
}

// Cor de uma pelada só. Passe a lista de peladas da pessoa pra a automática bater com a do Início.
export function corDaPelada(p: ComCor, peladas: ComCor[] = [p]): string {
  const lista = peladas.some((x) => x.id === p.id) ? peladas : [...peladas, p];
  return coresDasPeladas(lista).get(p.id) ?? COR_PADRAO;
}
