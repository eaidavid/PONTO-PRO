"use client";

import { Banner } from "@ponto-pro/ui";
import { useEffect, useState } from "react";
import type { Estado } from "../../lib/estado";
import { gravarLocal, lerLocal, medir } from "../../lib/medir";
import { dadosDoPontoAntigo, ImportarAntigo } from "./conta/importar-antigo";

/** Se o Ponto Pro antigo deixou dados neste navegador e eles ainda não vieram, oferece trazer com um toque. */
export function AchouPontoAntigo({ estado }: { estado: Estado }) {
  const [tem, setTem] = useState(false);
  const [aberto, setAberto] = useState(false);
  useEffect(() => {
    if (lerLocal("pp-antigo-trazido") === "1") return;
    const achou = !!dadosDoPontoAntigo();
    setTem(achou);
    if (achou) medir("antigo_encontrado");
  }, []);
  if (!tem) return null;
  return (
    <>
      <Banner
        tom="info"
        texto="Encontramos neste celular os seus dias e a sua produção do Ponto Pro antigo. Quer trazer para o Pingou?"
        acao={{ rotulo: "Ver e trazer", onClick: () => setAberto(true) }}
      />
      <ImportarAntigo
        aberto={aberto}
        estado={estado}
        onFechar={() => {
          setAberto(false);
          // depois de trazer (ou de ver), não fica insistindo
          gravarLocal("pp-antigo-trazido", "1");
          setTem(false);
        }}
      />
    </>
  );
}
