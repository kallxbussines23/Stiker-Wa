#include <jni.h>
#include <string>
#include <vector>
#include "node.h"
extern "C" JNIEXPORT jint JNICALL
Java_com_kallx_stickeraudio_NodeRuntime_startNodeWithArguments(JNIEnv *env, jobject, jobjectArray arguments) {
 jsize n=env->GetArrayLength(arguments); std::vector<std::string> values; std::vector<char*> argv;
 for(jsize i=0;i<n;++i){ auto s=static_cast<jstring>(env->GetObjectArrayElement(arguments,i)); const char* p=env->GetStringUTFChars(s,nullptr); values.emplace_back(p?p:""); if(p)env->ReleaseStringUTFChars(s,p); env->DeleteLocalRef(s); }
 for(auto &v:values)argv.push_back(v.data());
 return static_cast<jint>(node::Start(static_cast<int>(argv.size()),argv.data()));
}
