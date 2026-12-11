/* ==========================================================================
   2019 Roblox Home — Offline Interactivity, Theme Switcher & Easter Eggs
   ========================================================================== */
(function () {
    "use strict";

    var THEME_CLASSES = ["obc-theme-v2", "easter-theme-v2", "darkblox-theme"];
    var STORAGE_KEY = "r2019_active_theme";
    var EGG_KEY = "r2019_rockefeller";
    var RPLUS_KEY = "r2019_rplus_ui";

    function showToast(message) {
        var toast = document.getElementById("r2019-toast");
        if (!toast) {
            toast = document.createElement("div");
            toast.id = "r2019-toast";
            document.body.appendChild(toast);
        }
        toast.textContent = message;
        toast.classList.add("show");
        clearTimeout(toast._timer);
        toast._timer = setTimeout(function () {
            toast.classList.remove("show");
        }, 2600);
    }

    /* ----------------------------------------------------------------------
       1. Theme Switcher (Vanilla 2019 / OBC V2 / Easter V2 / Darkblox + Egg)
       ---------------------------------------------------------------------- */
    function applyTheme(themeClass, silent) {
        var root = document.documentElement;
        var body = document.body;
        THEME_CLASSES.forEach(function (cls) {
            root.classList.remove(cls);
            body.classList.remove(cls);
        });
        if (themeClass && THEME_CLASSES.indexOf(themeClass) !== -1) {
            root.classList.add(themeClass);
            body.classList.add(themeClass);
        }
        try {
            localStorage.setItem(STORAGE_KEY, themeClass || "");
        } catch (e) {}

        var buttons = document.querySelectorAll("#r2019-toolbar .r2019-theme-btn[data-theme]");
        buttons.forEach(function (btn) {
            btn.classList.toggle("active", (btn.getAttribute("data-theme") || "") === (themeClass || ""));
        });

        if (!silent) {
            var labels = {
                "": "Vanilla 2019 Roblox (Clean DOM)",
                "obc-theme-v2": "OBC Theme V2 (Outrageous Builders Club)",
                "easter-theme-v2": "Easter Theme V2 (Hidden Roblox+ 2019 Theme!)",
                "darkblox-theme": "Darkblox Theme (2019 Roblox+ Dark Mode)"
            };
            showToast("Theme: " + (labels[themeClass || ""] || themeClass));
        }
    }

    function applyRockefeller(enabled, silent) {
        document.documentElement.classList.toggle("r2019-rockefeller", !!enabled);
        var btn = document.querySelector('#r2019-toolbar .r2019-theme-btn[data-egg="rainbow"]');
        if (btn) btn.classList.toggle("active", !!enabled);
        try {
            localStorage.setItem(EGG_KEY, enabled ? "1" : "0");
        } catch (e) {}
        if (!silent) {
            showToast(enabled ? "1-2-7-3 down the Rockefeller Street! (Roblox+ Easter Egg ON)" : "Rockefeller Street mode OFF");
        }
    }

    function applyRplusUi(enabled, silent) {
        document.documentElement.classList.toggle("r2019-rplus-ui", !!enabled);
        var btn = document.querySelector('#r2019-toolbar .r2019-theme-btn[data-egg="rplus"]');
        if (btn) btn.classList.toggle("active", !!enabled);
        try {
            localStorage.setItem(RPLUS_KEY, enabled ? "1" : "0");
        } catch (e) {}
        if (!silent) {
            showToast(enabled ? "Roblox+ 2019 UI icons ON (official GitHub icon_32x32 & navicon)" : "Roblox+ UI icons OFF (pure Vanilla 2019)");
        }
    }

    function mountToolbar() {
        if (document.getElementById("r2019-toolbar")) return;
        var base = (document.body && document.body.getAttribute("data-base-prefix")) || "";
        var bar = document.createElement("div");
        bar.id = "r2019-toolbar";
        bar.innerHTML =
            '<div class="r2019-toolbar-head">' +
            '  <span class="r2019-badge"><span class="r2019-dot"></span>2017–2019 Roblox Archive</span>' +
            '  <button type="button" class="r2019-min-btn" id="r2019-toggle-min" title="Minimize/Expand">Hide</button>' +
            '</div>' +
            '<div class="r2019-toolbar-body">' +
            '  <button type="button" class="r2019-theme-btn active" data-theme="">Vanilla</button>' +
            '  <button type="button" class="r2019-theme-btn" data-theme="obc-theme-v2">OBC V2</button>' +
            '  <button type="button" class="r2019-theme-btn" data-theme="easter-theme-v2">Easter V2</button>' +
            '  <button type="button" class="r2019-theme-btn" data-theme="darkblox-theme">Darkblox</button>' +
            '  <button type="button" class="r2019-theme-btn" data-egg="rplus" title="Toggle official 2019 Roblox+ navbar & sidebar icons">Roblox+ UI</button>' +
            '  <button type="button" class="r2019-theme-btn" data-egg="rainbow" title="Roblox+ 2019 rockefellerStreet.css Easter Egg">1273 Rainbow</button>' +
            '  <a class="r2019-theme-btn" href="' + base + 'restored-pages/index.html" style="text-decoration:none;border-color:rgba(56,189,248,0.55);color:#7dd3fc;" title="Browse all 7 recovered 2017-2019 Roblox pages">Time Machine (7)</a>' +
            '  <a class="r2019-theme-btn" href="' + base + 'archive.html" style="text-decoration:none;border-color:rgba(34,197,94,0.55);color:#86efac;" title="Open full forensic dump of all 30 chats, users, games & hidden Place IDs">Full Data Dump</a>' +
            '</div>';
        document.body.appendChild(bar);

        bar.addEventListener("click", function (e) {
            var target = e.target;
            if (target.id === "r2019-toggle-min") {
                var minimized = bar.classList.toggle("minimized");
                target.textContent = minimized ? "Themes" : "Hide";
                return;
            }
            if (target.hasAttribute("data-theme")) {
                applyTheme(target.getAttribute("data-theme"), false);
                return;
            }
            if (target.getAttribute("data-egg") === "rainbow") {
                var isOn = document.documentElement.classList.contains("r2019-rockefeller");
                applyRockefeller(!isOn, false);
                return;
            }
            if (target.getAttribute("data-egg") === "rplus") {
                var rOn = document.documentElement.classList.contains("r2019-rplus-ui");
                applyRplusUi(!rOn, false);
            }
        });

        var saved = "";
        var savedEgg = false;
        var savedRplus = false;
        try {
            saved = localStorage.getItem(STORAGE_KEY) || "";
            savedEgg = localStorage.getItem(EGG_KEY) === "1";
            savedRplus = localStorage.getItem(RPLUS_KEY) === "1";
        } catch (e) {}
        applyTheme(saved, true);
        if (savedEgg) applyRockefeller(true, true);
        if (savedRplus) applyRplusUi(true, true);
    }

    /* ----------------------------------------------------------------------
       2. Top Navbar Popovers, Search Dropdown, Sidebar & Notification Bell
       ---------------------------------------------------------------------- */
    function closeAllPopovers(except) {
        document.querySelectorAll(".rbx-popover-content.r2019-popover-open").forEach(function (el) {
            if (el !== except) el.classList.remove("r2019-popover-open");
        });
        var ns = document.getElementById("notification-stream");
        if (ns && ns !== except) ns.classList.add("invisible");
    }

    function wireHeaderControls() {
        // Left nav collapse button
        var navToggle = document.querySelector("#header .rbx-nav-collapse");
        var nav = document.getElementById("navigation");
        if (navToggle && nav) {
            navToggle.addEventListener("click", function (e) {
                e.stopPropagation();
                nav.classList.toggle("nav-show");
            });
        }

        // Settings & Robux popovers
        ["navbar-setting", "navbar-robux"].forEach(function (id) {
            var li = document.getElementById(id);
            if (!li) return;
            var trigger = li.querySelector("a[data-toggle='popover']");
            var pop = li.querySelector(".rbx-popover-content");
            if (!trigger || !pop) return;
            trigger.addEventListener("click", function (e) {
                e.preventDefault();
                e.stopPropagation();
                var willOpen = !pop.classList.contains("r2019-popover-open");
                closeAllPopovers(pop);
                pop.classList.toggle("r2019-popover-open", willOpen);
            });
        });

        // Notification stream bell
        var bell = document.getElementById("nav-ns-icon");
        var ns = document.getElementById("notification-stream");
        if (bell && ns) {
            bell.addEventListener("click", function (e) {
                e.preventDefault();
                e.stopPropagation();
                var willOpen = ns.classList.contains("invisible");
                closeAllPopovers(ns);
                ns.classList.toggle("invisible", !willOpen);
            });
        }

        // Search input live dropdown
        var searchBox = document.getElementById("navbar-universal-search");
        var searchInput = document.getElementById("navbar-search-input");
        if (searchBox && searchInput) {
            var strings = searchBox.querySelectorAll(".rbx-navbar-search-string");
            var options = searchBox.querySelectorAll(".rbx-navbar-search-option");
            searchInput.addEventListener("input", function () {
                var val = searchInput.value.trim();
                strings.forEach(function (s) { s.textContent = val; });
                searchBox.classList.toggle("r2019-search-open", val.length > 0);
            });
            searchInput.addEventListener("focus", function () {
                if (searchInput.value.trim().length > 0) {
                    searchBox.classList.add("r2019-search-open");
                }
            });
            options.forEach(function (opt) {
                opt.addEventListener("mouseenter", function () {
                    options.forEach(function (o) { o.classList.remove("selected"); });
                    opt.classList.add("selected");
                });
            });
        }

        document.addEventListener("click", function (e) {
            if (!e.target.closest("#header") && !e.target.closest("#notification-stream")) {
                closeAllPopovers(null);
            }
            if (searchBox && !e.target.closest("#navbar-universal-search")) {
                searchBox.classList.remove("r2019-search-open");
            }
        });
    }

    /* ----------------------------------------------------------------------
       3. Interactive 2019 Roblox Chat Dock (using your REAL 2019 friend chats!)
       ---------------------------------------------------------------------- */
    function wireChatDock() {
        var container = document.getElementById("chat-container");
        var header = document.getElementById("chat-header");
        if (!container || !header) return;

        header.addEventListener("click", function () {
            container.classList.toggle("collapsed");
        });

        // Live search filter over 2019 chat friends
        var chatSearch = container.querySelector(".chat-search-input");
        var chatItems = container.querySelectorAll("#chat-friends > li.chat-friend");
        if (chatSearch) {
            chatSearch.addEventListener("input", function () {
                var q = chatSearch.value.trim().toLowerCase();
                chatItems.forEach(function (li) {
                    var nameEl = li.querySelector(".chat-friend-name");
                    var name = nameEl ? nameEl.textContent.trim().toLowerCase() : "";
                    li.style.display = !q || name.indexOf(q) !== -1 ? "" : "none";
                });
            });
        }

        // Click any 2019 friend to pop open a nostalgic offline chat window
        chatItems.forEach(function (li) {
            var card = li.querySelector(".chat-friend-container");
            if (!card) return;
            card.addEventListener("click", function () {
                var nameEl = li.querySelector(".chat-friend-name");
                var msgEl = li.querySelector(".chat-friend-message");
                var timeEl = li.querySelector(".chat-brief-timestamp");
                var friendName = nameEl ? nameEl.textContent.trim() : "Roblox Friend";
                var lastMsg = msgEl ? msgEl.textContent.trim() : "";
                var ts = timeEl ? timeEl.textContent.trim() : "2019";
                openMockChatDialog(container, friendName, lastMsg, ts);
            });
        });
    }

    function openMockChatDialog(container, friendName, lastMsg, ts) {
        var existing = container.querySelector('.r2019-chat-dialog[data-friend="' + CSS.escape(friendName) + '"]');
        if (existing) {
            existing.querySelector("input").focus();
            return;
        }
        // Keep at most 2 open dialogs
        var openDialogs = container.querySelectorAll(".r2019-chat-dialog");
        if (openDialogs.length >= 2) {
            openDialogs[0].remove();
        }

        var dlg = document.createElement("div");
        dlg.className = "r2019-chat-dialog";
        dlg.setAttribute("data-friend", friendName);
        dlg.innerHTML =
            '<div class="dialog-header">' +
            '  <span class="text-overflow"></span>' +
            '  <button type="button" class="dialog-close" title="Close">&times;</button>' +
            '</div>' +
            '<div class="dialog-body"></div>' +
            '<form class="dialog-input-row">' +
            '  <input type="text" placeholder="Say something (offline 2019)...">' +
            '  <button type="submit">Send</button>' +
            '</form>';

        dlg.querySelector(".dialog-header span").textContent = friendName + " (" + ts + ")";
        var body = dlg.querySelector(".dialog-body");
        if (lastMsg) {
            var m = document.createElement("div");
            m.className = "dialog-msg inbound";
            m.textContent = lastMsg;
            body.appendChild(m);
        } else {
            var empty = document.createElement("div");
            empty.className = "dialog-msg inbound";
            empty.textContent = "Snapshot archived from 2019.";
            body.appendChild(empty);
        }

        dlg.querySelector(".dialog-close").addEventListener("click", function () {
            dlg.remove();
        });

        var replies = [
            "oof",
            "#### ### ###### (tagged by 2019 chat filter)",
            "wanna play Jailbreak or Catalog Heaven?",
            "pls donate 5 robux",
            "hold on my Roblox Player is updating..."
        ];
        dlg.querySelector("form").addEventListener("submit", function (e) {
            e.preventDefault();
            var inp = dlg.querySelector("input");
            var val = inp.value.trim();
            if (!val) return;
            var out = document.createElement("div");
            out.className = "dialog-msg outbound";
            out.textContent = val;
            body.appendChild(out);
            inp.value = "";
            body.scrollTop = body.scrollHeight;

            setTimeout(function () {
                var rep = document.createElement("div");
                rep.className = "dialog-msg inbound";
                rep.textContent = replies[Math.floor(Math.random() * replies.length)];
                body.appendChild(rep);
                body.scrollTop = body.scrollHeight;
            }, 650);
        });

        container.insertBefore(dlg, document.getElementById("chat-main"));
    }

    /* ----------------------------------------------------------------------
       4. Gentle Offline Link Intercept (prevents dead roblox.com navigation)
       ---------------------------------------------------------------------- */
    function wireOfflineLinks() {
        document.addEventListener("click", function (e) {
            var a = e.target.closest("a[href]");
            if (!a) return;
            var href = a.getAttribute("href") || "";
            if (!href || href.startsWith("#")) return;
            if (href.indexOf("roblox.com") !== -1 || href.startsWith("/")) {
                e.preventDefault();
                var label = (a.textContent || a.getAttribute("title") || href).trim().replace(/\s+/g, " ");
                if (label.length > 48) label = label.slice(0, 45) + "...";
                showToast("2019 Offline Snapshot — Link: " + label);
            }
        });
    }

    document.addEventListener("DOMContentLoaded", function () {
        mountToolbar();
        wireHeaderControls();
        wireChatDock();
        wireOfflineLinks();
    });
})();
