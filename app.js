(function () {
  const PRAYERS = window.PRAYERS_DATA || [];
  const CATEGORIES = window.CATEGORIES || ["Semua"];

  function readBool(key, defaultVal) {
    const raw = localStorage.getItem(key);
    return raw !== null ? JSON.parse(raw) : defaultVal;
  }

  const state = {
    activeTab: "home",
    selectedCategory: "Semua",
    searchQuery: "",
    haidMode: readBool("dh_haidMode", false),
    darkMode: readBool("dh_darkMode", false),
    fontSize: Number(localStorage.getItem("dh_fontSize") || 28),
    showLatin: readBool("dh_showLatin", true),
    showArti: readBool("dh_showArti", true),
    bookmarks: JSON.parse(localStorage.getItem("dh_bookmarks") || "[]"),
    tasbihCount: Number(localStorage.getItem("dh_tasbihCount") || 0),
    tasbihTarget: Number(localStorage.getItem("dh_tasbihTarget") || 33),
    vibrateEnabled: readBool("dh_vibrate", true),
    prayerCounters: JSON.parse(localStorage.getItem("dh_prayerCounters") || "{}"),
    currentDetailId: null,
    maskArab: true,
    maskArti: false
  };

  let deferredInstallPrompt = null;

  const el = {
    offlineBanner: document.getElementById("offline-banner"),
    btnDarkMode: document.getElementById("btn-dark-mode"),
    darkModeIcon: document.getElementById("dark-mode-icon"),
    btnInstallPwa: document.getElementById("btn-install-pwa"),
    muslimahCard: document.getElementById("muslimah-card"),
    toggleHaid: document.getElementById("toggle-haid-mode"),
    haidDesc: document.getElementById("haid-desc"),
    searchInput: document.getElementById("search-input"),
    btnClearSearch: document.getElementById("btn-clear-search"),
    categoryChips: document.getElementById("category-chips"),
    listHeading: document.getElementById("list-heading"),
    prayerCount: document.getElementById("prayer-count"),
    prayerList: document.getElementById("prayer-list"),
    favoritesList: document.getElementById("favorites-list"),
    favCount: document.getElementById("fav-count"),
    detailView: document.getElementById("detail-view"),
    btnCloseDetail: document.getElementById("btn-close-detail"),
    btnDetailBookmark: document.getElementById("btn-detail-bookmark"),
    detailCategory: document.getElementById("detail-category"),
    detailHaidBadge: document.getElementById("detail-haid-badge"),
    detailTitle: document.getElementById("detail-title"),
    detailArabic: document.getElementById("detail-arabic"),
    detailLatin: document.getElementById("detail-latin"),
    detailTranslation: document.getElementById("detail-translation"),
    detailSource: document.getElementById("detail-source"),
    detailSanad: document.getElementById("detail-sanad"),
    detailHaidNote: document.getElementById("detail-haid-note"),
    detailFadhilah: document.getElementById("detail-fadhilah"),
    btnFontDec: document.getElementById("btn-font-dec"),
    btnFontInc: document.getElementById("btn-font-inc"),
    btnToggleLatin: document.getElementById("btn-toggle-latin"),
    btnToggleArti: document.getElementById("btn-toggle-arti"),
    miniTasbihBox: document.getElementById("mini-tasbih-box"),
    miniTasbihTarget: document.getElementById("mini-tasbih-target"),
    btnMiniTap: document.getElementById("btn-mini-tap"),
    btnMiniReset: document.getElementById("btn-mini-reset"),
    tasbihTapArea: document.getElementById("tasbih-tap-area"),
    tasbihNumber: document.getElementById("tasbih-number"),
    tasbihTargetLabel: document.getElementById("tasbih-target-label"),
    btnTasbihReset: document.getElementById("btn-tasbih-reset"),
    btnTasbihVibrate: document.getElementById("btn-tasbih-vibrate"),
    hafalanSelect: document.getElementById("hafalan-select"),
    hafalanCard: document.getElementById("hafalan-card"),
    btnMaskArab: document.getElementById("btn-mask-arab"),
    btnMaskArti: document.getElementById("btn-mask-arti")
  };

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function triggerVibration(ms) {
    if (state.vibrateEnabled && navigator.vibrate) {
      navigator.vibrate(ms || 18);
    }
  }

  function saveState(key, val) {
    localStorage.setItem(key, JSON.stringify(val));
  }

  function applyTheme() {
    document.body.classList.toggle("dark", state.darkMode);
    el.darkModeIcon.textContent = state.darkMode ? "☀️" : "🌙";
  }

  function applyHaidMode() {
    el.toggleHaid.checked = state.haidMode;
    el.muslimahCard.classList.toggle("active", state.haidMode);
    el.haidDesc.textContent = state.haidMode
      ? "Aktif: Menampilkan amalan yang aman beserta catatan fikih haid/nifas."
      : "Aktifkan untuk menyaring & melihat panduan fikih bacaan saat berhalangan.";
  }

  function updateOnlineStatus() {
    el.offlineBanner.classList.toggle("hidden", navigator.onLine);
  }

  function renderCategories() {
    el.categoryChips.innerHTML = CATEGORIES.map(function (cat) {
      var activeClass = cat === state.selectedCategory ? "active" : "";
      return '<button class="cat-chip ' + activeClass + '" data-cat="' + escapeHtml(cat) + '">' + escapeHtml(cat) + "</button>";
    }).join("");
  }

  function getFilteredPrayers() {
    var q = state.searchQuery.trim().toLowerCase();
    return PRAYERS.filter(function (item) {
      if (state.selectedCategory !== "Semua" && item.category !== state.selectedCategory) {
        return false;
      }
      if (state.haidMode && !item.haidSafe) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().indexOf(q) !== -1 ||
        item.translation.toLowerCase().indexOf(q) !== -1 ||
        item.latin.toLowerCase().indexOf(q) !== -1 ||
        item.source.toLowerCase().indexOf(q) !== -1 ||
        item.category.toLowerCase().indexOf(q) !== -1
      );
    });
  }

  function buildPrayerCardHTML(item) {
    var isBookmarked = state.bookmarks.indexOf(item.id) !== -1;
    var badgeClass = item.haidSafe ? "safe" : "note";
    var badgeText = item.haidSafe ? "✓ Aman Haid/Nifas" : "⚠ Perhatikan Fikih";
    var countInfo = item.targetCount > 1 ? " • Dibaca " + item.targetCount + "x" : "";

    return (
      '<button class="prayer-card" data-id="' + escapeHtml(item.id) + '">' +
        '<div class="prayer-card-top">' +
          '<span class="prayer-card-cat">' + escapeHtml(item.category) + countInfo + "</span>" +
          '<span class="badge-haid ' + badgeClass + '">' + badgeText + "</span>" +
        "</div>" +
        '<h4 class="prayer-card-title">' + escapeHtml(item.title) + "</h4>" +
        '<p class="prayer-card-preview" dir="rtl" lang="ar">' + escapeHtml(item.arabic) + "</p>" +
        '<div class="prayer-card-footer">' +
          "<span>📜 " + escapeHtml(item.source.split("(")[0].trim()) + "</span>" +
          "<span>" + (isBookmarked ? "🔖 Tersimpan" : "Baca →") + "</span>" +
        "</div>" +
      "</button>"
    );
  }

  function renderPrayerList() {
    var items = getFilteredPrayers();
    el.listHeading.textContent =
      state.selectedCategory === "Semua" ? "Semua Amalan" : state.selectedCategory;
    el.prayerCount.textContent = items.length + " bacaan";

    if (items.length === 0) {
      el.prayerList.innerHTML = '<div class="empty-state">Tidak ada doa yang cocok dengan pencarianmu.</div>';
      return;
    }
    el.prayerList.innerHTML = items.map(buildPrayerCardHTML).join("");
  }

  function renderFavorites() {
    var favItems = PRAYERS.filter(function (p) {
      return state.bookmarks.indexOf(p.id) !== -1;
    });
    el.favCount.textContent = favItems.length + " tersimpan";

    if (favItems.length === 0) {
      el.favoritesList.innerHTML =
        '<div class="empty-state">Belum ada amalan favorit.<br/>Buka salah satu doa lalu tekan ikon bintang <strong>☆</strong> di pojok kanan atas untuk menyimpannya.</div>';
      return;
    }
    el.favoritesList.innerHTML = favItems.map(buildPrayerCardHTML).join("");
  }

  function openDetail(id) {
    var item = PRAYERS.find(function (p) { return p.id === id; });
    if (!item) return;
    state.currentDetailId = id;

    el.detailCategory.textContent = item.category;
    el.detailHaidBadge.textContent = item.haidSafe ? "✓ Aman Haid & Nifas" : "⚠ Khusus / Perhatikan Fikih";
    el.detailHaidBadge.className = "badge-haid " + (item.haidSafe ? "safe" : "note");
    el.detailTitle.textContent = item.title;
    el.detailArabic.textContent = item.arabic;
    el.detailArabic.style.fontSize = state.fontSize + "px";
    el.detailLatin.textContent = item.latin;
    el.detailTranslation.textContent = '"' + item.translation + '"';
    el.detailSource.textContent = item.source;
    el.detailSanad.textContent = item.sanad;
    el.detailHaidNote.textContent = item.haidNote;
    el.detailFadhilah.textContent = item.fadhilah;

    updateDetailReaderPrefs();
    updateDetailBookmarkBtn();
    updateMiniTasbih(item);

    el.detailView.classList.remove("hidden");
    el.detailView.scrollTop = 0;
  }

  function updateDetailReaderPrefs() {
    el.detailArabic.style.fontSize = state.fontSize + "px";
    el.detailLatin.classList.toggle("hidden", !state.showLatin);
    el.detailTranslation.classList.toggle("hidden", !state.showArti);
    el.btnToggleLatin.classList.toggle("active", state.showLatin);
    el.btnToggleArti.classList.toggle("active", state.showArti);
  }

  function updateDetailBookmarkBtn() {
    var isSaved = state.bookmarks.indexOf(state.currentDetailId) !== -1;
    el.btnDetailBookmark.textContent = isSaved ? "★" : "☆";
    el.btnDetailBookmark.style.color = isSaved ? "var(--sage)" : "";
  }

  function updateMiniTasbih(item) {
    if (!item || item.targetCount <= 1) {
      el.miniTasbihBox.classList.add("hidden");
      return;
    }
    el.miniTasbihBox.classList.remove("hidden");
    var count = state.prayerCounters[item.id] || 0;
    el.miniTasbihTarget.textContent = count + " / " + item.targetCount;
  }

  function renderTasbih() {
    el.tasbihNumber.textContent = state.tasbihCount;
    el.tasbihTargetLabel.textContent =
      state.tasbihTarget === 0 ? "Target: Bebas" : "Target: " + state.tasbihTarget;
    el.btnTasbihVibrate.textContent = "📳 Getar: " + (state.vibrateEnabled ? "ON" : "OFF");

    document.querySelectorAll(".target-chip").forEach(function (btn) {
      btn.classList.toggle("active", Number(btn.dataset.target) === state.tasbihTarget);
    });
  }

  function initHafalanSelect() {
    el.hafalanSelect.innerHTML = PRAYERS.map(function (p) {
      return '<option value="' + escapeHtml(p.id) + '">' + escapeHtml(p.title) + "</option>";
    }).join("");
    renderHafalanCard();
  }

  function renderHafalanCard() {
    var item = PRAYERS.find(function (p) { return p.id === el.hafalanSelect.value; }) || PRAYERS[0];
    if (!item) return;

    var arabMaskClass = state.maskArab ? "blur-mask" : "";
    var artiMaskClass = state.maskArti ? "blur-mask" : "";

    el.hafalanCard.innerHTML =
      '<h4 style="margin:0 0 12px">' + escapeHtml(item.title) + "</h4>" +
      '<p class="arabic-text ' + arabMaskClass + '" dir="rtl" lang="ar" onclick="this.classList.toggle(\'revealed\')">' +
        escapeHtml(item.arabic) +
      "</p>" +
      '<p class="translation-text ' + artiMaskClass + '" onclick="this.classList.toggle(\'revealed\')">' +
        '"' + escapeHtml(item.translation) + '"' +
      "</p>" +
      '<p style="margin:12px 0 0; font-size:0.75rem; color:var(--text-muted)">💡 Tips: Ketuk teks yang buram untuk mengintip, lalu ketuk lagi untuk menutup.</p>';
  }

  function switchTab(tabName) {
    state.activeTab = tabName;
    document.querySelectorAll(".view").forEach(function (v) { v.classList.remove("active"); });
    document.getElementById("view-" + tabName).classList.add("active");

    document.querySelectorAll(".nav-item").forEach(function (btn) {
      btn.classList.toggle("active", btn.dataset.tab === tabName);
    });

    if (tabName === "favorites") renderFavorites();
    if (tabName === "tasbih") renderTasbih();
    if (tabName === "hafalan") renderHafalanCard();
  }

  el.btnDarkMode.addEventListener("click", function () {
    state.darkMode = !state.darkMode;
    saveState("dh_darkMode", state.darkMode);
    applyTheme();
  });

  el.toggleHaid.addEventListener("change", function () {
    state.haidMode = el.toggleHaid.checked;
    saveState("dh_haidMode", state.haidMode);
    applyHaidMode();
    renderPrayerList();
  });

  el.searchInput.addEventListener("input", function () {
    state.searchQuery = el.searchInput.value;
    el.btnClearSearch.classList.toggle("hidden", state.searchQuery.length === 0);
    renderPrayerList();
  });

  el.btnClearSearch.addEventListener("click", function () {
    state.searchQuery = "";
    el.searchInput.value = "";
    el.btnClearSearch.classList.add("hidden");
    renderPrayerList();
  });

  el.categoryChips.addEventListener("click", function (e) {
    var btn = e.target.closest(".cat-chip");
    if (!btn) return;
    state.selectedCategory = btn.dataset.cat;
    renderCategories();
    renderPrayerList();
  });

  [el.prayerList, el.favoritesList].forEach(function (container) {
    container.addEventListener("click", function (e) {
      var card = e.target.closest(".prayer-card");
      if (card) openDetail(card.dataset.id);
    });
  });

  el.btnCloseDetail.addEventListener("click", function () {
    el.detailView.classList.add("hidden");
    if (state.activeTab === "favorites") renderFavorites();
    else renderPrayerList();
  });

  el.btnDetailBookmark.addEventListener("click", function () {
    var id = state.currentDetailId;
    if (!id) return;
    var idx = state.bookmarks.indexOf(id);
    if (idx === -1) state.bookmarks.push(id);
    else state.bookmarks.splice(idx, 1);
    saveState("dh_bookmarks", state.bookmarks);
    updateDetailBookmarkBtn();
  });

  el.btnFontInc.addEventListener("click", function () {
    state.fontSize = Math.min(44, state.fontSize + 2);
    saveState("dh_fontSize", state.fontSize);
    updateDetailReaderPrefs();
  });

  el.btnFontDec.addEventListener("click", function () {
    state.fontSize = Math.max(20, state.fontSize - 2);
    saveState("dh_fontSize", state.fontSize);
    updateDetailReaderPrefs();
  });

  el.btnToggleLatin.addEventListener("click", function () {
    state.showLatin = !state.showLatin;
    saveState("dh_showLatin", state.showLatin);
    updateDetailReaderPrefs();
  });

  el.btnToggleArti.addEventListener("click", function () {
    state.showArti = !state.showArti;
    saveState("dh_showArti", state.showArti);
    updateDetailReaderPrefs();
  });

  el.btnMiniTap.addEventListener("click", function () {
    var item = PRAYERS.find(function (p) { return p.id === state.currentDetailId; });
    if (!item) return;
    var current = state.prayerCounters[item.id] || 0;
    var next = current + 1;
    state.prayerCounters[item.id] = next;
    saveState("dh_prayerCounters", state.prayerCounters);
    updateMiniTasbih(item);
    triggerVibration(next === item.targetCount ? 70 : 18);
  });

  el.btnMiniReset.addEventListener("click", function () {
    var item = PRAYERS.find(function (p) { return p.id === state.currentDetailId; });
    if (!item) return;
    state.prayerCounters[item.id] = 0;
    saveState("dh_prayerCounters", state.prayerCounters);
    updateMiniTasbih(item);
  });

  el.tasbihTapArea.addEventListener("click", function () {
    state.tasbihCount += 1;
    saveState("dh_tasbihCount", state.tasbihCount);
    var hitTarget = state.tasbihTarget > 0 && state.tasbihCount === state.tasbihTarget;
    triggerVibration(hitTarget ? 90 : 18);
    renderTasbih();
  });

  el.btnTasbihReset.addEventListener("click", function () {
    state.tasbihCount = 0;
    saveState("dh_tasbihCount", 0);
    renderTasbih();
  });

  el.btnTasbihVibrate.addEventListener("click", function () {
    state.vibrateEnabled = !state.vibrateEnabled;
    saveState("dh_vibrate", state.vibrateEnabled);
    renderTasbih();
  });

  document.querySelectorAll(".target-chip").forEach(function (btn) {
    btn.addEventListener("click", function () {
      state.tasbihTarget = Number(btn.dataset.target);
      saveState("dh_tasbihTarget", state.tasbihTarget);
      renderTasbih();
    });
  });

  el.hafalanSelect.addEventListener("change", renderHafalanCard);
  el.btnMaskArab.addEventListener("click", function () {
    state.maskArab = !state.maskArab;
    el.btnMaskArab.classList.toggle("active", state.maskArab);
    renderHafalanCard();
  });
  el.btnMaskArti.addEventListener("click", function () {
    state.maskArti = !state.maskArti;
    el.btnMaskArti.classList.toggle("active", state.maskArti);
    renderHafalanCard();
  });

  document.querySelectorAll(".nav-item").forEach(function (btn) {
    btn.addEventListener("click", function () { switchTab(btn.dataset.tab); });
  });

  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault();
    deferredInstallPrompt = e;
    el.btnInstallPwa.classList.remove("hidden");
  });

  el.btnInstallPwa.addEventListener("click", function () {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    deferredInstallPrompt.userChoice.then(function () {
      deferredInstallPrompt = null;
      el.btnInstallPwa.classList.add("hidden");
    });
  });

  if ("serviceWorker" in navigator && location.protocol.indexOf("http") === 0) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("./sw.js").catch(function () {});
    });
  }

  window.addEventListener("online", updateOnlineStatus);
  window.addEventListener("offline", updateOnlineStatus);

  applyTheme();
  applyHaidMode();
  updateOnlineStatus();
  renderCategories();
  renderPrayerList();
  renderTasbih();
  initHafalanSelect();
})();