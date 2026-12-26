// node tests/pixels.test.js — contas de pixels, bits e tamanho.
"use strict";
const assert = require("assert");
const { Pixels: P } = require("../pixels.js");
let ok = 0;
const test = (name, f) => { try { f(); ok++; console.log("ok   ", name); } catch(e){ console.log("FALHOU", name, e.message); process.exitCode = 1; } };
const px = (...c) => Uint8ClampedArray.from(c.flatMap(p => [...p, 255]));
const F = P.FORMATS;

test("bits por pixel de cada formato", () => {
  for(const [k, f] of Object.entries(F)) assert.strictEqual(P.bpp(f), +k.match(/\d+$/)[0], k);
});
test("tamanhos conferidos à mão", () => {
  assert.strictEqual(P.bytes(512, 384, F.rgb24), 589824);
  assert.strictEqual(P.bytes(8, 8, F.gray1), 8);
  assert.strictEqual(P.bytes(3, 3, F.gray1), 2); // 9 bits não cabem em 1 byte
});
test("fit mantém a proporção, não amplia e nunca zera", () => {
  assert.deepStrictEqual(P.fit(4000, 3000, 512), {w:512, h:384});
  assert.deepStrictEqual(P.fit(100, 50, 512), {w:100, h:50});
  assert.deepStrictEqual(P.fit(5000, 10, 8), {w:8, h:1});
});
test("24 bits: ida e volta sem perda para os 256 valores", () => {
  const a = px(...Array.from({length:256}, (_, i) => [i, 255-i, (i*7)&255]));
  assert.deepStrictEqual(P.toRGBA(P.quantize(a, F.rgb24), F.rgb24), a);
});
test("todo formato sem paleta: preto e branco exatos, níveis estáveis e erro máximo de meio degrau", () => {
  for(const [k, f] of Object.entries(F).filter(([, f]) => !f.palette)){
    const bw = px([0,0,0], [255,255,255]);
    assert.deepStrictEqual(P.toRGBA(P.quantize(bw, f), f), bw, k);
    const a = px(...Array.from({length:256}, (_, i) => [i,i,i]));
    const q = P.quantize(a, f), back = P.toRGBA(q, f);
    assert.deepStrictEqual(P.quantize(back, f), q, k);
    for(let i=0; i<256; i++) for(let c=0; c<3; c++){
      const bits = f[f.length === 1 ? 0 : c], half = 255/((1<<bits)-1)/2 + 0.5;
      assert(Math.abs(back[i*4+c]-i) <= half, `${k} ${i} canal ${c}`);
      assert.strictEqual(P.color(q, i, f)[c], back[i*4+c]);
    }
  }
});
test("cinza: o verde pesa mais que o vermelho, e este mais que o azul", () => {
  assert.deepStrictEqual([...P.quantize(px([255,0,0],[0,255,0],[0,0,255]), F.gray8)], [76,150,29]);
});
test("shrink: média da área, inclusive em divisão quebrada", () => {
  assert.deepStrictEqual(P.shrink(px([0,0,0],[100,200,50],[0,0,0],[100,200,50]), 2, 2, 1, 1), px([50,100,25]));
  const flat = px(...Array(7*5).fill([9,80,200]));
  assert.deepStrictEqual(P.shrink(flat, 7, 5, 3, 2), px(...Array(6).fill([9,80,200])));
});
test("shrink usa cada pixel original exatamente uma vez", () => {
  for(const [w, W] of [[7,3],[512,8],[13,12]]) for(let i=0; i<w; i++){
    const row = px(...Array.from({length:w}, (_, x) => x === i ? [255,255,255] : [0,0,0]));
    const lit = [...P.shrink(row, w, 1, W, 1)].filter((v, k) => k%4 === 0 && v > 0).length;
    assert.strictEqual(lit, 1, `${w}->${W}, pixel ${i}`);
  }
});
test("shrink não altera a imagem de origem quando o tamanho é igual", () => {
  const a = px([1,2,3]), b = P.shrink(a, 1, 1, 1, 1); b[0] = 99; assert.strictEqual(a[0], 1);
});
test("paletas: tamanho certo, sem cor repetida, e cada cor volta para o próprio número", () => {
  for(const f of [F.cga2, F.ega4]){
    assert.strictEqual(f.palette.length, 2**f[0]);
    const all = px(...f.palette), q = P.quantize(all, f);
    assert.deepStrictEqual([...q], f.palette.map((_, i) => i));
    assert.deepStrictEqual(P.toRGBA(q, f), all);
    f.palette.forEach((c, i) => assert.deepStrictEqual(P.color(q, i, f), c));
  }
});
test("CGA: 00 preto, 01 ciano, 10 magenta, 11 branco", () => {
  assert.deepStrictEqual(F.cga2.palette.map(P.hex), ["#000000","#55FFFF","#FF55FF","#FFFFFF"]);
  assert.deepStrictEqual([...P.quantize(px([10,5,0],[60,200,220],[220,40,200],[240,250,245]), F.cga2)], [0,1,2,3]);
});
test("EGA: as 16 cores padrão, com o marrom no 6", () => {
  assert.strictEqual(P.hex(F.ega4.palette[6]), "#AA5500");
  assert.strictEqual(P.hex(F.ega4.palette[12]), "#FF5555");
});
test("pontilhado em 1 bit preserva o brilho médio; sem ele, o cinza some", () => {
  for(const v of [40, 100, 128, 200]){
    const a = px(...Array(64*64).fill([v,v,v]));
    const mean = q => 255*q.reduce((s, x) => s+x, 0)/q.length;
    assert(Math.abs(mean(P.quantize(a, F.gray1, 64))-v) < 3, "cinza "+v);
    assert([0,255].includes(mean(P.quantize(a, F.gray1))));
  }
});
test("pontilhado não mexe em cores que já existem no formato", () => {
  for(const f of [F.cga2, F.ega4]){
    const a = px(...Array.from({length:64}, (_, i) => f.palette[(i*7)%f.palette.length]));
    assert.deepStrictEqual(P.quantize(a, f, 8), P.quantize(a, f));
  }
});
test("pontilhado não vaza de uma borda para a outra", () => {
  const w = 9, a = px(...Array.from({length:w*9}, (_, i) => i%w === w-1 ? [120,120,120] : i%w < 4 ? [0,0,0] : [120,120,120]));
  const q = P.quantize(a, F.gray1, w);
  for(let y=0; y<9; y++) for(let x=0; x<2; x++) assert.strictEqual(q[y*w+x], 0, x+","+y);
});
test("binário e hexadecimal", () => {
  assert.strictEqual(P.toBits(65, 8), "01000001");
  assert.strictEqual(P.toBits(0, 8), "00000000");
  assert.strictEqual(P.toBits(5, 3), "101");
  assert.strictEqual(P.hex([255,165,0]), "#FFA500");
});
console.log(ok, "testes passaram");
