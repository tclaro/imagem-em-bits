// Contas da página: reduzir a imagem, guardar cada cor em poucos bits e voltar para a tela.
// Uma imagem aqui é uma lista de "níveis": um número por canal, pixel a pixel, linha a linha.
(function(root){
  "use strict";

  // bits de cada canal; um canal só = tons de cinza ou, se tiver .palette, posição numa tabela de cores
  var FORMATS = {
    rgb24: [8,8,8], rgb16: [5,6,5], rgb8: [3,3,2],
    ega4: indexed(4, ["000000","0000AA","00AA00","00AAAA","AA0000","AA00AA","AA5500","AAAAAA",
      "555555","5555FF","55FF55","55FFFF","FF5555","FF55FF","FFFF55","FFFFFF"]),
    cga2: indexed(2, ["000000","55FFFF","FF55FF","FFFFFF"]), // a CGA tinha outras; esta é a mais lembrada
    gray8: [8], gray1: [1]
  };
  function indexed(bits, colors){
    var f = [bits];
    f.palette = colors.map(function(c){ return [0,2,4].map(function(i){ return parseInt(c.substr(i,2), 16); }); });
    return f;
  }
  function bpp(f){ return f.reduce(function(a,b){ return a+b; }, 0); }

  // maior tamanho com a mesma proporção em que nenhum lado passa de max (nunca amplia)
  function fit(w, h, max){
    var k = Math.min(1, max/Math.max(w,h));
    return { w:Math.max(1, Math.round(w*k)), h:Math.max(1, Math.round(h*k)) };
  }

  // cada pixel novo é a média da área que ele cobre na imagem original
  function shrink(src, w, h, W, H){
    if(w === W && h === H) return new Uint8ClampedArray(src);
    var out = new Uint8ClampedArray(W*H*4);
    for(var Y=0; Y<H; Y++){
      var y0 = Math.floor(Y*h/H), y1 = Math.max(y0+1, Math.floor((Y+1)*h/H));
      for(var X=0; X<W; X++){
        var x0 = Math.floor(X*w/W), x1 = Math.max(x0+1, Math.floor((X+1)*w/W));
        var r=0, g=0, b=0, n=(x1-x0)*(y1-y0);
        for(var y=y0; y<y1; y++) for(var x=x0; x<x1; x++){
          var i=(y*w+x)*4; r+=src[i]; g+=src[i+1]; b+=src[i+2];
        }
        var o=(Y*W+X)*4; out[o]=r/n; out[o+1]=g/n; out[o+2]=b/n; out[o+3]=255;
      }
    }
    return out;
  }

  function toLevel(v, bits){ var m=(1<<bits)-1; return Math.round(v*m/255); }
  function fromLevel(l, bits){ var m=(1<<bits)-1; return Math.round(l*255/m); }

  // posição da cor da paleta mais parecida
  function nearest(r, g, b, palette){
    var best = 0, min = Infinity;
    for(var i=0; i<palette.length; i++){
      var p = palette[i], d = (r-p[0])*(r-p[0]) + (g-p[1])*(g-p[1]) + (b-p[2])*(b-p[2]);
      if(d < min){ min = d; best = i; }
    }
    return best;
  }
  function store(out, i, r, g, b, f){
    if(f.palette) out[i] = nearest(r, g, b, f.palette);
    else if(f.length === 1) out[i] = toLevel(0.299*r + 0.587*g + 0.114*b, f[0]);
    else { out[i*3]=toLevel(r,f[0]); out[i*3+1]=toLevel(g,f[1]); out[i*3+2]=toLevel(b,f[2]); }
  }

  // width só é preciso para pontilhar (Floyd–Steinberg): a diferença entre a cor pedida e a
  // disponível é repassada aos vizinhos da direita e de baixo, e de longe o olho mistura os pontos
  function quantize(rgba, f, width){
    var n = rgba.length/4, out = new Uint8Array(n*f.length), i, k;
    if(!width){
      for(i=0; i<n; i++) store(out, i, rgba[i*4], rgba[i*4+1], rgba[i*4+2], f);
      return out;
    }
    var gray = f.length === 1 && !f.palette, px = new Float32Array(n*3);
    for(i=0; i<n; i++) for(k=0; k<3; k++)
      px[i*3+k] = gray ? 0.299*rgba[i*4] + 0.587*rgba[i*4+1] + 0.114*rgba[i*4+2] : rgba[i*4+k];
    for(i=0; i<n; i++){
      var x = i%width, right = x+1 < width, down = i+width < n;
      for(k=0; k<3; k++) px[i*3+k] = Math.max(0, Math.min(255, px[i*3+k]));
      store(out, i, px[i*3], px[i*3+1], px[i*3+2], f);
      var got = color(out, i, f);
      for(k=0; k<3; k++){
        var e = (px[i*3+k]-got[k])/16;
        if(right) px[(i+1)*3+k] += e*7;
        if(down){
          if(x) px[(i+width-1)*3+k] += e*3;
          px[(i+width)*3+k] += e*5;
          if(right) px[(i+width+1)*3+k] += e;
        }
      }
    }
    return out;
  }

  // cor do pixel i na tela: [r,g,b] de 0 a 255
  function color(levels, i, f){
    if(f.palette) return f.palette[levels[i]].slice();
    if(f.length === 1){ var v = fromLevel(levels[i], f[0]); return [v,v,v]; }
    return [0,1,2].map(function(k){ return fromLevel(levels[i*3+k], f[k]); });
  }

  function toRGBA(levels, f){
    var c = f.length, n = levels.length/c, out = new Uint8ClampedArray(n*4);
    if(f.palette){
      for(var p=0; p<n; p++){ var q = f.palette[levels[p]]; out[p*4]=q[0]; out[p*4+1]=q[1]; out[p*4+2]=q[2]; out[p*4+3]=255; }
      return out;
    }
    var maps = f.map(function(bits){ var t=[]; for(var l=0; l<1<<bits; l++) t.push(fromLevel(l,bits)); return t; });
    for(var i=0; i<n; i++){
      for(var k=0; k<3; k++){ var j = c === 1 ? 0 : k; out[i*4+k] = maps[j][levels[i*c+j]]; }
      out[i*4+3] = 255;
    }
    return out;
  }

  function toBits(v, bits){ return ("0000000"+v.toString(2)).slice(-bits); }
  function hex(rgb){ return "#"+rgb.map(function(v){ return ("0"+v.toString(16)).slice(-2); }).join("").toUpperCase(); }
  function bytes(w, h, f){ return Math.ceil(w*h*bpp(f)/8); }

  root.Pixels = { FORMATS:FORMATS, bpp:bpp, fit:fit, shrink:shrink, quantize:quantize, color:color,
    toRGBA:toRGBA, toBits:toBits, fromLevel:fromLevel, hex:hex, bytes:bytes };
})(typeof module === "object" ? module.exports : window);
