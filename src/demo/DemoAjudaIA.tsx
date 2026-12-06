import { Shield } from 'lucide-react';
import { Card } from '../components/ui/custom/Card';

/** Aba "Ajuda com o app" na demonstração: só explica o que existe na conta real. Sem rede. */
export function DemoAjudaIA() {
  return (
    <div className="space-y-5">
      <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-800">
        <Shield className="h-3.5 w-3.5 flex-shrink-0" strokeWidth={2} />
        <span>Exemplo fictício — nada é salvo</span>
      </div>
      <Card className="!p-5">
        <h3 className="mb-2 text-sm font-semibold text-gray-900">Ajuda com o app</h3>
        <p className="text-sm leading-relaxed text-gray-700">
          Na conta real, ao entrar pela primeira vez você pode fazer um tour guiado pelas telas. Depois, nesta aba, você
          pergunta como usar qualquer parte do app e responde às perguntas da IA para ela ajudar a configurar o seu
          atendente: preços, horários, endereço e formas de pagamento.
        </p>
        <p className="mt-2 text-sm leading-relaxed text-gray-700">
          A IA sempre mostra o que vai preencher, e só grava quando você clica em Aplicar.
        </p>
      </Card>
    </div>
  );
}
