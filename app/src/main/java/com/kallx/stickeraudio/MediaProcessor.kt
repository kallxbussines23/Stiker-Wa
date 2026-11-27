package com.kallx.stickeraudio

import com.arthenica.ffmpegkit.FFmpegKit
import com.arthenica.ffmpegkit.ReturnCode
import java.io.File

object MediaProcessor {
    data class Result(val webp:File,val audio:File?,val animated:Boolean)
    private fun quote(s:String)="'"+s.replace("'","'\\''")+"'"
    private fun run(command:String){
        val session=FFmpegKit.execute(command)
        if(!ReturnCode.isSuccess(session.returnCode))throw IllegalStateException(session.failStackTrace?:session.output?:"FFmpeg failed")
    }
    fun convert(input:File,audioInput:File?,sound:Boolean,outDir:File):Result{
        outDir.mkdirs()
        val isVideo=input.extension.lowercase() in listOf("mp4","mov","webm","mkv","3gp","m4v","avi")
        val webp=File(outDir,"sticker.webp")
        val vf="scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000,format=rgba"
        if(isVideo)run("-y -i "+quote(input.absolutePath)+" -t 10 -vf \"fps=10,"+vf+"\" -an -c:v libwebp_anim -loop 0 -q:v 50 "+quote(webp.absolutePath))
        else run("-y -i "+quote(input.absolutePath)+" -frames:v 1 -vf \""+vf+"\" -c:v libwebp -q:v 75 "+quote(webp.absolutePath))
        var opus:File?=null
        if(sound){
            val source=audioInput?:throw IllegalArgumentException("Pilih audio untuk Sound Sticker")
            opus=File(outDir,"sound.ogg")
            run("-y -i "+quote(source.absolutePath)+" -t 10 -vn -ar 48000 -af aformat=channel_layouts=mono -c:a libopus -b:a 24k -f ogg "+quote(opus.absolutePath))
        }
        check(webp.exists()&&webp.length()>0){"WebP gagal dibuat"}
        return Result(webp,opus,isVideo)
    }
}
