const INSTALLED=Symbol.for("kall.soundStickerCodec.installed");
const pending=new WeakMap();
export function registerPendingSoundSticker(stickerMessage,audioBytes,emojis="🔊"){
 if(!stickerMessage||!audioBytes?.length)throw new Error("Sticker and audio bytes are required");
 pending.set(stickerMessage,{audioBytes:Buffer.from(audioBytes),emojis,premium:0});
}
function cloneWithout(obj,keys){
 const copy=Object.create(Object.getPrototypeOf(obj)||Object.prototype);
 for(const key of Object.keys(obj))if(!keys.has(key))copy[key]=obj[key];
 return copy;
}
export function installSoundStickerCodec(proto){
 if(!proto?.Message?.StickerMessage)throw new Error("Baileys proto.Message is unavailable");
 if(proto.Message[INSTALLED])return;
 const original=proto.Message.encode,Sticker=proto.Message.StickerMessage;
 proto.Message.encode=function(message,writer){
  const attachment=message?.stickerMessage?pending.get(message.stickerMessage):null;
  if(!attachment)return original.call(this,message,writer);
  const rest=cloneWithout(message,new Set(["stickerMessage","audioStickerMessage"]));
  const w=original.call(this,rest,writer);
  w.uint32((134<<3)|2).fork();
   w.uint32((1<<3)|2).fork();
    w.uint32((26<<3)|2).fork();
     Sticker.encode(cloneWithout(message.stickerMessage,new Set(["premium","emojis","audioMessage"])),w);
     w.uint32((24<<3)|0).uint32(attachment.premium);
     w.uint32((25<<3)|2).string(attachment.emojis);
     w.uint32((26<<3)|2).bytes(attachment.audioBytes);
    w.ldelim();
   w.ldelim();
  w.ldelim();
  return w;
 };
 Object.defineProperty(proto.Message,INSTALLED,{value:true});
}
