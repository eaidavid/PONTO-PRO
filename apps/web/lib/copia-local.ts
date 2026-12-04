import { type Config, db } from "./db";

/**
 * Cópia de segurança no próprio aparelho.
 *
 * O banco do app (IndexedDB) pode ser apagado pelo navegador para liberar espaço quando o celular está cheio,
 * principalmente para quem usa sem conta. O localStorage fica de fora dessa limpeza no Chrome, então guardamos
 * nele uma cópia compacta (perfil, registros, produção e ajustes). Se o banco sumir, o app volta sozinho com ela.
 */
const CHAVE = "pp-copia";
/** Marca que este aparelho já teve registros (para medir quando somem sem cópia). */
export const CHAVE_TEVE_DADOS = "pp-teve-dados";
const LIMITE = 4_000_000;
const SOBEM: Config["chave"][] = ["perfil", "pessoal", "preferencias", "obras", "feriadosLocais", "conferencias", "consentimento", "inicioUso", "equipe"];

interface Copia {
  v: 1;
  em: string;
  config: { chave: Config["chave"]; valor: unknown; atualizadoEm: string }[];
  registros: Record<string, unknown>[];
  itens: Record<string, unknown>[];
  lancamentos: Record<string, unknown>[];
}

function ler(): Copia | null {
  try {
    const t = localStorage.getItem(CHAVE);
    if (!t) return null;
    const c = JSON.parse(t) as Copia;
    return c && c.v === 1 && Array.isArray(c.registros) ? c : null;
  } catch {
    return null;
  }
}

/** Grava a cópia com o que está no banco agora. Se passar do limite, deixa de fora os dias mais antigos. */
export async function salvarCopiaLocal(): Promise<void> {
  try {
    const [config, registros, itens, lancamentos] = await Promise.all([db.config.toArray(), db.registros.toArray(), db.itens.toArray(), db.lancamentos.toArray()]);
    const perfil = config.find((c) => c.chave === "perfil");
    if (!perfil) return; // banco vazio: nunca sobrescreve uma cópia boa com nada
    const copia: Copia = {
      v: 1,
      em: new Date().toISOString(),
      config: config.filter((c) => SOBEM.includes(c.chave)),
      registros: [...registros].sort((a, b) => b.data.localeCompare(a.data)),
      itens,
      lancamentos: [...lancamentos].sort((a, b) => b.data.localeCompare(a.data)),
    };
    let texto = JSON.stringify(copia);
    while (texto.length > LIMITE && (copia.registros.length > 30 || copia.lancamentos.length > 30)) {
      copia.registros = copia.registros.slice(0, Math.floor(copia.registros.length * 0.8));
      copia.lancamentos = copia.lancamentos.slice(0, Math.floor(copia.lancamentos.length * 0.8));
      texto = JSON.stringify(copia);
    }
    localStorage.setItem(CHAVE, texto);
    if (registros.length || lancamentos.length) localStorage.setItem(CHAVE_TEVE_DADOS, "1");
  } catch {
    /* sem espaço ou sem armazenamento: o banco principal continua valendo */
  }
}

let agendada: ReturnType<typeof setTimeout> | null = null;
/** Agenda a cópia para daqui a pouco (várias gravações seguidas viram uma só). */
export function agendarCopiaLocal() {
  if (typeof window === "undefined") return;
  if (agendada) clearTimeout(agendada);
  agendada = setTimeout(() => {
    agendada = null;
    void salvarCopiaLocal();
  }, 1500);
}

export interface Recuperacao {
  registros: number;
  lancamentos: number;
}

/**
 * Se o banco está sem perfil e existe uma cópia, devolve tudo para o banco.
 * Com conta, a próxima sincronização envia de novo (o estado da sincronização não está na cópia).
 */
export async function recuperarCopiaLocal(): Promise<Recuperacao | null> {
  const copia = ler();
  if (!copia || !copia.config.some((c) => c.chave === "perfil")) return null;
  if (await db.config.get("perfil")) return null;
  await db.transaction("rw", [db.config, db.registros, db.itens, db.lancamentos], async () => {
    for (const c of copia.config) await db.config.put(c);
    await db.registros.bulkPut(copia.registros as never[]);
    await db.itens.bulkPut(copia.itens as never[]);
    await db.lancamentos.bulkPut(copia.lancamentos as never[]);
  });
  return { registros: copia.registros.length, lancamentos: copia.lancamentos.length };
}

/** "Apagar todos os meus dados" também apaga a cópia. */
export function apagarCopiaLocal() {
  try {
    localStorage.removeItem(CHAVE);
    localStorage.removeItem(CHAVE_TEVE_DADOS);
  } catch {
    /* sem armazenamento */
  }
}

/** O aparelho já teve registros, mas o banco está vazio e não há cópia: os dados sumiram. */
export function sumiuSemCopia(): boolean {
  try {
    return localStorage.getItem(CHAVE_TEVE_DADOS) === "1" && !ler();
  } catch {
    return false;
  }
}
