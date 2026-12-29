// InfoStyling phone app screen. Works the same as the Photoshop panel: text, look tiles with live previews,
// Shareable or Full resolution, one Apply filter button, and Read hidden text. The work itself runs in worker.js.
"use strict";
(function(){
const $=id=>document.getElementById(id),PREVIEW=20000,DECODED_MAX=5*1024*1024,STORAGE_KEY="infostyling.mobile",SEAL_KEY="infostyling.sealkey",SEED=24681357;
// The largest picture a phone's web view can hold in one canvas (iPhone limit, 16.7 megapixels).
const MAX_PIXELS=16777216;
const Cap=window.Capacitor,native=!!(Cap&&Cap.isNativePlatform&&Cap.isNativePlatform()),platform=Cap&&Cap.getPlatform?Cap.getPlatform():"web";
const Filesystem=native?Cap.registerPlugin("Filesystem"):null,Share=native?Cap.registerPlugin("Share"):null;
const worker=new Worker("js/worker.js");let rid=0;const waiting={};
worker.onmessage=ev=>{const m=ev.data;if(m.type==="status"){result(m.text,"working");return}if(m.type==="preview"){showPreview(m);return}if(m.type==="measuring"){for(const l of LOOKS)setTileSpace(l.id,"Measuring…",false);return}
 const w=waiting[m.rid];if(!w)return;delete waiting[m.rid];m.ok?w.res(m.out):w.rej(new Error(m.error))};
const call=(op,args,transfer)=>new Promise((res,rej)=>{const id=++rid;waiting[id]={res,rej};worker.postMessage({...args,op,rid:id},transfer||[])});

let LOOKS=[],picked="none",route="share",fileText=null,fileName=null,imgName="picture",lastResult=null,lastDecoded="",busy=false,previewToken=0,state={};
const status=t=>{$("status").textContent=t};
function result(text,kind){const e=$("lookStatus");e.textContent=text;e.className="lookStatus "+(kind||"")}
const message=()=>fileText!=null?fileText:$("message").value;
const signName=()=>$("signName").value.trim();
function save(){try{localStorage.setItem(STORAGE_KEY,JSON.stringify(state))}catch(e){}}
function setTileSpace(id,text,over){const e=$("space_"+id);if(!e)return;e.textContent=text;e.className=over?"route over":"route"}
function setSpace(text,over){const e=$("space");e.textContent=text;e.className=over?"space over":"space"}

function buildLooks(){const root=$("looks");root.innerHTML="";for(const l of LOOKS){const d=document.createElement("div");d.className="tile";d.id="tile_"+l.id;d.innerHTML=`<div class="ph" id="ph_${l.id}"></div><div class="name"><input type="radio" name="look" id="name_${l.id}" value="${l.id}"> ${l.label}</div><div class="route">${l.note}</div><div class="route" id="space_${l.id}"></div>`;root.appendChild(d);d.addEventListener("click",()=>{pick(l.id);capacity()})}}
function pick(id,r){if(id)picked=id;if(r)route=r;for(const l of LOOKS){$("tile_"+l.id).className=l.id===picked?"tile picked":"tile";$("name_"+l.id).checked=l.id===picked}
 $("outShare").checked=route==="share";$("outFull").checked=route==="full";state.route=route;state.picked=picked;save();
 if(!busy)$("applyFilter").textContent=`Apply filter: ${LOOKS.find(l=>l.id===picked).label}, ${route==="share"?"Shareable (JPEG)":"Full resolution (PNG)"}`}
function showPreview(m){if(m.token!==previewToken)return;const ph=$("ph_"+m.id);if(!ph)return;let c=ph.tagName==="CANVAS"?ph:null;if(!c){c=document.createElement("canvas");c.id="ph_"+m.id;ph.parentNode.replaceChild(c,ph)}c.width=m.w;c.height=m.h;c.getContext("2d").putImageData(new ImageData(new Uint8ClampedArray(m.rgba.buffer),m.w,m.h),0,0)}

let capTimer=null,capRunning=false,capAgain=false;
function capacity(){clearTimeout(capTimer);capTimer=setTimeout(runCapacity,250)}
async function runCapacity(){if(capRunning){capAgain=true;return}capRunning=true;try{const text=message();$("payloadSize").textContent=text?`${text.length.toLocaleString("en-US")} characters typed or loaded.`:"No text yet.";
  const r=await call("capacity",{text,name:signName(),route,picked});for(const l of LOOKS)setTileSpace(l.id,r.tiles[l.id]?r.tiles[l.id].text:"",r.tiles[l.id]&&r.tiles[l.id].over);setSpace(r.summary,r.over)}catch(e){status("Space check failed: "+e.message)}finally{capRunning=false;if(capAgain){capAgain=false;runCapacity()}}}
function previews(){if(!imgReady)return;previewToken++;call("previews",{seed:SEED,token:previewToken}).catch(e=>status("Preview failed: "+e.message))}

// Decodes a picture file into pixels. For hiding, colours are converted to sRGB (what the saved file holds);
// for reading, values are taken as stored, the way the Chrome plugin reads them.
async function filePixels(file,forReading){let bm;const o=forReading?{colorSpaceConversion:"none",premultiplyAlpha:"none"}:{};
 try{bm=await createImageBitmap(file,o)}catch(e){bm=await new Promise((res,rej)=>{const im=new Image(),u=URL.createObjectURL(file);im.onload=()=>{res(im)};im.onerror=()=>rej(new Error("This picture type cannot be opened here. Use a JPEG or PNG."));im.src=u})}
 let w=bm.width||bm.naturalWidth,h=bm.height||bm.naturalHeight,note="";if(!forReading&&w*h>MAX_PIXELS){const s=Math.sqrt(MAX_PIXELS/(w*h));note=` Reduced from ${w}×${h} px, the most a phone can hold.`;w=Math.floor(w*s);h=Math.floor(h*s)}
 const c=document.createElement("canvas");c.width=w;c.height=h;const g=c.getContext("2d",{willReadFrequently:true});g.drawImage(bm,0,0,w,h);const d=g.getImageData(0,0,w,h);if(bm.close)bm.close();return{data:d.data,width:w,height:h,note,canvas:c}}
let imgReady=false;
async function loadImage(file){imgName=String(file.name||"picture").replace(/\.[^.]+$/,"")||"picture";status(`Opening ${file.name||"picture"}…`);imgReady=false;
 const p=await filePixels(file,false),rgb=new Uint8Array(p.width*p.height*3);for(let i=0,j=0;j<p.data.length;i+=3,j+=4){const a=p.data[j+3]/255;rgb[i]=p.data[j]*a+255*(1-a);rgb[i+1]=p.data[j+1]*a+255*(1-a);rgb[i+2]=p.data[j+2]*a+255*(1-a)}
 await call("image",{data:rgb.buffer,width:p.width,height:p.height},[rgb.buffer]);imgReady=true;
 $("imageInfo").textContent=`${file.name||"Picture"}: ${p.width.toLocaleString("en-US")} × ${p.height.toLocaleString("en-US")} px.${p.note}`;const t=$("thumb");t.src=p.canvas.toDataURL("image/jpeg",.8);t.classList.remove("hidden");
 for(const l of LOOKS){const e=$("ph_"+l.id);if(e&&e.tagName==="CANVAS"){const d=document.createElement("div");d.className="ph";d.id="ph_"+l.id;e.parentNode.replaceChild(d,e)}}
 $("shareResult").classList.add("hidden");lastResult=null;result("","");status("Ready.");capacity();previews()}

function b64(bytes){let s="";for(let i=0;i<bytes.length;i+=0x8000)s+=String.fromCharCode.apply(null,bytes.subarray(i,i+0x8000));return btoa(s)}
const mime=ext=>ext==="png"?"image/png":ext==="jpg"?"image/jpeg":"text/plain";
// Saves a file. Phone: written to the app's Documents folder (Files app on iPhone, Documents/InfoStyling on Android),
// then the share sheet opens so it can go to Photos, Messages, mail or social media. Browser: a normal download.
async function saveBytes(bytes,name,ext){if(!native){const a=document.createElement("a"),u=URL.createObjectURL(new Blob([bytes],{type:mime(ext)}));a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);return`Downloaded ${name}.`}
 const data=b64(bytes);let where="";try{const dir="DOCUMENTS",path=platform==="android"?"InfoStyling/"+name:name;if(platform==="android"){try{await Filesystem.requestPermissions()}catch(e){}}await Filesystem.writeFile({path,data,directory:dir,recursive:true});where=platform==="android"?`Saved to Documents/InfoStyling/${name}.`:`Saved ${name} in Files › On My iPhone › InfoStyling.`}catch(e){where=`Could not save to Documents (${e.message}).`}
 const tmp=await Filesystem.writeFile({path:name,data,directory:"CACHE",recursive:true});try{await Share.share({title:name,files:[tmp.uri]})}catch(e){if(!/cancel/i.test(e.message||""))where+=` Share failed: ${e.message}`}return where}
function stamp(){const d=new Date(),p=n=>String(n).padStart(2,"0");return`${d.getFullYear()}${p(d.getMonth()+1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`}

async function applyFilter(){if(busy)return;busy=true;const b=$("applyFilter"),label=LOOKS.find(l=>l.id===picked).label;b.disabled=true;b.textContent="Working… please wait";$("shareResult").classList.add("hidden");result(`Applying ${label}…`,"working");
 try{const r=await call("apply",{id:picked,route,plain:message(),name:signName(),seed:SEED});const name=`${imgName}_${picked}_${stamp()}.${r.ext}`;lastResult={bytes:r.bytes,name,ext:r.ext};result(r.message,r.good?"ok":"bad");$("shareResult").classList.remove("hidden");
  const where=await saveBytes(r.bytes,name,r.ext);result(r.message+"\n"+where,r.good?"ok":"bad")}
 catch(e){result("✗ NOT APPLIED. "+e.message,"bad")}finally{busy=false;b.disabled=false;pick()}}

async function readPicture(file){status(`Reading ${file.name||"picture"}…`);$("decoded").value="";try{const p=await filePixels(file,true),buf=new Uint8Array(p.data.buffer).slice().buffer;const r=await call("read",{data:buf,width:p.width,height:p.height},[buf]);lastDecoded=r.text;$("decoded").value=r.text.length>DECODED_MAX?r.text.slice(0,DECODED_MAX)+`\n\n… ${r.text.length-DECODED_MAX} more characters. Use "Save decoded text…" for the full text.`:r.text;status(r.status)}catch(e){status("Read failed: "+e.message)}}
async function loadText(file){try{const bytes=new Uint8Array(await file.arrayBuffer()),r=await call("loadText",{name:file.name,bytes:bytes.buffer},[bytes.buffer]);fileText=r.text;fileName=file.name;$("message").value=r.text.length>PREVIEW?r.text.slice(0,PREVIEW)+"\n…":r.text;status(r.note);capacity()}catch(e){status("Load file failed: "+e.message)}}

async function start(){try{state=JSON.parse(localStorage.getItem(STORAGE_KEY)||"{}")||{}}catch(e){state={}}let secret=null;try{secret=localStorage.getItem(SEAL_KEY)}catch(e){}
 const k=await call("keys",{secret});try{localStorage.setItem(SEAL_KEY,k.secret)}catch(e){}$("keyId").textContent=`Your key ID: ${k.keyId}. Publish it so people can tell your seal from a counterfeit.`;LOOKS=k.looks;
 if(state.picked&&LOOKS.some(l=>l.id===state.picked))picked=state.picked;if(state.route==="full")route="full";$("signName").value=state.signName||"";buildLooks();pick();
 $("outShare").addEventListener("change",()=>{pick(null,"share");capacity()});$("outFull").addEventListener("change",()=>{pick(null,"full");capacity()});
 $("message").addEventListener("input",()=>{fileText=null;fileName=null;capacity()});
 $("signName").addEventListener("input",()=>{state.signName=$("signName").value;save();capacity()});
 $("clearText").addEventListener("click",()=>{fileText=null;fileName=null;$("message").value="";capacity()});
 $("loadFile").addEventListener("click",()=>$("textInput").click());$("textInput").addEventListener("change",e=>{const f=e.target.files[0];e.target.value="";if(f)loadText(f)});
 $("pickImage").addEventListener("click",()=>$("imageInput").click());$("imageInput").addEventListener("change",e=>{const f=e.target.files[0];e.target.value="";if(f)loadImage(f).catch(err=>status("Open failed: "+err.message))});
 $("refreshPreviews").addEventListener("click",previews);$("applyFilter").addEventListener("click",applyFilter);
 $("shareResult").addEventListener("click",async()=>{if(!lastResult)return;try{status(await saveBytes(lastResult.bytes,lastResult.name,lastResult.ext))}catch(e){status("Save failed: "+e.message)}});
 $("decodeBlind").addEventListener("click",()=>$("readInput").click());$("readInput").addEventListener("change",e=>{const f=e.target.files[0];e.target.value="";if(f)readPicture(f)});
 $("saveFile").addEventListener("click",async()=>{if(!lastDecoded){status("Nothing decoded yet.");return}try{status(await saveBytes(new TextEncoder().encode(lastDecoded),"decoded.txt","txt"))}catch(e){status("Save failed: "+e.message)}});
 capacity()}
start().catch(e=>status("Start failed: "+e.message));
// Test hook: lets the automated test feed files without a person tapping.
window.InfoStylingTest={loadImage,loadText,readPicture,applyFilter,pick:(id,r)=>{pick(id,r);capacity()},last:()=>lastResult,decoded:()=>lastDecoded};
})();
