package com.kallx.stickeraudio

import android.content.Context
import android.content.res.AssetManager
import java.io.File
import java.io.FileOutputStream

object NodeRuntime {
    @Volatile private var starting=false
    @Volatile private var started=false
    init { System.loadLibrary("node"); System.loadLibrary("native-lib") }
    external fun startNodeWithArguments(args:Array<String>):Int
    @Synchronized fun start(context:Context){
        if(started||starting)return
        starting=true
        val app=context.applicationContext
        Thread{
            try{
                val dir=File(app.filesDir,"nodeapp")
                val entry=File(dir,"server.mjs")
                if(!entry.exists())copyTree(app.assets,"nodeapp",dir)
                check(entry.exists()){ "Node server asset missing" }
                started=true
                startNodeWithArguments(arrayOf("node",entry.absolutePath,app.filesDir.absolutePath))
            }catch(t:Throwable){started=false;android.util.Log.e("KallNode","Node runtime failed",t)}
            finally{starting=false}
        }.apply{name="KallNodeRuntime";isDaemon=true}.start()
    }
    private fun copyTree(am:AssetManager,path:String,out:File){
        val children=am.list(path)?: emptyArray()
        if(children.isNotEmpty()){out.mkdirs();children.forEach{copyTree(am,"$path/$it",File(out,it))}}
        else{out.parentFile?.mkdirs();am.open(path).use{input->FileOutputStream(out).use{input.copyTo(it)}}}
    }
}
