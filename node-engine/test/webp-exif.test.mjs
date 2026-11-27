import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { injectSoundExif } from "../lib/webp-exif.mjs";
function chunk(id,data){const d=Buffer.from(data),out=Buffer.alloc(8+d.length+(d.length&1));out.write(id,0,4,"ascii");out.writeUInt32LE(d.length,4);d.copy(out,8);return out;}
function fixture(){
 const vp8x=Buffer.alloc(10);vp8x[0]=0x02;vp8x.writeUIntLE(511,4,3);vp8x.writeUIntLE(511,7,3);
 const body=Buffer.concat([chunk("VP8X",vp8x),chunk("ANIM",Buffer.alloc(6)),chunk("ANMF",Buffer.alloc(16))]);
 const riff=Buffer.alloc(12);riff.write("RIFF",0,4,"ascii");riff.writeUInt32LE(4+body.length,4);riff.write("WEBP",8,4,"ascii");return Buffer.concat([riff,body]);
}
test("sound EXIF metadata includes audio SHA-256",()=>{
 const audio=Buffer.from("test ogg payload"),result=injectSoundExif(fixture(),audio);
 assert.equal(result.toString("ascii",0,4),"RIFF");assert.equal(result.toString("ascii",8,12),"WEBP");
 assert.ok(result.includes(Buffer.from("EXIF")));
 assert.ok(result.includes(Buffer.from(createHash("sha256").update(audio).digest("base64"))));
});
