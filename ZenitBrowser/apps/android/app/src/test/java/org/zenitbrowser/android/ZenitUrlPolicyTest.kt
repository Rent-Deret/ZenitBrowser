package org.zenitbrowser.android

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class ZenitUrlPolicyTest {
    @Test
    fun upgradesPublicHttpToHttps() {
        assertEquals(
            "https://example.org/docs",
            ZenitUrlPolicy.resolveInput("http://example.org/docs", httpsFirst = true)
        )
    }

    @Test
    fun keepsLocalhostHttp() {
        assertEquals(
            "http://localhost:3000/app",
            ZenitUrlPolicy.resolveInput("http://localhost:3000/app", httpsFirst = true)
        )
    }

    @Test
    fun routesPlainTextToStartpage() {
        assertEquals(
            "https://www.startpage.com/do/search?q=android+webview",
            ZenitUrlPolicy.resolveInput("android webview")
        )
    }

    @Test
    fun blocksKnownTrackers() {
        assertTrue(ZenitUrlPolicy.isBlockedTracker("https://metrics.doubleclick.net/pixel"))
        assertFalse(ZenitUrlPolicy.isBlockedTracker("https://example.org/"))
    }
}
