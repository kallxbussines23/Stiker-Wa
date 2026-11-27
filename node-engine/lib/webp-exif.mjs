import { createHash } from "node:crypto";
function chunk(fourcc,data){
 const b=Buffer.from(data),pad=b.length&1,out=Buffer.alloc(8+b.length+pad);
 out.write(fourcc,0,4,"ascii");out.writeUInt32LE(b.length,4);b.copy(out,8);return out;
}
function parseChunks(buf){
 if(buf.toString("ascii",0,4)!=="RIFF"||buf.toString("ascii",8,12)!=="WEBP")throw new Error("Invalid WebP RIFF");
 const out=[];for(let p=12;p+8<=buf.length;){const id=buf.toString("ascii",p,p+4),n=buf.readUInt32LE(p+4),end=p+8+n;if(end>buf.length)throw new Error("Truncated WebP");out.push({id,data:buf.subarray(p+8,end)});p=end+(n&1);}return out;
}
function exif(meta){
 const data=Buffer.from(JSON.stringify(meta),"utf8"),h=Buffer.alloc(26);
 h[0]=0x4d;h[1]=0x4d;h[2]=0;h[3]=0x2a;h.writeUInt32BE(8,4);h.writeUInt16BE(1,8);h.writeUInt16BE(0x5741,10);h.writeUInt16BE(7,12);h.writeUInt32BE(data.length,14);h.writeUInt32BE(26,18);
 return Buffer.concat([h,data]);
}
export function injectSoundExif(webp,audio){
 const chunks=parseChunks(Buffer.from(webp)),vp8x=chunks.find(c=>c.id==="VP8X");
 if(!vp8x||vp8x.data.length<10)throw new Error("Animated WebP VP8X header missing");
 const head=Buffer.from(vp8x.data);head[0]|=0x08;
 const meta={"sticker-pack-id":"kall-x-sound-sticker","sticker-pack-name":"Kall Sound Stickers","sticker-pack-publisher":"Kall-X",emojis:["🔊"],"sound-sha256":createHash("sha256").update(audio).digest("base64")};
 const body=Buffer.concat([chunk("VP8X",head),...chunks.filter(c=>c.id!=="VP8X"&&c.id!=="EXIF").map(c=>chunk(c.id,c.data)),chunk("EXIF",exif(meta))]);
 const riff=Buffer.alloc(12);riff.write("RIFF",0,4,"ascii");riff.writeUInt32LE(4+body.length,4);riff.write("WEBP",8,4,"ascii");return Buffer.concat([riff,body]);
}
