import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import pino from "pino";
import { makeWASocket, useMultiFileAuthState, DisconnectReason, proto, generateWAMessage, prepareWAMessageMedia, Browsers } from "@whiskeysockets/baileys";
import { installSoundStickerCodec, registerPendingSoundSticker } from "./lib/sound-wire.mjs";
import { injectSoundExif } from "./lib/webp-exif.mjs";

const dataRoot=process.argv[2]||path.join(os.homedir(),"kall-sticker-audio"), authDir=path.join(dataRoot,"wa-auth"), logger=pino({level:"silent"});
const chats=new Map();let sock=null,state="STARTING",lastError="",pairCode="",registered=false,connecting=false,reconnectTimer=null;
installSoundStickerCodec(proto);
function reply(res,code,obj){const body=JSON.stringify(obj);res.writeHead(code,{"content-type":"application/json; charset=utf-8","content-length":Buffer.byteLength(body)});res.end(body);}
function body(req){return new Promise((resolve,reject)=>{let raw="";req.on("data",x=>{raw+=x;if(raw.length>1048576)reject(new Error("Request terlalu besar"));});req.on("end",()=>{try{resolve(raw?JSON.parse(raw):{});}catch{reject(new Error("JSON tidak valid"));}});req.on("error",reject);});}
function upsert(c){const id=c?.id||c?.jid||c?.remoteJid;if(!id||(!id.endsWith("@s.whatsapp.net")&&!id.endsWith("@g.us")))return;chats.set(id,{...(chats.get(id)||{}),...c,id});}
function attach(s,save,authState){
 s.ev.on("creds.update",async()=>{await save();registered=Boolean(authState.creds.registered)||registered;});
 s.ev.on("messaging-history.set",({chats:cs=[],contacts=[]})=>{cs.forEach(upsert);contacts.forEach(c=>upsert({id:c.id,name:c.name||c.notify||c.verifiedName}));});
 s.ev.on("chats.upsert",cs=>cs.forEach(upsert));s.ev.on("chats.update",cs=>cs.forEach(upsert));
 s.ev.on("contacts.upsert",cs=>cs.forEach(c=>upsert({id:c.id,name:c.name||c.notify||c.verifiedName})));
 s.ev.on("messages.upsert",({messages=[]})=>messages.forEach(m=>{const id=m.key?.remoteJid;if(id)upsert({id,name:m.pushName,conversationTimestamp:Number(m.messageTimestamp||Date.now()/1000)});}));
 s.ev.on("connection.update",u=>{
  if(u.connection==="open"){state="CONNECTED";lastError="";pairCode="";}
  if(u.connection==="connecting")state="CONNECTING";
  if(u.connection==="close"){
   const err=u.lastDisconnect?.error;
   const code=err?.output?.statusCode;
   state=code===DisconnectReason.loggedOut?"LOGGED_OUT":"RECONNECTING";
   lastError=code===DisconnectReason.loggedOut?"Perangkat tertaut dicabut; pairing ulang diperlukan.":(err?.message||"Koneksi WhatsApp terputus");
   if(code!==DisconnectReason.loggedOut){clearTimeout(reconnectTimer);reconnectTimer=setTimeout(()=>connect().catch(e=>{lastError=e.message;state="ERROR";}),3000);}
  }
 });
}
async function connect(){
 if(connecting)return;connecting=true;
 try{
  fs.mkdirSync(dataRoot,{recursive:true});const a=await useMultiFileAuthState(authDir);registered=Boolean(a.state.creds.registered);
  // Keep WhiskeySockets' stock WhatsApp Web protocol version and browser identity.
  // Its default browser is Browsers.macOS('Chrome'); use the same identity for pairing.
  sock=makeWASocket({auth:a.state,logger,printQRInTerminal:false,browser:Browsers.macOS("Chrome"),syncFullHistory:true,markOnlineOnConnect:false});
  attach(sock,a.saveCreds,a.state);state=registered?"CONNECTING":"PAIRING_REQUIRED";
 }finally{connecting=false;}
}
async function sendSound(jid,webpPath,audioPath){
 if(!sock||state!=="CONNECTED")throw new Error("WhatsApp belum terhubung");
 const raw=fs.readFileSync(webpPath),audio=fs.readFileSync(audioPath);
 if(raw.length>950000||audio.length>950000)throw new Error("Media melebihi batas ukuran Sound Sticker");
 const sticker=injectSoundExif(raw,audio);
 const prepared=await prepareWAMessageMedia({audio,mimetype:"audio/ogg; codecs=opus",ptt:false},{upload:sock.waUploadToServer,logger:sock.logger,jid});
 const audioBytes=proto.Message.AudioMessage.encode(prepared.audioMessage).finish();
 const userJid=sock.authState?.creds?.me?.id||sock.user?.id;if(!userJid)throw new Error("User JID belum tersedia");
 const msg=await generateWAMessage(jid,{sticker,width:512,height:512,isAnimated:true,mimetype:"image/webp"},{userJid,upload:sock.waUploadToServer,logger:sock.logger});
 registerPendingSoundSticker(msg.message.stickerMessage,audioBytes,"🔊");
 await sock.relayMessage(jid,msg.message,{messageId:msg.key.id});return msg.key.id;
}
async function handler(req,res){
 const u=new URL(req.url,"http://127.0.0.1");
 try{
  if(req.method==="GET"&&u.pathname==="/status"){reply(res,200,{ok:true,connected:state==="CONNECTED",state,registered,pairCode,error:lastError});return;}
  if(req.method==="POST"&&u.pathname==="/pair"){
   const b=await body(req);if(registered){reply(res,200,{ok:true,message:"Session sudah tersimpan; mencoba menyambungkan ulang."});return;}
   if(!sock)await connect();const n=String(b.phone||"").replace(/\D/g,"");if(n.length<8)throw new Error("Nomor tidak valid; sertakan kode negara");
   pairCode=await sock.requestPairingCode(n);state="PAIRING_REQUIRED";reply(res,200,{ok:true,code:pairCode,message:"Masukkan kode di WhatsApp > Perangkat tertaut"});return;
  }
  if(req.method==="GET"&&u.pathname==="/chats"){
   const list=[...chats.values()].sort((a,b)=>Number(b.conversationTimestamp||0)-Number(a.conversationTimestamp||0)).slice(0,200).map(c=>({jid:c.id,name:c.name||c.notify||c.subject||c.id}));
   reply(res,200,{ok:true,chats:list});return;
  }
  if(req.method==="POST"&&u.pathname==="/send"){
   const b=await body(req),jid=String(b.jid||"");if(!jid.endsWith("@s.whatsapp.net")&&!jid.endsWith("@g.us"))throw new Error("JID tujuan tidak valid");
   if(!sock||state!=="CONNECTED")throw new Error("WhatsApp belum terhubung");if(!fs.existsSync(b.webpPath||""))throw new Error("WebP tidak ditemukan");
   let id;if(b.sound){if(!fs.existsSync(b.audioPath||""))throw new Error("Audio Opus tidak ditemukan");id=await sendSound(jid,b.webpPath,b.audioPath);}
   else{id=(await sock.sendMessage(jid,{sticker:fs.readFileSync(b.webpPath),isAnimated:Boolean(b.animated)}))?.key?.id;}
   reply(res,200,{ok:true,messageId:id||""});return;
  }
  if(req.method==="POST"&&u.pathname==="/logout"){
   if(sock){try{await sock.logout();}catch{}sock=null;}fs.rmSync(authDir,{recursive:true,force:true});registered=false;state="LOGGED_OUT";pairCode="";reply(res,200,{ok:true});return;
  }
  reply(res,404,{ok:false,error:"Not found"});
 }catch(e){reply(res,400,{ok:false,error:e?.message||String(e)});}
}
http.createServer(handler).listen(32123,"127.0.0.1",async()=>{try{if(fs.existsSync(path.join(authDir,"creds.json")))await connect();else state="PAIRING_REQUIRED";}catch(e){state="ERROR";lastError=e.message;}});
