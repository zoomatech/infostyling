// Minimal PNG writer and reader for the Full resolution route: 8-bit RGB, no colour profile, so every value
// is stored exactly as written (the hidden text lives in the lowest bits). Uses the core's pako for zlib.
"use strict";
var PNG=(function(){var pako=InfoStylingCore("infostyling/lib/pako.min.js");
var T=new Uint32Array(256);for(var n=0;n<256;n++){var c=n;for(var k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;T[n]=c>>>0}
function crc(b){var c=~0;for(var i=0;i<b.length;i++)c=T[(c^b[i])&255]^(c>>>8);return(~c)>>>0}
function u32(v){return[v>>>24&255,v>>>16&255,v>>>8&255,v&255]}
function chunk(type,data){var t=[type.charCodeAt(0),type.charCodeAt(1),type.charCodeAt(2),type.charCodeAt(3)],td=new Uint8Array(4+data.length);td.set(t,0);td.set(data,4);var o=new Uint8Array(12+data.length);o.set(u32(data.length),0);o.set(td,4);o.set(u32(crc(td)),8+data.length);return o}
// rgb: Uint8Array w*h*3. Each row uses the Sub filter (lossless; only makes the file smaller).
function encode(rgb,w,h){var stride=w*3,raw=new Uint8Array((stride+1)*h);for(var y=0;y<h;y++){var o=y*(stride+1),s=y*stride;raw[o]=1;for(var x=0;x<stride;x++)raw[o+1+x]=(rgb[s+x]-(x>=3?rgb[s+x-3]:0))&255}
 var ihdr=new Uint8Array(13);ihdr.set(u32(w),0);ihdr.set(u32(h),4);ihdr[8]=8;ihdr[9]=2;ihdr[10]=0;ihdr[11]=0;ihdr[12]=0;
 var parts=[new Uint8Array([137,80,78,71,13,10,26,10]),chunk("IHDR",ihdr),chunk("IDAT",pako.deflate(raw,{level:6})),chunk("IEND",new Uint8Array(0))],len=0;parts.forEach(function(p){len+=p.length});var out=new Uint8Array(len),at=0;parts.forEach(function(p){out.set(p,at);at+=p.length});return out}
// Reads 8-bit non-interlaced greyscale/RGB/RGBA PNGs (what this app writes); used only when the platform decoder is missing.
function decode(b){var p=8,w=0,h=0,ct=0,idat=[],n=0;while(p<b.length){var len=(b[p]<<24|b[p+1]<<16|b[p+2]<<8|b[p+3])>>>0,type=String.fromCharCode(b[p+4],b[p+5],b[p+6],b[p+7]),d=b.subarray(p+8,p+8+len);if(type==="IHDR"){w=(d[0]<<24|d[1]<<16|d[2]<<8|d[3])>>>0;h=(d[4]<<24|d[5]<<16|d[6]<<8|d[7])>>>0;if(d[8]!==8||d[12]!==0)throw new Error("unsupported PNG");ct=d[9]}else if(type==="IDAT"){idat.push(d);n+=d.length}else if(type==="IEND")break;p+=12+len}
 var z=new Uint8Array(n),at=0;idat.forEach(function(d){z.set(d,at);at+=d.length});var raw=pako.inflate(z),bpp=ct===2?3:ct===6?4:ct===0?1:ct===4?2:0;if(!bpp)throw new Error("unsupported PNG");var stride=w*bpp,out=new Uint8Array(w*h*bpp);
 for(var y=0;y<h;y++){var f=raw[y*(stride+1)],s=y*(stride+1)+1,o=y*stride;for(var x=0;x<stride;x++){var a=x>=bpp?out[o+x-bpp]:0,up=y?out[o-stride+x]:0,c=x>=bpp&&y?out[o-stride+x-bpp]:0,v=raw[s+x],r;if(f===0)r=v;else if(f===1)r=v+a;else if(f===2)r=v+up;else if(f===3)r=v+((a+up)>>1);else{var pp=a+up-c,pa=Math.abs(pp-a),pb=Math.abs(pp-up),pc=Math.abs(pp-c);r=v+(pa<=pb&&pa<=pc?a:pb<=pc?up:c)}out[o+x]=r&255}}
 return{data:out,width:w,height:h,components:bpp}}
return{encode:encode,decode:decode}})();
