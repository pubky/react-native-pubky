# R8 / ProGuard rules for apps and libraries that ship the Pubky Core bindings.
# Apps: add this file to `proguardFiles`. Libraries: add it to `consumerProguardFiles`.

# JNA finds native functions, structure fields and callbacks by name at runtime.
-keep class com.sun.jna.** { *; }
-keep class * implements com.sun.jna.** { *; }
-dontwarn java.awt.**

# The generated bindings are JNA interfaces, structures and callbacks, and
# RustlsInit binds a JNI method by its class and method name.
-keep class uniffi.pubkycore.** { *; }

# rustls-platform-verifier calls these classes and methods from native code only.
-keep, includedescriptorclasses class org.rustls.platformverifier.** { *; }
