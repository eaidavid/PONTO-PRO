"use client";

import { Banner } from "@ponto-pro/ui";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { gravarLocal, lerLocal } from "../../lib/medir";
import { useStatusNuvem } from "../../lib/nuvem/status";

const CHAVE = "pp-aviso-conta";
const MINIMO_DE_DIAS = 2;

/**
 * Quem registra sem conta tem tudo só no celular: se o navegador limpar a memória ou o celular trocar, perde.
 * Depois de 2 dias com registro, a tela Hoje avisa e oferece criar a conta. "Agora não" volta a avisar em 3 dias.
 */
export function AvisoSemConta({ diasComRegistro, hoje }: { diasComRegistro: number; hoje: string }) {
  const nuvem = useStatusNuvem();
  const router = useRouter();
  const [adiado, setAdiado] = useState(true);
  useEffect(() => {
    const ate = lerLocal(CHAVE);
    setAdiado(!!ate && ate > hoje);
  }, [hoje]);

  if (!nuvem.configurado || nuvem.usuario || adiado || diasComRegistro < MINIMO_DE_DIAS) return null;

  function adiar() {
    const d = new Date(`${hoje}T12:00:00`);
    d.setDate(d.getDate() + 3);
    gravarLocal(CHAVE, d.toISOString().slice(0, 10));
    setAdiado(true);
  }

  return (
    <div className="flex flex-col gap-1">
      <Banner
        tom="aviso"
        texto={`Seus ${diasComRegistro} dias de registro estão guardados só neste celular. Se ele limpar a memória ou você trocar de aparelho, eles se perdem. Crie sua conta grátis para guardar na nuvem.`}
        acao={{ rotulo: "Criar conta agora", onClick: () => router.push("/entrar") }}
      />
      <button type="button" onClick={adiar} className="min-h-11 self-end px-2 text-apoio font-bold text-texto-2 underline underline-offset-4">
        Agora não
      </button>
    </div>
  );
}
