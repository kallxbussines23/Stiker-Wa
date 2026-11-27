# Kall Sticker Audio v0.3

Native Android Kotlin application with an embedded Node.js Mobile runtime and Baileys linked-device client.

## Included
- Pairing-code login and locally persisted WhatsApp linked-device session.
- Chat list selection and manual JID entry.
- Photo/video selection and FFmpeg WebP conversion.
- Ogg/Opus audio conversion for experimental sound-sticker sending.
- Node.js localhost API and Baileys connection layer.
- GitHub Actions ARM64 APK build.

## Build
Open GitHub Actions and run **Build Kall Sticker Audio APK**. Download the `KallStickerAudio-debug` artifact after a successful run.

## Verification warning
This project has not yet been verified on a physical Android device. Sound Sticker uses an undocumented WhatsApp protobuf extension (field 134); its delivery and playback must be tested on a second WhatsApp device. Baileys is an unofficial linked-device client and WhatsApp may restrict accounts using unofficial clients. Only link an account you own.
