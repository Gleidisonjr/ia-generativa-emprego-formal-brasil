# Exposição do emprego formal à IA generativa nos estados brasileiros

[![Testes](https://github.com/Gleidisonjr/ia-generativa-emprego-formal-brasil/actions/workflows/ci.yml/badge.svg)](https://github.com/Gleidisonjr/ia-generativa-emprego-formal-brasil/actions/workflows/ci.yml)

**[Abrir o painel](https://gleidisonjr.github.io/ia-generativa-emprego-formal-brasil/)** · [Trabalho em PDF](docs/trabalho.pdf) · [Caderno no Colab](https://colab.research.google.com/github/Gleidisonjr/ia-generativa-emprego-formal-brasil/blob/main/exposicao_ia_emprego.ipynb) · [Base em Excel](https://github.com/Gleidisonjr/ia-generativa-emprego-formal-brasil/raw/main/base_dados.xlsx)

Trabalho da disciplina *Metodologia e Técnicas de Pesquisa em Economia II* (Ciências Econômicas, UFMT, 2026).
**Autores:** Eduardo Melo, Gleidison Jr, Guilherme Rocha e Nicolas Ferreira. **Professora:** Carla Cristina Rosa de Almeida.

**Pergunta:** quais estados e regiões do Brasil concentram mais empregos formais expostos à IA generativa?

**Resposta curta:** 35,2% dos vínculos formais estão em profissões expostas, e 17,5% em alta exposição. O Distrito Federal
tem o maior valor (41,9%) e Mato Grosso do Sul, o menor (29,6%). Entre as regiões, a diferença é de só 2,9 pontos.

[![Abertura do painel: mapa do Brasil por estado, com a parcela do emprego formal exposta à IA generativa](painel/painel.png)](https://gleidisonjr.github.io/ia-generativa-emprego-formal-brasil/)

## Por onde começar

| Quero... | Abra |
|---|---|
| Ver os resultados no mapa e consultar minha profissão ou meu município | [Painel](https://gleidisonjr.github.io/ia-generativa-emprego-formal-brasil/) |
| Explorar os dados sem instalar nada | [Caderno no Google Colab](https://colab.research.google.com/github/Gleidisonjr/ia-generativa-emprego-formal-brasil/blob/main/exposicao_ia_emprego.ipynb) |
| Ver tudo no Excel, em um único arquivo | [`base_dados.xlsx`](https://github.com/Gleidisonjr/ia-generativa-emprego-formal-brasil/raw/main/base_dados.xlsx) |
| Ler o trabalho | [`docs/trabalho.pdf`](docs/trabalho.pdf) |

## O que o painel mostra

- **Todas as profissões em círculos**, do tamanho do emprego que têm e separadas por nível de exposição.
- **Mapa e ficha de cada estado**, com a parcela exposta, a posição entre os 27 e os setores que mais somam à exposição.
- **Por que um estado fica acima ou abaixo do Brasil**: quanto vem dos setores que ele tem e quanto das profissões dentro deles.
- **Comparação entre dois estados**, setor por setor.
- **Busca por profissão**, com 2.179 ocupações da CBO, e as que mais empregam em cada estado.
- **Busca por município**, com os 5.571 do país.

## Como foi feito

1. **Nota por profissão.** A OIT (Gmyrek et al., 2025, *ILO Working Paper 140*) dá a cada ocupação da ISCO-08 uma nota de 1 a 4. "Exposta" = nota 1 a 4; "alta exposição" = nota 3 ou 4.
2. **Empregos.** RAIS 2025, vínculos ativos em 31/12/2025, por estado, profissão (CBO-2002) e setor (CNAE), consultados com SQL no BigQuery (Base dos Dados).
3. **Ligação entre as listas.** CBO-2002 para ISCO-88 e depois ISCO-08, pela tabela de correspondência do Ministério do Trabalho (pacote `ocupacoesBR`). Cobriu cerca de 93% dos vínculos.
4. **Cálculo.** Percentual de vínculos expostos por estado, região e setor; decomposição das diferenças entre estados; análise espacial por município; comparação com remuneração.

```mermaid
flowchart LR
  A[RAIS 2025<br>BigQuery] --> C[Tabelas em dados/]
  B[Notas da OIT<br>ISCO-08] --> C
  C --> D[Figuras e trabalho]
  C --> E[Excel e Colab]
  C -->|monta_dados.py + testes| F[Painel]
```

## O que tem no repositório

| Pasta ou arquivo | Conteúdo |
|---|---|
| [`index.html`](index.html) e [`painel/`](painel/) | Painel em HTML, CSS e JavaScript, sem framework. [`monta_dados.py`](painel/monta_dados.py) gera o arquivo de dados a partir das tabelas |
| [`dados/`](dados/) | Tabelas tratadas em CSV: estados, setores, profissões, municípios, remuneração e notas da OIT |
| [`sql/`](sql/) | Consultas rodadas no BigQuery |
| [`scripts/`](scripts/) | Código Python dos cálculos e das figuras do trabalho |
| [`figuras/`](figuras/) | Figuras do trabalho |
| [`tests/`](tests/) | Testes que conferem as tabelas entre si e com o painel |
| [`docs/`](docs/) | Trabalho em PDF e capturas de tela |
| `base_dados.xlsx` | Todas as tabelas em um arquivo, com uma aba *LEIA-ME* |
| `exposicao_ia_emprego.ipynb` | Caderno do Colab, que lê o Excel direto deste repositório |

### Conferências automáticas

A cada mudança, o GitHub roda sete testes. Entre eles:

- o percentual de cada estado sai da soma das profissões, sem diferença;
- a diferença de cada estado para o Brasil é igual ao efeito dos setores mais o efeito das profissões;
- os setores somam o total do estado;
- o arquivo do painel está em dia com as tabelas.

```bash
pip install -r requirements.txt
python -m pytest -q tests
python painel/monta_dados.py        # refaz painel/dados.json
python -m http.server               # abre o painel em http://localhost:8000
```

Para refazer os cálculos desde o início, baixe os dados brutos (fontes abaixo) e ajuste, nos scripts, os nomes das pastas
`dados_brutos/` e `saida/`. Para só usar os resultados, o painel, o Excel e o Colab bastam.

## Colab, Excel e BigQuery

| Colab | Excel | BigQuery |
|---|---|---|
| ![Ranking dos estados no caderno do Colab](docs/prints/colab_3_ranking_estados.png) | ![Aba Estados da planilha](docs/prints/excel_aba_estados.png) | ![Tabela de vínculos da RAIS no BigQuery](docs/prints/bigquery_esquema_rais.png) |

Mais capturas em [`docs/prints/`](docs/prints/).

### O que tem no Excel (`base_dados.xlsx`)

Uma aba por tabela, com filtros e primeira linha fixa. A aba *LEIA-ME* explica cada uma.

| Aba | Conteúdo |
|---|---|
| Estados | % de vínculos expostos e em alta exposição, por estado |
| Regioes | Resumo por região e Brasil |
| Setores_por_estado | Vínculos por estado e setor (CNAE) |
| Decomposicao | Quanto da diferença de cada estado vem do setor e quanto vem da profissão |
| Profissoes_por_estado | Vínculos, remuneração e exposição por estado e profissão |
| Municipios | Exposição por município |
| Remuneracao_estados e Remuneracao_decis | Remuneração e exposição |
| Escores_OIT | Notas originais da OIT por ocupação |

### O que dá para fazer no Colab

- Ver o ranking dos estados e filtrar por região.
- Escolher um estado e ver setores e profissões que mais pesam.
- Comparar dois estados.
- Ver, para cada setor, em quais estados ele é mais exposto.
- Cruzar exposição e remuneração.
- Listar os municípios mais e menos expostos.
- Escrever as próprias consultas na última célula.

## Limitações

- A nota mede potencial técnico de a IA executar tarefas, não perda de emprego.
- A RAIS cobre só o emprego formal; a informalidade fica de fora.
- Cerca de 7% dos vínculos não tiveram correspondência entre as listas de profissões. Tratando-os como não expostos, o total nacional cai para 32,7%; conforme a hipótese, varia de 30,4% a 35,2%.

## Fontes

- GMYREK, P. et al. *Generative AI and jobs: a refined global index of occupational exposure*. Genebra: OIT, 2025. (ILO Working Paper 140).
- BASE DOS DADOS. RAIS: microdados de vínculos (`basedosdados.br_me_rais.microdados_vinculos`). https://basedosdados.org
- Pacote `ocupacoesBR` (tabelas CBO-2002 e ISCO).
- DUQUE, D. *Inteligência artificial generativa e mercado de trabalho no Brasil*. Blog do IBRE/FGV, 27 abr. 2026.

Fontes do painel: Newsreader, IBM Plex Sans e IBM Plex Mono, sob a [SIL OFL](painel/fontes/LICENCA.txt). O desenho dos círculos usa [d3-hierarchy](painel/vendor/LICENSE-d3-hierarchy.txt) (ISC).
