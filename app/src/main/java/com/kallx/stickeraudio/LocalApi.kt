package com.kallx.stickeraudio

import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

object LocalApi {
    private const val BASE="http://127.0.0.1:32123"
    fun get(path:String)=request("GET",path,null)
    fun post(path:String,body:JSONObject)=request("POST",path,body)
    private fun request(method:String,path:String,body:JSONObject?):JSONObject{
        val c=URL(BASE+path).openConnection() as HttpURLConnection
        c.requestMethod=method;c.connectTimeout=7000;c.readTimeout=25000
        c.setRequestProperty("Accept","application/json")
        if(body!=null){c.doOutput=true;c.setRequestProperty("Content-Type","application/json");c.outputStream.use{it.write(body.toString().toByteArray(Charsets.UTF_8))}}
        val code=c.responseCode
        val stream=if(code in 200..299)c.inputStream else c.errorStream
        val result=JSONObject(stream?.bufferedReader()?.use{it.readText()}?:"{}")
        c.disconnect()
        if(code !in 200..299||!result.optBoolean("ok"))throw IllegalStateException(result.optString("error","HTTP "+code))
        return result
    }
}
