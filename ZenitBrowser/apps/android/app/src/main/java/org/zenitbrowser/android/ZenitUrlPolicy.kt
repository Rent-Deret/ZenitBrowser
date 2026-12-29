package org.zenitbrowser.android

import java.net.URI
import java.net.URLEncoder

/**
 * Pure Kotlin mirror of ZenitBrowser's Rust security & navigation rules
 * (`crates/zenit-security` + `crates/zenit-core`) used by the Android tester shell
 * until the JNI bridge to `libzenit_core.so` is compiled in CI.
 */
object ZenitUrlPolicy {
    private val trackerDomains = listOf(
        "doubleclick.net",
        "googlesyndication.com",
        "google-analytics.com",
        "connect.facebook.net",
        "scorecardresearch.com",
        "hotjar.com",
        "ads-twitter.com"
    )

    fun resolveInput(raw: String, httpsFirst: Boolean = true): String {
        val trimmed = raw.trim()
        if (trimmed.isEmpty()) return "https://www.startpage.com/"

        if (trimmed.startsWith("http://", ignoreCase = true) ||
            trimmed.startsWith("https://", ignoreCase = true)
        ) {
            return applyHttpsFirst(trimmed, httpsFirst)
        }

        if (trimmed.contains('.') && !trimmed.contains(' ')) {
            return applyHttpsFirst("http://$trimmed", httpsFirst)
        }

        val encoded = URLEncoder.encode(trimmed, "UTF-8")
        return "https://www.startpage.com/do/search?q=$encoded"
    }

    private fun applyHttpsFirst(url: String, enabled: Boolean): String {
        if (!enabled || !url.startsWith("http://", ignoreCase = true)) return url
        return try {
            val host = URI(url).host?.lowercase() ?: return url
            if (host == "localhost" || host == "127.0.0.1") {
                url
            } else {
                "https://" + url.substring(7)
            }
        } catch (_: Exception) {
            url
        }
    }

    fun isBlockedTracker(url: String): Boolean {
        return try {
            val host = URI(url).host?.lowercase() ?: return false
            trackerDomains.any { rule -> host == rule || host.endsWith(".$rule") }
        } catch (_: Exception) {
            false
        }
    }
}
