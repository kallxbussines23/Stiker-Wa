package com.kallx.stickeraudio

import android.app.Activity
import android.app.AlertDialog
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.view.Gravity
import android.widget.*
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.util.concurrent.Executors

class MainActivity : Activity() {
    private val io = Executors.newSingleThreadExecutor()
    private lateinit var status: TextView
    private lateinit var pairing: TextView
    private lateinit var phone: EditText
    private lateinit var jid: EditText
    private lateinit var visualLabel: TextView
    private lateinit var audioLabel: TextView
    private var visual: File? = null
    private var audio: File? = null
    private val visualReq = 51
    private val audioReq = 52

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val root = LinearLayout(this).apply { orientation=1; setPadding(20,24,20,24); setBackgroundColor(0xFF10111A.toInt()) }
        val scroll = ScrollView(this)
        root.addView(label("KALL STICKER AUDIO",22,0xFFFFFFFF.toInt(),true))
        root.addView(label("Photo • Animated • Sound Sticker",13,0xFFADB2C7.toInt(),true))
        status=label("Starting Node.js…",14,0xFFFFC857.toInt())
        pairing=label("Pairing: —",14,0xFFB9ACFF.toInt())
        phone=edit("Nomor WA + kode negara (62812…)")
        jid=edit("JID tujuan: 628xxx@s.whatsapp.net")
        visualLabel=label("Belum memilih media",12,0xFFADB2C7.toInt())
        audioLabel=label("Audio opsional belum dipilih",12,0xFFADB2C7.toInt())
        root.addView(status); root.addView(phone)
        root.addView(btn("Minta pairing code"){ pair() }); root.addView(pairing)
        root.addView(btn("Refresh status"){ refresh() })
        root.addView(btn("Logout / hapus session"){ logout() })
        root.addView(label("MEDIA",13,0xFF9C8CFF.toInt()))
        root.addView(btn("Pilih foto atau video"){ pick(visualReq,"*/*", arrayOf("image/*","video/*")) })
        root.addView(visualLabel)
        root.addView(btn("Pilih audio"){ pick(audioReq,"audio/*",null) }); root.addView(audioLabel)
        root.addView(label("CHAT & PENGIRIMAN",13,0xFF9C8CFF.toInt()))
        root.addView(jid)
        root.addView(btn("Muat daftar chat"){ loadChats() })
        root.addView(btn("Kirim stiker foto / animasi"){ send(false) })
        root.addView(btn("Kirim Sound Sticker"){ send(true) })
        scroll.addView(root); setContentView(scroll)
        NodeRuntime.start(this)
        io.execute { Thread.sleep(1800); runOnUiThread { refresh() } }
    }
    private fun label(s:String,size:Int,color:Int,center:Boolean=false)=TextView(this).apply { text=s;textSize=size.toFloat();setTextColor(color);gravity=if(center) Gravity.CENTER else Gravity.START;setPadding(10,12,10,12) }
    private fun edit(h:String)=EditText(this).apply { hint=h;setSingleLine(true);setTextColor(-1);setHintTextColor(0xFF888888.toInt()) }
    private fun btn(s:String, f:()->Unit)=Button(this).apply { text=s;isAllCaps=false;setOnClickListener{f()} }
    private fun toast(s:String)=Toast.makeText(this,s,Toast.LENGTH_LONG).show()
    private fun api(f:()->Unit){io.execute{try{f()}catch(t:Throwable){runOnUiThread{status.text="Error: "+(t.message?: "unknown");toast(t.message?: "Request gagal")}}}}
    private fun pair(){
        val n=phone.text.toString().filter{it.isDigit()}
        if(n.length<8){toast("Masukkan nomor dengan kode negara");return}
        api{val r=LocalApi.post("/pair",JSONObject().put("phone",n));runOnUiThread{pairing.text="Pairing code: "+r.optString("code","Session sudah terdaftar");refresh()}}
    }
    private fun refresh()=api{
        val r=LocalApi.get("/status")
        runOnUiThread{status.text=if(r.optBoolean("connected")) "WhatsApp CONNECTED" else "WhatsApp "+r.optString("state","DISCONNECTED");pairing.text=if(r.optBoolean("registered")) "Session tersimpan" else "Pairing: "+r.optString("pairCode","—")}
    }
    private fun logout(){AlertDialog.Builder(this).setTitle("Logout?").setMessage("Hapus session WhatsApp dari aplikasi?").setNegativeButton("Batal",null).setPositiveButton("Logout"){_,_->api{LocalApi.post("/logout",JSONObject());runOnUiThread{toast("Session dihapus");refresh()}}}.show()}
    private fun pick(code:Int,type:String,mimes:Array<String>?){
        val i=Intent(Intent.ACTION_OPEN_DOCUMENT).apply{addCategory(Intent.CATEGORY_OPENABLE);this.type=type;if(mimes!=null)putExtra(Intent.EXTRA_MIME_TYPES,mimes);addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)}
        startActivityForResult(i,code)
    }
    @Deprecated("Document picker")
    override fun onActivityResult(requestCode:Int,resultCode:Int,data:Intent?){
        super.onActivityResult(requestCode,resultCode,data);if(resultCode!=RESULT_OK||data?.data==null)return
        val uri=data.data!!
        io.execute{
            val f=File(cacheDir,System.currentTimeMillis().toString()+"_"+(uri.lastPathSegment?: "media").replace(Regex("[^A-Za-z0-9._-]"),"_"))
            contentResolver.openInputStream(uri).use{input->requireNotNull(input);FileOutputStream(f).use{input.copyTo(it)}}
            runOnUiThread{if(requestCode==visualReq){visual=f;visualLabel.text="Media: "+f.name}else if(requestCode==audioReq){audio=f;audioLabel.text="Audio: "+f.name}}
        }
    }
    private fun loadChats()=api{
        val a=LocalApi.get("/chats").optJSONArray("chats")
        if(a==null||a.length()==0){runOnUiThread{toast("Chat belum tersinkron; isi JID manual")};return@api}
        val items=Array(a.length()){i->val c=a.getJSONObject(i);c.optString("name")+" • "+c.optString("jid")}
        runOnUiThread{AlertDialog.Builder(this).setTitle("Pilih chat").setItems(items){_,i->jid.setText(a.getJSONObject(i).optString("jid"))}.setNegativeButton("Tutup",null).show()}
    }
    private fun send(sound:Boolean){
        val f=visual?:run{toast("Pilih foto/video dulu");return}
        val target=jid.text.toString().trim()
        if(!target.endsWith("@s.whatsapp.net")&&!target.endsWith("@g.us")){toast("JID belum valid");return}
        if(sound&&audio==null){toast("Pilih audio terpisah untuk Sound Sticker");return}
        status.text="Mengonversi media…"
        api{
            val converted=MediaProcessor.convert(f,audio,sound,File(cacheDir,"processed").apply{mkdirs()})
            val body=JSONObject().put("jid",target).put("webpPath",converted.webp.absolutePath).put("sound",sound).put("animated",converted.animated)
            converted.audio?.let{body.put("audioPath",it.absolutePath)}
            val r=LocalApi.post("/send",body)
            runOnUiThread{status.text="Terkirim: "+r.optString("messageId");toast(if(sound)"Sound Sticker terkirim" else "Sticker terkirim")}
        }
    }
    override fun onDestroy(){io.shutdown();super.onDestroy()}
}
