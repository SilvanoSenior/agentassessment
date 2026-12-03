import { PageHeader, Stepper } from "@/components/sds.tsx";
import { FormNovo } from "@/components/forms.tsx";
import { ETAPAS } from "@/lib/etapas.ts";

export default function Novo() {
  return (
    <>
      <PageHeader titulo="Novo assessment" trilha={[{ nome: "Assessments", href: "/assessments" }, { nome: "Novo" }]} />
      <Stepper etapas={ETAPAS} atual={0} />
      <div className="panel">
        <div className="panel-h"><h2>Cliente e ambiente</h2></div>
        <p className="muted" style={{ marginBottom: 16 }}>Estes dados identificam onde o assessment roda e entram no registro. O coletor completa as versões quando rodar.</p>
        <FormNovo />
      </div>
    </>
  );
}
