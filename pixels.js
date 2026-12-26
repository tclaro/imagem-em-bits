// Contas da página: reduzir a imagem, guardar cada cor em poucos bits e voltar para a tela.
// Uma imagem aqui é uma lista de "níveis": um número por canal, pixel a pixel, linha a linha.
(function(root){
  "use strict";

  // bits de cada canal; um canal só = tons de cinza
  var FORMATS = {
    rgb24: [8,8,8], rgb16: [5,6,5], rgb8: [3,3,2], rgb3: [1,1,1],
    gray8: [8], gray4: [4], gray2: [2], gray1: [1]
  };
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

  function quantize(rgba, f){
    var n = rgba.length/4, c = f.length, out = new Uint8Array(n*c);
    for(var i=0; i<n; i++){
      var r=rgba[i*4], g=rgba[i*4+1], b=rgba[i*4+2];
      if(c === 1) out[i] = toLevel(0.299*r + 0.587*g + 0.114*b, f[0]);
      else { out[i*3]=toLevel(r,f[0]); out[i*3+1]=toLevel(g,f[1]); out[i*3+2]=toLevel(b,f[2]); }
    }
    return out;
  }

  // cor do pixel i na tela: [r,g,b] de 0 a 255
  function color(levels, i, f){
    if(f.length === 1){ var v = fromLevel(levels[i], f[0]); return [v,v,v]; }
    return [0,1,2].map(function(k){ return fromLevel(levels[i*3+k], f[k]); });
  }

  function toRGBA(levels, f){
    var c = f.length, n = levels.length/c, out = new Uint8ClampedArray(n*4);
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
