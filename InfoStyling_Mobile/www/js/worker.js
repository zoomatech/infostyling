// InfoStyling phone app worker: all hiding, checking and reading runs here, off the screen thread.
// It calls the unchanged Photoshop v0.14.0 core (www/infostyling) exactly the way the Photoshop panel's app.js does,
// so the saved pictures are the same kind the Photoshop plugin makes and the Chrome plugin reads.
"use strict";
importScripts("infostyling-core.js","png.js");
const R=InfoStylingCore;
const codec=R("infostyling/core/codec.js"),engine=R("infostyling/engine.js"),dense=R("infostyling/core/dense.js"),glyph=R("infostyling/core/glyph.js"),colorpop=R("infostyling/core/chroma.js"),tract=R("infostyling/core/tract.js"),fractional=R("infostyling/core/fractional.js"),effects=R("infostyling/core/effects.js"),looks=R("infostyling/core/looks.js"),epub=R("infostyling/core/epub.js"),brightq=R("infostyling/core/brightq.js"),pack=R("infostyling/core/pack.js"),seal=R("infostyling/core/seal.js");
const jpegEncode=R("vendor/jpeg-encoder.js"),jpegDecode=R("vendor/jpeg-decoder.js");
// Shareable JPEG quality. Photoshop saves quality 12 (its highest); this encoder at 95 with full colour (no chroma subsampling) matches the ImageMagick version.
const JPEG_QUALITY=95;
let img=null,keys=null;
const kb=n=>n<10240?n+" bytes":(n/1024).toFixed(n<1048576?0:1)+" KB";
const num=v=>v.toLocaleString("en-US");

function setKeys(secret){try{if(secret)keys=seal.keysFromSecret(secret)}catch(e){keys=null}if(!keys)keys=seal.newKeys();return{secret:seal.secretText(keys),keyId:seal.keyId(keys.publicKey)}}
const sized=(text,name)=>name&&text?seal.placeholder(text,name,keys):text;

// Space for every look at the chosen size: same figures as the Photoshop panel's tiles.
async function capacity({text,name,route,picked}){const n=text.length;if(!img)return{summary:`Your text uses: ${num(n)} characters\nChoose a picture to see how much text each look can hold.`,tiles:{},over:false};
 const t=sized(text,name),bytes=text?codec.utf8Encode(t).length:0;if(bytes>pack.BIG&&!pack.ready(t)){post({type:"measuring"});await pack.prepare(t,codec.utf8Encode(t))}
 const memo={bytes},tiles={},size=route==="share"?"Shareable (JPEG)":"Full resolution (PNG)";let pick=null;
 for(const l of looks.LOOKS){const q=bytes?looks.plan(l.id,img.width,img.height,t,memo,route):null,f=looks.footprint(l.id,img.width,img.height,q?q.stored:0,route),over=!!q&&f.over;if(l.id===picked)pick={l,f,over};
  tiles[l.id]={text:`Bytes available: ${num(f.avail)}\n${q?`Your text takes: ${num(f.takes)} bytes\n${over?`TOO LONG by ${num(f.short)} bytes`:`Bytes left: ${num(f.left)}`}`:""}`,over}}
 return{summary:`Your text: ${num(n)} characters.${pick&&bytes?`\n${pick.l.label}, ${size}: ${num(pick.f.avail)} bytes available, your text takes ${num(pick.f.takes)} bytes.`:""}`,tiles,over:!!pick&&pick.over}}

// Box-filters RGB pixels down to tw×th.
function shrink(px,w,h,tw,th){const out=new Uint8ClampedArray(tw*th*4);for(let y=0;y<th;y++){const y0=Math.floor(y*h/th),y1=Math.max(y0+1,Math.floor((y+1)*h/th));for(let x=0;x<tw;x++){const x0=Math.floor(x*w/tw),x1=Math.max(x0+1,Math.floor((x+1)*w/tw));let r=0,g=0,b=0,c=0;for(let yy=y0;yy<y1;yy++)for(let xx=x0;xx<x1;xx++){const i=(yy*w+xx)*3;r+=px[i];g+=px[i+1];b+=px[i+2];c++}const o=(y*tw+x)*4;out[o]=r/c;out[o+1]=g/c;out[o+2]=b/c;out[o+3]=255}}return out}
// Live previews, as in Photoshop: a crop from the middle of the picture at full scale, drawn with each look, then shrunk to tile size.
async function previews({seed,token}){if(!img)return;const cw=Math.min(img.width,1280,Math.round(Math.min(img.height,800)*1.6)),ch=Math.min(img.height,Math.round(cw/1.6)),left=Math.floor((img.width-cw)/2),top=Math.floor((img.height-ch)/2);
 const crop=new Uint8Array(cw*ch*3);for(let y=0;y<ch;y++)crop.set(img.data.subarray(((top+y)*img.width+left)*3,((top+y)*img.width+left+cw)*3),y*cw*3);
 const tw=Math.min(320,cw),th=Math.max(1,Math.round(ch*tw/cw));
 for(const l of looks.LOOKS){if(token!==prevToken)return;const px=looks.preview(l.id,crop,cw,ch,3,img.width,img.height,seed);const rgba=shrink(px,cw,ch,tw,th);post({type:"preview",id:l.id,w:tw,h:th,rgba,token},[rgba.buffer]);await new Promise(r=>setTimeout(r,0))}}
let prevToken=0;

// The look drawn on the pixels, before the text is hidden (Photoshop app.js _look; no selection, cover effects off).
function look(text,plain,p,r){let data=r.data;
 if(p.style==="glyph"||p.style==="colorpop"||p.style==="tract"){if(p.mode==="dense")data=carrierArt(data,r,codec.v3FrameBits(plain.slice(0,64),{style:"none",blindCell:p.blindCell,seed:p.seed}),p)}else if(p.style!=="none"){data=engine.render({src:r.data,width:r.width,height:r.height,components:r.components,bits:codec.frameBits(p.mode==="dense"?plain.slice(0,64):text),profile:p}).pixels}
 return effects.apply(data,r.width,r.height,r.components,p.fx,p.seed)}
// Hides the text in the drawn pixels (Photoshop app.js _hide).
function hide(data,text,p,r){if(p.mode==="dense")return dense.embed(data,r.width,r.height,r.components,text,p.bpc);if(p.style==="none")return brightq.embed(data,r.width,r.height,r.components,text);
 const frame=engine.v3FrameBits(text,{style:p.style,blindCell:p.blindCell,seed:p.seed});return{pixels:p.style==="glyph"||p.style==="colorpop"||p.style==="tract"?carrierArt(data,r,frame,p):engine.applyBlindCarrier(data,r.width,r.height,r.components,frame,p).pixels}}
function carrierArt(data,r,frame,p){return p.style==="tract"?tract.renderTract(data,r.width,r.height,r.components,frame,{tractCell:p.blindCell,seed:p.seed}).pixels:p.style==="glyph"?glyph.renderGlyphs(data,r.width,r.height,r.components,frame,{glyphCell:p.blindCell,seed:p.seed}).pixels:colorpop.renderColorPop(data,r.width,r.height,r.components,frame,{colorCell:p.blindCell,seed:p.seed}).pixels}
const tryDecode=f=>{try{return f()}catch(e){return null}};
function anyDecode(r,deep){const hc=tryDecode(()=>dense.extract(r.data,r.width,r.height,r.components));if(hc)return hc;const bq=tryDecode(()=>brightq.extract(r.data,r.width,r.height,r.components));if(bq)return bq;
 return tryDecode(()=>fractional.decodeFractional(r.data,r.width,r.height,r.components,{maxPilotErrors:10}))||tryDecode(()=>glyph.decodeGlyphs(r.data,r.width,r.height,r.components,{}))||tryDecode(()=>colorpop.decodeColorPop(r.data,r.width,r.height,r.components,{}))||tryDecode(()=>engine.decodeBlind(r.data,r.width,r.height,r.components,{deep:!!deep,camera:false}))}

// Reads a saved file's bytes back into pixels the way a browser does (no colour conversion), for the check after saving.
async function filePixels(bytes,png){if(typeof createImageBitmap==="function"&&typeof OffscreenCanvas==="function"){try{const bm=await createImageBitmap(new Blob([bytes],{type:png?"image/png":"image/jpeg"}),{colorSpaceConversion:"none",premultiplyAlpha:"none"}),c=new OffscreenCanvas(bm.width,bm.height),g=c.getContext("2d");g.drawImage(bm,0,0);const d=g.getImageData(0,0,bm.width,bm.height);return{data:new Uint8Array(d.data.buffer),width:d.width,height:d.height,components:4}}catch(e){}}
 if(png){const p=PNG.decode(bytes);return{data:p.data,width:p.width,height:p.height,components:p.components}}const j=jpegDecode(bytes,{useTArray:true,formatAsRGBA:true});return{data:j.data,width:j.width,height:j.height,components:4}}

// One tap: hide the text with this look in a copy of the picture, check it, write the file, then read the file back.
// The original picture is never changed.
async function apply({id,route,plain,name,seed}){if(!img)throw new Error("Choose a picture first (step 2).");if(!plain)throw new Error("Type or load the text to hide first (step 1).");
 const t=sized(plain,name);if(!pack.ready(t)){status("Compressing your text…");await pack.prepare(t,codec.utf8Encode(t))}
 const q=looks.plan(id,img.width,img.height,t,{},route),lk=looks.byId(id),png=route==="full";
 if(!q.fits){const f=looks.footprint(id,img.width,img.height,q.stored,route);throw new Error(`Too long: your text takes ${num(f.takes)} bytes and ${lk.label} has ${num(f.avail)} bytes available at ${png?"Full resolution (PNG)":"Shareable (JPEG)"}.${png?" Use a larger picture.":" Shorten it, or choose Full resolution (PNG)."}`)}
 const p={...looks.profile(id,q.cell,seed),mode:png?"dense":"robust",bpc:q.bpc||2,fx:{}};
 status(`${lk.label}: hiding ${kb(q.bytes)} of text${png?` as a lossless PNG at ${q.bpc} bit/ch`:` as a sharing-safe JPEG (${id==="none"?"8×8 brightness patterns":q.cell+"px marks"})`}…`);
 const r={data:new Uint8Array(img.data),width:img.width,height:img.height,components:3};let text=plain;
 if(name){let fp;if(p.mode==="dense"||p.style==="none")fp=seal.fingerprint(look(plain,plain,p,r),r.width,r.height,3);else{const ph=seal.placeholder(plain,name,keys);fp=seal.fingerprint(hide(look(ph,plain,p,r),ph,p,r).pixels,r.width,r.height,3)}text=seal.sign(plain,name,keys,fp)}
 const e=hide(look(text,plain,p,r),text,p,r),data=e.pixels,back={data,width:r.width,height:r.height,components:3};
 status(`${lk.label}: checking the hidden text…`);
 const d0=png?tryDecode(()=>dense.extract(data,r.width,r.height,3)):anyDecode(back,false);if(!d0||d0.text!==text)throw new Error("verification decode did not match");
 status(`${lk.label} applied. Saving and checking the ${png?"PNG":"JPEG"}…`);
 const bytes=png?PNG.encode(data,r.width,r.height):new Uint8Array(jpegEncode({data:rgba(data,r.width,r.height),width:r.width,height:r.height},JPEG_QUALITY).data);
 let check,sealCheck="";try{const f=await filePixels(bytes,png),d=png?tryDecode(()=>dense.extract(f.data,f.width,f.height,f.components)):anyDecode(f,false);let ok=!!d&&d.text===text;if(ok&&name){const c=seal.check(d.text,f.data,f.width,f.height,f.components);sealCheck=c.line;ok=c.status==="ok"}
  check=ok?"Verified: re-opened the saved file and decoded the message (CRC valid).":"WARNING: the saved file did not decode. Try a larger picture."}catch(err){check="WARNING: could not re-open the saved file to verify it ("+err.message+")."}
 const good=/^Verified/.test(check);
 return{bytes,ext:png?"png":"jpg",good,message:`${good?"✓ APPLIED":"⚠ APPLIED, BUT CHECK FAILED:"} ${lk.label}.\n${check}${sealCheck?"\nSeal on the saved file: "+sealCheck:""}\n${png?"Share the PNG file itself. JPEG conversion or resizing destroys book-size text.":"Survives JPEG and resizing by social media."}`}}
function rgba(rgb,w,h){const o=new Uint8Array(w*h*4);for(let i=0,j=0;i<rgb.length;i+=3,j+=4){o[j]=rgb[i];o[j+1]=rgb[i+1];o[j+2]=rgb[i+2];o[j+3]=255}return o}

// Read hidden text (Photoshop "Read hidden text from this image", deep search on).
function read({data,width,height}){const r={data:new Uint8Array(data),width,height,components:4};
 const hc=tryDecode(()=>dense.extract(r.data,width,height,4));if(hc){const c=seal.check(hc.text,r.data,width,height,4);return{text:c.text,status:`High-capacity decode OK • ${kb(hc.rawBytes)} of text • ${hc.bpc} bit/ch • CRC valid.\n${c.line}`}}
 const bq=tryDecode(()=>brightq.extract(r.data,width,height,4));if(bq){const c=seal.check(bq.text,r.data,width,height,4);return{text:c.text,status:`Invisible (brightness) decode OK • ${kb(bq.rawBytes)} of text • CRC valid.\n${c.line}`}}
 const d=tryDecode(()=>fractional.decodeFractional(r.data,width,height,4,{maxPilotErrors:10}))||tryDecode(()=>glyph.decodeGlyphs(r.data,width,height,4,{}))||tryDecode(()=>colorpop.decodeColorPop(r.data,width,height,4,{}))||engine.decodeBlind(r.data,width,height,4,{deep:true,camera:false,rotationHint:0});
 const c=seal.check(d.text,r.data,width,height,4);
 return{text:c.text,status:`${d.carrier==="glyph"?"Glyph hatch":d.carrier==="colorpop"?"Color Pop":"ISB3 robust"} decode OK • ${codec.utf8Encode(d.text).length} bytes • style ${d.meta.style} • carrier ${d.cell}px • CRC valid.\n${c.line}`}}

function loadText({name,bytes}){if(/\.epub$/i.test(name)){const b=epub.epubText(new Uint8Array(bytes));return{text:b.text,note:`Loaded ${name}: ${b.title||"EPUB"}, ${b.chapters} chapter(s) as plain text.`}}return{text:codec.utf8Decode(new Uint8Array(bytes)),note:`Loaded ${name}.`}}

const post=(m,t)=>self.postMessage(m,t||[]),status=text=>post({type:"status",text});
self.onmessage=async ev=>{const m=ev.data;try{let out;
 if(m.op==="keys")out={...setKeys(m.secret),looks:looks.LOOKS.map(l=>({id:l.id,label:l.label,note:l.note}))};
 else if(m.op==="image"){img={data:new Uint8Array(m.data),width:m.width,height:m.height};out={}}
 else if(m.op==="capacity")out=await capacity(m);
 else if(m.op==="previews"){prevToken=m.token;out=await previews(m)||{}}
 else if(m.op==="apply"){out=await apply(m);post({rid:m.rid,ok:true,out},[out.bytes.buffer]);return}
 else if(m.op==="read")out=read(m);
 else if(m.op==="loadText")out=loadText(m);
 post({rid:m.rid,ok:true,out})}catch(e){post({rid:m.rid,ok:false,error:e&&e.message||String(e)})}};
