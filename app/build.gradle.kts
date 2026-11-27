plugins { id("com.android.application"); id("org.jetbrains.kotlin.android") }
android {
 namespace = "com.kallx.stickeraudio"
 compileSdk = 35
 ndkVersion = "27.0.12077973"
 defaultConfig {
  applicationId = "com.kallx.stickeraudio"
  minSdk = 24
  targetSdk = 35
  versionCode = 3
  versionName = "0.3.0"
  ndk { abiFilters += listOf("arm64-v8a") }
  buildConfigField("String", "STICKER_AUTHORITY", "\"com.kallx.stickeraudio.stickerprovider\"")
  externalNativeBuild { cmake { cppFlags += "-std=c++17" } }
 }
 buildFeatures { buildConfig = true }
 compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
 kotlinOptions { jvmTarget = "17" }
 externalNativeBuild { cmake { path = file("src/main/cpp/CMakeLists.txt"); version = "3.22.1" } }
 packaging { jniLibs { useLegacyPackaging = true } }
}
dependencies { implementation("dev.ffmpegkit-maintained:ffmpeg-kit-full:8.1.9") }
