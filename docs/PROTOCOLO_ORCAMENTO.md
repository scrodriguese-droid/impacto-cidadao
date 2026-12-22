# Protocolo de pesquisa e análise orçamentária — ImpactoCidadão

Vale para todo documento orçamentário (PPA, LDO, PLOA, parecer ou substitutivo da CMO, ofício modificativo, autógrafo, sanção, relatório fiscal) e para todo link da Câmara, do Senado ou do Congresso. Siga as quatro etapas antes de mexer em dados ou código.

## 1. Onde procurar

Use o documento oficial mais recente, nesta ordem de autoridade:

1. Texto da lei ou autógrafo (quando aprovado em Plenário ou sancionado).
2. Relatório Geral da CMO e substitutivo (o que o Congresso alterou).
3. Ofícios modificativos do Executivo (art. 166, § 5º, da Constituição).
4. Nota técnica conjunta das consultorias da Câmara e do Senado (tabelas comparativas).
5. Mensagem presidencial e projeto original (premissas iniciais).

A situação da tramitação vem da [página do Congresso](https://www.congressonacional.leg.br/web/orcamento/acompanhe). A API da Câmara demora a refletir a votação.

Imprensa só serve para descobrir que algo existe. Número e situação precisam do documento oficial. Se não houver, marque na tela como fonte secundária.

## 2. O que procurar

Nunca resuma um orçamento só pelo total.

### A. Premissas e meta fiscal
- PIB (%), IPCA (%), Selic média (%), dólar médio (R$) e salário mínimo (R$).
- Meta de resultado primário (% do PIB e R$ bi), faixa de tolerância e deduções fora da meta (ex.: precatórios).

### B. Grandes números
- Total dos Orçamentos Fiscal e da Seguridade Social.
- Refinanciamento da dívida, sempre separado.
- Total líquido (sem refinanciamento).
- Orçamentos Fiscal, da Seguridade e de Investimento das estatais, cada um com seu valor.

### C. Rigidez, teto e novidades
- Limite de despesa primária: valor, variação real e comparação com o ano anterior.
- Percentual de despesas obrigatórias e discricionárias.
- Piso e total de investimentos (ex.: Novo PAC).
- Mudanças de receita (novos tributos, compensações, reestimativas).

### D. Governo x Congresso
- Proposta original e texto do relator ou aprovado, lado a lado, em R$ e em %.
- Emendas por identificador de resultado primário:
  - RP 2: despesas discricionárias do Executivo.
  - RP 3: despesas do PAC.
  - RP 6: emendas individuais (execução obrigatória).
  - RP 7: emendas de bancada estadual (execução obrigatória).
  - RP 8: emendas de comissão (execução não obrigatória).
- Remanejamentos: de onde saiu e para onde foi.

### E. Travas jurídicas
- Regra de ouro (art. 167, III): despesas condicionadas a crédito aprovado por maioria absoluta.
- Despesas condicionadas à inflação ou à receita.
- Emendas constitucionais e gatilhos que mudem o limite de gastos ou as emendas parlamentares.

## 3. Como validar e traduzir

- **Soma:** confira se cortes e acréscimos fecham em zero. Se não, explique o motivo.
- **Jargão:** nenhuma sigla solta (RP, GND, DLSP, RCL). Traduza na primeira menção ou ligue ao Glossário.
- **Fonte:** o que não estiver no documento fica `null`, e você diz o que faltou. Nunca estime nem invente.
- **Data de corte:** cada número leva o documento e a data (ex.: "Parecer nº 69/2026 da CMO, 22/12/2026").

## 4. Fluxo obrigatório

1. Leia o documento e entregue o **relatório de extração** nas cinco camadas.
2. Espere a confirmação dos números.
3. Só então atualize os dados e a interface.

## Onde as coisas ficam

- Dados da LOA: `frontend/assets/loa-2027.json` (as regras de preenchimento estão em `_como_atualizar`).
- Interface: `frontend/orcamento.html`, aba "Ciclo orçamentário".
- Leitura do PDF do projeto e tramitação: `backend/orcamento.py`.
- Antes de publicar um campo `null`, confira que a tela não mostra `null`, `undefined` ou `NaN`.

## Ao mudar a interface

- Antes de criar uma classe CSS, procure o nome em `frontend/assets/brutalista.css` e no `<style>` da página.
- Confira no navegador que o elemento novo aparece na tela (não basta existir no HTML), no desktop e no celular.
- Resposta primeiro, detalhe em blocos que abrem, sem abas novas dentro da página.
