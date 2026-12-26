# 🖼 Imagem em Bits

Demonstração de como o computador guarda uma imagem: pixels, cores, bits e tamanho. Roda no navegador do computador ou do celular, sem instalar nada e, depois da primeira visita, sem internet.

A imagem aberta ou a câmera ficam no aparelho: nada é enviado.

### ▶ [Abrir no navegador](https://tclaro.github.io/imagem-em-bits/)

Da mesma série: [Datacorder, texto por som](https://github.com/tclaro/datacorder).

## As três abas

| Aba | O que mostra |
|---|---|
| **Explorar** | A lupa chega até o pixel e mostra seus números e bits. Toque em um bit para virá-lo e ver a cor mudar |
| **Reduzir** | Menos pixels ou menos cores (True Color, EGA, CGA, 1 bit): a imagem piora e o tamanho cai, com a conta à vista |
| **Montar** | O caminho inverso: zeros e uns viram desenho, um bit por vez, com 1, 2 ou 4 bits por pixel |

## Experimentos

1. **O peso de cada bit.** Em Explorar, vire o bit do 128 e depois o do 1. Um muda muito a cor; o outro quase não se nota.
2. **Vermelho + verde = amarelo.** Escolha "Exemplo: cores" e toque na faixa amarela: o azul está em zero.
3. **Degradê em faixas.** Em Reduzir, passe a praia de 24 para 8 bits e olhe o céu.
4. **Ao vivo em 1 bit.** Ligue a câmera em Reduzir, escolha preto e branco e marque o pontilhado. Depois, veja na lupa que não há cinza nenhum.
5. **Uma linha em CGA.** Em Montar, abra "Linha de 5 pixels": as cores 0, 0, 1, 2 e 3 são `00 00 01 10 11`. Escreva outra sequência e confira o desenho.
6. **O número não é luz.** Em Reduzir, escolha CGA e volte a Explorar: o pixel guarda a posição da cor na paleta.
7. **A largura importa.** Em Montar, abra a nave e mude a largura de 16 para 17. Os bits são os mesmos, mas o desenho entorta: por isso os arquivos têm cabeçalho.

## Rodar no seu computador

O navegador só libera a câmera em `https` ou `localhost`:

```bash
python -m http.server 8124
```

Depois, abra <http://localhost:8124>. Os testes das contas precisam só do Node:

```bash
node tests/pixels.test.js
```

| Arquivo | O que faz |
|---|---|
| `index.html` | A página: controles, telas e textos |
| `pixels.js` | As contas: reduzir, converter cores em bits e calcular o tamanho |
| `sw.js` | Guarda a página para uso sem internet |

Os tamanhos mostrados são **sem compressão**, e imagens maiores são reduzidas para no máximo 512 pixels de lado ao abrir.
