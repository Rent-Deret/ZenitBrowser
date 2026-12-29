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
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import androidx.activity.OnBackPressedCallback
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.webkit.WebViewCompat
import androidx.webkit.WebViewFeature
import java.io.ByteArrayInputStream
import java.util.UUID

/**
 * ZenitBrowser Android Tester (Phase 3 Prototype).
 *
 * Uses ONLY the host OS-installed Android System WebView provider.
 * Never bundles Chromium, Blink, or GeckoView.
 */
class MainActivity : AppCompatActivity() {

    private data class BrowserTab(
        val id: String = UUID.randomUUID().toString(),
        val privateMode: Boolean,
        val webView: WebView,
        var blockedCount: Int = 0
    )

    private lateinit var webViewContainer: FrameLayout
    private lateinit var addressInput: EditText
    private lateinit var loadProgress: ProgressBar
    private lateinit var runtimeInfoText: TextView
    private lateinit var btnTabs: Button
    private lateinit var btnUserAgent: Button
    private lateinit var btnJsToggle: Button

    private val tabs = mutableListOf<BrowserTab>()
    private var activeTabIndex = -1
    private var desktopUaMode = false
    private var jsEnabled = true

    private val desktopUserAgent =
        "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/605.1.15 (KHTML, like Gecko) ZenitBrowser/0.2"

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        webViewContainer = findViewById(R.id.webViewContainer)
        addressInput = findViewById(R.id.addressInput)
        loadProgress = findViewById(R.id.loadProgress)
        runtimeInfoText = findViewById(R.id.runtimeInfoText)
        btnTabs = findViewById(R.id.btnTabs)
        btnUserAgent = findViewById(R.id.btnUserAgent)
        btnJsToggle = findViewById(R.id.btnJsToggle)

        reportSystemWebViewProvider()
        bindControls()
        registerBackNavigation()

        openTab("https://example.org", privateMode = false)
    }

    private fun reportSystemWebViewProvider() {
        val pkg = WebViewCompat.getCurrentWebViewPackage(this)
        if (pkg == null) {
            runtimeInfoText.text = "WebView: unavailable"
            AlertDialog.Builder(this)
                .setTitle("Android System WebView Required")
                .setMessage(
                    "ZenitBrowser does not bundle a browser engine. Please install or enable Android System WebView from your system provider."
                )
                .setPositiveButton("OK", null)
                .show()
            return
        }
        val version = pkg.versionName ?: "unknown"
        runtimeInfoText.text = "WebView: ${pkg.packageName} ($version)"
    }

    private fun bindControls() {
        findViewById<ImageButton>(R.id.btnBack).setOnClickListener {
            currentTab()?.webView?.takeIf { it.canGoBack() }?.goBack()
        }
        findViewById<ImageButton>(R.id.btnForward).setOnClickListener {
            currentTab()?.webView?.takeIf { it.canGoForward() }?.goForward()
        }
        findViewById<ImageButton>(R.id.btnReload).setOnClickListener {
            currentTab()?.webView?.reload()
        }
        findViewById<Button>(R.id.btnNewTab).setOnClickListener {
            openTab("https://duckduckgo.com/", privateMode = false)
        }
        findViewById<Button>(R.id.btnPrivateTab).setOnClickListener {
            openTab("https://duckduckgo.com/", privateMode = true)
            Toast.makeText(this, "Private tab opened (cache & history disabled)", Toast.LENGTH_SHORT).show()
        }
        btnTabs.setOnClickListener { showTabSwitcher() }
        btnUserAgent.setOnClickListener {
            desktopUaMode = !desktopUaMode
            btnUserAgent.text = if (desktopUaMode) "UA: Desktop" else "UA: Mobile"
            applySettingsToAllTabs()
            currentTab()?.webView?.reload()
        }
        btnJsToggle.setOnClickListener {
            jsEnabled = !jsEnabled
            btnJsToggle.text = if (jsEnabled) "JS: On" else "JS: Off"
            applySettingsToAllTabs()
            currentTab()?.webView?.reload()
        }
        findViewById<Button>(R.id.btnClearData).setOnClickListener {
            currentTab()?.webView?.clearCache(true)
            currentTab()?.webView?.clearHistory()
            CookieManager.getInstance().removeAllCookies(null)
            CookieManager.getInstance().flush()
            Toast.makeText(this, "Cache, history, and cookies cleared", Toast.LENGTH_SHORT).show()
        }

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

    @SuppressLint("SetJavaScriptEnabled")
    private fun configureWebView(tab: BrowserTab) {
        val settings = tab.webView.settings
        settings.javaScriptEnabled = jsEnabled
        settings.domStorageEnabled = !tab.privateMode
        settings.databaseEnabled = !tab.privateMode
        settings.allowFileAccess = false
        settings.allowContentAccess = false
        settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
        settings.cacheMode = if (tab.privateMode) {
            WebSettings.LOAD_NO_CACHE
        } else {
            WebSettings.LOAD_DEFAULT
        }
        settings.userAgentString = if (desktopUaMode) desktopUserAgent else null

        if (WebViewFeature.isFeatureSupported(WebViewFeature.SAFE_BROWSING_ENABLE)) {
            settings.safeBrowsingEnabled = true
        }

        tab.webView.webChromeClient = object : WebChromeClient() {
            override fun onProgressChanged(view: WebView?, newProgress: Int) {
                if (tab.id != currentTab()?.id) return
                if (newProgress in 1..99) {
                    loadProgress.visibility = View.VISIBLE
                    loadProgress.progress = newProgress
                } else {
                    loadProgress.visibility = View.GONE
                }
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
                    return WebResourceResponse(
                        "text/plain",
                        "utf-8",
                        ByteArrayInputStream(ByteArray(0))
                    )
                }
                return super.shouldInterceptRequest(view, request)
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                if (tab.id == currentTab()?.id && url != null) {
                    addressInput.setText(url)
                }
                if (tab.privateMode) {
                    view?.clearHistory()
                }
            }

            override fun onReceivedSslError(
                view: WebView?,
                handler: SslErrorHandler?,
                error: SslError?
            ) {
                handler?.cancel()
                Toast.makeText(
                    this@MainActivity,
                    "Blocked untrusted TLS certificate",
                    Toast.LENGTH_LONG
                ).show()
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
        btnTabs.text = tabs.size.toString()
        addressInput.setText(active.webView.url ?: "")
    }

    private fun showTabSwitcher() {
        val labels = tabs.mapIndexed { idx, t ->
            val prefix = if (t.privateMode) "[Private] " else ""
            val title = t.webView.title?.takeIf { it.isNotBlank() } ?: t.webView.url ?: "New Tab"
            "${idx + 1}. $prefix$title (${t.blockedCount} blocked)"
        }.toTypedArray()

        AlertDialog.Builder(this)
            .setTitle("Open Tabs (${tabs.size})")
            .setItems(labels) { _, which -> switchToTab(which) }
            .setNegativeButton("Close Current") { _, _ -> closeCurrentTab() }
            .setPositiveButton("New Tab") { _, _ -> openTab("https://duckduckgo.com/", false) }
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
        if (tabs.isEmpty()) {
            openTab("https://example.org", privateMode = false)
        } else {
            switchToTab(tabs.lastIndex)
        }
    }

    private fun applySettingsToAllTabs() {
        tabs.forEach { configureWebView(it) }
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
