plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "org.zenitbrowser.android"
    compileSdk = 35

    defaultConfig {
        applicationId = "org.zenitbrowser.android.tester"
        minSdk = 29 // Android 10+ baseline per ZenitBrowser Compatibility Matrix
        targetSdk = 35
        versionCode = 1
        versionName = "0.2.0-tester"

        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
        debug {
            applicationIdSuffix = ".debug"
            isDebuggable = true
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("com.google.android.material:material:1.12.0")
    implementation("androidx.webkit:webkit:1.12.1")

    testImplementation("junit:junit:4.13.2")
}

// Engineering Rule:
// Do NOT add Chromium, Blink, GeckoView, or bundled rendering engine dependencies.
// ZenitBrowser consumes the host OS Android System WebView provider only.
