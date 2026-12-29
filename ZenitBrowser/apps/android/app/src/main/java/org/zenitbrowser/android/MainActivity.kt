package org.zenitbrowser.android

import android.annotation.SuppressLint
import android.net.http.SslError
import android.os.Bundle
import android.view.View
import android.view.inputmethod.EditorInfo
import android.webkit.CookieManager
import android.webkit.SslErrorHandler
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.ImageButton
import android.widget.ImageView
import android.widget.ProgressBar
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import java.io.ByteArrayInputStream
import java.util.UUID

/**
 * ZenitBrowser Android Native Shell (Phase 3 — Android System WebView).
 *
 * Uses ONLY the device-installed Android System WebView provider.
 * Never bundles Chromium, Blink, or GeckoView.
 */
class MainActivity : AppCompatActivity() {

    private data class BrowserTab(
        val id: String = UUID.randomUUID().toString(),
        val privateMode: Boolean,
        val webView: WebView,
        var isLoading: Boolean = false,
        var blockedCount: Int = 0
    )

    private lateinit var webViewContainer: FrameLayout
    private lateinit var addressInput: EditText
    private lateinit var securityIcon: ImageView
    private lateinit var btnReloadStop: ImageButton
    private lateinit var loadProgress: ProgressBar
    private lateinit var btnBack: ImageButton
    private lateinit var btnForward: ImageButton
    private lateinit var btnTabs: Button

    private val tabs = mutableListOf<BrowserTab>()
    private var activeTabIndex = -1
    private var desktopUaMode = false
    private var jsEnabled = true
    private var webViewProviderLabel = "unavailable"

    private val desktopUserAgent =
        "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/605.1.15 (KHTML, like Gecko) ZenitBrowser/0.2"

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        webViewContainer = findViewById(R.id.webViewContainer)
        addressInput = findViewById(R.id.addressInput)
        securityIcon = findViewById(R.id.securityIcon)
        btnReloadStop = findViewById(R.id.btnReloadStop)
        loadProgress = findViewById(R.id.loadProgress)
        btnBack = findViewById(R.id.btnBack)
        btnForward = findViewById(R.id.btnForward)
        btnTabs = findViewById(R.id.btnTabs)

        probeSystemWebViewProvider()
        bindControls()
        registerBackNavigation()

        openTab("https://www.startpage.com/", privateMode = false)
    }

    private fun probeSystemWebViewProvider() {
        val pkg = WebViewCompat.getCurrentWebViewPackage(this)
        if (pkg == null) {
            webViewProviderLabel = "Unavailable"
            AlertDialog.Builder(this)
                .setTitle("Android System WebView Required")
                .setMessage(
                    "ZenitBrowser does not bundle a rendering engine. Install or enable Android System WebView from your system provider."
                )
                .setPositiveButton("OK", null)
                .show()
            return
        }
        webViewProviderLabel = "${pkg.packageName} (${pkg.versionName ?: "unknown"})"
    }

    private fun bindControls() {
        btnBack.setOnClickListener {
            currentTab()?.webView?.takeIf { it.canGoBack() }?.goBack()
        }
        btnForward.setOnClickListener {
            currentTab()?.webView?.takeIf { it.canGoForward() }?.goForward()
        }
        findViewById<ImageButton>(R.id.btnHome).setOnClickListener {
            currentTab()?.webView?.loadUrl("https://www.startpage.com/")
        }
        btnReloadStop.setOnClickListener {
            val tab = currentTab() ?: return@setOnClickListener
            if (tab.isLoading) tab.webView.stopLoading() else tab.webView.reload()
        }
        btnTabs.setOnClickListener { showTabSwitcher() }
        findViewById<ImageButton>(R.id.btnMenu).setOnClickListener { showBrowserMenu() }

        addressInput.setOnEditorActionListener { _, actionId, _ ->
            if (actionId == EditorInfo.IME_ACTION_GO || actionId == EditorInfo.IME_ACTION_DONE) {
                val resolved = ZenitUrlPolicy.resolveInput(addressInput.text.toString())
                currentTab()?.webView?.loadUrl(resolved)
                true
            } else {
                false
            }
        }
    }

    private fun registerBackNavigation() {
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                val wv = currentTab()?.webView
                if (wv != null && wv.canGoBack()) {
                    wv.goBack()
                } else {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                }
            }
        })
    }

    private fun syncToolbarState() {
        val tab = currentTab() ?: return
        btnBack.isEnabled = tab.webView.canGoBack()
        btnBack.alpha = if (btnBack.isEnabled) 1.0f else 0.35f
        btnForward.isEnabled = tab.webView.canGoForward()
        btnForward.alpha = if (btnForward.isEnabled) 1.0f else 0.35f
        btnReloadStop.setImageResource(
            if (tab.isLoading) android.R.drawable.ic_menu_close_clear_cancel
            else android.R.drawable.ic_menu_rotate
        )
        val url = tab.webView.url ?: ""
        securityIcon.setImageResource(
            if (url.startsWith("https://")) android.R.drawable.ic_secure
            else android.R.drawable.ic_partial_secure
        )
        btnTabs.text = tabs.size.toString()
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun configureWebView(tab: BrowserTab) {
        val settings = tab.webView.settings
        settings.javaScriptEnabled = jsEnabled
        settings.domStorageEnabled = !tab.privateMode
        settings.databaseEnabled = !tab.privateMode
        settings.allowFileAccess = false
        settings.allowContentAccess = false
        settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
        settings.cacheMode = if (tab.privateMode) WebSettings.LOAD_NO_CACHE else WebSettings.LOAD_DEFAULT
        settings.userAgentString = if (desktopUaMode) desktopUserAgent else null

        if (WebViewFeature.isFeatureSupported(WebViewFeature.SAFE_BROWSING_ENABLE)) {
            settings.safeBrowsingEnabled = true
        }

        tab.webView.setDownloadListener { url, _, contentDisposition, _, _ ->
            Toast.makeText(
                this,
                "Download intercepted: ${contentDisposition.ifBlank { url }}",
                Toast.LENGTH_LONG
            ).show()
        }

        tab.webView.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView?, newProgress: Int) {
                if (tab.id != currentTab()?.id) return
                tab.isLoading = newProgress in 1..99
                if (tab.isLoading) {
                    loadProgress.visibility = View.VISIBLE
                    loadProgress.progress = newProgress
                } else {
                    loadProgress.visibility = View.GONE
                }
                syncToolbarState()
            }
        }

        tab.webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView?,
                request: WebResourceRequest?
            ): WebResourceResponse? {
                val reqUrl = request?.url?.toString() ?: return null
                if (ZenitUrlPolicy.isBlockedTracker(reqUrl)) {
                    tab.blockedCount += 1
                    return WebResourceResponse("text/plain", "utf-8", ByteArrayInputStream(ByteArray(0)))
                }
                return super.shouldInterceptRequest(view, request)
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                tab.isLoading = false
                if (tab.id == currentTab()?.id && url != null) {
                    addressInput.setText(url)
                }
                if (tab.privateMode) view?.clearHistory()
                syncToolbarState()
            }

            override fun onReceivedSslError(
                view: WebView?,
                handler: SslErrorHandler?,
                error: SslError?
            ) {
                handler?.cancel()
                Toast.makeText(this@MainActivity, "Blocked untrusted TLS certificate", Toast.LENGTH_LONG).show()
            }
        }
    }

    private fun openTab(url: String, privateMode: Boolean) {
        val webView = WebView(this)
        val tab = BrowserTab(privateMode = privateMode, webView = webView)
        configureWebView(tab)
        tabs.add(tab)
        switchToTab(tabs.lastIndex)
        webView.loadUrl(ZenitUrlPolicy.resolveInput(url))
    }

    private fun switchToTab(index: Int) {
        if (index !in tabs.indices) return
        activeTabIndex = index
        val active = tabs[index]
        webViewContainer.removeAllViews()
        webViewContainer.addView(
            active.webView,
            FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT
            )
        )
        addressInput.setText(active.webView.url ?: "")
        syncToolbarState()
    }

    private fun showTabSwitcher() {
        val labels = tabs.mapIndexed { idx, t ->
            val prefix = if (t.privateMode) "[Private] " else ""
            val title = t.webView.title?.takeIf { it.isNotBlank() } ?: t.webView.url ?: "New Tab"
            "${idx + 1}. $prefix$title (${t.blockedCount} blocked)"
        }.toTypedArray()

        AlertDialog.Builder(this)
            .setTitle("Tabs (${tabs.size})")
            .setItems(labels) { _, which -> switchToTab(which) }
            .setNeutralButton("New Private") { _, _ -> openTab("https://www.startpage.com/", true) }
            .setNegativeButton("Close Active") { _, _ -> closeCurrentTab() }
            .setPositiveButton("New Tab") { _, _ -> openTab("https://www.startpage.com/", false) }
            .show()
    }

    private fun showBrowserMenu() {
        val tab = currentTab()
        val actualUa = tab?.webView?.settings?.userAgentString ?: "unavailable"
        val items = arrayOf(
            "User-Agent: ${if (desktopUaMode) "Desktop" else "Mobile"} (tap to switch)",
            "JavaScript: ${if (jsEnabled) "Enabled" else "Disabled"} (tap to toggle)",
            "Security & Runtime Report",
            "Clear Cache, History & Cookies"
        )
        AlertDialog.Builder(this)
            .setTitle("ZenitBrowser")
            .setItems(items) { _, which ->
                when (which) {
                    0 -> {
                        desktopUaMode = !desktopUaMode
                        tabs.forEach { configureWebView(it) }
                        tab?.webView?.reload()
                    }
                    1 -> {
                        jsEnabled = !jsEnabled
                        tabs.forEach { configureWebView(it) }
                        tab?.webView?.reload()
                    }
                    2 -> {
                        AlertDialog.Builder(this)
                            .setTitle("Runtime Security Report")
                            .setMessage(
                                "WebView Provider: $webViewProviderLabel\n" +
                                    "Blocked requests (tab): ${tab?.blockedCount ?: 0}\n" +
                                    "JavaScript enabled: $jsEnabled\n" +
                                    "Private tab: ${tab?.privateMode ?: false}\n" +
                                    "Actual UA: $actualUa"
                            )
                            .setPositiveButton("Close", null)
                            .show()
                    }
                    3 -> {
                        tab?.webView?.clearCache(true)
                        tab?.webView?.clearHistory()
                        CookieManager.getInstance().removeAllCookies(null)
                        CookieManager.getInstance().flush()
                        Toast.makeText(this, "Browser data cleared", Toast.LENGTH_SHORT).show()
                    }
                }
            }
            .show()
    }

    private fun closeCurrentTab() {
        val tab = currentTab() ?: return
        tab.webView.stopLoading()
        if (tab.privateMode) {
            tab.webView.clearCache(true)
            tab.webView.clearHistory()
        }
        tab.webView.destroy()
        tabs.removeAt(activeTabIndex)
        if (tabs.isEmpty()) openTab("https://www.startpage.com/", false) else switchToTab(tabs.lastIndex)
    }

    private fun currentTab(): BrowserTab? = tabs.getOrNull(activeTabIndex)

    override fun onDestroy() {
        tabs.forEach { tab ->
            if (tab.privateMode) {
                tab.webView.clearCache(true)
                tab.webView.clearHistory()
            }
            tab.webView.destroy()
        }
        tabs.clear()
        super.onDestroy()
    }
}
