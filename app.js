/**
 * YU-History Application Coordinator
 * Connects parser, database, nlp, and charting systems together to manage UI states.
 */

// Application State
const state = {
    rawHistoryText: null,
    parsedHistory: null,
    cachedMetadata: {},
    pendingVideoIds: [],
    syncActive: false,
    
    // Configurable factors
    avoidAds: true,
    fallbackDurationMin: 12,
    apiKey: localStorage.getItem("YUH_API_KEY") || "",
    activeTab: "upload",
    theme: localStorage.getItem("YUH_THEME") || "space-indigo",
    
    // Viewer Hours Alternative Configurations
    enableSessionSpacing: true,
    retentionRate: 0.60,
    categoryFallbacks: { "Music": 4, "Gaming": 40, "Tech": 15, "Education": 15 },

    // Profile variables
    activeProfileName: null,
    savedProfilesList: [],
    compareProfileA: null,
    compareProfileB: null
};

// DOM References
const DOM = {
    navItems: document.querySelectorAll(".nav-item"),
    tabPanes: document.querySelectorAll(".tab-pane"),
    fileInput: document.getElementById("file-input"),
    dropzone: document.getElementById("history-dropzone"),
    uploadLoader: document.getElementById("upload-loader"),
    loaderStatus: document.getElementById("loader-status"),
    loaderProgress: document.getElementById("loader-progress"),
    uploadSection: document.getElementById("upload-section"),
    quickUploadBtn: document.getElementById("quick-upload-btn"),
    dataStatusBadge: document.getElementById("data-status-badge"),
    dataStatusText: document.getElementById("data-status-text"),
    
    // Stat elements
    statTotalVideos: document.getElementById("stat-total-videos"),
    statTotalHours: document.getElementById("stat-total-hours"),
    statAvgHours: document.getElementById("stat-avg-hours"),
    statTotalAds: document.getElementById("stat-total-ads"),
    statTotalHoursDesc: document.getElementById("stat-total-hours-desc"),
    statValidVideosDesc: document.getElementById("stat-valid-videos-desc"),
    
    // Insights & details
    insightsContainer: document.getElementById("insights-container"),
    channelsTableBody: document.getElementById("channels-table-body"),
    channelsSortToggle: document.getElementById("channels-sort-toggle"),
    
    // Settings & API
    apiKeyInput: document.getElementById("api-key-input"),
    saveApiKeyBtn: document.getElementById("save-api-key-btn"),
    removeApiKeyBtn: document.getElementById("remove-api-key-btn"),
    avoidAdsCheckbox: document.getElementById("avoid-ads-checkbox"),
    fallbackDurationSlider: document.getElementById("fallback-duration-slider"),
    fallbackDurationValue: document.getElementById("fallback-duration-value"),
    dbCachedRecords: document.getElementById("db-cached-records"),
    clearDbBtn: document.getElementById("clear-db-btn"),
    
    // API Sync components
    apiSyncPanel: document.getElementById("api-sync-panel"),
    syncCachedCount: document.getElementById("sync-cached-count"),
    syncPendingCount: document.getElementById("sync-pending-count"),
    syncQuotaCount: document.getElementById("sync-quota-count"),
    syncProgress: document.getElementById("sync-progress"),
    startSyncBtn: document.getElementById("start-sync-btn"),
    pauseSyncBtn: document.getElementById("pause-sync-btn"),
    
    // NLP & topics
    keywordSearch: document.getElementById("keyword-search"),
    keywordsTableBody: document.getElementById("keywords-table-body"),
    wordCloud: document.getElementById("word-cloud"),
    categoryDistributionContainer: document.getElementById("category-distribution-container"),
    
    // Heatmap calendar
    activeDaysHeatmap: document.getElementById("active-days-heatmap"),
    
    // Theme selectors
    themeBtns: null,
    quickThemeDots: null,
    
    // Session spacing & retention selectors
    sessionSpacingCheckbox: document.getElementById("session-spacing-checkbox"),
    retentionSlider: document.getElementById("retention-slider"),
    retentionValue: document.getElementById("retention-value"),

    // Saved profiles and save elements
    savedProfilesSection: document.getElementById("saved-profiles-section"),
    profilesListGrid: document.getElementById("profiles-list-grid"),
    profileSavePrompt: document.getElementById("profile-save-prompt"),
    newProfileNameInput: document.getElementById("new-profile-name"),
    overwriteOptionContainer: document.getElementById("overwrite-option-container"),
    overwriteProfileSelect: document.getElementById("overwrite-profile-select"),
    cancelSaveBtn: document.getElementById("cancel-save-btn"),
    confirmSaveBtn: document.getElementById("confirm-save-btn"),
    
    // Compare page components
    compareSection: document.getElementById("compare-section"),
    compareSelectA: document.getElementById("compare-select-a"),
    compareSelectB: document.getElementById("compare-select-b"),
    navCompare: document.getElementById("nav-compare"),
    
    // Compare stats value elements
    compareValAVideos: document.getElementById("compare-val-a-videos"),
    compareValBVideos: document.getElementById("compare-val-b-videos"),
    compareDeltaVideos: document.getElementById("compare-delta-videos"),
    
    compareValAHours: document.getElementById("compare-val-a-hours"),
    compareValBHours: document.getElementById("compare-val-b-hours"),
    compareDeltaHours: document.getElementById("compare-delta-hours"),
    
    compareValADaily: document.getElementById("compare-val-a-daily"),
    compareValBDaily: document.getElementById("compare-val-b-daily"),
    compareDeltaDaily: document.getElementById("compare-delta-daily"),
    
    compareValADays: document.getElementById("compare-val-a-days"),
    compareValBDays: document.getElementById("compare-val-b-days"),
    compareDeltaDaysVal: document.getElementById("compare-delta-days-val"),
    
    compareValAAds: document.getElementById("compare-val-a-ads"),
    compareValBAds: document.getElementById("compare-val-b-ads"),
    compareDeltaAds: document.getElementById("compare-delta-ads"),
    
    compareCategoriesContainer: document.getElementById("compare-categories-container"),
    compareChannelHeaderA: document.getElementById("compare-channel-header-a"),
    compareChannelHeaderB: document.getElementById("compare-channel-header-b"),
    compareChannelsBodyA: document.getElementById("compare-channels-body-a"),
    compareChannelsBodyB: document.getElementById("compare-channels-body-b"),
    
    compareTopicHeaderA: document.getElementById("compare-topic-header-a"),
    compareTopicHeaderB: document.getElementById("compare-topic-header-b"),
    compareTopicsBodyA: document.getElementById("compare-topics-body-a"),
    compareTopicsBodyB: document.getElementById("compare-topics-body-b")
};

// Initialize Application on Load
document.addEventListener("DOMContentLoaded", async () => {
    // 1. Initialize Icons
    lucide.createIcons();

    // 2. Setup DB connection & count cached records
    await YouTubeAPI.initDb();
    updateDbStats();

    // 3. Bind UI interactions and configurations
    setupEventListeners();
    applyStoredConfigs();
    
    // 4. Initialize active theme
    initTheme();

    // 5. Load saved profiles from IndexedDB
    await loadAllProfilesFromDb();
});

// Configure base event bounds
function setupEventListeners() {
    // Navigation Tab Toggling
    DOM.navItems.forEach(btn => {
        btn.addEventListener("click", () => {
            if (btn.disabled) return;
            const tabId = btn.getAttribute("data-tab");
            switchTab(tabId);
        });
    });

    // File Drag & Drop behaviors
    DOM.dropzone.addEventListener("dragover", (e) => {
        e.preventDefault();
        DOM.dropzone.classList.add("dragover");
    });

    DOM.dropzone.addEventListener("dragleave", () => {
        DOM.dropzone.classList.remove("dragover");
    });

    DOM.dropzone.addEventListener("drop", (e) => {
        e.preventDefault();
        DOM.dropzone.classList.remove("dragover");
        const file = e.dataTransfer.files[0];
        if (file) handleUploadedFile(file);
    });

    DOM.fileInput.addEventListener("change", (e) => {
        const file = e.target.files[0];
        if (file) handleUploadedFile(file);
    });

    // Quick upload from headers
    DOM.quickUploadBtn.addEventListener("click", () => {
        switchTab("upload");
    });

    // Sorting top channels
    DOM.channelsSortToggle.addEventListener("change", () => {
        if (state.parsedHistory) renderChannelsSection();
    });

    // Keyword interactive search filter
    DOM.keywordSearch.addEventListener("input", () => {
        if (state.parsedHistory) renderKeywordsList();
    });

    // Slider settings live adjustment
    DOM.fallbackDurationSlider.addEventListener("input", (e) => {
        state.fallbackDurationMin = parseInt(e.target.value);
        DOM.fallbackDurationValue.innerText = `${state.fallbackDurationMin} mins`;
        if (state.parsedHistory) {
            // Live re-aggregate and render stats & timeline without full parses
            recomputeAndRefreshUI();
        }
    });

    // Toggle ads exclusion
    DOM.avoidAdsCheckbox.addEventListener("change", (e) => {
        state.avoidAds = e.target.checked;
        if (state.rawHistoryText) {
            // Full reparse needed to add or remove ads structural references
            triggerHistoryParse();
        }
    });

    // Save and clear API Keys
    DOM.saveApiKeyBtn.addEventListener("click", () => {
        const key = DOM.apiKeyInput.value.trim();
        if (key) {
            state.apiKey = key;
            localStorage.setItem("YUH_API_KEY", key);
            applyStoredConfigs();
            alert("YouTube API Key updated. Refreshing analysis cache parameters...");
            if (state.parsedHistory) refreshApiPendingList();
        }
    });

    DOM.removeApiKeyBtn.addEventListener("click", () => {
        state.apiKey = "";
        localStorage.removeItem("YUH_API_KEY");
        DOM.apiKeyInput.value = "";
        applyStoredConfigs();
        alert("YouTube API Key removed.");
    });

    // Database manual cleaning
    DOM.clearDbBtn.addEventListener("click", async () => {
        if (confirm("Are you sure you want to clear your local video cache? This will delete all saved video durations and details, requiring API queries to resolve them again.")) {
            await YouTubeAPI.clearCache();
            await updateDbStats();
            state.cachedMetadata = {};
            if (state.parsedHistory) {
                recomputeAndRefreshUI();
                refreshApiPendingList();
            }
        }
    });

    // Sync button handlers
    DOM.startSyncBtn.addEventListener("click", startApiSync);
    DOM.pauseSyncBtn.addEventListener("click", pauseApiSync);

    // Alternative Watch Time controls bindings
    DOM.sessionSpacingCheckbox.addEventListener("change", (e) => {
        state.enableSessionSpacing = e.target.checked;
        if (state.parsedHistory) recomputeAndRefreshUI();
    });

    DOM.retentionSlider.addEventListener("input", (e) => {
        state.retentionRate = parseInt(e.target.value) / 100;
        DOM.retentionValue.innerText = `${e.target.value}%`;
        if (state.parsedHistory) recomputeAndRefreshUI();
    });

    document.querySelectorAll(".cat-fallback-input").forEach(input => {
        input.addEventListener("input", (e) => {
            const cat = e.target.id.replace("cat-fallback-", "");
            const val = parseInt(e.target.value) || 1;
            state.categoryFallbacks[cat] = val;
            if (state.parsedHistory) recomputeAndRefreshUI();
        });
    });

    // Dynamic Theme selector widgets click binding
    DOM.themeBtns = document.querySelectorAll("[data-select-theme]");
    DOM.quickThemeDots = document.querySelectorAll("[data-set-theme]");

    DOM.themeBtns.forEach(btn => {
        btn.addEventListener("click", () => {
            const theme = btn.getAttribute("data-select-theme");
            applyTheme(theme);
        });
    });

    DOM.quickThemeDots.forEach(dot => {
        dot.addEventListener("click", () => {
            const theme = dot.getAttribute("data-set-theme");
            applyTheme(theme);
        });
    });

    // Save profile interactions
    DOM.cancelSaveBtn.addEventListener("click", () => {
        DOM.profileSavePrompt.style.display = "none";
        resetUploadUI();
        state.rawHistoryText = null;
        state.parsedHistory = null;
        loadAllProfilesFromDb(); // re-shows saved profiles section
    });

    DOM.confirmSaveBtn.addEventListener("click", async () => {
        let name = DOM.newProfileNameInput.value.trim();
        const overwriteName = DOM.overwriteProfileSelect.value;
        
        // If overwrite option is selected, use that name
        if (DOM.overwriteOptionContainer.style.display !== "none" && overwriteName) {
            name = overwriteName;
        }

        if (!name) {
            alert("Please provide a name for this watch profile.");
            return;
        }

        if (!state.parsedHistory) {
            alert("No parsed history log available to save.");
            return;
        }

        try {
            DOM.confirmSaveBtn.setAttribute("disabled", "true");
            DOM.confirmSaveBtn.innerText = "Saving profile...";
            
            // Save to IndexedDB
            await YouTubeAPI.saveProfile(name, state.parsedHistory);
            state.activeProfileName = name;
            
            // Re-read from DB
            await loadAllProfilesFromDb();
            
            // Activate the profile
            const profileObj = state.savedProfilesList.find(p => p.name === name);
            if (profileObj) {
                await loadActiveProfile(profileObj);
            }
            
            // Clear input fields
            DOM.newProfileNameInput.value = "";
            DOM.overwriteProfileSelect.value = "";
            
            // Hide save prompt
            DOM.profileSavePrompt.style.display = "none";
            
            // Route user straight to overview dashboard!
            switchTab("overview");
        } catch (e) {
            alert("Failed to save profile: " + e.message);
        } finally {
            DOM.confirmSaveBtn.removeAttribute("disabled");
            DOM.confirmSaveBtn.innerText = "Save & Continue";
        }
    });

    // Comparison select changes
    DOM.compareSelectA.addEventListener("change", async () => {
        const nameA = DOM.compareSelectA.value;
        const profA = state.savedProfilesList.find(p => p.name === nameA);
        state.compareProfileA = profA || null;
        renderComparisonDashboard();
    });

    DOM.compareSelectB.addEventListener("change", async () => {
        const nameB = DOM.compareSelectB.value;
        const profB = state.savedProfilesList.find(p => p.name === nameB);
        state.compareProfileB = profB || null;
        renderComparisonDashboard();
    });
}

// Restore saved settings values
function applyStoredConfigs() {
    if (state.apiKey) {
        DOM.apiKeyInput.value = state.apiKey;
        DOM.saveApiKeyBtn.style.display = "none";
        DOM.removeApiKeyBtn.style.display = "flex";
        DOM.apiSyncPanel.style.display = "block";
    } else {
        DOM.apiKeyInput.value = "";
        DOM.saveApiKeyBtn.style.display = "flex";
        DOM.removeApiKeyBtn.style.display = "none";
        DOM.apiSyncPanel.style.display = "none";
    }

    DOM.avoidAdsCheckbox.checked = state.avoidAds;
    DOM.fallbackDurationSlider.value = state.fallbackDurationMin;
    DOM.fallbackDurationValue.innerText = `${state.fallbackDurationMin} mins`;
    
    // Restore Alternative Watch Time configs
    DOM.sessionSpacingCheckbox.checked = state.enableSessionSpacing;
    DOM.retentionSlider.value = Math.round(state.retentionRate * 100);
    DOM.retentionValue.innerText = `${Math.round(state.retentionRate * 100)}%`;
    
    for (const [cat, val] of Object.entries(state.categoryFallbacks)) {
        const el = document.getElementById(`cat-fallback-${cat}`);
        if (el) el.value = val;
    }
}

// Global Tab Manager
function switchTab(tabId) {
    state.activeTab = tabId;

    // Toggle nav active classes
    DOM.navItems.forEach(btn => {
        if (btn.getAttribute("data-tab") === tabId) {
            btn.classList.add("active");
        } else {
            btn.classList.remove("active");
        }
    });

    // Toggle pane visible state
    DOM.tabPanes.forEach(pane => {
        const paneId = pane.getAttribute("id");
        if (paneId === `${tabId}-section`) {
            pane.classList.add("active-pane");
        } else {
            pane.classList.remove("active-pane");
        }
    });

    // Update Header dynamic text
    const titleMap = {
        "overview": "Viewer Dashboard",
        "channels": "Top Channels Leaderboard",
        "topics": "Topic & Vocabulary Keywords",
        "time": "Temporal Habits & Timelines",
        "compare": "Profile Comparison",
        "settings": "YU-History Control Room",
        "upload": "Upload Watch History"
    };

    const subtitleMap = {
        "overview": "Analyze your YouTube consumption behavior",
        "channels": "Channels that capture most of your attention",
        "topics": "NLP terms mined directly from watched titles",
        "time": "Peak watching patterns by day and hour",
        "compare": "Side-by-side comparison of saved profiles",
        "settings": "Set up developer parameters and database caches",
        "upload": "Select or drop your Google Takeout watch history"
    };

    document.getElementById("page-title").innerText = titleMap[tabId] || "Viewer Dashboard";
    document.getElementById("page-subtitle").innerText = subtitleMap[tabId] || "";

    // If switching to comparison tab, render comparison dashboard
    if (tabId === "compare") {
        renderComparisonDashboard();
    }
}

// Count browser DB assets
async function updateDbStats() {
    const count = await YouTubeAPI.countCacheRecords();
    DOM.dbCachedRecords.innerText = count.toLocaleString() + " videos";
}

// Trigger browser file read
function handleUploadedFile(file) {
    if (!file.name.endsWith(".json")) {
        alert("Incorrect file type. Please upload a standard watch-history.json file.");
        return;
    }

    const reader = new FileReader();
    reader.onloadstart = () => {
        DOM.dropzone.style.display = "none";
        DOM.uploadLoader.style.display = "flex";
        DOM.loaderStatus.innerText = "Reading file into buffer...";
        DOM.loaderProgress.style.width = "10%";
    };

    reader.onload = (e) => {
        state.rawHistoryText = e.target.result;
        triggerHistoryParse();
    };

    reader.onerror = () => {
        alert("Error occurred reading local file. Check file accessibility.");
        resetUploadUI();
    };

    reader.readAsText(file);
}

// Reset dropzone state
function resetUploadUI() {
    DOM.dropzone.style.display = "block";
    const takeoutGuide = document.querySelector(".takeout-guide");
    if (takeoutGuide) takeoutGuide.style.display = "block";
    DOM.uploadLoader.style.display = "none";
    DOM.loaderProgress.style.width = "0%";
}

// Parse using the parser module
async function triggerHistoryParse() {
    try {
        DOM.dropzone.style.display = "none";
        DOM.uploadLoader.style.display = "flex";

        state.parsedHistory = await Parser.parseHistoryAsync(
            state.rawHistoryText, 
            state.avoidAds, 
            (percent, text) => {
                DOM.loaderProgress.style.width = `${percent}%`;
                DOM.loaderStatus.innerText = text;
            }
        );

        // Fetch cache details for parsed videos
        DOM.loaderStatus.innerText = "Querying IndexedDB local caches...";
        const uniqueVideoIds = [...new Set(state.parsedHistory.videos.map(v => v.id).filter(id => id !== null))];
        
        state.cachedMetadata = await YouTubeAPI.getCachedVideos(uniqueVideoIds);

        // Enable all navigation tabs
        document.querySelectorAll(".disabled-on-no-data").forEach(btn => {
            btn.removeAttribute("disabled");
            btn.classList.remove("disabled-on-no-data");
        });

        // Toggle Dynamic Status Badges
        DOM.quickUploadBtn.style.display = "flex";
        DOM.dataStatusBadge.innerHTML = `
            <span class="status-indicator status-loaded"></span>
            <span>Data Loaded (${state.parsedHistory.totalVideosCount.toLocaleString()} items)</span>
        `;

        // Update IndexedDB metrics count
        updateDbStats();

        // Assemble stats and load the dashboards
        recomputeAndRefreshUI();
        refreshApiPendingList();

        // Show save profile prompt instead of immediately routing
        DOM.uploadLoader.style.display = "none";
        DOM.profileSavePrompt.style.display = "block";
        DOM.newProfileNameInput.value = "";
        DOM.newProfileNameInput.focus();

        // Hide takeout guide and saved profiles section to keep screen clean during name entry
        const takeoutGuide = document.querySelector(".takeout-guide");
        if (takeoutGuide) takeoutGuide.style.display = "none";
        DOM.savedProfilesSection.style.display = "none";

        // Populate overwrite select list
        let overwriteHtml = `<option value="">-- Or Overwrite Existing Profile --</option>`;
        state.savedProfilesList.forEach(p => {
            overwriteHtml += `<option value="${escapeHtml(p.name)}">${escapeHtml(p.name)}</option>`;
        });
        DOM.overwriteProfileSelect.innerHTML = overwriteHtml;
        if (state.savedProfilesList.length > 0) {
            DOM.overwriteOptionContainer.style.display = "block";
        } else {
            DOM.overwriteOptionContainer.style.display = "none";
        }
        
    } catch (err) {
        alert(err.message);
        resetUploadUI();
    }
}

// Combine estimated times with DB caches and update components
function recomputeAndRefreshUI() {
    if (!state.parsedHistory) return;

    const data = state.parsedHistory;
    const retention = state.retentionRate;
    const enableSpacing = state.enableSessionSpacing;
    
    let totalWatchSec = 0;
    let cachedHitCount = 0;

    // Reset durations inside channel structures
    data.channels.forEach(ch => {
        ch.durationSec = 0;
    });

    // 1. Calculate actual + estimated durations
    data.videos.forEach(video => {
        const enriched = state.cachedMetadata[video.id];
        
        // Find category specific duration fallback
        let categoryName = enriched ? enriched.category : "Other / Unknown";
        let catKey = categoryName;
        if (categoryName === "Science & Technology") catKey = "Tech";
        
        const catFallbackMin = state.categoryFallbacks[catKey] || state.fallbackDurationMin;
        let duration = (enriched && enriched.durationSec > 0) ? enriched.durationSec : (catFallbackMin * 60);

        if (enriched && enriched.durationSec > 0) {
            cachedHitCount++;
        }

        // Apply typical audience retention rate
        let watchSec = duration * retention;

        // Apply Continuous Session Spacing gap limit if enabled and valid
        if (enableSpacing && video.sessionGap !== null && video.sessionGap !== undefined) {
            watchSec = Math.min(watchSec, video.sessionGap);
        }

        totalWatchSec += watchSec;

        // Cumulative aggregate to channel objects
        const targetChannel = data.channels.find(c => c.name === video.channel);
        if (targetChannel) {
            targetChannel.durationSec += watchSec;
        }
    });

    const totalHours = totalWatchSec / 3600;
    const avgDailyHours = data.activeDaysCount > 0 ? (totalHours / data.activeDaysCount) : 0;

    // 2. Update Counter Panels
    DOM.statTotalVideos.innerText = data.totalVideosCount.toLocaleString();
    DOM.statValidVideosDesc.innerText = `Excludes ${data.totalAdsCount.toLocaleString()} advertisement blocks`;
    
    DOM.statTotalHours.innerText = Math.round(totalHours).toLocaleString();
    if (cachedHitCount > 0) {
        DOM.statTotalHoursDesc.innerText = `${Math.round((cachedHitCount / data.videos.length) * 100)}% details verified from cache`;
    } else {
        DOM.statTotalHoursDesc.innerText = `Estimated (${state.fallbackDurationMin}m fallback)`;
    }

    DOM.statAvgHours.innerText = `${avgDailyHours.toFixed(1)} hrs`;
    DOM.statTotalAds.innerText = data.totalAdsCount.toLocaleString();

    // 3. Render Dashboard Tabs Visuals
    renderOverviewSection(totalHours, cachedHitCount);
    renderChannelsSection();
    renderTopicsSection();
    renderTimeSection();

    // 4. Update comparison tab if active and profiles loaded
    if (state.activeTab === "compare" && state.compareProfileA && state.compareProfileB) {
        renderComparisonDashboard();
    }
}

// Renders the overview section
function renderOverviewSection(totalHours, cachedHitCount) {
    const data = state.parsedHistory;

    // Generate Behavioral profile insights
    let insightHtml = "";

    // Insight 1: Favorite active peak hour
    const maxHourVal = Math.max(...data.hourlyViews);
    const peakHour = data.hourlyViews.indexOf(maxHourVal);
    const peakHourStr = peakHour >= 12 ? `${peakHour % 12 || 12} PM` : `${peakHour} AM`;
    
    insightHtml += `
        <div class="insight-item">
            <div class="insight-item-icon"><i data-lucide="clock"></i></div>
            <div class="insight-item-content">
                <span class="insight-item-title">Prime View Hours: ${peakHourStr}</span>
                <span class="insight-item-desc">Your daily watching behavior exhibits a pronounced activity peak at ${peakHourStr}. Consider adjusting your notification delivery around this time window.</span>
            </div>
        </div>
    `;

    // Insight 2: High activity channel
    if (data.channels && data.channels[0]) {
        const favoriteChannel = data.channels[0];
        const favChannelHours = (favoriteChannel.durationSec / 3600);
        insightHtml += `
            <div class="insight-item">
                <div class="insight-item-icon" style="background-color: rgba(255, 0, 85, 0.1);"><i data-lucide="tv" style="color: var(--accent-yt);"></i></div>
                <div class="insight-item-content">
                    <span class="insight-item-title">Consumption Hub: ${favoriteChannel.name}</span>
                    <span class="insight-item-desc">You watched ${favoriteChannel.count.toLocaleString()} videos from ${favoriteChannel.name}, totaling approx ${Math.round(favChannelHours)} viewing hours.</span>
                </div>
            </div>
        `;
    }

    // Insight 3: Ads blocked saving
    const approxAdsSec = data.totalAdsCount * 30; // Assume 30s standard ad
    insightHtml += `
        <div class="insight-item">
            <div class="insight-item-icon" style="background-color: rgba(16, 185, 129, 0.1);"><i data-lucide="sparkles" style="color: var(--accent-emerald);"></i></div>
            <div class="insight-item-content">
                <span class="insight-item-title">Commercial Avoidance Metrics</span>
                <span class="insight-item-desc">Excluding commercial logs protected your statistics from ${data.totalAdsCount.toLocaleString()} ads, which saved approximately ${Math.round(approxAdsSec / 60)} minutes of blank visual calculations.</span>
            </div>
        </div>
    `;

    DOM.insightsContainer.innerHTML = insightHtml;
    lucide.createIcons(); // Instantiates icons inside generated markup

    // Draw Trend Area Line chart
    Charts.renderTrendChart("overview-trend-chart", data.monthlyViews, (state.fallbackDurationMin / 60));
}

// Renders the Channels section
function renderChannelsSection() {
    const data = state.parsedHistory;
    const sortMode = DOM.channelsSortToggle.value;
    const fallbackSec = state.fallbackDurationMin * 60;

    // Re-sort channels array locally if needed
    const sorted = [...data.channels];
    if (sortMode === "hours") {
        sorted.sort((a, b) => b.durationSec - a.durationSec);
    } else {
        sorted.sort((a, b) => b.count - a.count);
    }

    // Render Table rows
    let tableHtml = "";
    sorted.slice(0, 100).forEach((ch, idx) => {
        const rank = idx + 1;
        let rankClass = "channel-rank-badge";
        if (rank === 1) rankClass += " rank-gold";
        else if (rank === 2) rankClass += " rank-silver";
        else if (rank === 3) rankClass += " rank-bronze";

        const chHours = ch.durationSec / 3600;

        tableHtml += `
            <tr>
                <td><span class="${rankClass}">${rank}</span></td>
                <td>
                    <div class="channel-name-cell">
                        ${ch.url ? `<a href="${ch.url}" target="_blank" rel="noopener" style="color:inherit;text-decoration:none;">${ch.name}</a>` : ch.name}
                    </div>
                </td>
                <td style="text-align: right; font-weight:700;">${ch.count.toLocaleString()}</td>
                <td style="text-align: right; font-weight:700; color:var(--accent-indigo);">${Math.round(chHours * 10) / 10} h</td>
            </tr>
        `;
    });

    DOM.channelsTableBody.innerHTML = tableHtml;

    // Render Top Channels Bar Chart (horizontal)
    Charts.renderChannelsChart("channels-bar-chart", sorted, sortMode, (state.fallbackDurationMin / 60));
}

// Renders the topics section
let currentRankedKeywords = []; // Cached globally for search features

function renderTopicsSection() {
    const data = state.parsedHistory;
    
    // 1. Compile Keywords list using NLP
    currentRankedKeywords = NLP.extractKeywords(data.videos, state.cachedMetadata);
    
    // Draw table list
    renderKeywordsList();

    // 2. Render HTML Word Cloud tags
    renderWordCloud();

    // 3. Render Video Category distributions if we have DB cached data
    renderCategoriesDistribution();
}

// Filters keywords based on search bar
function renderKeywordsList() {
    const query = DOM.keywordSearch.value.trim().toLowerCase();
    
    // Filter
    const filtered = currentRankedKeywords.filter(k => k.word.includes(query));

    let html = "";
    if (filtered.length === 0) {
        html = `<tr><td colspan="3" class="text-center text-muted">No matching topics found.</td></tr>`;
    } else {
        filtered.slice(0, 50).forEach((k, idx) => {
            html += `
                <tr>
                    <td><span class="channel-rank-badge">${idx + 1}</span></td>
                    <td style="font-weight: 600; color:var(--text-primary);">#${k.word}</td>
                    <td style="text-align: right; font-weight: 700; color:var(--accent-purple);">${Math.round(k.score)}</td>
                </tr>
            `;
        });
    }

    DOM.keywordsTableBody.innerHTML = html;
}

// Render dynamic tag cloud
function renderWordCloud() {
    const tagsSlice = currentRankedKeywords.slice(0, 30);
    
    if (tagsSlice.length === 0) {
        DOM.wordCloud.innerHTML = `<div class="word-cloud-empty text-muted">No keywords resolved. Make sure history is parsed.</div>`;
        return;
    }

    // Find max / min scores for font resizing math
    const maxScore = Math.max(...tagsSlice.map(t => t.score));
    const minScore = Math.min(...tagsSlice.map(t => t.score));
    const scoreRange = maxScore - minScore || 1;

    // Palette list
    const palette = ["#ff0055", "#6366f1", "#a855f7", "#06b6d4", "#f43f5e", "#10b981", "#fbbf24"];

    let cloudHtml = "";
    tagsSlice.forEach((t, index) => {
        // Calculate font scaling between 0.75rem and 2.1rem
        const weightFactor = (t.score - minScore) / scoreRange;
        const fontSize = 0.75 + (weightFactor * 1.35);
        const color = palette[index % palette.length];
        const opacity = 0.5 + (weightFactor * 0.5);

        cloudHtml += `
            <span class="cloud-tag" 
                  style="font-size: ${fontSize}rem; color: ${color}; opacity: ${opacity};"
                  onclick="filterKeywordSearch('${t.word}')">
                #${t.word}
            </span>
        `;
    });

    DOM.wordCloud.innerHTML = cloudHtml;
}

// User clicks a tag -> searches details
window.filterKeywordSearch = function(word) {
    switchTab("topics");
    DOM.keywordSearch.value = word;
    renderKeywordsList();
};

// Render API rich categories distributions
function renderCategoriesDistribution() {
    const data = state.parsedHistory;
    const catData = NLP.extractCategories(data.videos, state.cachedMetadata);

    if (catData.totalResolved === 0) {
        DOM.categoryDistributionContainer.innerHTML = `
            <div class="category-placeholder text-muted">
                YouTube Data API categories not resolved yet. Paste an API key in the Control Room and trigger metadata sync to analyze video categories.
            </div>
        `;
        return;
    }

    // Graph the top categories as horizontal bars
    const maxCategoryCount = Math.max(...catData.distribution.map(c => c.count));

    const palette = ["#ff0055", "#6366f1", "#a855f7", "#06b6d4", "#10b981"];

    let catHtml = "";
    catData.distribution.slice(0, 5).forEach((cat, index) => {
        const percent = Math.round((cat.count / catData.totalResolved) * 100);
        const fillWidth = Math.round((cat.count / maxCategoryCount) * 100);
        const color = palette[index % palette.length];

        catHtml += `
            <div class="cat-bar-item">
                <div class="cat-bar-header">
                    <span class="cat-bar-name">${cat.name}</span>
                    <span class="cat-bar-value">${cat.count.toLocaleString()} videos (${percent}%)</span>
                </div>
                <div class="cat-progress-track">
                    <div class="cat-progress-fill" style="width: ${fillWidth}%; background-color: ${color};"></div>
                </div>
            </div>
        `;
    });

    DOM.categoryDistributionContainer.innerHTML = catHtml;
}

// Renders the Time & Heatmaps section
function renderTimeSection() {
    const data = state.parsedHistory;

    // 1. Render Habits
    Charts.renderWeeklyChart("time-weekly-chart", data.weeklyViews);
    Charts.renderHourlyChart("time-hourly-chart", data.hourlyViews);

    // 2. Render 365 Days Heatmap
    renderCalendarHeatmap();
}

// Renders calendar contribution grid (Github style)
function renderCalendarHeatmap() {
    const data = state.parsedHistory;
    const daily = data.dailyViews;
    
    if (data.activeDates.length === 0) {
        DOM.activeDaysHeatmap.innerHTML = `<div class="heatmap-empty text-muted">No calendar logs compiled.</div>`;
        return;
    }

    // Determine calendar date span (we map the last 365 days leading to the most recent watch)
    const lastDateStr = data.activeDates[data.activeDates.length - 1];
    const lastDate = new Date(lastDateStr);
    
    // Subtract 365 days to get the calendar start date
    const startDate = new Date(lastDate);
    startDate.setDate(startDate.getDate() - 364); // 365 days total

    // Align start date to the beginning of the week (Sunday) to make grid columns perfect
    const startDayOfWeek = startDate.getDay();
    startDate.setDate(startDate.getDate() - startDayOfWeek);

    // Total cells = 53 weeks * 7 days = 371 cells
    const totalCells = 371;

    let cellsHtml = "";
    
    // Find maximum watch frequency in a day for relative scaling
    let maxViewsInDay = 1;
    data.activeDates.forEach(date => {
        if (daily[date] > maxViewsInDay) maxViewsInDay = daily[date];
    });

    const runnerDate = new Date(startDate);

    for (let i = 0; i < totalCells; i++) {
        const currentDateStr = runnerDate.toISOString().split('T')[0];
        const viewCount = daily[currentDateStr] || 0;
        
        let shadeClass = "shade-0";
        if (viewCount > 0) {
            const ratio = viewCount / maxViewsInDay;
            if (viewCount <= 4) shadeClass = "shade-1";
            else if (viewCount <= 10) shadeClass = "shade-2";
            else if (viewCount <= 20) shadeClass = "shade-3";
            else shadeClass = "shade-4";
        }

        const dateFormatted = runnerDate.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric'
        });

        const tooltip = `${dateFormatted}: ${viewCount.toLocaleString()} videos watched`;

        cellsHtml += `
            <div class="heatmap-cell ${shadeClass}" 
                 data-tooltip="${tooltip}"
                 onclick="filterDateSelection('${currentDateStr}', '${dateFormatted}', ${viewCount})">
            </div>
        `;

        runnerDate.setDate(runnerDate.getDate() + 1); // Advance day
    }

    DOM.activeDaysHeatmap.innerHTML = cellsHtml;
}

// User click on heatmap blocks
window.filterDateSelection = function(dateStr, formattedDate, count) {
    if (count === 0) return;
    alert(`On ${formattedDate}, you watched ${count.toLocaleString()} YouTube videos!`);
};

/* ==========================================================================
   YOUTUBE API METADATA SYNC CONTROL LOGIC
   ========================================================================== */

// Scans parsed videos and identifies which IDs are still missing cached DB details
function refreshApiPendingList() {
    if (!state.parsedHistory) return;

    const uniqueVideoIds = [...new Set(state.parsedHistory.videos.map(v => v.id).filter(id => id !== null))];
    const pending = [];
    let cachedCount = 0;

    uniqueVideoIds.forEach(id => {
        if (state.cachedMetadata[id]) {
            cachedCount++;
        } else {
            pending.push(id);
        }
    });

    state.pendingVideoIds = pending;

    // Rank pending IDs by how often they were watched in history (resolve highest frequency first!)
    const viewFrequency = {};
    state.parsedHistory.videos.forEach(v => {
        if (v.id) viewFrequency[v.id] = (viewFrequency[v.id] || 0) + 1;
    });

    state.pendingVideoIds.sort((a, b) => (viewFrequency[b] || 0) - (viewFrequency[a] || 0));

    // Update status controls
    DOM.syncCachedCount.innerText = cachedCount.toLocaleString();
    DOM.syncPendingCount.innerText = pending.length.toLocaleString();
    
    const totalCount = uniqueVideoIds.length;
    const progressPercent = totalCount > 0 ? Math.round((cachedCount / totalCount) * 100) : 0;
    DOM.syncProgress.style.width = `${progressPercent}%`;

    if (pending.length > 0 && state.apiKey) {
        DOM.startSyncBtn.removeAttribute("disabled");
    } else {
        DOM.startSyncBtn.setAttribute("disabled", "true");
    }
}

// Background batch fetch loop
async function startApiSync() {
    if (state.syncActive || !state.apiKey || state.pendingVideoIds.length === 0) return;

    state.syncActive = true;
    DOM.startSyncBtn.style.display = "none";
    DOM.pauseSyncBtn.style.display = "flex";
    
    DOM.dataStatusBadge.innerHTML = `
        <span class="status-indicator status-fetching"></span>
        <span>Fetching YouTube API Data...</span>
    `;

    let quotaSpent = parseInt(DOM.syncQuotaCount.innerText) || 0;

    // Run batch cycles (50 IDs per request)
    while (state.syncActive && state.pendingVideoIds.length > 0) {
        const batchIds = state.pendingVideoIds.slice(0, 50);
        
        try {
            // Update UI status
            DOM.syncPendingCount.innerText = state.pendingVideoIds.length.toLocaleString() + " remaining";
            
            // Call API
            const fetchedList = await YouTubeAPI.fetchDetailsBatchFromAPI(state.apiKey, batchIds);
            
            // Accumulate units
            quotaSpent += 1;
            DOM.syncQuotaCount.innerText = `${quotaSpent.toLocaleString()} / 10,000 units`;

            if (fetchedList.length > 0) {
                // Write list back to IndexedDB local storage
                await YouTubeAPI.saveVideosToCache(fetchedList);
                
                // Merge resolved data into memory mapping
                fetchedList.forEach(video => {
                    state.cachedMetadata[video.id] = video;
                });
            }

            // Remove fetched IDs from queue
            state.pendingVideoIds = state.pendingVideoIds.slice(batchIds.length);

            // Recompute calculations and refresh graphs incrementally!
            recomputeAndRefreshUI();
            
            // Sync status panel values
            const totalCount = [...new Set(state.parsedHistory.videos.map(v => v.id).filter(id => id !== null))].length;
            const currentCache = totalCount - state.pendingVideoIds.length;
            DOM.syncCachedCount.innerText = currentCache.toLocaleString();
            DOM.syncPendingCount.innerText = state.pendingVideoIds.length.toLocaleString();
            DOM.syncProgress.style.width = `${Math.round((currentCache / totalCount) * 100)}%`;

            // Wait 250ms between iterations to respect API guidelines and preserve thread smoothness
            await new Promise(r => setTimeout(r, 250));

        } catch (error) {
            console.error("API sync interrupted by error:", error);
            alert(`Sync interrupted: ${error.message}`);
            pauseApiSync();
            break;
        }
    }

    if (state.pendingVideoIds.length === 0) {
        alert("API Sync complete! All video durations and category details are locally cached.");
        pauseApiSync();
    }
}

// Pause batch fetch loop
function pauseApiSync() {
    state.syncActive = false;
    DOM.startSyncBtn.style.display = "flex";
    DOM.pauseSyncBtn.style.display = "none";
    
    if (state.parsedHistory) {
        DOM.dataStatusBadge.innerHTML = `
            <span class="status-indicator status-loaded"></span>
            <span>Data Loaded (${state.parsedHistory.totalVideosCount.toLocaleString()} items)</span>
        `;
        refreshApiPendingList();
    }
}

// Theme Coordinator Logic
function initTheme() {
    applyTheme(state.theme);
}

function applyTheme(themeName) {
    state.theme = themeName;
    document.documentElement.setAttribute("data-theme", themeName);
    localStorage.setItem("YUH_THEME", themeName);

    // Update active visual selectors in Settings panel
    if (DOM.themeBtns) {
        DOM.themeBtns.forEach(btn => {
            if (btn.getAttribute("data-select-theme") === themeName) {
                btn.classList.add("active-theme");
            } else {
                btn.classList.remove("active-theme");
            }
        });
    }

    // Update active selectors in Header quick bar
    if (DOM.quickThemeDots) {
        DOM.quickThemeDots.forEach(dot => {
            if (dot.getAttribute("data-set-theme") === themeName) {
                dot.classList.add("active-dot");
            } else {
                dot.classList.remove("active-dot");
            }
        });
    }

    // Refresh layout colors & Chart.js graphics dynamically
    if (state.parsedHistory) {
        recomputeAndRefreshUI();
    }
}

/* ==========================================================================
   SAVED PROFILES & MULTI-PROFILE COMPARISON LOGIC
   ========================================================================== */

function escapeHtml(str) {
    if (!str) return "";
    return str.replace(/&/g, "&amp;")
              .replace(/</g, "&lt;")
              .replace(/>/g, "&gt;")
              .replace(/"/g, "&quot;")
              .replace(/'/g, "&#039;");
}

async function loadAllProfilesFromDb() {
    try {
        const profiles = await YouTubeAPI.getAllProfiles();
        state.savedProfilesList = profiles;
        
        // Enable or disable Compare tab
        if (profiles.length >= 2) {
            DOM.navCompare.removeAttribute("disabled");
        } else {
            DOM.navCompare.setAttribute("disabled", "true");
            if (state.activeTab === "compare") {
                switchTab("upload");
            }
        }
        
        // Show or hide Saved Profiles section on Upload tab
        if (profiles.length > 0) {
            DOM.savedProfilesSection.style.display = "block";
            
            // Build profile cards list
            let cardsHtml = "";
            profiles.forEach(p => {
                const dateStr = new Date(p.uploadedAt).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric'
                });
                const videosCount = p.parsedHistory.totalVideosCount;
                const activeClass = state.activeProfileName === p.name ? "active-profile" : "";
                
                cardsHtml += `
                    <div class="profile-card ${activeClass}">
                        <div class="profile-card-header">
                            <span class="profile-card-title">${escapeHtml(p.name)}</span>
                        </div>
                        <div class="profile-card-meta">
                            <span>Videos: <strong>${videosCount.toLocaleString()}</strong></span>
                            <span>Saved: <strong>${dateStr}</strong></span>
                        </div>
                        <div class="profile-card-actions">
                            <button class="btn btn-primary btn-sm" onclick="handleLoadProfileClick('${escapeHtml(p.name)}')">
                                <i data-lucide="play" style="width:12px; height:12px; margin-right:4px;"></i> Load
                            </button>
                            <button class="profile-card-delete" onclick="handleDeleteProfileClick(event, '${escapeHtml(p.name)}')">
                                <i data-lucide="trash-2" style="width:14px; height:14px;"></i>
                            </button>
                        </div>
                    </div>
                `;
            });
            DOM.profilesListGrid.innerHTML = cardsHtml;
        } else {
            DOM.savedProfilesSection.style.display = "none";
        }
        
        // Populate Comparison selects
        const selectAVal = DOM.compareSelectA.value;
        const selectBVal = DOM.compareSelectB.value;
        
        let selectAHtml = `<option value="">-- Choose Profile A --</option>`;
        let selectBHtml = `<option value="">-- Choose Profile B --</option>`;
        
        profiles.forEach(p => {
            selectAHtml += `<option value="${escapeHtml(p.name)}">${escapeHtml(p.name)}</option>`;
            selectBHtml += `<option value="${escapeHtml(p.name)}">${escapeHtml(p.name)}</option>`;
        });
        
        DOM.compareSelectA.innerHTML = selectAHtml;
        DOM.compareSelectB.innerHTML = selectBHtml;
        
        // Restore values if still available, or pick defaults
        if (profiles.some(p => p.name === selectAVal)) {
            DOM.compareSelectA.value = selectAVal;
        } else if (profiles.length > 0) {
            DOM.compareSelectA.value = profiles[0].name;
            state.compareProfileA = profiles[0];
        }
        
        if (profiles.some(p => p.name === selectBVal)) {
            DOM.compareSelectB.value = selectBVal;
        } else if (profiles.length > 1) {
            DOM.compareSelectB.value = profiles[1].name;
            state.compareProfileB = profiles[1];
        }
        
        lucide.createIcons();
    } catch (e) {
        console.error("Failed to load profiles:", e);
    }
}

async function loadActiveProfile(profileObj) {
    state.activeProfileName = profileObj.name;
    state.parsedHistory = profileObj.parsedHistory;
    state.rawHistoryText = null;

    // Fetch cache details for parsed videos
    const uniqueVideoIds = [...new Set(state.parsedHistory.videos.map(v => v.id).filter(id => id !== null))];
    state.cachedMetadata = await YouTubeAPI.getCachedVideos(uniqueVideoIds);

    // Enable all navigation tabs
    document.querySelectorAll(".disabled-on-no-data").forEach(btn => {
        btn.removeAttribute("disabled");
        btn.classList.remove("disabled-on-no-data");
    });

    // Toggle Dynamic Status Badges
    DOM.quickUploadBtn.style.display = "flex";
    DOM.dataStatusBadge.innerHTML = `
        <span class="status-indicator status-loaded"></span>
        <span>Profile: ${escapeHtml(profileObj.name)}</span>
    `;

    // Update IndexedDB metrics count
    updateDbStats();

    // Recompute and refresh dashboard elements
    recomputeAndRefreshUI();
    refreshApiPendingList();

    // Re-render profiles list to update active class style
    await loadAllProfilesFromDb();
}

async function renderComparisonDashboard() {
    if (!state.compareProfileA || !state.compareProfileB) {
        return;
    }
    
    const dataA = state.compareProfileA.parsedHistory;
    const dataB = state.compareProfileB.parsedHistory;
    
    // Merge cache details for both profiles to ensure we can estimate durations accurately
    const uniqueVideoIds = [
        ...new Set([
            ...dataA.videos.map(v => v.id),
            ...dataB.videos.map(v => v.id)
        ].filter(id => id !== null))
    ];
    if (uniqueVideoIds.length > 0) {
        const meta = await YouTubeAPI.getCachedVideos(uniqueVideoIds);
        state.cachedMetadata = { ...state.cachedMetadata, ...meta };
    }
    
    // Total Videos
    DOM.compareValAVideos.innerText = dataA.totalVideosCount.toLocaleString();
    DOM.compareValBVideos.innerText = dataB.totalVideosCount.toLocaleString();
    calculateDeltaAndShow(dataA.totalVideosCount, dataB.totalVideosCount, DOM.compareDeltaVideos);
    
    // Viewer Hours
    const hoursA = calculateProfileHours(dataA);
    const hoursB = calculateProfileHours(dataB);
    DOM.compareValAHours.innerText = Math.round(hoursA).toLocaleString();
    DOM.compareValBHours.innerText = Math.round(hoursB).toLocaleString();
    calculateDeltaAndShow(hoursA, hoursB, DOM.compareDeltaHours);
    
    // Avg Daily Hours
    const avgA = dataA.activeDaysCount > 0 ? (hoursA / dataA.activeDaysCount) : 0;
    const avgB = dataB.activeDaysCount > 0 ? (hoursB / dataB.activeDaysCount) : 0;
    DOM.compareValADaily.innerText = `${avgA.toFixed(1)} h`;
    DOM.compareValBDaily.innerText = `${avgB.toFixed(1)} h`;
    calculateDeltaAndShow(avgA, avgB, DOM.compareDeltaDaily);
    
    // Active Days
    DOM.compareValADays.innerText = dataA.activeDaysCount.toLocaleString();
    DOM.compareValBDays.innerText = dataB.activeDaysCount.toLocaleString();
    calculateDeltaAndShow(dataA.activeDaysCount, dataB.activeDaysCount, DOM.compareDeltaDaysVal);
    
    // Ads Avoided
    DOM.compareValAAds.innerText = dataA.totalAdsCount.toLocaleString();
    DOM.compareValBAds.innerText = dataB.totalAdsCount.toLocaleString();
    calculateDeltaAndShow(dataA.totalAdsCount, dataB.totalAdsCount, DOM.compareDeltaAds);
    
    // Headers
    DOM.compareChannelHeaderA.innerText = state.compareProfileA.name;
    DOM.compareChannelHeaderB.innerText = state.compareProfileB.name;
    DOM.compareTopicHeaderA.innerText = state.compareProfileA.name;
    DOM.compareTopicHeaderB.innerText = state.compareProfileB.name;
    
    // Overlay charts
    Charts.renderCompareTrendChart("compare-trend-chart", dataA.monthlyViews, dataB.monthlyViews, (state.fallbackDurationMin / 60), (state.fallbackDurationMin / 60), state.compareProfileA.name, state.compareProfileB.name);
    Charts.renderCompareWeeklyChart("compare-weekly-chart", dataA.weeklyViews, dataB.weeklyViews, state.compareProfileA.name, state.compareProfileB.name);
    Charts.renderCompareHourlyChart("compare-hourly-chart", dataA.hourlyViews, dataB.hourlyViews, state.compareProfileA.name, state.compareProfileB.name);
    
    // Side-by-side tables: Channels
    renderCompareChannelsTable(dataA, DOM.compareChannelsBodyA);
    renderCompareChannelsTable(dataB, DOM.compareChannelsBodyB);
    
    // Side-by-side tables: Keywords
    const keywordsA = NLP.extractKeywords(dataA.videos, state.cachedMetadata);
    const keywordsB = NLP.extractKeywords(dataB.videos, state.cachedMetadata);
    renderCompareKeywordsTable(keywordsA, DOM.compareTopicsBodyA);
    renderCompareKeywordsTable(keywordsB, DOM.compareTopicsBodyB);
    
    // Category distribution splits compare
    renderCompareCategories(dataA, dataB);
}

function calculateProfileHours(data) {
    if (!data) return 0;
    const retention = state.retentionRate;
    const enableSpacing = state.enableSessionSpacing;
    let totalWatchSec = 0;
    
    data.videos.forEach(video => {
        const enriched = state.cachedMetadata[video.id];
        let categoryName = enriched ? enriched.category : "Other / Unknown";
        let catKey = categoryName;
        if (categoryName === "Science & Technology") catKey = "Tech";
        
        const catFallbackMin = state.categoryFallbacks[catKey] || state.fallbackDurationMin;
        let duration = (enriched && enriched.durationSec > 0) ? enriched.durationSec : (catFallbackMin * 60);
        
        let watchSec = duration * retention;
        if (enableSpacing && video.sessionGap !== null && video.sessionGap !== undefined) {
            watchSec = Math.min(watchSec, video.sessionGap);
        }
        totalWatchSec += watchSec;
    });
    return totalWatchSec / 3600;
}

function calculateDeltaAndShow(valA, valB, element) {
    if (!element) return;
    if (valA === valB) {
        element.innerText = "Equal";
        element.className = "compare-delta delta-equal";
        return;
    }
    if (valA > valB) {
        const pct = valB > 0 ? (((valA - valB) / valB) * 100).toFixed(1) : "100";
        element.innerText = `A is +${pct}% higher`;
        element.className = "compare-delta delta-higher";
    } else {
        const pct = valA > 0 ? (((valB - valA) / valA) * 100).toFixed(1) : "100";
        element.innerText = `B is +${pct}% higher`;
        element.className = "compare-delta delta-lower";
    }
}

function renderCompareChannelsTable(data, element) {
    if (!element) return;
    let html = "";
    const top5 = data.channels.slice(0, 5);
    if (top5.length === 0) {
        html = `<tr><td colspan="3" class="text-center text-muted">No data</td></tr>`;
    } else {
        top5.forEach((ch, idx) => {
            html += `
                <tr>
                    <td><span class="channel-rank-badge">${idx + 1}</span></td>
                    <td style="max-width: 120px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${escapeHtml(ch.name)}">${escapeHtml(ch.name)}</td>
                    <td style="text-align: right; font-weight:700;">${ch.count.toLocaleString()}</td>
                </tr>
            `;
        });
    }
    element.innerHTML = html;
}

function renderCompareKeywordsTable(keywords, element) {
    if (!element) return;
    let html = "";
    const top5 = keywords.slice(0, 5);
    if (top5.length === 0) {
        html = `<tr><td colspan="3" class="text-center text-muted">No data</td></tr>`;
    } else {
        top5.forEach((kw, idx) => {
            html += `
                <tr>
                    <td><span class="channel-rank-badge">${idx + 1}</span></td>
                    <td style="max-width: 120px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight:600;" title="${escapeHtml(kw.word)}">#${escapeHtml(kw.word)}</td>
                    <td style="text-align: right; font-weight:700;">${Math.round(kw.score)}</td>
                </tr>
            `;
        });
    }
    element.innerHTML = html;
}

function renderCompareCategories(dataA, dataB) {
    if (!DOM.compareCategoriesContainer) return;
    const catA = NLP.extractCategories(dataA.videos, state.cachedMetadata);
    const catB = NLP.extractCategories(dataB.videos, state.cachedMetadata);
    
    const allCats = [...new Set([
        ...catA.distribution.slice(0, 5).map(c => c.name),
        ...catB.distribution.slice(0, 5).map(c => c.name)
    ])];

    let catCompareHtml = "";
    if (allCats.length === 0) {
        catCompareHtml = `<div class="category-placeholder text-muted">No category data. Fetch metadata to resolve categories.</div>`;
    } else {
        allCats.forEach(catName => {
            const countA = catA.distribution.find(c => c.name === catName)?.count || 0;
            const countB = catB.distribution.find(c => c.name === catName)?.count || 0;
            
            const percentA = catA.totalResolved > 0 ? Math.round((countA / catA.totalResolved) * 100) : 0;
            const percentB = catB.totalResolved > 0 ? Math.round((countB / catB.totalResolved) * 100) : 0;
            
            catCompareHtml += `
                <div class="cat-bar-item" style="margin-bottom: 15px;">
                    <div class="cat-bar-compare-header">
                        <span class="cat-bar-name" style="font-weight: 700;">${escapeHtml(catName)}</span>
                        <span style="font-size:0.75rem; font-weight:550; color:var(--text-secondary);">
                            <span style="color:var(--accent-primary); font-weight:700;">A: ${percentA}%</span> vs 
                            <span style="color:var(--accent-secondary); font-weight:700;">B: ${percentB}%</span>
                        </span>
                    </div>
                    <div style="display: flex; gap: 4px; height: 8px; background-color: rgba(255, 255, 255, 0.04); border-radius: 10px; overflow: hidden; border: 1px solid var(--border-color);">
                        <div style="width: ${percentA}%; background-color: var(--accent-primary); border-radius: 10px 0 0 10px;"></div>
                        <div style="width: ${percentB}%; background-color: var(--accent-secondary); border-radius: 0 10px 10px 0;"></div>
                    </div>
                </div>
            `;
        });
    }
    DOM.compareCategoriesContainer.innerHTML = catCompareHtml;
}

window.handleLoadProfileClick = async function(name) {
    const prof = state.savedProfilesList.find(p => p.name === name);
    if (prof) {
        await loadActiveProfile(prof);
        switchTab("overview");
    }
};

window.handleDeleteProfileClick = async function(event, name) {
    event.stopPropagation();
    if (confirm(`Are you sure you want to delete profile "${name}"? This action cannot be undone.`)) {
        try {
            await YouTubeAPI.deleteProfile(name);
            if (state.activeProfileName === name) {
                state.activeProfileName = null;
                state.parsedHistory = null;
                state.rawHistoryText = null;
                // Reset status indicators
                DOM.dataStatusBadge.innerHTML = `
                    <span class="status-indicator status-empty"></span>
                    <span>No File Uploaded</span>
                `;
                DOM.quickUploadBtn.style.display = "none";
                // Disable tabs
                document.querySelectorAll(".nav-item").forEach(btn => {
                    const tab = btn.getAttribute("data-tab");
                    if (tab !== "upload" && tab !== "settings" && tab !== "compare") {
                        btn.setAttribute("disabled", "true");
                        btn.classList.add("disabled-on-no-data");
                    }
                });
            }
            await loadAllProfilesFromDb();
        } catch (e) {
            alert("Failed to delete profile: " + e.message);
        }
    }
};
