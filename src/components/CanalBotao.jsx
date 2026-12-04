const ROTULO = { '': 'Verificar', sim: 'Sim', nao: 'Não' };
const PROXIMO = { '': 'sim', sim: 'nao', nao: '' };

// Botão que alterna a marcação de um canal: Verificar → Sim → Não → Verificar.
// Marcações vindas da varredura aparecem com "(auto)"; o clique grava a marcação manual.
export default function CanalBotao({ lead, canal, rotuloCanal, onSalvar }) {
  const valor = lead.ef.canais[canal] || '';
  const auto = lead.ef.origem[canal] === 'auto';
  return (
    <button
      type="button"
      className={`canal ${valor} ${auto ? 'auto' : ''}`}
      aria-label={`${lead.nome}, ${rotuloCanal}: ${ROTULO[valor]}${auto ? ', pela varredura' : ''}. Clique para alterar`}
      title={auto ? 'Marcado pela varredura no Google. Clique para marcar você mesmo.' : 'Clique para alterar'}
      onClick={(e) => {
        e.stopPropagation();
        onSalvar({ ...lead, ['canal_' + canal]: PROXIMO[valor] });
      }}
    >
      {ROTULO[valor]}{auto ? ' (auto)' : ''}
    </button>
  );
}
