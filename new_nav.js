// Enhanced debugging for nav loading issues
console.log('[NAV DEBUG] Script file loaded at:', new Date().toISOString());
console.log('[NAV DEBUG] Document ready state:', document.readyState);
console.log('[NAV DEBUG] Current URL:', window.location.href);

// Function to initialize navigation (can be called from DOMContentLoaded or immediately)
function initNavigationScript() {
    'use strict';

    // Skip rendering inside embedded contexts (e.g. video player iframes).
    // Covers both: (a) iframe contexts, and (b) standalone embed pages that
    // include the loader and use the AMS embed body id.
    let isEmbeddedContext = false;
    try {
        if (window.self !== window.top) isEmbeddedContext = true;
    } catch (_) {
        // Cross-origin frame access throws; treat as embedded.
        isEmbeddedContext = true;
    }
    if (!isEmbeddedContext && document.body && document.body.id === 'ams-embed') {
        isEmbeddedContext = true;
    }
    if (isEmbeddedContext) {
        console.log('[NAV DEBUG] Embedded context detected; skipping nav render');
        return;
    }

    console.log('[NAV DEBUG] initNavigationScript() called');
    console.log('[NAV DEBUG] Document ready state:', document.readyState);
    console.log('[NAV DEBUG] Header exists:', !!document.querySelector('header'));
    console.log('[NAV DEBUG] Nav already exists:', !!document.querySelector('#village-nav-container'));
    
    // Skip only if nav is already in the DOM (allows retry when loaded via fallback before header existed)
    if (document.querySelector('#village-nav-container')) {
        console.warn('[NAV DEBUG] Nav already in DOM, skipping');
        return;
    }
    if (window.navScriptLoaded) {
        console.warn('[NAV DEBUG] Script init already in progress, skipping');
        return;
    }
    window.navScriptLoaded = true;

    // Version identifier - check in console: window.navVersion
    window.navVersion = '2026-12-24-mobile-next-read-fade';
    if (console && console.log) {
        console.log('%cNew Nav Script Loaded', 'color: #016A1B; font-weight: bold; font-size: 12px;', 'Version:', window.navVersion);
    }

    // NEXT READ feature flags (easy on/off + positioning override)
    const ENABLE_NEXT_READ = window.NAV_ENABLE_NEXT_READ !== false && window.NAV_ENABLE_BOTTOM_TRENDING_STORY !== false;
    const BOTTOM_TRENDING_MOBILE_BOTTOM_OFFSET = Number(window.NAV_NEXT_READ_MOBILE_BOTTOM_OFFSET || 100);
    const BOTTOM_TRENDING_DESKTOP_BOTTOM_OFFSET = Number(window.NAV_NEXT_READ_DESKTOP_BOTTOM_OFFSET || 50);
    const NEXT_READ_STACK_AD_UNIT_HEIGHT = 50;
    const BOTTOM_TRENDING_STACK_MOBILE_BOTTOM_OFFSET = Number(window.NAV_NEXT_READ_STACK_MOBILE_BOTTOM_OFFSET ?? NEXT_READ_STACK_AD_UNIT_HEIGHT);
    const NEXT_READ_HIDE_PROGRESS = Number(window.NAV_NEXT_READ_HIDE_PROGRESS != null ? window.NAV_NEXT_READ_HIDE_PROGRESS : -1);
    const NEXT_READ_MIN_SHOW_SCROLL_PX = Number(window.NAV_NEXT_READ_MIN_SHOW_SCROLL_PX || 850);
    const NEXT_READ_DISMISSED_SESSION_KEY = 'nav_next_read_dismissed_session_v1';
    const NEXT_READ_MOBILE_HIDE_TOP_PX = Number(window.NAV_NEXT_READ_MOBILE_HIDE_TOP_PX || 80);
    const NEXT_READ_FALLBACK_RSS_URL = window.NAV_NEXT_READ_FALLBACK_RSS_URL || `${window.location.origin}/rss/trending`;
    const NEXT_READ_VISITED_PATHS_KEY = 'nav_next_read_visited_paths_v1';
    const NEXT_READ_FEED_CACHE_TTL_MS = Number(window.NAV_NEXT_READ_FEED_CACHE_TTL_MS || 300000);
    const NEXT_READ_FEED_TIMEOUT_MS = Number(window.NAV_NEXT_READ_FEED_TIMEOUT_MS || 2000);
    const NEXT_READ_RELATED_WAIT_TIMEOUT_MS = Number(window.NAV_NEXT_READ_RELATED_WAIT_TIMEOUT_MS || 2000);
    const NEXT_READ_FEED_CACHE_PREFIX = 'nav_next_read_feed_cache_v1:';
    const ENABLE_NEXT_READ_SWIPE = ENABLE_NEXT_READ && window.NAV_NEXT_READ_SWIPE_ENABLED !== false;
    const NEXT_READ_EXPERIMENT_VARIANT = String(window.NAV_NEXT_READ_EXPERIMENT_VARIANT || 'stack').toLowerCase();
    const NEXT_READ_STACK_PREVIEW_VISIBLE_COUNT = 2;
    const NEXT_READ_STACK_MAX_ITEMS = 3;
    const NEXT_READ_STACK_COLLAPSED_HEIGHT = 83;
    const NEXT_READ_STACK_EXPAND_SNAP_RATIO = 0.25;
    const NEXT_READ_STACK_COLLAPSE_SNAP_RATIO = 0.75;
    const NEXT_READ_STACK_EDITOR_MSG = window.NAV_NEXT_READ_STACK_EDITOR_MESSAGE || null;
    const NEXT_READ_STACK_THEME = (window.NAV_NEXT_READ_STACK_DARK_MODE === true ? 'dark' : String(window.NAV_NEXT_READ_STACK_THEME || '')).toLowerCase();
    const NEXT_READ_STACK_FROSTED = window.NAV_NEXT_READ_STACK_FROSTED === true;
    const NEXT_READ_SWIPE_PREVIEW_VIEWPORTS = Number(window.NAV_NEXT_READ_SWIPE_PREVIEW_VIEWPORTS || 1.25);
    const NEXT_READ_SWIPE_START_PULL_PX = Number(window.NAV_NEXT_READ_SWIPE_START_PULL_PX || 12);
    const NEXT_READ_SWIPE_PREVIEW_SETTLE_PX = Number(window.NAV_NEXT_READ_SWIPE_PREVIEW_SETTLE_PX || 32);
    const NEXT_READ_SWIPE_COMMIT_PULL_PX = Number(window.NAV_NEXT_READ_SWIPE_COMMIT_PULL_PX || 76);
    const NEXT_READ_SWIPE_NEAR_BOTTOM_PX = Number(window.NAV_NEXT_READ_SWIPE_NEAR_BOTTOM_PX || 24);
    const NEXT_READ_SWIPE_COMMIT_ENABLED = window.NAV_NEXT_READ_SWIPE_COMMIT_ENABLED !== false;
    const nextReadFeedMemoryCache = new Map();

    // Bottom trending / next-read mutable state (hoisted to avoid TDZ when async init runs)
    let bottomTrendingVisibilityHandlersBound = false;
    let bottomTrendingParagraphCache = null;
    let bottomTrendingLayoutRaf = null;
    let bottomTrendingRafNeedsLayout = false;
    let bottomTrendingRafNeedsInvalidate = false;
    let bottomTrendingLayoutMode = '';
    let bottomTrendingLayoutLeft = '';
    let bottomTrendingLayoutWidth = '';
    let bottomTrendingVisibleState = false;
    let bottomTrendingShowThresholdCache = null;
    let bottomTrendingHideThresholdCache = null;
    let bottomTrendingThresholdViewportWidth = null;
    let bottomTrendingLastViewportWidth = window.innerWidth;
    let nextReadRelatedReadyPromise = null;
    let nextReadRecommendationPath = '';
    let nextReadRecommendationItem = null;
    let nextReadRecommendationItems = [];
    let nextReadRecommendationCategoryName = '';
    let nextReadRecommendationFailedFeeds = [];
    let nextReadRecommendationPromise = null;
    let nextReadRecommendationResolved = false;
    let nextReadSwipePreviewEl = null;
    let nextReadSwipeGestureHandlersBound = false;
    let nextReadSwipeState = 'idle';
    let nextReadSwipeTouchId = null;
    let nextReadSwipeStartY = 0;
    let nextReadSwipePullPx = 0;
    let nextReadSwipePreviewPinned = false;
    let nextReadSwipePreviewShown = false;
    let nextReadSwipePullStartedTracked = false;
    let nextReadSwipeArmedTracked = false;
    let nextReadSwipeSuppressClickUntil = 0;
    let nextReadExperimentHandlersBound = false;
    let nextReadExperimentTouchId = null;
    let nextReadExperimentStartY = 0;
    let nextReadExperimentScrollStarted = 0;
    let nextReadStackGestureHandlersBound = false;
    let nextReadStackExpanded = false;
    let nextReadStackPeeked = false;
    let nextReadStackTouchId = null;
    let nextReadStackStartY = 0;
    let nextReadStackDragStartExpanded = false;
    let nextReadStackDragStartPeeked = false;
    let nextReadStackTouchFromGrabRegion = false;
    let nextReadStackTouchFromHandle = false;
    let nextReadStackHandledTapAt = 0;
    let nextReadStackDragStartTranslateY = 0;
    let nextReadStackDragDeltaY = 0;
    let nextReadStackDragArmed = false;
    let nextReadStackCachedExpandedHeightPx = -1;

    // PostHog session recording helper
    // Note: Configure PostHog to start recording when 'nav_activity' is captured (fired once per tab session)
    const NAV_ACTIVITY_SENT_KEY = 'vm.nav.posthog.nav_activity.sent';
    const triggerPostHogRecording = (eventName, properties) => {
        try {
            if (typeof posthog !== 'undefined' && posthog && posthog.capture) {
                const payload = Object.assign(
                    { viewport: window.innerWidth > 990 ? 'desktop' : 'mobile' },
                    properties || {}
                );
                posthog.capture(eventName, payload);
                // Umbrella event once per session so session recording can trigger on one event without duplicate events
                // Skip nav_next_read_click and nav_community_overlay_seen so they do not trigger session recording
                if (eventName !== 'nav_next_read_click' && eventName !== 'nav_community_overlay_seen') {
                    try {
                        if (!sessionStorage.getItem(NAV_ACTIVITY_SENT_KEY)) {
                            posthog.capture('nav_activity', Object.assign({ action: eventName }, payload));
                            sessionStorage.setItem(NAV_ACTIVITY_SENT_KEY, '1');
                        }
                    } catch (e) {
                        posthog.capture('nav_activity', Object.assign({ action: eventName }, payload));
                    }
                }
            }
        } catch (error) {
            console.debug('PostHog not available:', error);
        }
    };

    const COMMUNITY_OVERLAY_DISMISS_KEY = 'vm.nav.community.overlay.dismissed.v1';
    const COMMUNITY_OVERLAY_SEEN_SESSION_KEY = 'vm.nav.community.overlay.seen.session.v1';

    // ADDING A COMMUNITY: Update these 4 places so the community appears everywhere:
    // 1. COMMUNITY_DISPLAY_NAMES (below) - for overlay/labels
    // 2. routes.communities - for path resolution and mobile dropdown navigation
    // 3. routes.communityLinks.communities - drives mobile dropdown, desktop Communities mega menu, search mega menu
    // 4. Bottom row (in navHTML) - add <div class="bottom-row" id="community-{key}"> with child links
    const COMMUNITY_DISPLAY_NAMES = {
        regina: 'Regina',
        saskatoon: 'Saskatoon',
        swiftcurrent: 'Swift Current',
        estevan: 'Estevan',
        yorkton: 'Yorkton',
        kamsack: 'Kamsack',
        thebattlefords: 'The Battlefords',
        canora: 'Canora',
        preeceville: 'Preeceville',
        carlyle: 'Carlyle',
        humboldt: 'Humboldt',
        moosejaw: 'Moose Jaw',
        outlook: 'Outlook',
        princealbert: 'Prince Albert',
        unitywilkie: 'Unity-Wilkie',
        weyburn: 'Weyburn',
        assiniboia: 'Assiniboia'
    };
    const OBITUARY_COMMUNITY_PARENT_OVERRIDES = [
        { path: '/obituaries/regina-obituaries', communityKey: 'regina' },
        { path: '/obituaries/saskatoon-obituaries', communityKey: 'saskatoon' },
        { path: '/obituaries/yorkton-obituaries', communityKey: 'yorkton' },
        { path: '/obituaries/estevan-obituaries', communityKey: 'estevan' },
        { path: '/obituaries/humboldt-obituaries', communityKey: 'humboldt' },
        { path: '/obituaries/canora-obituaries', communityKey: 'canora' },
        { path: '/obituaries/unity-wilkie-obituaries', communityKey: 'unitywilkie' },
        { path: '/obituaries/moosejaw-obituaries', communityKey: 'moosejaw' },
        { path: '/obituaries/outlook-obituaries', communityKey: 'outlook' },
        { path: '/obituaries/preeceville-obituaries', communityKey: 'preeceville' },
        { path: '/obituaries/prince-albert-obituaries', communityKey: 'princealbert' },
        { path: '/obituaries/kamsack-obituaries', communityKey: 'kamsack' },
        { path: '/obituaries/battlefords-obituaries', communityKey: 'thebattlefords' },
        { path: '/obituaries/carlyle-obituaries', communityKey: 'carlyle' },
        { path: '/obituaries/assiniboia-obituaries', communityKey: 'assiniboia' },
        { path: '/obituaries/weyburn-obituaries', communityKey: 'weyburn' }
    ];
    // Hyphenated "News" paths: activate parent community and show "[Community Name] News" in child row
    const COMMUNITY_NEWS_PATH_OVERRIDES = [
        { path: '/yorkton-today/yorkton-news', communityKey: 'yorkton' },
        { path: '/kamsack-today/kamsack-news', communityKey: 'kamsack' },
        { path: '/battlefords-today/battlefords-news', communityKey: 'thebattlefords' },
        { path: '/central/canora-courier', communityKey: 'canora' },
        { path: '/central/preeceville-progress', communityKey: 'preeceville' },
        { path: '/southeast/carlyle-observer', communityKey: 'carlyle' },
        { path: '/north/humboldt-journal', communityKey: 'humboldt' },
        { path: '/assiniboia-today/assiniboia-news', communityKey: 'assiniboia' },
        { path: '/north/the-outlook', communityKey: 'outlook' },
        { path: '/north/unity-wilkie-press-herald', communityKey: 'unitywilkie' },
        { path: '/southeast/estevan-mercury', communityKey: 'estevan' },
        { path: '/southeast/weyburn-review', communityKey: 'weyburn' }
    ];
    let communityOverlayEl = null;
    let communityOverlayShownThisPage = false;
    let communityOverlayClosedThisPage = false;
    let communityOverlayAllowedAt = 0;

    // Base URL: use current origin so staging uses staging-www2, production uses www.sasktoday.ca. Override with window.NAV_BASE_URL if set.
    var base = (typeof window !== 'undefined' && window.location && window.location.origin) ? window.location.origin.replace(/\/$/, '') : 'https://staging-www2.villagemedia.ca';
    if (typeof window !== 'undefined' && window.NAV_BASE_URL != null) { base = String(window.NAV_BASE_URL).replace(/\/$/, ''); }

    const routes = {
        communities: {
            regina: base + "/regina-today",
            saskatoon: base + "/saskatoon-today",
            swiftcurrent: base + "/swift-current-today",
            estevan: base + "/southeast/estevanmercury",
            yorkton: base + "/yorkton-today",
            kamsack: base + "/kamsack-today",
            thebattlefords: base + "/battlefords-today",
            canora: base + "/central/canoracourier",
            preeceville: base + "/central/preecevilleprogress",
            carlyle: base + "/southeast/carlyleobserver",
            humboldt: base + "/north/humboldtjournal",
            moosejaw: base + "/southwest/moosejaw",
            assiniboia: base + "/assiniboia-today",
            outlook: base + "/north/theoutlook",
            princealbert: base + "/north/prince-albert",
            unitywilkie: base + "/north/unitywilkiepressherald",
            weyburn: base + "/southeast/weyburnreview",
            all: base + "/"
        },
        categories: {
            home: base + "/",
            sports: base + "/sports",
            obituaries: base + "/obituaries",
            agriculture: base + "/agriculture",
            opinions: base + "/opinion",
            crime: base + "/crime-cops-court"
        },
        categoryLinks: {
            sports: [
                { text: "All Sports", url: base + "/sports" },
                { text: "North Sask Sports", url: base + "/north/local-sports" },
                { text: "Central Sask Sports", url: base + "/central/local-sports" },
                { text: "Southwest Sask Sports", url: base + "/southwest/local-sports" },
                { text: "Southeast Sask Sports", url: base + "/southeast/local-sports" }
            ],
            agriculture: [
                { text: "All Agriculture", url: base + "/agriculture" },
                { text: "North Sask Agriculture", url: base + "/north/agriculture" },
                { text: "Central Sask Agriculture", url: base + "/central/agriculture" },
                { text: "Southwest Agriculture", url: base + "/southwest/agriculture-news" },
                { text: "Southeast Agriculture", url: base + "/southeast/agriculture-news" }
            ],
            obituaries: [
                { text: "All Obituaries", url: base + "/obituaries" },
                { text: "Regina Obituaries", url: base + "/obituaries/regina-obituaries" },
                { text: "Saskatoon Obituaries", url: base + "/obituaries/saskatoon-obituaries" },
                { text: "Yorkton Obituaries", url: base + "/obituaries/yorkton-obituaries" },
                { text: "Assiniboia Obituaries", url: base + "/obituaries/assiniboia-obituaries" },
                { text: "Estevan Obituaries", url: base + "/obituaries/estevan-obituaries" },
                { text: "Humboldt Obituaries", url: base + "/obituaries/humboldt-obituaries" },
                { text: "Canora Obituaries", url: base + "/obituaries/canora-obituaries" },
                { text: "Unity-Wilkie Obituaries", url: base + "/obituaries/unity-wilkie-obituaries" },
                { text: "Moose Jaw Obituaries", url: "https://moosejawtoday.com/obituaries", external: true },
                { text: "Outlook Obituaries", url: base + "/obituaries/outlook-obituaries" },
                { text: "Preeceville Obituaries", url: base + "/obituaries/preeceville-obituaries" },
                { text: "Prince Albert Obituaries", url: base + "/obituaries/prince-albert-obituaries" },
                { text: "Battlefords Obituaries", url: base + "/obituaries/battlefords-obituaries" },
                { text: "Carlyle Obituaries", url: base + "/obituaries/carlyle-obituaries" },
                { text: "Kamsack Obituaries", url: base + "/obituaries/kamsack-obituaries" },
                { text: "Weyburn Obituaries", url: base + "/obituaries/weyburn-obituaries" },
                { text: "In Memoriam", url: base + "/obituaries/in-memoriam" },
                { text: "Pet Obituaries", url: base + "/obituaries/pet-obituaries" }
            ],
            opinions: [
                { text: "All Opinion", url: base + "/opinion" }
            ],
            crime: [
                { text: "All Crime", url: base + "/crime-cops-court" },
                { text: "Missing Persons", url: base + "/crime-cops-court/missing-persons" }
            ],
            more: [
                { text: "Business & Energy", url: base + "/business" },
                { text: "Provincial News", url: base + "/provincial-news" },
                { text: "Gas Prices", url: base + "/gas-prices" },
                { text: "Local Arts", url: base + "/local-arts" },
                { text: "Everybody Has a Story", url: base + "/everybody-has-a-story" },
                { text: "Videos", url: base + "/video" },
                { text: "Classifieds", url: base + "/classifieds" },
                { text: "Newsletters", url: base + "/newsletters" },
                { text: "Contact Us", url: base + "/other/contact-us" },
                { text: "Weather", url: base + "/weather" },
                { text: "Digital Editions", url: base + "/other/digital-edition-links" },
                { text: "Sask on Wheels", url: base + "/sask-on-wheels" },
                { text: "Wildfire News", url: base + "/weather-news/wildfires" },
                { text: "Local Business Directory", url: base + "/directory" },
                { text: "Advertise With Us", url: base + "/advertise-with-us" }
            ]
        },
        // Single source for communities - drives: mobile dropdown, desktop Communities mega menu, search mega menu
        communityLinks: {
            communities: [
                { key: "all", text: "All Communities", url: base + "/" },
                { key: "regina", text: "Regina", url: base + "/regina-today" },
                { key: "saskatoon", text: "Saskatoon", url: base + "/saskatoon-today" },
                { key: "swiftcurrent", text: "Swift Current", url: base + "/swift-current-today" },
                { key: "estevan", text: "Estevan", url: base + "/southeast/estevanmercury" },
                { key: "yorkton", text: "Yorkton", url: base + "/yorkton-today" },
                { key: "kamsack", text: "Kamsack", url: base + "/kamsack-today" },
                { key: "thebattlefords", text: "The Battlefords", url: base + "/battlefords-today" },
                { key: "canora", text: "Canora", url: base + "/central/canoracourier" },
                { key: "preeceville", text: "Preeceville", url: base + "/central/preecevilleprogress" },
                { key: "carlyle", text: "Carlyle", url: base + "/southeast/carlyleobserver" },
                { key: "humboldt", text: "Humboldt", url: base + "/north/humboldtjournal" },
                { key: "moosejaw", text: "Moose Jaw", url: "https://moosejawtoday.com", external: true },
                { key: "assiniboia", text: "Assiniboia", url: base + "/assiniboia-today" },
                { key: "outlook", text: "Outlook", url: base + "/north/theoutlook" },
                { key: "princealbert", text: "Prince Albert", url: base + "/north/prince-albert" },
                { key: "unitywilkie", text: "Unity-Wilkie", url: base + "/north/unitywilkiepressherald" },
                { key: "weyburn", text: "Weyburn", url: base + "/southeast/weyburnreview" }
            ]
        }
    };

    // Communities promo (mobile dropdown + desktop mega menu). Set enabled: false to hide. Change values to swap promos.
    const COMMUNITIES_PROMO = {
        enabled: true,
        url: 'https://www.620ckrm.com/celebrating-100-years/',
        imageSrc: 'https://www.vmcdn.ca/f/files/sasktoday/files/ckrm100.png;w=150',
        alt: 'CKRM 100 Years',
        title: 'CKRM 100',
        line1: 'The voice of Saskatchewan turns 100.',
        line2: 'Explore',
        logoWidth: 70,
        ariaLabel: 'The voice of Saskatchewan turns 100. Explore'
    };

    const extIcon = `<svg class="external-icon" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M21 13V20C21 20.5523 20.5523 21 20 21H4C3.44772 21 3 20.5523 3 20V4C3 3.44772 3.44772 3 4 3H11M21 3L11 13M21 3H15M21 3V9" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    const downArrow = `<svg class="desktop-down-arrow" style="width:15px; height:15px; flex-shrink:0;" viewBox="0 0 24 24"><path d="M7 10l5 5 5-5" stroke="#999" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/></svg>`;
    
    // Category icons: solid fill (no gradients) so older iOS 14/16 WebKit renders them reliably; colors match former gradient mid-stops. data-fill used by mobile to restore color when pill deactivates.
    const iconLocation = '<svg class="category-icon" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path data-fill="#ef4444" d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" fill="#ef4444"/></svg>';
    const iconSports = '<svg class="category-icon" viewBox="0 -960 960 960" xmlns="http://www.w3.org/2000/svg"><path data-fill="#815337" d="M363-121q-47 5-113.5-2.5T148-148q-14-32-23.5-100T120-364l243 243Zm95-16L136-459q17-75 49.5-136.5T261-701q43-43 104.5-74.5T498-823l324 324q-16 74-47 136t-74 105q-45 44-107.5 75.5T458-137Zm-82-183 264-264-56-56-264 264 56 56Zm462-274L595-839q48-6 118 2t99 25q18 40 25 103.5t1 114.5Z" fill="#815337"/></svg>';
    const iconAgriculture = '<svg class="category-icon" viewBox="0 -960 960 960" xmlns="http://www.w3.org/2000/svg"><path data-fill="#b8860b" d="m137-79-56-56 96-97q-32-32-53-61t-21-79q0-32 12-61t35-52l46-45 45 45q29 28 41 68t1 79l63-63q-32-33-53-62t-21-79q0-32 11.5-61t34.5-52l46-45 45 45q29 29 41 69.5t1 79.5l52-52q-30-33-53-62.5T427-698q0-32 13-62.5t36-53.5l99-99 56 56-56 57q23 28 32.5 65.5T606-662l218-218 56 57-220 220q36-11 74-2.5t67 31.5l56-57 58 58-100 101q-23 23-52.5 35T701-425q-42 0-77-23t-65-53l-55 55q40-13 82-1t72 41l45 46-45 45q-23 23-52.5 35T544-268q-42 0-76.5-23.5T402-344l-69 69q41-14 83.5-2t72.5 41l46 46-45 45q-23 23-52.5 35T376-98q-43 0-77.5-23.5T233-175l-96 96Z" fill="#b8860b"/></svg>';
    const iconObituaries = '<svg class="category-icon" viewBox="0 -960 960 960" xmlns="http://www.w3.org/2000/svg"><path data-fill="#f472b6" d="M440-80q-100 0-170-70t-70-170v-80q71-1 134 29t106 81v-153q-86-14-143-80.5T240-680v-136q0-26 23-36.5t43 6.5l74 64 69-84q12-14 31-14t31 14l69 84 74-64q20-17 43-6.5t23 36.5v136q0 90-57 156.5T520-443v153q43-51 106-81t134-29v80q0 100-70 170T520-80h-80Z" fill="#f472b6"/></svg>';
    const iconOpinions = '<svg class="category-icon" viewBox="0 -960 960 960" xmlns="http://www.w3.org/2000/svg"><path data-fill="#6b7fa8" d="M611-461 461-612l111-110-29-29-219 219-56-56 218-219q24-24 56.5-24t56.5 24l29 29 50-50q12-12 28.5-12t28.5 12l93 93q12 12 12 28.5T828-678L611-461ZM270-120H120v-150l284-285 151 150-285 285Z" fill="#6b7fa8"/></svg>';
    const iconCrime = '<svg class="category-icon" viewBox="0 -960 960 960" xmlns="http://www.w3.org/2000/svg"><path data-fill="#2563eb" d="m368-336 112-84 110 84-42-136 112-88H524l-44-136-44 136H300l110 88-42 136ZM480-80q-139-35-229.5-159.5T160-516v-244l320-120 320 120v244q0 152-90.5 276.5T480-80Z" fill="#2563eb"/></svg>';
    const iconMore = '<svg class="category-icon more-icon" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path d="M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z" fill="#9ca3af"/></svg>';
    const iconHome = '<svg class="category-icon" viewBox="0 -960 960 960" xmlns="http://www.w3.org/2000/svg"><path data-fill="#016a1a" d="M160-120v-480l320-240 320 240v480H560v-280H400v280H160Z" fill="#016a1a"/></svg>';

    function hasSecondaryNavForPath(path) {
        return !!resolveActiveParentFromPath(path);
    }

    function isMobileNavViewport() {
        return window.innerWidth <= 991;
    }

    // Declared before nav insertion. initializeNav() runs while this script is
    // still evaluating, so these cannot stay below that call.
    let mobileChildRowsHome = null;
    let mobileNextReadScrollBound = false;
    let mobileNextReadLastScrollY = 0;
    let mobileNextReadItem = null;
    let mobileNextReadItems = [];
    let mobileNextReadExpanded = false;
    const MOBILE_COMPACT_SHOW_SCROLL_PX = 1200;
    const MOBILE_NEXT_READ_SHOW_SCROLL_PX = 1800;
    let mobileCompactScrollWanted = false;
    let mobileNextReadScrollWanted = false;
    let mobileCompactOffsetTimer = 0;

    function getSiteHeader() {
        const nav = document.getElementById('village-nav-container');
        return (nav && nav.closest('header')) || document.querySelector('header');
    }

    function elementIsPinned(el) {
        let node = el;
        while (node && node !== document.documentElement) {
            const position = getComputedStyle(node).position;
            if (position === 'fixed' || position === 'sticky') return true;
            node = node.parentElement;
        }
        return false;
    }

    function syncBodyContainerTopOffset(animate) {
        if (animate) document.documentElement.classList.add('vm-nav-next-read-animating');
        else document.documentElement.classList.remove('vm-nav-next-read-animating');
        const hasActiveBottomRow = !!document.querySelector('.bottom-row.active');
        document.documentElement.classList.toggle('vm-nav-has-secondary-row', hasActiveBottomRow);
        const bodyContainer = document.getElementById('body-container');
        const header = getSiteHeader();
        const host = document.getElementById('village-nav-mobile-child-host');
        if (!header) return;
        const headerFixed = getComputedStyle(header).position === 'fixed';
        if (!isMobileNavViewport() || !headerFixed) {
            if (bodyContainer) bodyContainer.style.removeProperty('margin-top');
            if (host) host.style.removeProperty('margin-top');
            return;
        }
        const headerOffset = `${header.offsetHeight}px`;
        // Child row lives in normal flow. If it sits between the fixed header
        // and the page content, the host itself clears the header and the
        // content follows it. Otherwise the page container clears the header.
        if (host && bodyContainer && host.parentElement !== bodyContainer && host.nextElementSibling === bodyContainer) {
            host.style.marginTop = headerOffset;
            bodyContainer.style.setProperty('margin-top', '0px', 'important');
            return;
        }
        if (host && host.parentElement !== bodyContainer) {
            host.style.marginTop = headerOffset;
        } else if (host) {
            host.style.removeProperty('margin-top');
        }
        if (bodyContainer) {
            bodyContainer.style.setProperty('margin-top', headerOffset, 'important');
        }
    }

    const bodyOffsetStyleId = 'vm-nav-body-offset-style';
    if (!document.getElementById(bodyOffsetStyleId)) {
        const bodyOffsetStyle = document.createElement('style');
        bodyOffsetStyle.id = bodyOffsetStyleId;
        bodyOffsetStyle.textContent = `
            html.vm-nav-has-secondary-row #body-container { margin-top: 148px !important; transition: none !important; }
            html.vm-nav-next-read-animating #body-container { transition: margin-top 0.32s ease !important; }
            @media (max-width: 991px) { html.vm-nav-has-secondary-row #body-container { margin-top: 104px !important; } }
            @media (min-width: 992px) { html.vm-nav-has-secondary-row #body-container { margin-top: 156px !important; } }
        `;
        document.head.appendChild(bodyOffsetStyle);
    }

    // Apply expected offset class as early as possible to minimize layout shift.
    document.documentElement.classList.toggle('vm-nav-has-secondary-row', hasSecondaryNavForPath(normalizePath(window.location.pathname)));

    const navHTML = `
    <div id="village-nav-container">
        <style>
            :root { --primary: #000; --nav-bg: #ffffff; --pill-bg: #f1f3f5; --text-inactive: #000000; --dropdown-glass: rgba(255, 255, 255, 0.95); --separator-color: #e9ecef; }
            #village-nav-container { background: var(--nav-bg); padding: 12px 0 0 0; width: 100%; position: relative; box-sizing: border-box; z-index: 8; overflow: visible; }
            #mobile-context-nav { display: none; }
            #mobile-next-read-slot { display: none; }
            @media (min-width: 991px) {
                #nav.show-below-new-nav { display: block !important; position: relative; top: 0; margin-top: 0; z-index: 999; width: 100%; }
            }
            .nav-new-pill { display: inline-block; font-size: 9px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; padding: 2px 5px; margin-left: 5px; background: #4169E1; color: #fff; border-radius: 3px; vertical-align: middle; line-height: 1.2; white-space: nowrap; }
            .nav-content-wrapper { width: 990px; margin: 0 auto; position: relative; padding: 0 10px; display: flex; flex-direction: column; align-items: flex-start; z-index: 10; }
            @media (min-width: 768px) and (max-width: 991px) { .nav-content-wrapper { width: 750px; } }
            @media (max-width: 767px) { .nav-content-wrapper { width: 100%; } }

            .top-row { display: flex !important; align-items: center; width: 100%; position: relative; z-index: 11; margin-bottom: 8px; }
            .top-row > * + * { margin-left: 8px; }
            .hide-scrollbar { overflow-x: auto; white-space: nowrap; scrollbar-width: none; -webkit-overflow-scrolling: touch; }
            .hide-scrollbar::-webkit-scrollbar { display: none; }
            
            .category-pill, #comm-container { 
                background: var(--pill-bg); border-radius: 20px; border: 2px solid transparent; 
                font-weight: 600; font-size: 13px; padding: 6px 14px; cursor: pointer; transition: all 0.2s ease; 
                display: inline-flex; align-items: center; white-space: nowrap; color: var(--text-inactive); position: relative;
            }
            .category-pill > * + *, #comm-container > * + * { margin-left: 4px; }
            .category-icon-wrapper { display: inline-flex; align-items: center; flex-shrink: 0; }
            .category-icon { width: 15px; height: 15px; display: block; }

            @media (min-width: 991px) {
                .top-row { gap: 0px; padding-left: 0; overflow: visible; margin-bottom: 0; }
                .top-row > * + * { margin-left: 0; }
                .category-pill, #comm-container { background: transparent !important; border: none !important; border-radius: 0; padding: 8px 12px; font-size: 14px; font-weight: 550; transition: all 0.3s ease; cursor: default; }
                .category-pill > * + *, #comm-container > * + * { margin-left: 6px; }
                .category-pill span, #comm-container span { cursor: pointer; }
                .category-pill:hover, #comm-container:hover, .category-pill.hover-active, #comm-container.hover-active, .category-pill.active, #comm-container.active { font-weight: 700; }
                #village-nav-container:not(:has(.bottom-row.active)) .category-pill.active,
                #village-nav-container:not(:has(.bottom-row.active)) #comm-container.active { padding-bottom: 10px; }
                #village-nav-container:not(:has(.bottom-row.active)) #home-trigger.active { padding-bottom: 8px; }
                .top-row::after { content: ""; position: absolute; bottom: -2px; left: 0; width: 100%; height: 1px; background-color: var(--separator-color); z-index: 1; opacity: 0; }
                #village-nav-container.mega-menu-open .top-row::after, #village-nav-container:has(.bottom-row.active) .top-row::after, #village-nav-container:has(.desktop-mega-menu.visible) .top-row::after { opacity: 1; }
                .category-pill::after, #comm-container::after { content: ""; position: absolute; bottom: -2px; left: 12px; width: var(--underline-width, auto); height: 2px; background-color: var(--primary); transform: scaleX(0); transform-origin: left; z-index: 2; transition: transform 0.3s ease; border-radius: 2px 2px 0 0; will-change: transform; }
                .category-pill:hover::after, #comm-container:hover::after, .category-pill.hover-active::after, #comm-container.hover-active::after { transform: scaleX(1); }
                .category-pill.active::after, #comm-container.active::after { transform: scaleX(1); background-color: var(--primary); z-index: 3; }
                .top-row:hover .category-pill.active:not(:hover):not(.hover-active)::after, .top-row:hover #comm-container.active:not(:hover):not(.hover-active)::after { transform: scaleX(0); }
                #village-nav-container.suppress-active-underline .category-pill.active::after, #village-nav-container.suppress-active-underline #comm-container.active::after { transform: scaleX(0); }
                .category-pill.hover-active.active::after, #comm-container.hover-active.active::after { transform: scaleX(1); background-color: var(--primary); z-index: 3; }
                .bottom-row { height: auto !important; }
                .bottom-row-inner { padding: 7px 0 7px 12px !important; }
                .text-link { font-size: 12px; }
                .desktop-child-scroll-fade { position: absolute; top: 0; bottom: 0; width: 58px; pointer-events: none; opacity: 0; transition: opacity 0.2s ease; z-index: 6; }
                .desktop-child-scroll-fade.fade-left { left: 0; background: linear-gradient(to right, rgba(255,255,255,1) 0px, rgba(255,255,255,1) 24px, rgba(255,255,255,0.78) 40px, rgba(255,255,255,0.4) 50px, transparent 58px); }
                .desktop-child-scroll-fade.fade-right { right: 0; background: linear-gradient(to left, rgba(255,255,255,1) 0px, rgba(255,255,255,1) 24px, rgba(255,255,255,0.78) 40px, rgba(255,255,255,0.4) 50px, transparent 58px); }
                .desktop-child-scroll-fade.visible { opacity: 1; }
                .desktop-child-scroll-arrow { position: absolute; top: calc(50% - 1px); transform: translateY(-50%); width: 22px; height: 22px; border: 1px solid #9ca3af; border-radius: 999px; background: #fff; color: #374151; display: flex; align-items: center; justify-content: center; cursor: pointer; opacity: 0; pointer-events: none; transition: opacity 0.2s ease, border-color 0.2s ease, color 0.2s ease; z-index: 7; padding: 0; }
                .desktop-child-scroll-arrow svg { width: 10px; height: 10px; fill: currentColor; }
                .desktop-child-scroll-arrow.scroll-left { left: 0; }
                .desktop-child-scroll-arrow.scroll-right { right: 0; }
                .desktop-child-scroll-arrow.visible { opacity: 1; pointer-events: auto; }
                .desktop-child-scroll-arrow:hover { border-color: #6b7280; color: #111827; }
                .desktop-down-arrow { display: block !important; width: 15px; height: 15px; }
                .external-icon { width: 10px !important; height: 10px !important; }
                #category-sports .bottom-row-inner a[href*="sportscage.com"], #category-agriculture .bottom-row-inner a[href*="saskagtoday.com"] { display: none; }
                #category-sports .bottom-row-inner > *:nth-child(2), #category-agriculture .bottom-row-inner > *:nth-child(2) { margin-left: 0 !important; }
                #search-trigger { display: inline-flex !important; }
                #search-trigger.hover-active { padding-bottom: 10px; }
                #search-trigger .search-icon { display: inline-flex; align-items: center; width: 17px; height: 17px; }
                #search-trigger .search-icon svg { width: 100%; height: 100%; }
                #search-trigger:hover .search-icon { color: var(--primary); }
                .desktop-mega-menu.search-menu .desktop-mega-menu-inner { gap: 40px; }
                .desktop-mega-menu-search { flex: 0 0 auto; display: flex; flex-direction: column; gap: 16px; align-items: flex-start; min-width: 300px; }
                .desktop-mega-menu-search h3 { font-size: 14px; font-weight: 500; margin: 0 0 8px 0; color: var(--text-inactive); }
                .desktop-mega-menu-search input { width: 100%; padding: 12px 16px; border: 1px solid #ddd; border-radius: 4px; font-size: 14px; font-family: inherit; }
                .desktop-mega-menu-search input:focus { outline: none; border-color: var(--primary); }
                .desktop-mega-menu-trending { flex: 0 0 auto; display: flex; flex-direction: column; gap: 12px; align-items: flex-start; min-width: 300px; }
                .desktop-mega-menu-trending h3 { font-size: 11px; font-weight: 500; margin: 0 0 12px 0; color: #999; width: 100%; text-transform: uppercase; }
                .desktop-mega-menu-trending-items { display: flex; flex-direction: column; gap: 12px; width: 100%; }
                .desktop-mega-menu-trending-items a { color: var(--text-inactive); text-decoration: none; font-size: 13px; font-weight: 500; line-height: 1.4; padding: 4px 0; transition: color 0.2s, opacity 0.3s ease-in-out; display: flex; align-items: center; gap: 10px; opacity: 0; }
                .desktop-mega-menu-trending-items a.visible { opacity: 1; }
                .desktop-mega-menu-trending-items a:hover { color: var(--primary); font-weight: bold; }
                .trending-story-icon { width: 24px; height: 24px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; }
                .trending-story-icon svg { width: 100%; height: 100%; }
                .trending-story-title { flex: 1; }
                .trending-skeleton { display: flex; align-items: center; gap: 10px; padding: 4px 0; }
                .trending-skeleton-icon { width: 24px; height: 24px; flex-shrink: 0; background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%); background-size: 200% 100%; animation: skeleton-loading 1.5s ease-in-out infinite; border-radius: 4px; }
                .trending-skeleton-title { flex: 1; height: 16px; background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%); background-size: 200% 100%; animation: skeleton-loading 1.5s ease-in-out infinite; border-radius: 4px; }
                .trending-skeleton-title.short { width: 60%; }
                .trending-skeleton-title.medium { width: 80%; }
                .trending-skeleton-title.long { width: 100%; }
                @keyframes skeleton-loading { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }
            }

            @media (max-width: 991px) {
                #home-trigger { display: none !important; }
                .category-icon-wrapper { display: none !important; }
                .nav-content-wrapper {
                    display: flex;
                    flex-direction: row;
                    align-items: center;
                    width: 100%;
                }
                .top-row {
                    padding: 8px 0 8px 10px;
                    margin-bottom: 0;
                    position: relative;
                    width: auto;
                    max-width: 46%;
                    max-height: 52px;
                    flex: 0 0 auto;
                    overflow: visible;
                    opacity: 1;
                    transform: translateY(0);
                    transition: opacity 0.32s ease, transform 0.32s ease, max-height 0.36s ease, margin 0.36s ease, padding 0.36s ease;
                }
                .top-row > .category-pill,
                .top-row > #comm-container,
                .top-row > #mega-menu-trigger,
                .top-row > #search-trigger {
                    display: none !important;
                }
                .top-row > .category-pill.active,
                .top-row > #comm-container.active {
                    display: inline-flex !important;
                    background: transparent !important;
                    border: none !important;
                    border-radius: 0;
                    padding: 0;
                    color: #111827 !important;
                    font-weight: 700;
                    max-width: none;
                }
                .top-row > .category-pill.active .dropdown-arrow-icon,
                .top-row > #comm-container.active .dropdown-arrow-icon {
                    display: block;
                    fill: currentColor;
                }
                .bottom-row.active {
                    flex: 1 1 auto;
                    min-width: 0;
                    width: auto;
                    height: auto !important;
                    margin-top: 0 !important;
                }
                .bottom-row.active .text-link.active { display: none !important; }
                .bottom-row-inner { padding: 8px 10px 8px 12px !important; }
                #mobile-parent-switcher {
                    display: none;
                    position: absolute;
                    left: 0;
                    right: 0;
                    top: 100%;
                    z-index: 20;
                    background: #fff;
                    border-top: 1px solid #e5e7eb;
                    box-shadow: 0 8px 18px rgba(15, 23, 42, 0.12);
                    max-height: 70vh;
                    overflow-y: auto;
                }
                #mobile-parent-switcher.open { display: block; }
                #mobile-parent-switcher button,
                #mobile-parent-switcher a {
                    display: flex;
                    align-items: center;
                    justify-content: space-between;
                    width: 100%;
                    border: 0;
                    border-bottom: 1px solid #f1f5f9;
                    background: #fff;
                    color: #111827;
                    font: inherit;
                    font-size: 14px;
                    font-weight: 500;
                    text-align: left;
                    text-decoration: none;
                    padding: 12px 16px;
                    cursor: pointer;
                }
                #mobile-parent-switcher .mobile-parent-communities { font-weight: 700; }
                #mobile-parent-switcher .mobile-community-list { display: none; background: #f8fafc; }
                #mobile-parent-switcher .mobile-community-list.open { display: block; }
                #mobile-parent-switcher .mobile-community-list a { padding-left: 28px; font-weight: 500; }
                #mobile-parent-switcher .mobile-community-pills {
                    display: grid;
                    grid-auto-flow: column;
                    grid-template-rows: repeat(2, auto);
                    grid-auto-columns: max-content;
                    gap: 8px;
                    overflow-x: auto;
                    padding: 12px;
                    border-bottom: 1px solid #e5e7eb;
                    -webkit-overflow-scrolling: touch;
                }
                #mobile-parent-switcher .mobile-community-pills a {
                    width: auto;
                    justify-content: center;
                    border: 1px solid #e5e7eb;
                    border-radius: 999px;
                    padding: 6px 12px;
                    white-space: nowrap;
                    background: #f8fafc;
                }
                #village-nav-container.mobile-show-parents .nav-content-wrapper { display: flex; }
                #village-nav-container.mobile-show-parents .top-row {
                    width: 100%;
                    max-width: 100%;
                    overflow-x: auto;
                    overflow-y: hidden;
                }
                #village-nav-container.mobile-show-parents .top-row > .category-pill,
                #village-nav-container.mobile-show-parents .top-row > #comm-container,
                #village-nav-container.mobile-show-parents .top-row > #mega-menu-trigger {
                    display: inline-flex !important;
                    background: transparent !important;
                    border: none !important;
                    border-radius: 0;
                    padding: 0 2px;
                    color: #111827 !important;
                    font-weight: 600;
                }
                #village-nav-container.mobile-show-parents .top-row > .category-pill .dropdown-arrow-icon {
                    display: none !important;
                }
                #village-nav-container.mobile-show-parents #home-trigger {
                    display: inline-flex !important;
                    flex: 0 0 auto;
                    padding: 0 4px 0 0;
                }
                #village-nav-container.mobile-show-parents #home-trigger .category-icon-wrapper {
                    display: inline-flex !important;
                }
                #village-nav-container.mobile-show-parents #home-trigger .category-icon {
                    width: 22px;
                    height: 22px;
                }
                #village-nav-container.mobile-show-parents #home-trigger > span:not(.category-icon-wrapper) {
                    display: none;
                }
                #village-nav-container.mobile-show-parents #comm-container .dropdown-arrow-icon {
                    display: block;
                    fill: currentColor;
                }
                #village-nav-container.mobile-show-parents .bottom-row.active { display: none !important; }
                #village-nav-container.mobile-context-active .top-row,
                #village-nav-container.mobile-context-active .bottom-row { display: none !important; }
                #village-nav-container.mobile-context-active #mobile-context-nav {
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    width: 100%;
                    overflow-x: auto;
                    padding: 8px 10px 10px;
                    box-sizing: border-box;
                    -webkit-overflow-scrolling: touch;
                }
                #mobile-context-nav .context-pill {
                    display: inline-flex;
                    align-items: center;
                    gap: 5px;
                    flex: 0 0 auto;
                    border: 1px solid #d1d5db;
                    border-radius: 999px;
                    background: #fff;
                    color: #111827;
                    font: inherit;
                    font-size: 12px;
                    font-weight: 600;
                    line-height: 1;
                    text-decoration: none;
                    padding: 6px 10px;
                    white-space: nowrap;
                    cursor: pointer;
                }
                #mobile-context-nav .context-pill svg { width: 14px; height: 14px; flex: 0 0 auto; }
                #village-nav-container.mobile-category-context #mobile-context-nav {
                    gap: 12px;
                    padding: 8px 10px;
                }
                #mobile-context-nav .context-current {
                    flex: 0 0 auto;
                    color: #111827;
                    font-size: 14px;
                    font-weight: 700;
                    white-space: nowrap;
                }
                #mobile-context-nav .context-pipe {
                    flex: 0 0 auto;
                    color: #9ca3af;
                    font-size: 14px;
                    font-weight: 400;
                }
                #mobile-context-nav .context-child {
                    flex: 0 0 auto;
                    color: #374151;
                    font-size: 14px;
                    font-weight: 400;
                    text-decoration: none;
                    white-space: nowrap;
                }
                #mobile-context-nav .context-child.current {
                    color: #111827;
                    text-decoration: underline;
                    text-underline-offset: 3px;
                }
                #mobile-context-nav .context-more {
                    display: inline-flex;
                    align-items: center;
                    gap: 4px;
                    flex: 0 0 auto;
                    color: #111827;
                    font-size: 14px;
                    font-weight: 700;
                    text-decoration: none;
                    white-space: nowrap;
                }
                #mobile-context-nav .context-more svg {
                    width: 16px;
                    height: 16px;
                    flex: 0 0 auto;
                }
                #mobile-nav-swap {
                    position: relative;
                    width: 100%;
                    overflow: hidden;
                    transition: height 0.32s ease;
                }
                #village-nav-container.mobile-context-active #mobile-context-nav {
                    transition: opacity 0.32s ease;
                }
                #mobile-next-read-slot {
                    display: block;
                    position: absolute;
                    left: 0;
                    right: 0;
                    top: 0;
                    width: 100%;
                    box-sizing: border-box;
                    padding: 6px 10px 8px;
                    opacity: 0;
                    pointer-events: none;
                    transition: opacity 0.32s ease;
                }
                #mobile-next-read-slot .label {
                    display: block;
                    margin-bottom: 4px;
                    font-size: 10px;
                    font-weight: 700;
                    letter-spacing: 0.08em;
                    text-transform: uppercase;
                    color: #830d16;
                }
                #mobile-next-read-slot .next-read-list {
                    max-height: 46px;
                    overflow: hidden;
                    -webkit-mask-image: linear-gradient(#000 58%, transparent);
                    mask-image: linear-gradient(#000 58%, transparent);
                }
                #mobile-next-read-slot.expanded .next-read-list {
                    max-height: 132px;
                    -webkit-mask-image: none;
                    mask-image: none;
                }
                #mobile-next-read-slot .story-link {
                    display: block;
                    color: #111827;
                    font-size: 13px;
                    font-weight: 700;
                    line-height: 1.35;
                    text-decoration: none;
                    white-space: nowrap;
                    overflow: hidden;
                    text-overflow: ellipsis;
                    padding: 3px 0;
                }
                #mobile-next-read-slot .next-read-toggle {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    width: 100%;
                    margin-top: 2px;
                    border: 0;
                    background: transparent;
                    color: #6b7280;
                    padding: 2px 0 0;
                    cursor: pointer;
                }
                #mobile-next-read-slot .next-read-toggle svg {
                    width: 18px;
                    height: 18px;
                    transition: transform 0.32s ease;
                }
                #mobile-next-read-slot.expanded .next-read-toggle svg { transform: rotate(180deg); }
                #village-nav-container.mobile-next-read-active #mobile-context-nav {
                    opacity: 0;
                    pointer-events: none;
                }
                #village-nav-container.mobile-next-read-active #mobile-next-read-slot {
                    opacity: 1;
                    pointer-events: auto;
                }
                @media (prefers-reduced-motion: reduce) {
                    #mobile-nav-swap,
                    #mobile-context-nav,
                    #mobile-next-read-slot,
                    #mobile-next-read-slot .next-read-toggle svg { transition: none; }
                }
                .desktop-down-arrow { display: none !important; }
                .bottom-row { height: auto !important; }
                .bottom-row { margin-top: 0 !important; }
                
                /* Fade effects for scrollable containers - using overlay divs (mobile and tablet) */
                .scroll-fade-overlay {
                    position: absolute;
                    width: 40px;
                    pointer-events: none;
                    z-index: 12;
                    opacity: 0;
                    transition: opacity 0.3s ease;
                    border: none;
                    outline: none;
                    margin: 0;
                    padding: 0;
                    height: 0;
                }
                .scroll-fade-overlay.fade-left {
                    background: linear-gradient(to right, rgba(255,255,255,1) 0%, rgba(255,255,255,0.9) 20%, rgba(255,255,255,0.7) 40%, rgba(255,255,255,0.4) 60%, rgba(255,255,255,0.15) 80%, transparent 100%);
                    box-shadow: none;
                }
                .scroll-fade-overlay.fade-right {
                    background: linear-gradient(to left, rgba(255,255,255,1) 0%, rgba(255,255,255,0.9) 20%, rgba(255,255,255,0.7) 40%, rgba(255,255,255,0.4) 60%, rgba(255,255,255,0.15) 80%, transparent 100%);
                    box-shadow: none;
                }
                .scroll-fade-overlay.visible { opacity: 1; }
            }
            .community-tip-overlay {
                position: fixed;
                z-index: 17;
                display: flex;
                align-items: center;
                gap: 14px;
                padding: 8px 10px;
                border-radius: 8px;
                background: rgba(30, 58, 138, 0.9);
                backdrop-filter: blur(4px);
                -webkit-backdrop-filter: blur(4px);
                color: #fff;
                box-shadow: 0 8px 20px rgba(0, 0, 0, 0.2);
                font-size: 11px;
                font-weight: 600;
                opacity: 0;
                transform: translateY(-4px);
                pointer-events: auto;
                transition: opacity 0.18s ease, transform 0.18s ease;
                overflow: visible;
            }
            .community-tip-overlay.visible { opacity: 1; transform: translateY(0); }
            .community-tip-overlay::before {
                content: "";
                position: absolute;
                top: -8px;
                left: 16px;
                width: 0;
                height: 0;
                border-left: 6px solid transparent;
                border-right: 6px solid transparent;
                border-bottom: 8px solid rgba(30, 58, 138, 0.9);
            }
            .community-tip-overlay-close {
                border: 0;
                background: transparent;
                color: #fff;
                font-size: 14px;
                line-height: 1;
                padding: 0;
                margin-left: 6px;
                cursor: pointer;
            }

            .desktop-mega-menu { position: relative; left: 0; right: 0; width: 100%; background: var(--nav-bg); max-height: 0; overflow: hidden; z-index: 8; box-shadow: 0 4px 6px rgba(0,0,0,0.1); margin-top: 3px; }
            .desktop-mega-menu.visible { max-height: 400px; }
            .desktop-mega-menu.search-menu { z-index: 8; }
            #village-nav-container:has(.desktop-mega-menu.search-menu.visible) .bottom-row.active { display: none !important; }
            .desktop-mega-menu-inner { display: flex; box-sizing: border-box; width: 100%; max-width: 990px; margin: 0 auto; padding: 30px 10px; gap: 60px; }
            @media (min-width: 768px) and (max-width: 991px) { .desktop-mega-menu-inner { width: 750px; } }
            .desktop-mega-menu-inner.communities-menu { gap: 60px; }
            .desktop-mega-menu-links { flex: 0 0 auto; display: flex; flex-direction: column; gap: 12px; align-items: flex-start; }
            .desktop-mega-menu-links h3 { font-size: 11px; font-weight: 500; margin: 0 0 12px 0; color: #999; width: 100%; text-transform: uppercase; }
            .desktop-mega-menu-links-items { display: flex; flex-direction: column; gap: 12px; width: 100%; }
            .desktop-mega-menu-links-items.multi-column { display: grid; grid-template-columns: repeat(2, 1fr); grid-template-rows: repeat(4, auto); grid-auto-flow: column; column-gap: 60px; }
            .desktop-mega-menu-links-items.multi-column.communities-columns { column-gap: 40px; grid-template-rows: repeat(5, auto); }
            .desktop-mega-menu-links a { color: var(--text-inactive); text-decoration: none; font-size: 12px; font-weight: 500; padding: 4px 0; transition: color 0.2s; text-align: left; position: relative; display: inline-block; white-space: nowrap; }
            .desktop-mega-menu-links a:hover { color: #016a1a; }
            .desktop-mega-menu-newsletters { flex: 0 0 auto; display: flex; flex-direction: column; gap: 12px; align-items: flex-start; }
            .desktop-mega-menu-newsletters.communities-split { flex: 0 0 auto; }
            .desktop-mega-menu-newsletters h3 { font-size: 11px; font-weight: 500; margin: 0 0 12px 0; color: #999; width: 100%; text-transform: uppercase; }
            .desktop-mega-menu-newsletters-items { display: flex; flex-direction: column; gap: 12px; width: 100%; }
            .desktop-mega-menu-newsletters-items.multi-column { display: grid; grid-template-columns: repeat(2, 1fr); grid-template-rows: repeat(4, auto); grid-auto-flow: column; column-gap: 60px; }
            .desktop-mega-menu-newsletters-items.multi-column.communities-columns { column-gap: 60px; }
            .desktop-mega-menu-newsletters a { color: var(--text-inactive); text-decoration: none; font-size: 12px; font-weight: 500; padding: 4px 0; transition: color 0.2s; text-align: left; position: relative; display: inline-block; white-space: nowrap; }
            .desktop-mega-menu-newsletters a:hover { color: #016a1a; }
            .desktop-mega-menu-newsletters p { font-size: 13px; color: #666; margin: 0; }
            .desktop-mega-menu-brand { flex: 0 0 auto; display: flex; flex-direction: column; gap: 12px; align-items: flex-start; max-width: 260px; }
            .desktop-mega-menu-brand h3 { font-size: 11px; font-weight: 500; margin: 0 0 12px 0; color: #999; width: 100%; text-transform: uppercase; }
            .desktop-mega-menu-brand a { text-decoration: none; color: inherit; display: flex; flex-direction: column; gap: 12px; width: 100%; cursor: pointer; transition: opacity 0.2s; }
            .desktop-mega-menu-brand a:hover { opacity: 0.7; }
            .desktop-mega-menu-brand-content { display: flex; flex-direction: column; gap: 12px; width: 100%; }
            .desktop-mega-menu-brand-content .brand-logo { width: 150px; height: auto; margin-bottom: 8px; opacity: 0; transition: opacity 0.3s ease-in-out; }
            .desktop-mega-menu-brand-content .brand-logo.communities-promo-logo { align-self: flex-start; }
            .desktop-mega-menu-brand-content .brand-logo.loaded { opacity: 1; }
            .desktop-mega-menu-brand-content p { font-size: 12px; color: var(--text-inactive); margin: 0; line-height: 1.5; }
            .desktop-mega-menu-brand-promo-text { font-size: 12px; color: var(--text-inactive); margin: 0; line-height: 1.5; }
            .desktop-mega-menu-brand-promo-line1 { font-weight: 500; }
            .desktop-mega-menu-brand-promo-line2 { font-weight: 400; }
            @media (max-width: 990px) { .desktop-mega-menu { display: none !important; } }
            
            .bottom-row { display: none; height: 44px; width: 100%; opacity: 0; position: relative; margin-top: 10px; }
            .bottom-row.active { display: flex; opacity: 1; }
            .bottom-row-inner { display: flex; align-items: center; padding: 10px 0; padding-left: 10px; width: 100%; }
            .bottom-row-inner > * + * { margin-left: 20px; }
            .text-link { color: var(--text-inactive); text-decoration: none; font-size: 12px; font-weight: 400; border-bottom: 2px solid transparent; padding-bottom: 2px; }
            .text-link.active { color: var(--primary); font-weight: 700; border-bottom: none; }
            
            .external-icon { width: 10px !important; height: 10px !important; margin-left: 6px; flex-shrink: 0; display: inline-block; vertical-align: middle; }
            .dropdown-arrow-icon { width: 15px; height: 15px; fill: currentColor; display: none; }
            @media (max-width: 990px) { .dropdown-arrow-icon { display: block; } }
            #village-nav-dropdown-mobile { position: absolute; background: white; border: 1px solid #ddd; border-radius: 8px; z-index: 8; box-shadow: 0 4px 12px rgba(0,0,0,0.1); width: 280px; max-height: 75vh; overflow: hidden; display: flex; }
            #village-nav-dropdown-mobile .dropdown-inner { display: flex; flex: 1; min-width: 0; }
            #village-nav-dropdown-mobile .dropdown-left { position: relative; flex: 1; min-width: 0; }
            #village-nav-dropdown-mobile .dropdown-content { max-height: 75vh; overflow-y: scroll; overflow-x: hidden; scrollbar-gutter: stable; scrollbar-width: thin; scrollbar-color: #888 #f1f1f1; -webkit-overflow-scrolling: touch; }
            #village-nav-dropdown-mobile .dropdown-content::-webkit-scrollbar { width: 8px; }
            #village-nav-dropdown-mobile .dropdown-content::-webkit-scrollbar-track { background: #f1f1f1; border-radius: 0 8px 8px 0; }
            #village-nav-dropdown-mobile .dropdown-content::-webkit-scrollbar-thumb { background: #888; border-radius: 4px; }
            #village-nav-dropdown-mobile .dropdown-content::-webkit-scrollbar-thumb:hover { background: #555; }
            #village-nav-dropdown-mobile .dropdown-promo { flex-shrink: 0; width: 100px; padding: 12px 12px; border-left: 1px solid #e5e7eb; background: #fafafa; display: flex; align-items: flex-start; justify-content: center; }
            #village-nav-dropdown-mobile .dropdown-promo-link { display: flex; flex-direction: column; align-items: center; gap: 8px; text-decoration: none; color: #1f1f1f; font-size: 10px; text-align: center; min-width: 0; }
            #village-nav-dropdown-mobile .dropdown-promo-link:hover { color: #000; }
            #village-nav-dropdown-mobile .dropdown-promo img { width: 75%; max-width: 75%; height: auto; display: block; border-radius: 4px; margin: 0 auto; }
            #village-nav-dropdown-mobile .dropdown-promo-line1 { font-weight: 500; }
            #village-nav-dropdown-mobile .dropdown-promo-line2 { font-weight: 400; }
            #village-nav-dropdown-mobile .dropdown-promo .external-icon { width: 8px !important; height: 8px !important; vertical-align: middle; margin-left: 2px; }
            #village-nav-dropdown-mobile .dropdown-scroll-fade-bottom { position: absolute; bottom: 0; left: 0; right: 0; height: 70px; background: linear-gradient(to bottom, rgba(255,255,255,0) 0%, rgba(255,255,255,0.6) 25%, rgba(255,255,255,0.8) 50%, rgba(255,255,255,0.95) 75%, rgba(255,255,255,1) 100%); pointer-events: none; border-radius: 0 0 8px 8px; opacity: 0; transition: opacity 0.2s ease; z-index: 2; }
            #village-nav-dropdown-mobile .dropdown-scroll-fade-bottom.visible { opacity: 1; }
            #bottom-trending-story-bar { position: fixed; left: 10px; right: 10px; transform: translateZ(0); width: auto; bottom: 50px; z-index: 1000; background: var(--pill-bg); border: 1px solid #94a3b8; border-radius: 8px; box-shadow: 0 4px 14px rgba(0,0,0,0.14); padding: 12px 14px; min-height: 48px; display: flex; align-items: center; will-change: opacity; backface-visibility: hidden; -webkit-backface-visibility: hidden; contain: layout style paint; }
            #bottom-trending-story-bar > * + * { margin-left: 10px; }
            #bottom-trending-story-bar { opacity: 0; pointer-events: none; transition: opacity 0.25s ease; }
            #bottom-trending-story-bar.visible { opacity: 1; pointer-events: auto; }
            #bottom-trending-story-bar .label { font-size: 10px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #830d16; flex-shrink: 0; }
            #bottom-trending-story-bar .story-link { flex: 1; min-width: 0; font-size: 13px; font-weight: 700; color: #111827; text-decoration: none; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
            #bottom-trending-story-bar .story-link:hover { color: #000; text-decoration: underline; }
            #bottom-trending-story-bar .close-btn { margin-left: auto; border: 0; background: transparent; color: #6b7280; cursor: pointer; font-size: 16px; line-height: 1; padding: 2px 4px; }
            #bottom-trending-story-bar .close-btn:hover { color: #111827; }
            #bottom-trending-story-bar.next-read-experiment { display: block; padding: 12px 14px; border-color: #cbd5e1; background: rgba(255,255,255,0.98); }
            #bottom-trending-story-bar.next-read-experiment .label { display: block; margin-bottom: 6px; }
            #bottom-trending-story-bar.next-read-experiment .headline { display: block; font-size: 15px; font-weight: 700; line-height: 1.35; color: #111827; margin: 0 0 10px 0; }
            #bottom-trending-story-bar.next-read-experiment .meta-row { display: flex; align-items: center; gap: 10px; }
            #bottom-trending-story-bar.next-read-experiment .hint { font-size: 11px; font-weight: 600; color: #475569; white-space: nowrap; }
            #bottom-trending-story-bar.next-read-experiment .progress-track { flex: 1; height: 4px; border-radius: 999px; background: #e2e8f0; overflow: hidden; }
            #bottom-trending-story-bar.next-read-experiment .progress-fill { width: 100%; height: 100%; background: linear-gradient(to right, #94a3b8 0%, #2563eb 100%); transform-origin: left center; transform: scaleX(0); transition: transform 0.12s linear; }
            #bottom-trending-story-bar.next-read-experiment .skip-link { margin-left: auto; color: #1d4ed8; font-size: 11px; font-weight: 700; text-decoration: none; white-space: nowrap; }
            #bottom-trending-story-bar.next-read-experiment .skip-link:hover { text-decoration: underline; }
            #bottom-trending-story-bar.next-read-experiment.is-bottom-ready .hint { color: #1d4ed8; }
            #bottom-trending-story-bar.next-read-experiment .close-btn { position: absolute; top: 8px; right: 8px; margin-left: 0; }
            #bottom-trending-story-bar.next-read-stack-experiment { display: block; left: 0; right: 0; width: 100%; padding: 10px 12px 0 12px; bottom: 0; border: 1px solid rgba(0,0,0,0.08); border-radius: 28px 28px 0 0; background: #fff; box-shadow: 0 10px 28px rgba(15,23,42,0.16); overflow: hidden; opacity: 1; transform: translateY(calc(100% + 24px)); transition: transform 0.28s cubic-bezier(0.25, 1, 0.5, 1); pointer-events: none; touch-action: none; box-sizing: border-box; will-change: transform; }
            #bottom-trending-story-bar.next-read-stack-experiment.visible { transform: translateY(var(--stack-translate-y)); pointer-events: auto; }
            #bottom-trending-story-bar.next-read-stack-experiment.is-dragging { transition: none !important; }
            #bottom-trending-story-bar.next-read-stack-experiment > * + * { margin-left: 0; }
            #bottom-trending-story-bar.next-read-stack-experiment .pull-handle { position: relative; width: 40px; height: 3px; border-radius: 999px; background: #cbd5e1; margin: 0 auto 16px auto; cursor: pointer; }
            #bottom-trending-story-bar.next-read-stack-experiment .pull-handle::before { content: ""; position: absolute; top: -24px; bottom: -24px; left: 50%; width: 100vw; margin-left: -50vw; }
            #bottom-trending-story-bar.next-read-stack-experiment .stack-header { position: relative; display: block; cursor: pointer; }
            #bottom-trending-story-bar.next-read-stack-experiment .stack-header::before { content: ""; position: absolute; top: -20px; bottom: -20px; left: 0; right: 0; }
            #bottom-trending-story-bar.next-read-stack-experiment .stack-title { display: block; font-size: 13px; font-weight: 700; line-height: 1.35; color: #830d16; margin: 0 0 10px 0; }
            #bottom-trending-story-bar.next-read-stack-experiment .stack-preview-shell { position: relative; overflow: hidden; }

            #bottom-trending-story-bar.next-read-stack-experiment .stack-links { display: flex; flex-direction: column; gap: 8px; }
            #bottom-trending-story-bar.next-read-stack-experiment .stack-link { display: flex; align-items: flex-start; color: #111827; text-decoration: none; font-size: 15px; font-weight: 700; line-height: 1.35; padding: 2px 0; }
            #bottom-trending-story-bar.next-read-stack-experiment .stack-link:hover { color: #016a1a; }
            #bottom-trending-story-bar.next-read-stack-experiment .stack-link.secondary { opacity: 0.84; }
            #bottom-trending-story-bar.next-read-stack-experiment .stack-link-index { flex-shrink: 0; color: #830d16; font-size: 15px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; margin-right: 6px; }
            #bottom-trending-story-bar.next-read-stack-experiment.expanded .stack-preview-shell { padding-bottom: env(safe-area-inset-bottom, 0); }
            #bottom-trending-story-bar.next-read-stack-experiment .stack-editor-msg { margin-bottom: 12px; padding-bottom: 12px; border-bottom: 1px solid #e2e8f0; }
            #bottom-trending-story-bar.next-read-stack-experiment .stack-editor-byline { display: flex; align-items: center; gap: 10px; margin-bottom: 8px; }
            #bottom-trending-story-bar.next-read-stack-experiment .stack-editor-avatar-wrap { position: relative; flex-shrink: 0; width: 44px; height: 44px; }
            #bottom-trending-story-bar.next-read-stack-experiment .stack-editor-avatar { width: 44px; height: 44px; border-radius: 50%; object-fit: cover; display: block; }
            #bottom-trending-story-bar.next-read-stack-experiment .stack-editor-dot { position: absolute; top: 0; right: 0; width: 10px; height: 10px; border-radius: 50%; background: #dc2626; border: 2px solid #fff; box-sizing: content-box; }
            #bottom-trending-story-bar.next-read-stack-experiment .stack-editor-name { font-size: 13px; font-weight: 700; color: #111827; line-height: 1.2; }
            #bottom-trending-story-bar.next-read-stack-experiment .stack-editor-title { font-size: 11px; font-weight: 400; color: #64748b; line-height: 1.2; }
            #bottom-trending-story-bar.next-read-stack-experiment .stack-editor-body { font-size: 13px; line-height: 1.45; color: #334155; }
            #bottom-trending-story-bar.next-read-stack-experiment .stack-editor-body a { color: #830d16; font-weight: 600; text-decoration: underline; }
            #bottom-trending-story-bar.next-read-stack-experiment .stack-newsletter { margin-top: 14px; padding-top: 12px; border-top: 1px solid #e2e8f0; }
            #bottom-trending-story-bar.next-read-stack-experiment .stack-newsletter-text { font-size: 13px; color: #475569; margin: 0 0 8px 0; }
            #bottom-trending-story-bar.next-read-stack-experiment .stack-newsletter-row { display: flex; flex-wrap: nowrap; align-items: center; gap: 10px; }
            #bottom-trending-story-bar.next-read-stack-experiment .stack-newsletter-input { flex: 1; min-width: 0; box-sizing: border-box; padding: 10px 12px; font-size: 14px; border: 1px solid #cbd5e1; border-radius: 8px; }
            #bottom-trending-story-bar.next-read-stack-experiment .stack-newsletter-btn { flex-shrink: 0; padding: 10px 20px; font-size: 14px; font-weight: 700; color: #fff; background: #830d16; border: 0; border-radius: 8px; cursor: pointer; }
            #bottom-trending-story-bar.next-read-stack-experiment.stack-dark { background: #111111; border-color: rgba(255,255,255,0.1); box-shadow: 0 10px 28px rgba(0,0,0,0.5); }
            #bottom-trending-story-bar.next-read-stack-experiment.stack-dark .pull-handle { background: #555; }
            #bottom-trending-story-bar.next-read-stack-experiment.stack-dark .stack-title { color: #ef4444; }
            #bottom-trending-story-bar.next-read-stack-experiment.stack-dark .stack-link { color: #e5e7eb; }
            #bottom-trending-story-bar.next-read-stack-experiment.stack-dark .stack-link:hover { color: #6ee7b7; }
            #bottom-trending-story-bar.next-read-stack-experiment.stack-dark .stack-link.secondary { opacity: 0.7; }
            #bottom-trending-story-bar.next-read-stack-experiment.stack-dark .stack-link-index { color: #ef4444; }
            #bottom-trending-story-bar.next-read-stack-experiment.stack-dark .stack-editor-msg { border-bottom-color: #2a2a2a; }
            #bottom-trending-story-bar.next-read-stack-experiment.stack-dark .stack-editor-dot { border-color: #111111; }
            #bottom-trending-story-bar.next-read-stack-experiment.stack-dark .stack-editor-name { color: #f3f4f6; }
            #bottom-trending-story-bar.next-read-stack-experiment.stack-dark .stack-editor-title { color: #9ca3af; }
            #bottom-trending-story-bar.next-read-stack-experiment.stack-dark .stack-editor-body { color: #d1d5db; }
            #bottom-trending-story-bar.next-read-stack-experiment.stack-dark .stack-editor-body a { color: #ef4444; }
            #bottom-trending-story-bar.next-read-stack-experiment.stack-dark .stack-newsletter { border-top-color: #2a2a2a; }
            #bottom-trending-story-bar.next-read-stack-experiment.stack-dark .stack-newsletter-text { color: #9ca3af; }
            #bottom-trending-story-bar.next-read-stack-experiment.stack-dark .stack-newsletter-input { background: #1a1a1a; border-color: #333; color: #e5e7eb; }
            #bottom-trending-story-bar.next-read-stack-experiment.stack-dark .stack-newsletter-input::placeholder { color: #6b7280; }
            #bottom-trending-story-bar.next-read-stack-experiment.stack-dark .stack-newsletter-btn { background: #ef4444; }
            #bottom-trending-story-bar.next-read-stack-experiment.stack-frosted { background: hsl(0deg 0% 100% / 0.75); }
            #bottom-trending-story-bar.next-read-stack-experiment.stack-dark.stack-frosted { background: hsl(0deg 0% 7% / 0.75); }
            #bottom-trending-story-bar.next-read-stack-experiment.stack-yellow.stack-frosted { background: hsl(45deg 96% 56% / 0.75); }
            #bottom-trending-story-bar.next-read-stack-experiment.stack-frosted .stack-backdrop { position: absolute; inset: 0; -webkit-backdrop-filter: blur(20px) saturate(1.4); backdrop-filter: blur(20px) saturate(1.4); pointer-events: none; z-index: 0; border-radius: inherit; }
            #bottom-trending-story-bar.next-read-stack-experiment.stack-frosted > *:not(.stack-backdrop) { position: relative; z-index: 1; }
            #bottom-trending-story-bar.next-read-stack-experiment.stack-yellow { background: #fbbf24; border-color: rgba(0,0,0,0.1); box-shadow: 0 10px 28px rgba(120,80,0,0.2); }
            #bottom-trending-story-bar.next-read-stack-experiment.stack-yellow .pull-handle { background: rgba(0,0,0,0.25); }
            #bottom-trending-story-bar.next-read-stack-experiment.stack-yellow .stack-title { color: #111827; }
            #bottom-trending-story-bar.next-read-stack-experiment.stack-yellow .stack-link { color: #111827; }
            #bottom-trending-story-bar.next-read-stack-experiment.stack-yellow .stack-link:hover { color: #4a2000; }
            #bottom-trending-story-bar.next-read-stack-experiment.stack-yellow .stack-link-index { color: #92400e; }
            #bottom-trending-story-bar.next-read-stack-experiment.stack-yellow .stack-editor-msg { border-bottom-color: rgba(0,0,0,0.12); }
            #bottom-trending-story-bar.next-read-stack-experiment.stack-yellow .stack-editor-dot { border-color: #fbbf24; }
            #bottom-trending-story-bar.next-read-stack-experiment.stack-yellow .stack-editor-name { color: #111827; }
            #bottom-trending-story-bar.next-read-stack-experiment.stack-yellow .stack-editor-title { color: #78350f; }
            #bottom-trending-story-bar.next-read-stack-experiment.stack-yellow .stack-editor-body { color: #1c1917; }
            #bottom-trending-story-bar.next-read-stack-experiment.stack-yellow .stack-editor-body a { color: #92400e; font-weight: 700; }
            #bottom-trending-story-bar.next-read-stack-experiment.stack-yellow .stack-newsletter { border-top-color: rgba(0,0,0,0.12); }
            #bottom-trending-story-bar.next-read-stack-experiment.stack-yellow .stack-newsletter-text { color: #78350f; }
            #bottom-trending-story-bar.next-read-stack-experiment.stack-yellow .stack-newsletter-input { background: rgba(255,255,255,0.6); border-color: rgba(0,0,0,0.15); color: #111827; }
            #bottom-trending-story-bar.next-read-stack-experiment.stack-yellow .stack-newsletter-btn { background: #111827; color: #fbbf24; }
            #next-read-stack-ad-slot { position: fixed; bottom: 0; left: 0; right: 0; width: 100%; height: 50px; z-index: 1001; background: linear-gradient(135deg, #f1f5f9 0%, #e2e8f0 100%); border-top: 1px solid #cbd5e1; box-sizing: border-box; display: flex; align-items: center; justify-content: center; }
            #next-read-stack-ad-slot::before { content: ""; position: absolute; inset: 0; background: repeating-linear-gradient(-45deg, transparent, transparent 6px, rgba(255,255,255,0.4) 6px, rgba(255,255,255,0.4) 12px); pointer-events: none; }
            #next-read-stack-ad-slot .stack-ad-placeholder { font-size: 11px; font-weight: 600; letter-spacing: 0.08em; color: #94a3b8; text-transform: uppercase; position: relative; z-index: 1; }
            #next-read-swipe-preview { position: fixed; left: 8px; right: 8px; bottom: 156px; z-index: 999; background: rgba(255,255,255,0.98); border: 1px solid #cbd5e1; border-radius: 12px; box-shadow: 0 8px 24px rgba(15,23,42,0.16); padding: 12px 14px; opacity: 0; pointer-events: none; transform: translateY(26px) scale(0.985); transition: opacity 0.18s ease, transform 0.18s ease; }
            #next-read-swipe-preview.visible { opacity: 1; pointer-events: auto; }
            #next-read-swipe-preview .eyebrow { font-size: 10px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #830d16; margin-bottom: 6px; }
            #next-read-swipe-preview .headline { font-size: 15px; font-weight: 700; line-height: 1.35; color: #111827; margin: 0 0 10px 0; }
            #next-read-swipe-preview .hint-row { display: flex; align-items: center; gap: 10px; }
            #next-read-swipe-preview .hint { font-size: 11px; font-weight: 600; color: #475569; white-space: nowrap; }
            #next-read-swipe-preview .progress-track { flex: 1; height: 4px; border-radius: 999px; background: #e2e8f0; overflow: hidden; }
            #next-read-swipe-preview .progress-fill { width: 100%; height: 100%; background: linear-gradient(to right, #94a3b8 0%, #2563eb 100%); transform-origin: left center; transform: scaleX(0); transition: transform 0.12s linear; }
            #next-read-swipe-preview.is-armed .hint { color: #1d4ed8; }
            @media (max-width: 767px) {
                #bottom-trending-story-bar { left: 8px; right: 8px; width: auto; bottom: 100px; padding: 9px 10px; contain: layout style paint; }
                #bottom-trending-story-bar .story-link { font-size: 12px; }
                #bottom-trending-story-bar.next-read-experiment { padding: 11px 12px 12px 12px; }
                #bottom-trending-story-bar.next-read-experiment .headline { font-size: 14px; padding-right: 24px; }
                #bottom-trending-story-bar.next-read-stack-experiment { bottom: 50px; left: 0; right: 0; width: 100%; padding: 10px 12px 0 12px; }
                #bottom-trending-story-bar.next-read-stack-experiment .stack-title { font-size: 12px; }
            }
            @media (min-width: 768px) {
                #next-read-swipe-preview { display: none !important; }
            }
        </style>
        <div class="nav-content-wrapper">
            <div id="village-nav-dropdown-mobile" style="display: none;">
                <div class="dropdown-inner">
                    <div class="dropdown-left">
                        <div class="dropdown-content">
                            ${routes.communityLinks.communities.map((link, i) => {
                                const isLast = i === routes.communityLinks.communities.length - 1;
                                const style = 'padding: 12px 16px; cursor: pointer; font-size: 13px; font-weight: 600;' + (isLast ? '' : ' border-bottom: 1px solid #eee;');
                                const newPill = link.isNew ? ' <span class="nav-new-pill">new</span>' : '';
                                const externalAttrs = link.external ? ` data-external-url="${link.url}"` : '';
                                const externalSuffix = link.external ? ` ${extIcon}` : '';
                                return `<div class="dropdown-option" style="${style}" data-community="${link.key}"${externalAttrs}>${link.text}${newPill}${externalSuffix}</div>`;
                            }).join('\n                    ')}
                        </div>
                    </div>
                    ${COMMUNITIES_PROMO && COMMUNITIES_PROMO.enabled ? `
                    <div class="dropdown-promo">
                        <a href="${COMMUNITIES_PROMO.url}" class="dropdown-promo-link" target="_blank" rel="noopener" aria-label="${COMMUNITIES_PROMO.ariaLabel}">
                            <img src="${COMMUNITIES_PROMO.imageSrc}" alt="${COMMUNITIES_PROMO.alt}" width="90" height="51">
                            <span><span class="dropdown-promo-line1">${COMMUNITIES_PROMO.line1}</span><br><span class="dropdown-promo-line2">${COMMUNITIES_PROMO.line2} ${extIcon}</span></span>
                        </a>
                    </div>
                    ` : ''}
                </div>
            </div>

            <div class="top-row hide-scrollbar" id="main-top-row">
                <button class="category-pill" id="home-trigger" data-category="home" type="button"><span class="category-icon-wrapper">${iconHome}</span><span>Home</span></button>
                <div id="comm-container" data-category="communities">
                    <span class="category-icon-wrapper">${iconLocation}</span><span id="community-label">Communities</span>
                    <svg class="dropdown-arrow-icon" viewBox="0 0 24 24"><path d="M7 10l5 5 5-5z"/></svg>
                </div>
                <button class="category-pill" data-category="obituaries"><span class="category-icon-wrapper">${iconObituaries}</span><span>Obituaries</span></button>
                <button class="category-pill" data-category="sports"><span class="category-icon-wrapper">${iconSports}</span><span>Sports</span></button>
                <button class="category-pill" data-category="agriculture"><span class="category-icon-wrapper">${iconAgriculture}</span><span>Agriculture</span></button>
                <button class="category-pill" data-category="opinions"><span class="category-icon-wrapper">${iconOpinions}</span><span>Opinion</span></button>
                <button class="category-pill" data-category="crime"><span class="category-icon-wrapper">${iconCrime}</span><span>Crime</span></button>
                <button class="category-pill" id="mega-menu-trigger" data-category="more"><span class="category-icon-wrapper more-icon">${iconMore}</span><span>More</span></button>
                <button class="category-pill search-trigger" id="search-trigger" type="button" style="display: none;"><span class="search-icon"><svg xmlns="http://www.w3.org/2000/svg" height="24px" viewBox="0 -960 960 960" width="24px" fill="currentColor"><path d="M784-120 532-372q-30 24-69 38t-83 14q-109 0-184.5-75.5T120-580q0-109 75.5-184.5T380-840q109 0 184.5 75.5T640-580q0 44-14 83t-38 69l252 252-56 56ZM380-400q75 0 127.5-52.5T560-580q0-75-52.5-127.5T380-760q-75 0-127.5 52.5T200-580q0 75 52.5 127.5T380-400Z"/></svg></span></button>
            </div>
            
            <div class="bottom-row" id="community-regina"><div class="bottom-row-inner hide-scrollbar"><a href="${base}/regina-today" class="text-link">All Regina</a><a href="${base}/regina-today/regina-news" class="text-link">Regina News</a><a href="${base}/obituaries/regina-obituaries" class="text-link">Regina Obituaries</a><a href="${base}/regina-today/regina-newsletters" class="text-link">Regina Newsletters</a><a href="${base}/regina-today/regina-discussion" class="text-link">Regina Discussions</a><a href="${base}/classifieds/regina-classifieds" class="text-link">Regina Classifieds</a></div></div>
            <div class="bottom-row" id="community-saskatoon"><div class="bottom-row-inner hide-scrollbar"><a href="${base}/saskatoon-today" class="text-link">All Saskatoon</a><a href="${base}/saskatoon-today/saskatoon-news" class="text-link">Saskatoon News</a><a href="${base}/obituaries/saskatoon-obituaries" class="text-link">Saskatoon Obituaries</a><a href="${base}/saskatoon-today/saskatoon-newsletters" class="text-link">Saskatoon Newsletters</a><a href="${base}/saskatoon-today/saskatoon-discussion" class="text-link">Saskatoon Discussions</a><a href="${base}/classifieds/saskatoon" class="text-link">Saskatoon Classifieds</a></div></div>
            <div class="bottom-row" id="community-swiftcurrent"><div class="bottom-row-inner hide-scrollbar"><a href="${base}/swift-current-today" class="text-link">All Swift Current</a><a href="${base}/swift-current-today/swift-current-news" class="text-link">Swift Current News</a></div></div>
            <div class="bottom-row" id="community-yorkton"><div class="bottom-row-inner hide-scrollbar"><a href="${base}/yorkton-today" class="text-link">All Yorkton</a><a href="${base}/yorkton-today/yorkton-news" class="text-link">Yorkton News</a><a href="${base}/obituaries/yorkton-obituaries" class="text-link">Yorkton Obituaries</a></div></div>
            <div class="bottom-row" id="community-estevan"><div class="bottom-row-inner hide-scrollbar"><a href="${base}/southeast/estevanmercury" class="text-link">All Estevan</a><a href="${base}/southeast/estevan-mercury" class="text-link">Estevan News</a><a href="${base}/obituaries/estevan-obituaries" class="text-link">Estevan Obituaries</a></div></div>
            <div class="bottom-row" id="community-humboldt"><div class="bottom-row-inner hide-scrollbar"><a href="${base}/north/humboldtjournal" class="text-link">All Humboldt</a><a href="${base}/north/humboldt-journal" class="text-link">Humboldt News</a><a href="${base}/obituaries/humboldt-obituaries" class="text-link">Humboldt Obituaries</a></div></div>
            <div class="bottom-row" id="community-kamsack"><div class="bottom-row-inner hide-scrollbar"><a href="${base}/kamsack-today" class="text-link">All Kamsack</a><a href="${base}/kamsack-today/kamsack-news" class="text-link">Kamsack News</a><a href="${base}/obituaries/kamsack-obituaries" class="text-link">Kamsack Obituaries</a></div></div>
            <div class="bottom-row" id="community-thebattlefords"><div class="bottom-row-inner hide-scrollbar"><a href="${base}/battlefords-today" class="text-link">All The Battlefords</a><a href="${base}/battlefords-today/battlefords-news" class="text-link">Battlefords News</a><a href="${base}/obituaries/battlefords-obituaries" class="text-link">Battlefords Obituaries</a></div></div>
            <div class="bottom-row" id="community-canora"><div class="bottom-row-inner hide-scrollbar"><a href="${base}/central/canoracourier" class="text-link">All Canora</a><a href="${base}/central/canora-courier" class="text-link">Canora News</a><a href="${base}/obituaries/canora-obituaries" class="text-link">Canora Obituaries</a></div></div>
            <div class="bottom-row" id="community-carlyle"><div class="bottom-row-inner hide-scrollbar"><a href="${base}/southeast/carlyleobserver" class="text-link">All Carlyle</a><a href="${base}/southeast/carlyle-observer" class="text-link">Carlyle News</a><a href="${base}/obituaries/carlyle-obituaries" class="text-link">Carlyle Obituaries</a></div></div>
            <div class="bottom-row" id="community-unitywilkie"><div class="bottom-row-inner hide-scrollbar"><a href="${base}/north/unitywilkiepressherald" class="text-link">All Unity-Wilkie</a><a href="${base}/north/unity-wilkie-press-herald" class="text-link">Unity-Wilkie News</a><a href="${base}/obituaries/unity-wilkie-obituaries" class="text-link">Unity-Wilkie Obituaries</a></div></div>
            <div class="bottom-row" id="community-moosejaw"><div class="bottom-row-inner hide-scrollbar"><a href="https://moosejawtoday.com" target="_blank" rel="noopener" class="text-link">Go to Moose Jaw Today ${extIcon}</a><a href="https://moosejawtoday.com/obituaries" target="_blank" rel="noopener" class="text-link">Moose Jaw Obituaries ${extIcon}</a></div></div>
            <div class="bottom-row" id="community-assiniboia"><div class="bottom-row-inner hide-scrollbar"><a href="${base}/assiniboia-today" class="text-link">All Assiniboia</a><a href="${base}/assiniboia-today/assiniboia-news" class="text-link">Assiniboia News</a><a href="${base}/obituaries/assiniboia-obituaries" class="text-link">Assiniboia Obituaries</a></div></div>
            <div class="bottom-row" id="community-outlook"><div class="bottom-row-inner hide-scrollbar"><a href="${base}/north/theoutlook" class="text-link">All Outlook</a><a href="${base}/north/the-outlook" class="text-link">Outlook News</a><a href="${base}/obituaries/outlook-obituaries" class="text-link">Outlook Obituaries</a></div></div>
            <div class="bottom-row" id="community-preeceville"><div class="bottom-row-inner hide-scrollbar"><a href="${base}/central/preecevilleprogress" class="text-link">All Preeceville</a><a href="${base}/central/preeceville-progress" class="text-link">Preeceville News</a><a href="${base}/obituaries/preeceville-obituaries" class="text-link">Preeceville Obituaries</a></div></div>
            <div class="bottom-row" id="community-princealbert"><div class="bottom-row-inner hide-scrollbar"><a href="${base}/north/prince-albert" class="text-link">All Prince Albert</a><a href="${base}/obituaries/prince-albert-obituaries" class="text-link">Prince Albert Obituaries</a></div></div>
            <div class="bottom-row" id="community-weyburn"><div class="bottom-row-inner hide-scrollbar"><a href="${base}/southeast/weyburnreview" class="text-link">All Weyburn</a><a href="${base}/southeast/weyburn-review" class="text-link">Weyburn News</a><a href="${base}/obituaries/weyburn-obituaries" class="text-link">Weyburn Obituaries</a></div></div>
            <div class="bottom-row" id="category-sports"><div class="bottom-row-inner hide-scrollbar"><a href="https://www.sportscage.com" target="_blank" class="text-link">Go to SportsCage ${extIcon}</a><a href="${base}/sports" class="text-link">All Sports</a><a href="${base}/north/local-sports" class="text-link">North Sask Sports</a><a href="${base}/central/local-sports" class="text-link">Central Sask Sports</a><a href="${base}/southwest/local-sports" class="text-link">Southwest Sask Sports</a><a href="${base}/southeast/local-sports" class="text-link">Southeast Sask Sports</a></div></div>
            <div class="bottom-row" id="category-agriculture"><div class="bottom-row-inner hide-scrollbar"><a href="https://www.saskagtoday.com" target="_blank" class="text-link">Go to SaskAgToday ${extIcon}</a><a href="${base}/agriculture" class="text-link">All Agriculture</a><a href="${base}/north/agriculture" class="text-link">North Sask Agriculture</a><a href="${base}/central/agriculture" class="text-link">Central Sask Agriculture</a><a href="${base}/southwest/agriculture-news" class="text-link">Southwest Agriculture</a><a href="${base}/southeast/agriculture-news" class="text-link">Southeast Agriculture</a></div></div>
            <div class="bottom-row" id="category-obituaries"><div class="bottom-row-inner hide-scrollbar"><a href="${base}/obituaries" class="text-link">All Obituaries</a><a href="${base}/obituaries/regina-obituaries" class="text-link">Regina Obituaries</a><a href="${base}/obituaries/saskatoon-obituaries" class="text-link">Saskatoon Obituaries</a><a href="${base}/obituaries/yorkton-obituaries" class="text-link">Yorkton Obituaries</a><a href="${base}/obituaries/assiniboia-obituaries" class="text-link">Assiniboia Obituaries</a><a href="${base}/obituaries/estevan-obituaries" class="text-link">Estevan Obituaries</a><a href="${base}/obituaries/humboldt-obituaries" class="text-link">Humboldt Obituaries</a><a href="${base}/obituaries/canora-obituaries" class="text-link">Canora Obituaries</a><a href="${base}/obituaries/unity-wilkie-obituaries" class="text-link">Unity-Wilkie Obituaries</a><a href="https://moosejawtoday.com/obituaries" target="_blank" rel="noopener" class="text-link">Moose Jaw Obituaries ${extIcon}</a><a href="${base}/obituaries/outlook-obituaries" class="text-link">Outlook Obituaries</a><a href="${base}/obituaries/preeceville-obituaries" class="text-link">Preeceville Obituaries</a><a href="${base}/obituaries/prince-albert-obituaries" class="text-link">Prince Albert Obituaries</a><a href="${base}/obituaries/battlefords-obituaries" class="text-link">Battlefords Obituaries</a><a href="${base}/obituaries/carlyle-obituaries" class="text-link">Carlyle Obituaries</a><a href="${base}/obituaries/kamsack-obituaries" class="text-link">Kamsack Obituaries</a><a href="${base}/obituaries/weyburn-obituaries" class="text-link">Weyburn Obituaries</a><a href="${base}/obituaries/in-memoriam" class="text-link">In Memoriam</a><a href="${base}/obituaries/pet-obituaries" class="text-link">Pet Obituaries</a></div></div>
            <div class="bottom-row" id="category-opinions"><div class="bottom-row-inner hide-scrollbar"><a href="${base}/opinion" class="text-link">All Opinion</a></div></div>
            <div class="bottom-row" id="category-crime"><div class="bottom-row-inner hide-scrollbar"><a href="${base}/crime-cops-court" class="text-link">All Crime</a><a href="${base}/crime-cops-court/missing-persons" class="text-link">Missing Persons</a></div></div>
            <div class="bottom-row" id="category-default"><div class="bottom-row-inner hide-scrollbar">${routes.communityLinks.communities.filter(link => link.text !== 'All Communities').map(link => { const newPill = link.isNew ? ' <span class="nav-new-pill">new</span>' : ''; return link.external ? `<a href="${link.url}" target="_blank" rel="noopener" class="text-link">${link.text}${newPill} ${extIcon}</a>` : `<a href="${link.url}" class="text-link">${link.text}${newPill}</a>`; }).join('')}</div></div>
        </div>
    </div>`;

    console.log('[NAV DEBUG] Starting nav insertion process');
    
    // Check if nav already exists (prevent duplicates on page navigation)
    const existingNav = document.querySelector('#village-nav-container');
    if (existingNav) {
        console.log('[NAV DEBUG] Nav already exists, skipping insertion. Existing nav:', existingNav);
        if (document.body) document.body.classList.add('village-nav-loaded');
        return; // Nav already exists, don't re-insert
    }
    
    console.log('[NAV DEBUG] No existing nav found, proceeding with insertion');
    
    // Find header element
    let targetHeader = document.querySelector('header');
    console.log('[NAV DEBUG] Header element found:', !!targetHeader);
    
    if (targetHeader) {
        console.log('[NAV DEBUG] Header details:', {
            tagName: targetHeader.tagName,
            id: targetHeader.id,
            className: targetHeader.className,
            parentElement: targetHeader.parentElement != null ? targetHeader.parentElement.tagName : undefined
        });
    }
    
    // If header doesn't exist, wait a bit and try again (for dynamically loaded headers)
    if (!targetHeader) {
        console.warn('[NAV DEBUG] Header not found immediately, waiting 100ms...');
        setTimeout(function() {
            console.log('[NAV DEBUG] Retry: Checking for header again');
            targetHeader = document.querySelector('header');
            if (targetHeader) {
                console.log('[NAV DEBUG] Header found after delay, inserting nav');
                insertNav();
            } else {
                console.error('[NAV DEBUG] Header element not found after delay. Nav will not be displayed.');
                console.error('[NAV DEBUG] Available elements:', {
                    body: !!document.body,
                    head: !!document.head,
                    html: !!document.documentElement
                });
                // Fallback: Try to insert into body if header doesn't exist
                const body = document.body;
                if (body) {
                    console.warn('[NAV DEBUG] Inserting into body as fallback (header not found)');
                    body.insertAdjacentHTML('afterbegin', navHTML);
                    initializeNav();
                } else {
                    console.error('[NAV DEBUG] Body also not found! Cannot insert nav.');
                    window.navScriptLoaded = false; // Allow retry
                }
            }
        }, 100);
    } else {
        console.log('[NAV DEBUG] Header found immediately; nav insertion waits until setup finishes');
    }
    
    function insertNav() {
        console.log('[NAV DEBUG] insertNav() called');
        if (!targetHeader) {
            targetHeader = document.querySelector('header');
            console.log('[NAV DEBUG] Re-checked for header:', !!targetHeader);
        }
        if (targetHeader) {
            console.log('[NAV DEBUG] Inserting nav HTML into header');
            targetHeader.insertAdjacentHTML('beforeend', navHTML);
            console.log('[NAV DEBUG] Nav HTML inserted, calling initializeNav()');
            initializeNav();
        } else {
            console.error('[NAV DEBUG] insertNav() called but no header found!');
            window.navScriptLoaded = false; // Allow retry (e.g. from loader after fallback)
        }
    }
    
    function initializeNav() {
        console.log('[NAV DEBUG] initializeNav() called');
        console.log('[NAV DEBUG] Verifying nav was inserted:', !!document.querySelector('#village-nav-container'));
        communityOverlayAllowedAt = Date.now() + 1000;
        setTimeout(() => {
            updateCommunityOverlayVisibility();
        }, 1000);
        
        try {
            initNavLogic();
            console.log('[NAV DEBUG] initNavLogic() completed');
            // Signal that new nav is present so site CSS can hide the default nav (desktop fallback: if this class is absent, show default nav)
            if (document.body) document.body.classList.add('village-nav-loaded');
        } catch (e) {
            console.error('[NAV DEBUG] Error in initNavLogic():', e);
        }
        
        try {
            initHoverDropdowns();
            console.log('[NAV DEBUG] initHoverDropdowns() completed');
        } catch (e) {
            console.error('[NAV DEBUG] Error in initHoverDropdowns():', e);
        }
        
        try {
            handleScrollLogic();
            console.log('[NAV DEBUG] handleScrollLogic() completed');
        } catch (e) {
            console.error('[NAV DEBUG] Error in handleScrollLogic():', e);
        }

        if (ENABLE_NEXT_READ) {
            initBottomTrendingStoryBar().catch(function(err) {
                console.error('[NAV] initBottomTrendingStoryBar error:', err);
            });

            // Keep NEXT READ bar/ad synced to viewport mode.
            let bottomTrendingResizeTimeout = null;
            window.addEventListener('resize', () => {
                clearTimeout(bottomTrendingResizeTimeout);
                bottomTrendingResizeTimeout = setTimeout(() => {
                    initBottomTrendingStoryBar();
                }, 150);
            });
        }
        
        // Align bottom-row with leftmost pill on mobile and tablet (after initial render)
        if (window.innerWidth <= 991) {
            requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                    alignBottomRowWithActivePill();
                    // Initialize fade effects for scrollable containers
                    const topRow = document.getElementById('main-top-row');
                    if (topRow) {
                        updateScrollFades(topRow);
                        // Add scroll listener for top row if not already added
                        topRow.addEventListener('scroll', () => {
                            updateScrollFades(topRow);
                            updateCommunityOverlayVisibility();
                        }, { passive: true });
                    }
                    document.querySelectorAll('.bottom-row-inner').forEach(row => {
                        updateScrollFades(row);
                    });
                    updateCommunityOverlayVisibility();
                });
            });
        }
        
        // Watch for active class changes on mobile and update icon colors (optimized)
        let resizeTimeout = null;
        const observer = new MutationObserver((mutations) => {
            // Only update if 'active' class was added or removed
            const hasActiveChange = mutations.some(mutation => {
                if (mutation.type === 'attributes' && mutation.attributeName === 'class') {
                    const target = mutation.target;
                    const hadActive = mutation.oldValue != null && mutation.oldValue.includes('active');
                    const hasActive = target.classList.contains('active');
                    return hadActive !== hasActive;
                }
                return false;
            });
            
            if (hasActiveChange && window.innerWidth <= 991) {
                updateActiveIconColors();
                // Re-align bottom row to leftmost pill when parent selection changes
                requestAnimationFrame(() => {
                    pinMobilePillOrder();
                    alignBottomRowWithActivePill();
                    // Update fade effects after alignment
                    const activeBottomRow = document.querySelector('.bottom-row.active .bottom-row-inner');
                    if (activeBottomRow) {
                        updateScrollFades(activeBottomRow);
                    }
                    updateCommunityOverlayVisibility();
                });
            }
        });
        
        // Observe all category pills and comm container for class changes
        document.querySelectorAll('.category-pill, #comm-container').forEach(el => {
            observer.observe(el, { 
                attributes: true, 
                attributeFilter: ['class'],
                attributeOldValue: true // Needed to detect if active was added/removed
            });
        });
        
        // Cache for underline widths to avoid recalculation
        const underlineWidthCache = new Map();
        
        // Set underline width to match content width on desktop (with caching)
        const setUnderlineWidth = () => {
            document.querySelectorAll('.category-pill, #comm-container').forEach(pill => {
                // Create cache key from pill's content
                const contentText = Array.from(pill.children).map(el => el.textContent || '').join('');
                const cacheKey = `${pill.id || pill.className}-${contentText}`;
                
                // Check cache first
                if (underlineWidthCache.has(cacheKey)) {
                    pill.style.setProperty('--underline-width', `${underlineWidthCache.get(cacheKey)}px`);
                    return;
                }
                
                // Get all child elements (spans, SVGs) that are the content
                const contentElements = Array.from(pill.children);
                if (contentElements.length === 0) return;
                
                // Create a temporary container to measure content width
                const tempContainer = document.createElement('div');
                tempContainer.style.position = 'absolute';
                tempContainer.style.visibility = 'hidden';
                tempContainer.style.whiteSpace = 'nowrap';
                tempContainer.style.display = 'inline-flex';
                tempContainer.style.alignItems = 'center';
                tempContainer.style.gap = '6px';
                tempContainer.style.fontSize = '14px';
                tempContainer.style.fontWeight = '550';
                
                // Clone all content elements, ensuring SVGs are properly cloned
                contentElements.forEach(el => {
                    const clone = el.cloneNode(true);
                    // Ensure SVG elements maintain their dimensions
                    if (clone.querySelector && clone.querySelector('svg')) {
                        const svg = clone.querySelector('svg');
                        if (svg) {
                            svg.style.width = '18px';
                            svg.style.height = '18px';
                        }
                    }
                    tempContainer.appendChild(clone);
                });
                
                document.body.appendChild(tempContainer);
                // Force layout calculation
                void tempContainer.offsetWidth;
                const contentWidth = tempContainer.offsetWidth;
                document.body.removeChild(tempContainer);
                
                // Cache the result
                underlineWidthCache.set(cacheKey, contentWidth);
                
                // Set the width on the ::after pseudo-element via CSS variable
                pill.style.setProperty('--underline-width', `${contentWidth}px`);
            });
        };
        
        // Combined debounced resize handler (optimization: single listener)
        window.addEventListener('resize', () => {
            clearTimeout(resizeTimeout);
            resizeTimeout = setTimeout(() => {
                if (window.innerWidth <= 991) {
                    // Mobile/tablet updates
                    updateActiveIconColors();
                    pinMobilePillOrder();
                    syncMobileNavLayout();
                    alignBottomRowWithActivePill();
                    // Update fade effects on resize (mobile and tablet)
                    const topRow = document.getElementById('main-top-row');
                    if (topRow) updateScrollFades(topRow);
                    document.querySelectorAll('.bottom-row-inner').forEach(row => {
                        updateScrollFades(row);
                    });
                    cleanupDesktopChildScrollOverlays();
                    updateCommunityOverlayVisibility();
                } else {
                    // Desktop updates
                    syncMobileNavLayout();
                    // Reset padding on desktop
                    document.querySelectorAll('.bottom-row-inner').forEach(row => {
                        row.style.paddingLeft = '';
                    });
                    // Clean up fade overlays on desktop
                    cleanupFadeOverlays();
                    fadeOverlays.forEach((overlays, element) => {
                        if (overlays.left && overlays.left.parentNode) {
                            overlays.left.remove();
                        }
                        if (overlays.right && overlays.right.parentNode) {
                            overlays.right.remove();
                        }
                    });
                    fadeOverlays.clear();
                    // Update underline widths on desktop
                    setUnderlineWidth();
                    requestDesktopChildScrollControlsUpdate();
                    updateCommunityOverlayVisibility();
                }
            }, 150);
        });
        window.addEventListener('scroll', () => {
            updateCommunityOverlayVisibility();
        }, { passive: true });
        
        // Set underline width on initial load (desktop only)
        if (window.innerWidth > 990) {
            // Set on load with a small delay to ensure SVGs are rendered
            requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                    setUnderlineWidth();
                });
            });
        }
    }

    function isArticlePath(path) {
        const normalized = normalizePath(path);
        const segments = normalized.split('/').filter(Boolean);
        const slug = segments[segments.length - 1] || '';
        return /-\d+$/.test(slug);
    }

    function getParentPath(path) {
        const normalized = normalizePath(path);
        const segments = normalized.split('/').filter(Boolean);
        if (segments.length < 2) return null;
        segments.pop();
        return `/${segments.join('/')}`;
    }

    function buildParentRssUrl(path) {
        const parentPath = getParentPath(path);
        if (!parentPath) return null;
        return new URL(`/rss${parentPath}`, window.location.origin).toString().replace(/\/+$/, '');
    }

    function buildParentRssUrls(path) {
        const primary = buildParentRssUrl(path);
        if (!primary) return [];
        return [primary];
    }

    function getNextReadVisitedPaths() {
        try {
            const raw = sessionStorage.getItem(NEXT_READ_VISITED_PATHS_KEY);
            if (!raw) return [];
            const parsed = JSON.parse(raw);
            return Array.isArray(parsed) ? parsed : [];
        } catch (_) {
            return [];
        }
    }

    function addNextReadVisitedPath(path) {
        const normalized = normalizePath(path);
        const visited = getNextReadVisitedPaths();
        if (!visited.includes(normalized)) {
            visited.push(normalized);
        }
        // Keep the list bounded.
        const trimmed = visited.slice(-100);
        try {
            sessionStorage.setItem(NEXT_READ_VISITED_PATHS_KEY, JSON.stringify(trimmed));
        } catch (_) {
            // Ignore session storage failures.
        }
    }

    function getNextReadFeedCacheKey(rssUrl) {
        return `${NEXT_READ_FEED_CACHE_PREFIX}${rssUrl}`;
    }

    function getCachedNextReadFeedData(rssUrl) {
        const now = Date.now();
        const memory = nextReadFeedMemoryCache.get(rssUrl);
        if (memory && (now - memory.timestamp) < NEXT_READ_FEED_CACHE_TTL_MS) {
            return memory.data;
        }

        try {
            const raw = sessionStorage.getItem(getNextReadFeedCacheKey(rssUrl));
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (!parsed || !parsed.data || !Array.isArray(parsed.data.items) || typeof parsed.timestamp !== 'number') return null;
            if ((now - parsed.timestamp) >= NEXT_READ_FEED_CACHE_TTL_MS) return null;
            nextReadFeedMemoryCache.set(rssUrl, { timestamp: parsed.timestamp, data: parsed.data });
            return parsed.data;
        } catch (_) {
            return null;
        }
    }

    function cacheNextReadFeedData(rssUrl, data) {
        const payload = { timestamp: Date.now(), data };
        nextReadFeedMemoryCache.set(rssUrl, payload);
        try {
            sessionStorage.setItem(getNextReadFeedCacheKey(rssUrl), JSON.stringify(payload));
        } catch (_) {
            // Ignore session storage failures.
        }
    }

    function extractCategoryNameFromChannelTitle(title) {
        const raw = String(title || '').trim();
        if (!raw) return '';
        const colonIndex = raw.indexOf(':');
        const category = colonIndex >= 0 ? raw.slice(colonIndex + 1).trim() : raw;
        return category;
    }

    async function fetchRssFeedData(rssUrl) {
        const cachedData = getCachedNextReadFeedData(rssUrl);
        if (cachedData) return cachedData;

        triggerPostHogRecording('nav_next_read_rss_fetched', { rss_url: String(rssUrl || '') });

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), NEXT_READ_FEED_TIMEOUT_MS);
        let response;
        try {
            response = await fetch(rssUrl, { signal: controller.signal });
        } finally {
            clearTimeout(timeout);
        }
        if (!response.ok) throw new Error(`RSS request failed: ${response.status}`);
        const xmlText = await response.text();
        const parser = new DOMParser();
        const xml = parser.parseFromString(xmlText, 'text/xml');
        const parseError = xml.querySelector('parsererror');
        if (parseError) throw new Error('RSS parse error');

        const channelTitle = (() => {
            const channelTitleEl = xml.querySelector('channel > title');
            return channelTitleEl != null && channelTitleEl.textContent ? channelTitleEl.textContent.trim() : '';
        })();
        const items = [];
        const itemNodes = xml.querySelectorAll('item');
        itemNodes.forEach(item => {
            const titleEl = item.querySelector('title');
            const title = titleEl != null && titleEl.textContent ? titleEl.textContent.trim() : '';
            const linkEl = item.querySelector('link');
            const rawLink = linkEl != null && linkEl.textContent ? linkEl.textContent.trim() : '';
            if (!title || !rawLink) return;
            try {
                const absolute = new URL(rawLink, rssUrl);
                const protocol = absolute.protocol.toLowerCase();
                if (protocol !== 'http:' && protocol !== 'https:') return; // Reject javascript:, data:, etc.
                const path = normalizePath(absolute.pathname);
                items.push({ title, link: absolute.toString(), path });
            } catch (_) {
                // Ignore malformed links.
            }
        });
        const data = { items, categoryName: extractCategoryNameFromChannelTitle(channelTitle) };
        cacheNextReadFeedData(rssUrl, data);
        return data;
    }

    function pickNextReadItem(items, currentPath, visitedSet, includeVisited) {
        const seenPaths = new Set();
        for (const item of items) {
            if (!item || !item.path || !item.link || !item.title) continue;
            if (seenPaths.has(item.path)) continue;
            seenPaths.add(item.path);

            if (!isArticlePath(item.path)) continue;
            if (item.path === currentPath) continue;
            if (!includeVisited && visitedSet.has(item.path)) continue;
            return item;
        }
        return null;
    }

    function appendNextReadItems(targetItems, sourceItems, currentPath, visitedSet, includeVisited, limit) {
        const seenPaths = new Set(targetItems.map(item => item.path));
        for (const item of sourceItems) {
            if (targetItems.length >= limit) break;
            if (!item || !item.path || !item.link || !item.title) continue;
            if (seenPaths.has(item.path)) continue;
            if (!isArticlePath(item.path)) continue;
            if (item.path === currentPath) continue;
            if (!includeVisited && visitedSet.has(item.path)) continue;
            seenPaths.add(item.path);
            targetItems.push(item);
        }
    }

    function extractCategoryNameFromRelatedHeading(headingEl) {
        if (!headingEl || !headingEl.textContent) return '';
        const raw = String(headingEl.textContent).trim();
        const lower = raw.toLowerCase();
        if (lower.startsWith('more ')) return raw.slice(5).trim();
        return raw;
    }

    function getNextReadRelatedArticlesFromDom() {
        const root = document.querySelector('.details-related');
        if (!root) return null;
        const heading = root.querySelector('h2.title');
        const categoryName = heading ? extractCategoryNameFromRelatedHeading(heading) : '';
        const anchors = root.querySelectorAll('a.section-item[href]');
        const items = [];
        anchors.forEach((anchor) => {
            const href = anchor.getAttribute('href');
            if (!href) return;
            let absolute;
            try {
                absolute = new URL(href, window.location.href);
            } catch (_) {
                return;
            }
            const protocol = absolute.protocol.toLowerCase();
            if (protocol !== 'http:' && protocol !== 'https:') return;
            const path = normalizePath(absolute.pathname);
            const tds = anchor.querySelectorAll('.section-td');
            const headlineCell = tds.length >= 2 ? tds[1] : null;
            if (!headlineCell) return;
            const clone = headlineCell.cloneNode(true);
            const intro = clone.querySelector('.section-intro');
            if (intro) intro.remove();
            const title = String(clone.textContent || '').replace(/\s+/g, ' ').trim();
            if (!title) return;
            items.push({ title, link: absolute.toString(), path });
        });
        if (!items.length) return null;
        return { items, categoryName };
    }

    function waitForNextReadRelatedSection() {
        if (document.querySelector('.details-related')) return Promise.resolve(true);
        if (nextReadRelatedReadyPromise) return nextReadRelatedReadyPromise;
        if (!document.body) return Promise.resolve(false);

        nextReadRelatedReadyPromise = new Promise((resolve) => {
            let resolved = false;
            let observer = null;
            let timeoutId = null;

            const finish = (found) => {
                if (resolved) return;
                resolved = true;
                if (observer) observer.disconnect();
                if (timeoutId) clearTimeout(timeoutId);
                nextReadRelatedReadyPromise = null;
                resolve(!!found);
            };

            observer = new MutationObserver(() => {
                if (document.querySelector('.details-related')) {
                    finish(true);
                }
            });
            observer.observe(document.body, { childList: true, subtree: true });
            timeoutId = setTimeout(() => finish(false), NEXT_READ_RELATED_WAIT_TIMEOUT_MS);
        });

        return nextReadRelatedReadyPromise;
    }

    async function getNextReadRecommendation(currentPath) {
        const normalizedPath = normalizePath(currentPath || window.location.pathname);
        if (!ENABLE_NEXT_READ || !isArticlePath(normalizedPath)) {
            nextReadRecommendationPath = normalizedPath;
            nextReadRecommendationItem = null;
            nextReadRecommendationItems = [];
            nextReadRecommendationCategoryName = '';
            nextReadRecommendationFailedFeeds = [];
            nextReadRecommendationPromise = null;
            nextReadRecommendationResolved = true;
            return null;
        }

        if (nextReadRecommendationPath === normalizedPath && nextReadRecommendationResolved) {
            return nextReadRecommendationItem;
        }
        if (nextReadRecommendationPath === normalizedPath && nextReadRecommendationPromise) {
            return nextReadRecommendationPromise;
        }

        const visitedSet = new Set(getNextReadVisitedPaths());
        const parentRssUrls = buildParentRssUrls(normalizedPath);
        const failedFeeds = [];

        const loadRecommendation = (async () => {
            let nextItem = null;
            let recommendationItems = [];
            let recommendationCategoryName = '';
            const stackMode = isNextReadStackExperimentActive();
            const collectFromFeed = async (rssUrl, includeVisited) => {
                if (!rssUrl) return null;
                try {
                    const feedData = await fetchRssFeedData(rssUrl);
                    if (!recommendationCategoryName && feedData && feedData.categoryName) {
                        recommendationCategoryName = feedData.categoryName;
                    }
                    const items = (feedData && Array.isArray(feedData.items)) ? feedData.items : [];
                    appendNextReadItems(recommendationItems, items, normalizedPath, visitedSet, includeVisited, NEXT_READ_STACK_MAX_ITEMS);
                    return pickNextReadItem(items, normalizedPath, visitedSet, includeVisited);
                } catch (error) {
                    console.warn('[NAV DEBUG] NEXT READ RSS source failed:', rssUrl, error);
                    failedFeeds.push({
                        rssUrl,
                        includeVisited,
                        name: (error != null && error.name) ? error.name : 'Error',
                        message: (error != null && error.message) ? error.message : String(error)
                    });
                    return null;
                }
            };

            await waitForNextReadRelatedSection();
            const domBundle = getNextReadRelatedArticlesFromDom();
            if (domBundle && domBundle.items && domBundle.items.length) {
                if (domBundle.categoryName) recommendationCategoryName = domBundle.categoryName;
                appendNextReadItems(recommendationItems, domBundle.items, normalizedPath, visitedSet, false, NEXT_READ_STACK_MAX_ITEMS);
                nextItem = pickNextReadItem(domBundle.items, normalizedPath, visitedSet, false);
            }

            if (stackMode) {
                /* Stack: unvisited only — DOM → category RSS → trending. No "visited" top-up pass. */
                if (recommendationItems.length < NEXT_READ_STACK_MAX_ITEMS) {
                    for (const rssUrl of parentRssUrls) {
                        await collectFromFeed(rssUrl, false);
                        if (recommendationItems.length >= NEXT_READ_STACK_MAX_ITEMS) break;
                    }
                }
                if (recommendationItems.length < NEXT_READ_STACK_MAX_ITEMS) {
                    await collectFromFeed(NEXT_READ_FALLBACK_RSS_URL, false);
                }
                nextItem = recommendationItems[0] || null;
            } else {
                if (!nextItem) {
                    for (const rssUrl of parentRssUrls) {
                        nextItem = await collectFromFeed(rssUrl, false);
                        if (nextItem) break;
                    }
                }
                if (!nextItem) nextItem = await collectFromFeed(NEXT_READ_FALLBACK_RSS_URL, false);
                if (recommendationItems.length < NEXT_READ_STACK_MAX_ITEMS) {
                    for (const rssUrl of parentRssUrls) {
                        await collectFromFeed(rssUrl, false);
                        if (recommendationItems.length >= NEXT_READ_STACK_MAX_ITEMS) break;
                    }
                }
                if (recommendationItems.length < NEXT_READ_STACK_MAX_ITEMS) {
                    for (const rssUrl of parentRssUrls) {
                        await collectFromFeed(rssUrl, true);
                        if (recommendationItems.length >= NEXT_READ_STACK_MAX_ITEMS) break;
                    }
                }
                if (recommendationItems.length < NEXT_READ_STACK_MAX_ITEMS) {
                    await collectFromFeed(NEXT_READ_FALLBACK_RSS_URL, false);
                }
                if (recommendationItems.length < NEXT_READ_STACK_MAX_ITEMS) {
                    await collectFromFeed(NEXT_READ_FALLBACK_RSS_URL, true);
                }
                if (!nextItem && recommendationItems.length > 0) {
                    nextItem = recommendationItems[0];
                }
            }

            nextReadRecommendationPath = normalizedPath;
            nextReadRecommendationItem = nextItem;
            nextReadRecommendationItems = recommendationItems;
            nextReadRecommendationCategoryName = recommendationCategoryName;
            nextReadRecommendationFailedFeeds = failedFeeds;
            nextReadRecommendationPromise = null;
            nextReadRecommendationResolved = true;
            return nextItem;
        })();

        nextReadRecommendationPath = normalizedPath;
        nextReadRecommendationPromise = loadRecommendation;
        nextReadRecommendationResolved = false;
        return loadRecommendation;
    }

    function getBottomTrendingBarElement() {
        return document.getElementById('bottom-trending-story-bar');
    }

    function isNextReadSwipeExperimentActive() {
        return ENABLE_NEXT_READ_SWIPE && window.innerWidth <= 767 && NEXT_READ_EXPERIMENT_VARIANT === 'swipe';
    }

    function isNextReadStackExperimentActive() {
        return ENABLE_NEXT_READ_SWIPE && window.innerWidth <= 767 && NEXT_READ_EXPERIMENT_VARIANT === 'stack';
    }

    function isNextReadScrollExperimentActive() {
        return isNextReadSwipeExperimentActive();
    }

    function getNextReadStackTitle() {
        const categoryName = String(nextReadRecommendationCategoryName || '').trim();
        const formatted = categoryName ? categoryName.split(/\s+/).map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ') : '';
        return formatted ? `New in ${formatted}` : 'New in';
    }

    function getNextReadExperimentProgress() {
        const { showPx } = getNextReadScrollThresholds();
        const maxScrollable = getMaxScrollableDistance();
        if (maxScrollable <= showPx) return 1;
        const currentY = getCurrentScrollTop();
        return Math.max(0, Math.min(1, (currentY - showPx) / (maxScrollable - showPx)));
    }

    function syncNextReadExperimentCard() {
        const bar = getBottomTrendingBarElement();
        if (!bar || !bar.classList.contains('next-read-experiment') || !nextReadRecommendationItem) return;
        const progress = getNextReadExperimentProgress();
        const remaining = getNextReadRemainingScrollDistance();
        const fill = bar.querySelector('.progress-fill');
        const hint = bar.querySelector('.hint');
        if (fill) fill.style.transform = `scaleX(${Math.max(0.05, progress)})`;
        const readyForBottomContinue = remaining <= NEXT_READ_SWIPE_NEAR_BOTTOM_PX;
        bar.classList.toggle('is-bottom-ready', readyForBottomContinue);
        if (hint) {
            hint.textContent = readyForBottomContinue ? 'Continue scrolling to open' : 'Auto-opens at bottom';
        }
    }

    /* Set window.NAV_STACK_DEBUG = true before this script runs (e.g. in loader or prior script), then reload, to log stack state/sync and visibility changes. */
    const NAV_STACK_DEBUG = typeof window !== 'undefined' && window.NAV_STACK_DEBUG === true;
    function setNextReadStackState({ expanded = false, peeked = false } = {}) {
        if (NAV_STACK_DEBUG) {
            console.log('[NAV STACK DBG] setNextReadStackState', { expanded: !!expanded, peeked: !!peeked });
        }
        nextReadStackExpanded = !!expanded;
        nextReadStackPeeked = !!peeked;
        if (nextReadStackExpanded) nextReadStackPeeked = false;
        const bar = getBottomTrendingBarElement();
        if (!bar || !bar.classList.contains('next-read-stack-experiment')) return;
        const expandedHeight = getNextReadStackExpandedShellHeightPx();
        const stateKey = nextReadStackExpanded ? 'expanded' : (nextReadStackPeeked ? 'peek' : 'collapsed');
        const targetTY = getNextReadStackTranslateY(stateKey, expandedHeight);
        bar.classList.remove('is-dragging');
        bar.classList.toggle('expanded', nextReadStackExpanded);
        bar.classList.toggle('peek', nextReadStackPeeked);
        bar.setAttribute('aria-expanded', nextReadStackExpanded ? 'true' : 'false');
        const shell = bar.querySelector('.stack-preview-shell');
        if (shell) shell.style.height = `${expandedHeight}px`;
        bar.style.setProperty('--stack-translate-y', `${targetTY}px`);
    }

    function syncNextReadStackExperimentCard() {
        const bar = getBottomTrendingBarElement();
        if (!bar || !bar.classList.contains('next-read-stack-experiment')) return;
        const expandedHeight = getNextReadStackExpandedShellHeightPx();
        const stateKey = nextReadStackExpanded ? 'expanded' : (nextReadStackPeeked ? 'peek' : 'collapsed');
        const targetTY = getNextReadStackTranslateY(stateKey, expandedHeight);
        bar.classList.toggle('expanded', nextReadStackExpanded);
        bar.classList.toggle('peek', nextReadStackPeeked);
        bar.setAttribute('aria-expanded', nextReadStackExpanded ? 'true' : 'false');
        const shell = bar.querySelector('.stack-preview-shell');
        if (shell) shell.style.height = `${expandedHeight}px`;
        bar.style.setProperty('--stack-translate-y', `${targetTY}px`);
    }

    const NEXT_READ_STACK_NEWSLETTER_ESTIMATED_HEIGHT = 140;
    function getNextReadStackExpandedShellHeightPx() {
        const bar = getBottomTrendingBarElement();
        const links = bar ? bar.querySelector('.stack-links') : null;
        const editorMsg = bar ? bar.querySelector('.stack-editor-msg') : null;
        const linksHeight = links ? Math.ceil(links.scrollHeight) : 0;
        const editorMsgHeight = editorMsg ? Math.ceil(editorMsg.scrollHeight) : 0;
        const contentHeight = Math.max(NEXT_READ_STACK_COLLAPSED_HEIGHT, editorMsgHeight + linksHeight + NEXT_READ_STACK_NEWSLETTER_ESTIMATED_HEIGHT);
        const maxViewportHeight = Math.max(160, window.innerHeight - NEXT_READ_STACK_AD_UNIT_HEIGHT - 56);
        return Math.min(contentHeight, maxViewportHeight);
    }

    function getNextReadStackOverheadHeight() {
        const bar = getBottomTrendingBarElement();
        if (!bar) return 50;
        const shell = bar.querySelector('.stack-preview-shell');
        if (!shell) return 50;
        return Math.round(shell.offsetTop);
    }

    function getNextReadStackTranslateY(state, expandedShellHeight) {
        const eh = expandedShellHeight != null ? expandedShellHeight : getNextReadStackExpandedShellHeightPx();
        if (state === 'expanded') return 0;
        if (state === 'peek') return eh;
        return Math.max(0, eh - NEXT_READ_STACK_COLLAPSED_HEIGHT);
    }

    function getNextReadStackCurrentTranslateY() {
        const bar = getBottomTrendingBarElement();
        if (!bar) return 0;
        const st = bar.style.getPropertyValue('--stack-translate-y');
        if (st) return parseFloat(st) || 0;
        return 0;
    }

    function applyNextReadStackDragVisual(deltaY) {
        if (NAV_STACK_DEBUG) console.log('[NAV STACK DBG] applyNextReadStackDragVisual', { deltaY });
        const bar = getBottomTrendingBarElement();
        if (!bar || !bar.classList.contains('next-read-stack-experiment')) return;
        const expandedHeight = nextReadStackCachedExpandedHeightPx >= NEXT_READ_STACK_COLLAPSED_HEIGHT ? nextReadStackCachedExpandedHeightPx : getNextReadStackExpandedShellHeightPx();
        const peekTY = getNextReadStackTranslateY('peek', expandedHeight);
        const newTY = Math.max(0, Math.min(peekTY, nextReadStackDragStartTranslateY + deltaY));
        bar.classList.add('is-dragging');
        bar.style.setProperty('--stack-translate-y', `${newTY}px`);
    }

    function clearNextReadSwipeState({ hidePreview = true } = {}) {
        nextReadSwipeState = 'idle';
        nextReadSwipeTouchId = null;
        nextReadSwipeStartY = 0;
        nextReadSwipePullPx = 0;
        nextReadSwipePullStartedTracked = false;
        nextReadSwipeArmedTracked = false;
        if (hidePreview) {
            nextReadSwipePreviewPinned = false;
            hideNextReadSwipePreview();
        }
    }

    function ensureNextReadSwipePreview() {
        if (nextReadSwipePreviewEl && nextReadSwipePreviewEl.isConnected) return nextReadSwipePreviewEl;
        const preview = document.createElement('div');
        preview.id = 'next-read-swipe-preview';
        preview.innerHTML = `
            <div class="eyebrow">NEXT READ</div>
            <div class="headline"></div>
            <div class="hint-row">
                <span class="hint">Keep pulling</span>
                <div class="progress-track"><div class="progress-fill"></div></div>
            </div>
        `;
        preview.addEventListener('click', () => {
            if (!nextReadRecommendationItem) return;
            if (Date.now() < nextReadSwipeSuppressClickUntil) return;
            triggerPostHogRecording('nav_next_read_click', { destination_url: nextReadRecommendationItem.link, source: 'swipe_preview' });
            window.location.href = nextReadRecommendationItem.link;
        });
        document.body.appendChild(preview);
        nextReadSwipePreviewEl = preview;
        return preview;
    }

    function hideNextReadSwipePreview() {
        if (!nextReadSwipePreviewEl) return;
        nextReadSwipePreviewEl.classList.remove('visible', 'is-armed');
        nextReadSwipePreviewEl.style.transform = 'translateY(26px) scale(0.985)';
        const fill = nextReadSwipePreviewEl.querySelector('.progress-fill');
        if (fill) fill.style.transform = 'scaleX(0)';
    }

    function updateNextReadSwipePreviewLayout() {
        if (!nextReadSwipePreviewEl || window.innerWidth > 767) {
            if (nextReadSwipePreviewEl) nextReadSwipePreviewEl.classList.remove('visible', 'is-armed');
            return;
        }
        const bar = getBottomTrendingBarElement();
        const barHeight = bar ? bar.offsetHeight : 52;
        nextReadSwipePreviewEl.style.bottom = `${getBottomTrendingBottomOffset() + barHeight + 12}px`;
    }

    function updateNextReadSwipePreviewContent(nextItem) {
        if (!nextItem) return;
        const preview = ensureNextReadSwipePreview();
        const headline = preview.querySelector('.headline');
        if (headline) headline.textContent = nextItem.title;
        updateNextReadSwipePreviewLayout();
    }

    function updateNextReadSwipePreviewProgress(pullPx) {
        if (!nextReadRecommendationItem || window.innerWidth > 767) return;
        const preview = ensureNextReadSwipePreview();
        const clampedPull = Math.max(0, Math.min(pullPx, NEXT_READ_SWIPE_COMMIT_PULL_PX));
        const progress = Math.min(1, clampedPull / NEXT_READ_SWIPE_COMMIT_PULL_PX);
        const translateY = Math.round((1 - progress) * 26);
        const scale = 0.985 + (progress * 0.015);
        const hint = preview.querySelector('.hint');
        const fill = preview.querySelector('.progress-fill');
        preview.classList.add('visible');
        preview.classList.toggle('is-armed', progress >= 1);
        preview.style.transform = `translateY(${translateY}px) scale(${scale})`;
        if (hint) hint.textContent = progress >= 1 ? 'Release to open' : (nextReadSwipePreviewPinned ? 'Pull again to open' : 'Keep pulling');
        if (fill) fill.style.transform = `scaleX(${Math.max(0.06, progress)})`;
        updateNextReadSwipePreviewLayout();
        if (!nextReadSwipePreviewShown) {
            nextReadSwipePreviewShown = true;
            triggerPostHogRecording('nav_next_read_preview_shown', { destination_url: nextReadRecommendationItem.link });
        }
    }

    function pinNextReadSwipePreview() {
        nextReadSwipePreviewPinned = true;
        updateNextReadSwipePreviewProgress(NEXT_READ_SWIPE_PREVIEW_SETTLE_PX);
        const preview = ensureNextReadSwipePreview();
        const hint = preview.querySelector('.hint');
        if (hint) hint.textContent = 'Pull again to open';
    }

    function getNextReadRemainingScrollDistance() {
        return Math.max(0, getMaxScrollableDistance() - getCurrentScrollTop());
    }

    function getNextReadSwipeActivationThreshold() {
        const maxScrollable = getMaxScrollableDistance();
        return Math.max(0, maxScrollable - Math.round(window.innerHeight * NEXT_READ_SWIPE_PREVIEW_VIEWPORTS));
    }

    function isNextReadSwipeEndZoneActive() {
        return window.innerWidth <= 767 && getCurrentScrollTop() >= getNextReadSwipeActivationThreshold();
    }

    function canStartNextReadSwipeGesture(target) {
        if (isNextReadScrollExperimentActive()) return false;
        if (!ENABLE_NEXT_READ_SWIPE || window.innerWidth > 767) return false;
        if (!nextReadRecommendationItem) return false;
        if (sessionStorage.getItem(NEXT_READ_DISMISSED_SESSION_KEY)) return false;
        if (!isNextReadSwipeEndZoneActive()) return false;
        if (getNextReadRemainingScrollDistance() > NEXT_READ_SWIPE_NEAR_BOTTOM_PX) return false;
        if (!target || !target.closest || !target.closest('#bottom-trending-story-bar, #next-read-swipe-preview')) return false;
        if (target.closest('.close-btn')) return false;
        const bar = getBottomTrendingBarElement();
        return !!(bar && bar.classList.contains('visible'));
    }

    function commitNextReadSwipeNavigation() {
        if (!nextReadRecommendationItem) return;
        if (!NEXT_READ_SWIPE_COMMIT_ENABLED) {
            if (!isNextReadScrollExperimentActive()) {
                pinNextReadSwipePreview();
            }
            return;
        }
        nextReadSwipeState = 'committing';
        if (!isNextReadScrollExperimentActive()) {
            updateNextReadSwipePreviewProgress(NEXT_READ_SWIPE_COMMIT_PULL_PX);
        }
        triggerPostHogRecording('nav_next_read_pull_committed', {
            destination_url: nextReadRecommendationItem.link,
            pull_distance: nextReadSwipePullPx
        });
        window.setTimeout(() => {
            window.location.href = nextReadRecommendationItem.link;
        }, 120);
    }

    function getTrackedTouch(event, touchId) {
        const touchLists = [event.touches, event.changedTouches];
        for (const list of touchLists) {
            if (!list) continue;
            for (let i = 0; i < list.length; i += 1) {
                if (list[i].identifier === touchId) return list[i];
            }
        }
        return null;
    }

    function bindNextReadSwipeGestureHandlers() {
        if (nextReadSwipeGestureHandlersBound) return;
        nextReadSwipeGestureHandlersBound = true;

        document.addEventListener('touchstart', (event) => {
            if (!canStartNextReadSwipeGesture(event.target)) return;
            const touch = event.changedTouches && event.changedTouches[0];
            if (!touch) return;
            nextReadSwipeTouchId = touch.identifier;
            nextReadSwipeSuppressClickUntil = Date.now() + 400;
            nextReadSwipeStartY = touch.clientY;
            nextReadSwipePullPx = 0;
            nextReadSwipePullStartedTracked = false;
            nextReadSwipeArmedTracked = false;
            nextReadSwipeState = nextReadSwipePreviewPinned ? 'previewing' : 'idle';
        }, { passive: true });

        document.addEventListener('touchmove', (event) => {
            if (nextReadSwipeTouchId === null) return;
            const touch = getTrackedTouch(event, nextReadSwipeTouchId);
            if (!touch) return;
            const deltaY = touch.clientY - nextReadSwipeStartY;
            if (deltaY <= 0) return;
            if (!nextReadRecommendationItem || (!nextReadSwipePreviewPinned && !isNextReadSwipeEndZoneActive())) return;

            const pullPx = Math.max(0, deltaY - NEXT_READ_SWIPE_START_PULL_PX);
            if (pullPx <= 0) return;

            event.preventDefault();
            nextReadSwipePullPx = pullPx;
            if (!nextReadSwipePullStartedTracked) {
                nextReadSwipePullStartedTracked = true;
                triggerPostHogRecording('nav_next_read_pull_started', {
                    destination_url: nextReadRecommendationItem.link,
                    preview_pinned: nextReadSwipePreviewPinned
                });
            }
            updateNextReadSwipePreviewProgress(pullPx);
            if (pullPx >= NEXT_READ_SWIPE_COMMIT_PULL_PX) {
                nextReadSwipeState = 'armed';
                if (!nextReadSwipeArmedTracked) {
                    nextReadSwipeArmedTracked = true;
                    triggerPostHogRecording('nav_next_read_pull_armed', {
                        destination_url: nextReadRecommendationItem.link,
                        pull_distance: pullPx
                    });
                }
            } else {
                nextReadSwipeState = 'previewing';
            }
        }, { passive: false });

        const finalizeGesture = () => {
            if (nextReadSwipeTouchId === null) return;
            const didStart = nextReadSwipePullStartedTracked;
            const pullPx = nextReadSwipePullPx;
            nextReadSwipeTouchId = null;
            nextReadSwipeStartY = 0;

            if (nextReadSwipeState === 'armed' || pullPx >= NEXT_READ_SWIPE_COMMIT_PULL_PX) {
                commitNextReadSwipeNavigation();
                return;
            }
            if (pullPx >= NEXT_READ_SWIPE_PREVIEW_SETTLE_PX) {
                nextReadSwipeState = 'previewing';
                pinNextReadSwipePreview();
                nextReadSwipePullPx = 0;
                return;
            }
            if (didStart) {
                nextReadSwipeState = 'cancelled';
                triggerPostHogRecording('nav_next_read_pull_cancelled', {
                    destination_url: nextReadRecommendationItem ? nextReadRecommendationItem.link : '',
                    pull_distance: pullPx
                });
            }
            clearNextReadSwipeState({ hidePreview: true });
        };

        document.addEventListener('touchend', finalizeGesture, { passive: true });
        document.addEventListener('touchcancel', finalizeGesture, { passive: true });
    }

    function bindNextReadExperimentScrollHandlers() {
        if (nextReadExperimentHandlersBound) return;
        nextReadExperimentHandlersBound = true;

        document.addEventListener('touchstart', (event) => {
            if (!isNextReadScrollExperimentActive()) return;
            const bar = getBottomTrendingBarElement();
            if (!bar || !bar.classList.contains('visible') || !bar.classList.contains('next-read-experiment')) return;
            if (!nextReadRecommendationItem || sessionStorage.getItem(NEXT_READ_DISMISSED_SESSION_KEY)) return;
            if (event.target && event.target.closest && event.target.closest('.skip-link, .close-btn')) return;
            const touch = event.changedTouches && event.changedTouches[0];
            if (!touch) return;
            nextReadExperimentTouchId = touch.identifier;
            nextReadExperimentStartY = touch.clientY;
            nextReadExperimentScrollStarted = getCurrentScrollTop();
        }, { passive: true });

        document.addEventListener('touchmove', (event) => {
            if (nextReadExperimentTouchId === null || nextReadSwipeState === 'committing') return;
            if (!isNextReadScrollExperimentActive()) return;
            const touch = getTrackedTouch(event, nextReadExperimentTouchId);
            if (!touch) return;
            const deltaY = touch.clientY - nextReadExperimentStartY;
            if (deltaY <= NEXT_READ_SWIPE_START_PULL_PX) return;
            if (getCurrentScrollTop() < nextReadExperimentScrollStarted) return;
            if (getNextReadRemainingScrollDistance() > NEXT_READ_SWIPE_NEAR_BOTTOM_PX) return;
            nextReadSwipePullPx = deltaY;
            event.preventDefault();
            commitNextReadSwipeNavigation();
        }, { passive: false });

        const clearExperimentTouch = () => {
            nextReadExperimentTouchId = null;
            nextReadExperimentStartY = 0;
            nextReadExperimentScrollStarted = 0;
        };

        document.addEventListener('touchend', clearExperimentTouch, { passive: true });
        document.addEventListener('touchcancel', clearExperimentTouch, { passive: true });
    }

    function bindNextReadStackGestureHandlers() {
        if (nextReadStackGestureHandlersBound) return;
        nextReadStackGestureHandlersBound = true;

        document.addEventListener('touchstart', (event) => {
            if (!isNextReadStackExperimentActive()) return;
            const bar = getBottomTrendingBarElement();
            if (!bar || !bar.classList.contains('visible') || !bar.classList.contains('next-read-stack-experiment')) return;
            if (!event.target || !bar.contains(event.target)) return;
            if (NAV_STACK_DEBUG) console.log('[NAV STACK DBG] stack touchstart (touch on bar)', { clientY: event.changedTouches && event.changedTouches[0] && event.changedTouches[0].clientY });
            const touch = event.changedTouches && event.changedTouches[0];
            if (!touch) return;
            nextReadStackTouchId = touch.identifier;
            nextReadStackStartY = touch.clientY;
            nextReadStackDragStartExpanded = nextReadStackExpanded;
            nextReadStackDragStartPeeked = nextReadStackPeeked;
            nextReadStackTouchFromGrabRegion = !!(event.target && event.target.closest && event.target.closest('.pull-handle, .stack-header'));
            nextReadStackTouchFromHandle = nextReadStackTouchFromGrabRegion;
            nextReadStackDragStartTranslateY = getNextReadStackCurrentTranslateY();
            nextReadStackDragDeltaY = 0;
            nextReadStackDragArmed = false;
        }, { passive: true });

        const finishGesture = () => {
            nextReadStackTouchId = null;
            nextReadStackStartY = 0;
            nextReadStackDragStartExpanded = false;
            nextReadStackDragStartPeeked = false;
            nextReadStackTouchFromGrabRegion = false;
            nextReadStackTouchFromHandle = false;
            nextReadStackDragStartTranslateY = 0;
            nextReadStackDragDeltaY = 0;
            nextReadStackDragArmed = false;
            nextReadStackCachedExpandedHeightPx = -1;
        };

        document.addEventListener('touchmove', (event) => {
            if (nextReadStackTouchId === null) return;
            if (!isNextReadStackExperimentActive()) {
                finishGesture();
                return;
            }
            const touch = getTrackedTouch(event, nextReadStackTouchId);
            if (!touch) return;
            const deltaY = touch.clientY - nextReadStackStartY;
            nextReadStackDragDeltaY = deltaY;

            const ARM_THRESHOLD_PX = nextReadStackDragStartPeeked ? 20 : 8;
            if (!nextReadStackDragArmed) {
                if (Math.abs(deltaY) < ARM_THRESHOLD_PX) return;
                // Direction gating prevents accidental peek flicker while page scrolling.
                if (nextReadStackDragStartPeeked && deltaY > 0) return;
                if (nextReadStackDragStartExpanded && deltaY < 0) return;
                if (nextReadStackDragStartPeeked && !nextReadStackTouchFromGrabRegion) return;
                nextReadStackDragArmed = true;
                nextReadStackCachedExpandedHeightPx = getNextReadStackExpandedShellHeightPx();
            }

            event.preventDefault();
            applyNextReadStackDragVisual(deltaY);
        }, { passive: false });

        const finalizeGesture = () => {
            if (nextReadStackTouchId === null) return;
            if (!nextReadStackDragArmed) {
                if (nextReadStackTouchFromHandle) {
                    if (nextReadStackPeeked && nextReadStackDragDeltaY > 10) {
                        /* Swipe down from peek: do nothing (already minimized). */
                    } else {
                        nextReadStackHandledTapAt = Date.now();
                        if (nextReadStackPeeked) {
                            setNextReadStackState({ expanded: false, peeked: false });
                        } else if (nextReadStackExpanded) {
                            setNextReadStackState({ expanded: false, peeked: true });
                        } else {
                            setNextReadStackState({ expanded: true, peeked: false });
                        }
                    }
                }
                finishGesture();
                return;
            }
            const startedExpanded = nextReadStackDragStartExpanded;
            const startedPeeked = nextReadStackDragStartPeeked;
            const deltaY = nextReadStackDragDeltaY;
            const expandedHeight = getNextReadStackExpandedShellHeightPx();
            const peekTY = getNextReadStackTranslateY('peek', expandedHeight);
            const collapsedTY = getNextReadStackTranslateY('collapsed', expandedHeight);
            const finalTY = Math.max(0, Math.min(peekTY, nextReadStackDragStartTranslateY + deltaY));
            const peekThresholdTY = peekTY - 44;
            const range = collapsedTY;
            const expandSnap = range * (1 - NEXT_READ_STACK_EXPAND_SNAP_RATIO);
            const collapseSnap = range * (1 - NEXT_READ_STACK_COLLAPSE_SNAP_RATIO);
            let nextState = { expanded: false, peeked: false };
            if (finalTY >= peekThresholdTY) {
                nextState = { expanded: false, peeked: true };
            } else if (finalTY <= collapseSnap) {
                nextState = { expanded: true, peeked: false };
            } else if (finalTY >= expandSnap) {
                nextState = { expanded: false, peeked: false };
            } else {
                nextState = deltaY < 0 ? { expanded: true, peeked: false } : { expanded: false, peeked: false };
            }
            if (Math.abs(deltaY) < 10) {
                nextState = { expanded: startedExpanded, peeked: startedPeeked };
            }
            if (NAV_STACK_DEBUG) console.log('[NAV STACK DBG] finalizeGesture result', { nextState, deltaY, finalTY });
            setNextReadStackState(nextState);
            finishGesture();
        };

        document.addEventListener('touchend', finalizeGesture, { passive: true });
        document.addEventListener('touchcancel', finalizeGesture, { passive: true });

        document.addEventListener('click', (e) => {
            if (!isNextReadStackExperimentActive()) return;
            const bar = getBottomTrendingBarElement();
            if (!bar || !bar.classList.contains('visible') || !bar.classList.contains('next-read-stack-experiment')) return;
            if (!e.target || !bar.contains(e.target)) return;
            if (!e.target.closest('.pull-handle, .stack-header')) return;
            if (Date.now() - nextReadStackHandledTapAt < 400) return;
            e.preventDefault();
            e.stopPropagation();
            if (nextReadStackPeeked) {
                setNextReadStackState({ expanded: false, peeked: false });
            } else if (nextReadStackExpanded) {
                setNextReadStackState({ expanded: false, peeked: true });
            } else {
                setNextReadStackState({ expanded: true, peeked: false });
            }
        }, true);
    }

    function removeBottomTrendingStoryBar() {
        const existing = getBottomTrendingBarElement();
        if (existing) existing.remove();
        removeNextReadStackAdSlot();
        nextReadStackExpanded = false;
        nextReadStackPeeked = false;
        nextReadStackTouchId = null;
        nextReadStackStartY = 0;
        nextReadStackDragStartExpanded = false;
        nextReadStackDragStartPeeked = false;
        nextReadStackTouchFromGrabRegion = false;
        nextReadStackTouchFromHandle = false;
        nextReadStackDragStartTranslateY = 0;
        nextReadStackDragDeltaY = 0;
        nextReadStackDragArmed = false;
        nextReadStackCachedExpandedHeightPx = -1;
        clearNextReadSwipeState({ hidePreview: true });
    }

    function ensureNextReadStackAdSlot() {
        if (!isNextReadStackExperimentActive()) return;
        let slot = document.getElementById('next-read-stack-ad-slot');
        if (!slot) {
            slot = document.createElement('div');
            slot.id = 'next-read-stack-ad-slot';
            const placeholder = document.createElement('span');
            placeholder.className = 'stack-ad-placeholder';
            placeholder.textContent = 'Ad';
            slot.appendChild(placeholder);
            document.body.appendChild(slot);
        }
    }

    function removeNextReadStackAdSlot() {
        const slot = document.getElementById('next-read-stack-ad-slot');
        if (slot && slot.parentNode) slot.remove();
    }

    function renderBottomTrendingStoryBar(nextItem) {
        const existing = getBottomTrendingBarElement();
        const bar = existing || document.createElement('div');
        if (!existing) {
            bar.id = 'bottom-trending-story-bar';
        }
        bar.style.bottom = `${getBottomTrendingBottomOffset()}px`;

        if (isNextReadStackExperimentActive()) {
            if (NAV_STACK_DEBUG) console.log('[NAV STACK DBG] renderBottomTrendingStoryBar (stack path)');
            const stackItems = nextReadRecommendationItems.slice(0, NEXT_READ_STACK_MAX_ITEMS);
            bar.className = 'next-read-stack-experiment' + (NEXT_READ_STACK_THEME ? ' stack-' + NEXT_READ_STACK_THEME : '') + (NEXT_READ_STACK_FROSTED ? ' stack-frosted' : '');
            bar.innerHTML = '';
            bar.style.bottom = `${getBottomTrendingBottomOffset()}px`;
            bar.setAttribute('aria-label', getNextReadStackTitle());

            if (NEXT_READ_STACK_FROSTED) {
                const backdrop = document.createElement('div');
                backdrop.className = 'stack-backdrop';
                backdrop.setAttribute('aria-hidden', 'true');
                bar.appendChild(backdrop);
            }

            const handle = document.createElement('div');
            handle.className = 'pull-handle';
            handle.setAttribute('aria-hidden', 'true');

            const header = document.createElement('div');
            header.className = 'stack-header';

            const title = document.createElement('div');
            title.className = 'stack-title';
            title.textContent = getNextReadStackTitle();

            const previewShell = document.createElement('div');
            previewShell.className = 'stack-preview-shell';

            const links = document.createElement('div');
            links.className = 'stack-links';
            stackItems.forEach((item, index) => {
                const link = document.createElement('a');
                link.className = `stack-link${index > 0 && index < NEXT_READ_STACK_PREVIEW_VISIBLE_COUNT ? ' secondary' : ''}`;
                link.href = item.link;
                const itemIndex = document.createElement('span');
                itemIndex.className = 'stack-link-index';
                itemIndex.textContent = String(index + 1);
                link.appendChild(itemIndex);
                link.appendChild(document.createTextNode(item.title));
                link.addEventListener('click', () => {
                    triggerPostHogRecording('nav_next_read_click', { destination_url: item.link, source: 'stack_list', position: index + 1 });
                });
                links.appendChild(link);
            });

            const newsletter = document.createElement('div');
            newsletter.className = 'stack-newsletter';
            const newsletterText = document.createElement('p');
            newsletterText.className = 'stack-newsletter-text';
            newsletterText.textContent = 'Get the top stories in your inbox.';
            const newsletterInput = document.createElement('input');
            newsletterInput.className = 'stack-newsletter-input';
            newsletterInput.type = 'email';
            newsletterInput.placeholder = 'Your email';
            newsletterInput.setAttribute('aria-label', 'Email for newsletter');
            const newsletterBtn = document.createElement('button');
            newsletterBtn.className = 'stack-newsletter-btn';
            newsletterBtn.type = 'button';
            newsletterBtn.textContent = 'Sign up';
            const newsletterRow = document.createElement('div');
            newsletterRow.className = 'stack-newsletter-row';
            newsletterRow.appendChild(newsletterInput);
            newsletterRow.appendChild(newsletterBtn);
            newsletter.appendChild(newsletterText);
            newsletter.appendChild(newsletterRow);

            if (NEXT_READ_STACK_EDITOR_MSG) {
                const editorMsg = document.createElement('div');
                editorMsg.className = 'stack-editor-msg';
                const byline = document.createElement('div');
                byline.className = 'stack-editor-byline';
                if (NEXT_READ_STACK_EDITOR_MSG.image) {
                    const avatarWrap = document.createElement('div');
                    avatarWrap.className = 'stack-editor-avatar-wrap';
                    const avatar = document.createElement('img');
                    avatar.className = 'stack-editor-avatar';
                    avatar.src = NEXT_READ_STACK_EDITOR_MSG.image;
                    avatar.alt = NEXT_READ_STACK_EDITOR_MSG.name || '';
                    avatar.loading = 'lazy';
                    avatarWrap.appendChild(avatar);
                    const dot = document.createElement('span');
                    dot.className = 'stack-editor-dot';
                    dot.setAttribute('aria-hidden', 'true');
                    avatarWrap.appendChild(dot);
                    byline.appendChild(avatarWrap);
                }
                const nameBlock = document.createElement('div');
                const nameEl = document.createElement('div');
                nameEl.className = 'stack-editor-name';
                nameEl.textContent = NEXT_READ_STACK_EDITOR_MSG.name || '';
                const titleEl = document.createElement('div');
                titleEl.className = 'stack-editor-title';
                titleEl.textContent = NEXT_READ_STACK_EDITOR_MSG.title || '';
                nameBlock.appendChild(nameEl);
                nameBlock.appendChild(titleEl);
                byline.appendChild(nameBlock);
                editorMsg.appendChild(byline);
                const body = document.createElement('div');
                body.className = 'stack-editor-body';
                body.innerHTML = NEXT_READ_STACK_EDITOR_MSG.html || '';
                editorMsg.appendChild(body);
                previewShell.appendChild(editorMsg);
            }
            previewShell.appendChild(title);
            previewShell.appendChild(links);
            previewShell.appendChild(newsletter);
            bar.appendChild(handle);
            bar.appendChild(header);
            bar.appendChild(previewShell);
            ensureNextReadStackAdSlot();
            if (!existing) document.body.appendChild(bar);
            setNextReadStackState({ expanded: nextReadStackExpanded, peeked: nextReadStackPeeked });
            if (bottomTrendingVisibleState) bar.classList.add('visible');
            syncNextReadStackExperimentCard();
            bindNextReadStackGestureHandlers();
            return;
        }

        if (isNextReadScrollExperimentActive()) {
            bar.className = bottomTrendingVisibleState ? 'next-read-experiment visible' : 'next-read-experiment';
            bar.innerHTML = '';

            const label = document.createElement('span');
            label.className = 'label';
            label.textContent = 'NEXT READ';

            const headline = document.createElement('div');
            headline.className = 'headline';
            headline.textContent = nextItem.title;

            const metaRow = document.createElement('div');
            metaRow.className = 'meta-row';

            const hint = document.createElement('span');
            hint.className = 'hint';
            hint.textContent = 'Auto-opens at bottom';

            const progressTrack = document.createElement('div');
            progressTrack.className = 'progress-track';

            const progressFill = document.createElement('div');
            progressFill.className = 'progress-fill';
            progressTrack.appendChild(progressFill);

            const skipLink = document.createElement('a');
            skipLink.className = 'skip-link';
            skipLink.href = nextItem.link;
            skipLink.textContent = 'Skip here';
            skipLink.addEventListener('click', () => {
                triggerPostHogRecording('nav_next_read_click', { destination_url: nextItem.link, source: 'skip_here' });
            });

            const closeBtn = document.createElement('button');
            closeBtn.className = 'close-btn';
            closeBtn.type = 'button';
            closeBtn.setAttribute('aria-label', 'Close next read bar');
            closeBtn.textContent = '×';
            closeBtn.addEventListener('click', () => {
                triggerPostHogRecording('nav_next_read_dismiss');
                sessionStorage.setItem(NEXT_READ_DISMISSED_SESSION_KEY, '1');
                removeBottomTrendingStoryBar();
            });

            metaRow.appendChild(hint);
            metaRow.appendChild(progressTrack);
            metaRow.appendChild(skipLink);
            bar.appendChild(label);
            bar.appendChild(headline);
            bar.appendChild(metaRow);
            bar.appendChild(closeBtn);
            if (!existing) document.body.appendChild(bar);
            syncNextReadExperimentCard();
            bindNextReadExperimentScrollHandlers();
            return;
        }

        bar.className = bottomTrendingVisibleState ? 'visible' : '';

        const label = document.createElement('span');
        label.className = 'label';
        label.textContent = 'NEXT READ';

        const storyLink = document.createElement('a');
        storyLink.className = 'story-link';
        storyLink.href = nextItem.link;
        storyLink.textContent = nextItem.title;
        storyLink.addEventListener('click', () => {
            triggerPostHogRecording('nav_next_read_click', { destination_url: nextItem.link });
        });

        const closeBtn = document.createElement('button');
        closeBtn.className = 'close-btn';
        closeBtn.type = 'button';
        closeBtn.setAttribute('aria-label', 'Close next read bar');
        closeBtn.textContent = '×';
        closeBtn.addEventListener('click', () => {
            triggerPostHogRecording('nav_next_read_dismiss');
            sessionStorage.setItem(NEXT_READ_DISMISSED_SESSION_KEY, '1');
            removeBottomTrendingStoryBar();
        });

        bar.innerHTML = '';
        bar.appendChild(label);
        bar.appendChild(storyLink);
        bar.appendChild(closeBtn);
        if (!existing) document.body.appendChild(bar);

        nextReadSwipePreviewShown = false;
        updateNextReadSwipePreviewContent(nextItem);
        bindNextReadSwipeGestureHandlers();
    }

    async function initBottomTrendingStoryBar() {
        const existing = getBottomTrendingBarElement();
        const currentPath = normalizePath(window.location.pathname);
        const isArticle = isArticlePath(currentPath);

        if (!ENABLE_NEXT_READ || !isArticle) {
            removeBottomTrendingStoryBar();
            clearMobileNextRead();
            return;
        }
        if (sessionStorage.getItem(NEXT_READ_DISMISSED_SESSION_KEY)) {
            removeBottomTrendingStoryBar();
            clearMobileNextRead();
            return;
        }

        if (existing) {
            existing.style.bottom = `${getBottomTrendingBottomOffset()}px`;
        } else {
            addNextReadVisitedPath(currentPath);
        }

        const nextItem = await getNextReadRecommendation(currentPath);
        if (!nextItem) {
            removeBottomTrendingStoryBar();
            clearMobileNextRead();
            return;
        }

        // Mobile keeps the bottom next-read bar off. After the parent pill has
        // stayed visible, the pill row transitions into the recommendation.
        if (isMobileNavViewport()) {
            removeBottomTrendingStoryBar();
            const mobileItems = (nextReadRecommendationItems || []).filter(item => item && item.link && item.title).slice(0, 3);
            mobileNextReadItem = nextItem;
            renderMobileNextReadSlot(mobileItems.length ? mobileItems : [nextItem]);
            bindMobileNextReadScroll();
            if (mobileNextReadScrollWanted && getCurrentScrollTop() >= MOBILE_COMPACT_SHOW_SCROLL_PX) {
                setMobileNextReadActive(true);
                scheduleMobileCompactOffsetSync();
            }
            return;
        }

        clearMobileNextRead();

        if (existing && existing.classList.contains('next-read-stack-experiment')) {
            ensureNextReadStackAdSlot();
            existing.style.bottom = `${getBottomTrendingBottomOffset()}px`;
            syncNextReadStackExperimentCard();
            scheduleBottomTrendingFrameUpdate({ invalidateCaches: true, updateLayout: true });
            return;
        }

        renderBottomTrendingStoryBar(nextItem);
        scheduleBottomTrendingFrameUpdate({ invalidateCaches: true, updateLayout: true });
        bindBottomTrendingBarVisibilityHandlers();
    }

    function invalidateBottomTrendingCaches() {
        bottomTrendingParagraphCache = null;
        bottomTrendingShowThresholdCache = null;
        bottomTrendingHideThresholdCache = null;
        bottomTrendingThresholdViewportWidth = null;
    }

    function getBottomTrendingBottomOffset() {
        if (window.innerWidth <= 767) {
            return isNextReadStackExperimentActive()
                ? BOTTOM_TRENDING_STACK_MOBILE_BOTTOM_OFFSET
                : BOTTOM_TRENDING_MOBILE_BOTTOM_OFFSET;
        }
        return BOTTOM_TRENDING_DESKTOP_BOTTOM_OFFSET;
    }

    function getCurrentScrollTop() {
        return window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0;
    }

    function getMaxScrollableDistance() {
        return Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    }

    function getFirstContentParagraph() {
        if (bottomTrendingParagraphCache && bottomTrendingParagraphCache.isConnected) {
            return bottomTrendingParagraphCache;
        }

        const paragraphs = document.querySelectorAll('main p, article p, .entry-content p, .post-content p, p');
        for (const p of paragraphs) {
            if (!p || !p.isConnected) continue;
            if (p.closest('#village-nav-container, #bottom-trending-story-bar, header, footer, nav')) continue;
            const text = (p.textContent || '').trim();
            if (text.length < 30) continue;
            const style = window.getComputedStyle(p);
            if (style.display === 'none' || style.visibility === 'hidden') continue;
            const rect = p.getBoundingClientRect();
            if (rect.height < 8) continue;
            bottomTrendingParagraphCache = p;
            return p;
        }
        return null;
    }

    function getNextReadDesktopAnchorRect() {
        const primaryColumn = document.querySelector('section.col-md-8');
        if (primaryColumn && primaryColumn.isConnected) {
            const style = window.getComputedStyle(primaryColumn);
            if (style.display !== 'none' && style.visibility !== 'hidden') {
                const rect = primaryColumn.getBoundingClientRect();
                if (rect.width > 0 && rect.height > 0) {
                    const paddingLeft = parseFloat(style.paddingLeft) || 0;
                    const paddingRight = parseFloat(style.paddingRight) || 0;
                    const borderLeft = parseFloat(style.borderLeftWidth) || 0;
                    const borderRight = parseFloat(style.borderRightWidth) || 0;
                    const contentLeft = rect.left + paddingLeft + borderLeft;
                    const contentWidth = Math.max(0, rect.width - paddingLeft - paddingRight - borderLeft - borderRight);
                    if (contentWidth > 0) {
                        return { left: contentLeft, width: contentWidth };
                    }
                }
            }
        }

        // Fallback to first meaningful paragraph if the expected column is unavailable.
        const anchorParagraph = getFirstContentParagraph();
        if (anchorParagraph) {
            return anchorParagraph.getBoundingClientRect();
        }

        return null;
    }

    function applyBottomTrendingBarLayout() {
        const bar = document.getElementById('bottom-trending-story-bar');
        if (!bar) return;
        const isStack = bar.classList.contains('next-read-stack-experiment');

        if (window.innerWidth <= 767) {
            if (bottomTrendingLayoutMode !== 'mobile') {
                bar.style.left = '';
                bar.style.right = '';
                if (!isStack) bar.style.transform = '';
                bar.style.width = '';
                bottomTrendingLayoutMode = 'mobile';
                bottomTrendingLayoutLeft = '';
                bottomTrendingLayoutWidth = '';
            }
            return;
        }

        if (isStack) return;

        const anchorRect = getNextReadDesktopAnchorRect();
        if (!anchorRect) return;
        const maxAllowedWidth = window.innerWidth - 20;
        const width = Math.min(anchorRect.width, maxAllowedWidth);
        const left = Math.max(10, Math.min(anchorRect.left, window.innerWidth - width - 10));
        const widthPx = `${Math.round(width)}px`;
        const leftPx = `${Math.round(left)}px`;

        if (bottomTrendingLayoutMode !== 'desktop' || bottomTrendingLayoutLeft !== leftPx || bottomTrendingLayoutWidth !== widthPx) {
            bar.style.left = leftPx;
            bar.style.right = 'auto';
            bar.style.transform = 'none';
            bar.style.width = widthPx;
            bottomTrendingLayoutMode = 'desktop';
            bottomTrendingLayoutLeft = leftPx;
            bottomTrendingLayoutWidth = widthPx;
        }
    }

    function getNextReadScrollThresholds() {
        const viewportWidth = window.innerWidth;
        if (
            bottomTrendingShowThresholdCache !== null &&
            bottomTrendingHideThresholdCache !== null &&
            bottomTrendingThresholdViewportWidth === viewportWidth
        ) {
            return {
                showPx: bottomTrendingShowThresholdCache,
                hidePx: bottomTrendingHideThresholdCache
            };
        }

        const maxScrollable = getMaxScrollableDistance();
        const showPx = Math.min(maxScrollable, NEXT_READ_MIN_SHOW_SCROLL_PX);
        const defaultHideProgress = 0.22;
        const clampedHideProgress = Math.min(0.95, Math.max(0, NEXT_READ_HIDE_PROGRESS >= 0 ? NEXT_READ_HIDE_PROGRESS : defaultHideProgress));
        const hidePx = Math.min(showPx, Math.max(0, maxScrollable * clampedHideProgress));
        bottomTrendingShowThresholdCache = showPx;
        bottomTrendingHideThresholdCache = hidePx;
        bottomTrendingThresholdViewportWidth = viewportWidth;
        return { showPx, hidePx };
    }

    function updateBottomTrendingBarVisibility() {
        const bar = document.getElementById('bottom-trending-story-bar');
        if (!bar) {
            bottomTrendingVisibleState = false;
            return;
        }

        const { showPx, hidePx } = getNextReadScrollThresholds();
        const currentY = getCurrentScrollTop();
        const isMobileViewport = window.innerWidth <= 767;

        const prevVisible = bottomTrendingVisibleState;
        if (isMobileViewport) {
            // Mobile latch to avoid slow-scroll threshold chattering/jitter.
            if (!bottomTrendingVisibleState && currentY >= showPx) {
                bottomTrendingVisibleState = true;
            } else if (bottomTrendingVisibleState && currentY <= NEXT_READ_MOBILE_HIDE_TOP_PX) {
                bottomTrendingVisibleState = false;
            }
        } else {
            if (!bottomTrendingVisibleState && currentY >= showPx) {
                bottomTrendingVisibleState = true;
            } else if (bottomTrendingVisibleState && currentY <= hidePx) {
                bottomTrendingVisibleState = false;
            }
        }
        bar.classList.toggle('visible', bottomTrendingVisibleState);
    }

    function syncNextReadSwipePreview() {
        if (!ENABLE_NEXT_READ_SWIPE || !isNextReadSwipeExperimentActive()) {
            clearNextReadSwipeState({ hidePreview: true });
            return;
        }

        const bar = getBottomTrendingBarElement();
        if (!bar || !nextReadRecommendationItem || window.innerWidth > 767) {
            clearNextReadSwipeState({ hidePreview: true });
            return;
        }

        updateNextReadSwipePreviewLayout();

        const shouldKeepPreview =
            bar.classList.contains('visible') &&
            (nextReadSwipePreviewPinned || (nextReadSwipeTouchId !== null && isNextReadSwipeEndZoneActive()));

        if (!shouldKeepPreview && nextReadSwipeTouchId === null) {
            clearNextReadSwipeState({ hidePreview: true });
        }
    }

    function scheduleBottomTrendingFrameUpdate({ invalidateCaches = false, updateLayout = false } = {}) {
        if (invalidateCaches) bottomTrendingRafNeedsInvalidate = true;
        if (updateLayout) bottomTrendingRafNeedsLayout = true;
        if (bottomTrendingLayoutRaf) return;
        bottomTrendingLayoutRaf = requestAnimationFrame(() => {
            bottomTrendingLayoutRaf = null;
            if (bottomTrendingRafNeedsInvalidate) {
                invalidateBottomTrendingCaches();
            }
            if (bottomTrendingRafNeedsLayout) {
                applyBottomTrendingBarLayout();
            }
            updateBottomTrendingBarVisibility();
            syncNextReadExperimentCard();
            syncNextReadStackExperimentCard();
            syncNextReadSwipePreview();
            bottomTrendingRafNeedsInvalidate = false;
            bottomTrendingRafNeedsLayout = false;
        });
    }

    function bindBottomTrendingBarVisibilityHandlers() {
        if (bottomTrendingVisibilityHandlersBound) return;
        bottomTrendingVisibilityHandlersBound = true;

        window.addEventListener('scroll', () => {
            scheduleBottomTrendingFrameUpdate();
        }, { passive: true });
        window.addEventListener('resize', () => {
            const widthChanged = Math.abs(window.innerWidth - bottomTrendingLastViewportWidth) > 1;
            bottomTrendingLastViewportWidth = window.innerWidth;
            scheduleBottomTrendingFrameUpdate({ invalidateCaches: widthChanged, updateLayout: widthChanged });
        }, { passive: true });
    }

    function handleScrollLogic() {
        const topRow = document.getElementById('main-top-row');
        if (window.innerWidth <= 990) { 
            topRow.scrollLeft = 0; 
        } else { 
            scrollActiveIntoView(topRow, '.category-pill.active, #comm-container.active'); 
        }

        const activeBottomInner = document.querySelector('.bottom-row.active .bottom-row-inner');
        const savedScroll = sessionStorage.getItem('nav_bottom_scroll');
        const lastCat = sessionStorage.getItem('nav_last_category');
        const currentPath = normalizePath(window.location.pathname);
        const activeParent = resolveActiveParentFromPath(currentPath);
        const currentCat = activeParent ? activeParent.key : 'home';

        if (activeBottomInner) {
            if (currentCat === lastCat && savedScroll) { 
                activeBottomInner.scrollLeft = parseInt(savedScroll); 
            } else { 
                scrollActiveIntoView(activeBottomInner, '.text-link.active'); 
            }
        }
        sessionStorage.setItem('nav_last_category', currentCat);
        const saveScroll = () => {
            const row = document.querySelector('.bottom-row.active .bottom-row-inner');
            if (row) sessionStorage.setItem('nav_bottom_scroll', row.scrollLeft);
        };
        document.querySelectorAll('.bottom-row-inner').forEach(r => {
            r.addEventListener('scroll', saveScroll);
            // Update fade effects on scroll (mobile and tablet)
            if (window.innerWidth <= 991) {
                r.addEventListener('scroll', () => updateScrollFades(r), { passive: true });
            }
        });
    }

    function scrollActiveIntoView(container, selector) {
        if (!container) return;
        const activeEl = container.querySelector(selector);
        if (activeEl) container.scrollLeft = activeEl.offsetLeft - (container.offsetWidth / 2) + (activeEl.offsetWidth / 2);
    }

    function normalizePath(path) {
        if (!path) return '/';
        const normalized = path.replace(/\/+$/, '');
        return normalized || '/';
    }

    function isPathMatch(currentPath, routePath) {
        if (!currentPath || !routePath) return false;
        const current = currentPath.toLowerCase();
        const route = routePath.toLowerCase();
        return current === route || current.startsWith(`${route}/`);
    }

    function resolveActiveParentFromPath(currentPath) {
        const obitCommunityOverride = OBITUARY_COMMUNITY_PARENT_OVERRIDES.find(override => isPathMatch(currentPath, override.path));
        if (obitCommunityOverride) {
            return { type: 'community', key: obitCommunityOverride.communityKey, routePath: obitCommunityOverride.path };
        }
        const newsCommunityOverride = COMMUNITY_NEWS_PATH_OVERRIDES.find(override => isPathMatch(currentPath, override.path));
        if (newsCommunityOverride) {
            return { type: 'community', key: newsCommunityOverride.communityKey, routePath: newsCommunityOverride.path };
        }

        const candidates = [];

        // Category routes (e.g., /obituaries/*)
        Object.entries(routes.categories).forEach(([key, url]) => {
            try {
                const routePath = normalizePath(new URL(url).pathname);
                if (isPathMatch(currentPath, routePath)) {
                    candidates.push({ type: 'category', key, routePath });
                }
            } catch (_) { /* ignore malformed URLs */ }
        });

        // Category child-link routes (e.g., /north/local-sports should still activate Sports)
        Object.entries(routes.categoryLinks).forEach(([key, links]) => {
            if (!routes.categories[key] || !Array.isArray(links)) return;
            links.forEach(link => {
                try {
                    const routePath = normalizePath(new URL(link.url).pathname);
                    if (isPathMatch(currentPath, routePath)) {
                        candidates.push({ type: 'category', key, routePath });
                    }
                } catch (_) { /* ignore malformed URLs */ }
            });
        });

        // Community routes (e.g., /regina-today/*)
        Object.entries(routes.communities).forEach(([key, url]) => {
            if (key === 'all') return;
            try {
                const routePath = normalizePath(new URL(url).pathname);
                if (isPathMatch(currentPath, routePath)) {
                    candidates.push({ type: 'community', key, routePath });
                }
            } catch (_) { /* ignore malformed URLs */ }
        });

        if (!candidates.length) return null;

        // Longest matching route path wins (most specific mapping)
        candidates.sort((a, b) => b.routePath.length - a.routePath.length);
        return candidates[0];
    }

    // Function to update fade effects based on scroll position
    // Uses fixed overlay divs that stay at viewport edges
    const fadeOverlays = new Map(); // Store overlays for each element
    const desktopChildScrollOverlays = new Map(); // Store desktop child row fades/arrows
    
    // Cleanup function to remove overlays for elements no longer in DOM
    function cleanupFadeOverlays() {
        fadeOverlays.forEach((overlays, element) => {
            if (!document.contains(element)) {
                // Element was removed from DOM, clean up its overlays
                if (overlays.left && overlays.left.parentNode) {
                    overlays.left.remove();
                }
                if (overlays.right && overlays.right.parentNode) {
                    overlays.right.remove();
                }
                fadeOverlays.delete(element);
            }
        });
    }
    
    function updateScrollFades(element) {
        // Only apply fade effects on mobile and tablet (up to 991px), not desktop
        if (!element || window.innerWidth > 991) {
            // Clean up overlays on desktop (above 991px)
            if (fadeOverlays.has(element)) {
                const overlays = fadeOverlays.get(element);
                if (overlays.left) overlays.left.remove();
                if (overlays.right) overlays.right.remove();
                fadeOverlays.delete(element);
            }
            return;
        }
        // Apply fade effects on mobile (up to 767px) and tablet (768px-991px)
        
        const scrollLeft = element.scrollLeft;
        const scrollWidth = element.scrollWidth;
        const clientWidth = element.clientWidth;
        const canScrollLeft = scrollLeft > 0;
        const canScrollRight = scrollLeft < scrollWidth - clientWidth - 1; // -1 for rounding
        
        // Get or create overlay divs
        let overlays = fadeOverlays.get(element);
        if (!overlays) {
            const leftOverlay = document.createElement('div');
            leftOverlay.className = 'scroll-fade-overlay fade-left';
            const rightOverlay = document.createElement('div');
            rightOverlay.className = 'scroll-fade-overlay fade-right';
            element.parentNode.appendChild(leftOverlay);
            element.parentNode.appendChild(rightOverlay);
            overlays = { left: leftOverlay, right: rightOverlay };
            fadeOverlays.set(element, overlays);
        }
        
        // Update position relative to the scrollable row's parent container
        const overlayWidth = 40;
        overlays.left.style.top = `${element.offsetTop}px`;
        overlays.left.style.left = `${element.offsetLeft}px`;
        overlays.left.style.height = `${element.clientHeight}px`;
        overlays.left.style.bottom = 'auto';
        overlays.left.style.right = 'auto';

        overlays.right.style.top = `${element.offsetTop}px`;
        overlays.right.style.left = `${element.offsetLeft + element.clientWidth - overlayWidth}px`;
        overlays.right.style.height = `${element.clientHeight}px`;
        overlays.right.style.bottom = 'auto';
        overlays.right.style.right = 'auto';
        
        // Show/hide based on scroll position
        overlays.left.classList.toggle('visible', canScrollLeft);
        overlays.right.classList.toggle('visible', canScrollRight);

        if (window.DEBUG_FADES) {
            console.log('[FADE DEBUG]', {
                element: element.className || element.id || 'unknown',
                scrollLeft,
                scrollWidth,
                clientWidth,
                canScrollLeft,
                canScrollRight,
                leftVisible: overlays.left.classList.contains('visible'),
                rightVisible: overlays.right.classList.contains('visible')
            });
        }
    }

    function ensureDesktopChildScrollElements(row) {
        if (window.innerWidth <= 990) return null;
        if (!row) return null;
        const bottomRow = row.closest('.bottom-row');
        if (!bottomRow) return null;

        let controls = desktopChildScrollOverlays.get(row);
        if (!controls) {
            const leftFade = document.createElement('div');
            leftFade.className = 'desktop-child-scroll-fade fade-left';

            const rightFade = document.createElement('div');
            rightFade.className = 'desktop-child-scroll-fade fade-right';

            const leftArrow = document.createElement('button');
            leftArrow.type = 'button';
            leftArrow.className = 'desktop-child-scroll-arrow scroll-left';
            leftArrow.setAttribute('aria-label', 'Scroll child menu left');
            leftArrow.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.4 4.6 8 12l7.4 7.4-1.4 1.4L5.2 12 14 3.2z"/></svg>';

            const rightArrow = document.createElement('button');
            rightArrow.type = 'button';
            rightArrow.className = 'desktop-child-scroll-arrow scroll-right';
            rightArrow.setAttribute('aria-label', 'Scroll child menu right');
            rightArrow.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8.6 19.4 7.4-7.4-7.4-7.4L10 3.2 18.8 12 10 20.8z"/></svg>';

            leftArrow.addEventListener('click', (e) => {
                e.preventDefault();
                row.scrollBy({ left: -220, behavior: 'smooth' });
            });
            rightArrow.addEventListener('click', (e) => {
                e.preventDefault();
                row.scrollBy({ left: 220, behavior: 'smooth' });
            });

            row.addEventListener('scroll', () => updateDesktopChildScrollControls(row), { passive: true });

            bottomRow.appendChild(leftFade);
            bottomRow.appendChild(rightFade);
            bottomRow.appendChild(leftArrow);
            bottomRow.appendChild(rightArrow);

            controls = { leftFade, rightFade, leftArrow, rightArrow };
            desktopChildScrollOverlays.set(row, controls);
        }

        return controls;
    }

    function updateDesktopChildScrollControls(row) {
        if (!row) return;
        const controls = ensureDesktopChildScrollElements(row);
        if (!controls) return;

        const bottomRow = row.closest('.bottom-row');
        const isDesktop = window.innerWidth > 990;
        const isVisible = bottomRow && bottomRow.classList.contains('active') && getComputedStyle(bottomRow).display !== 'none';
        const hasOverflow = row.scrollWidth > row.clientWidth + 1;
        const canScrollLeft = row.scrollLeft > 1;
        const canScrollRight = row.scrollLeft < row.scrollWidth - row.clientWidth - 1;
        const showControls = isDesktop && isVisible && hasOverflow;

        controls.leftFade.classList.toggle('visible', showControls && canScrollLeft);
        controls.rightFade.classList.toggle('visible', showControls && canScrollRight);
        controls.leftArrow.classList.toggle('visible', showControls && canScrollLeft);
        controls.rightArrow.classList.toggle('visible', showControls && canScrollRight);
    }

    function updateAllDesktopChildScrollControls() {
        document.querySelectorAll('.bottom-row-inner.hide-scrollbar').forEach(row => {
            updateDesktopChildScrollControls(row);
        });
    }

    function cleanupDesktopChildScrollOverlays() {
        desktopChildScrollOverlays.forEach((controls, row) => {
            if (controls.leftFade && controls.leftFade.parentNode) controls.leftFade.remove();
            if (controls.rightFade && controls.rightFade.parentNode) controls.rightFade.remove();
            if (controls.leftArrow && controls.leftArrow.parentNode) controls.leftArrow.remove();
            if (controls.rightArrow && controls.rightArrow.parentNode) controls.rightArrow.remove();
        });
        desktopChildScrollOverlays.clear();
    }

    let desktopChildControlsRaf = null;
    let desktopChildControlsTimeout = null;
    function requestDesktopChildScrollControlsUpdate() {
        if (window.innerWidth <= 990) {
            cleanupDesktopChildScrollOverlays();
            return;
        }
        // Immediate pass for already-settled layouts
        updateAllDesktopChildScrollControls();

        if (desktopChildControlsRaf) {
            cancelAnimationFrame(desktopChildControlsRaf);
        }
        if (desktopChildControlsTimeout) {
            clearTimeout(desktopChildControlsTimeout);
        }
        // Follow-up pass for show/hide and reflow transitions
        desktopChildControlsRaf = requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                updateAllDesktopChildScrollControls();
                desktopChildControlsRaf = null;
            });
        });

        // Safety retry after transition/paint timing edge-cases (menu hide/show)
        desktopChildControlsTimeout = setTimeout(() => {
            updateAllDesktopChildScrollControls();
            desktopChildControlsTimeout = null;
        }, 180);
    }

    // Function to align bottom-row-inner with the leftmost parent pill on mobile and tablet
    function alignBottomRowWithActivePill() {
        if (window.innerWidth > 990) return; // Only run on mobile and tablet
        
        const topRow = document.getElementById('main-top-row');
        const leftmostPill = topRow != null ? topRow.firstElementChild : null;
        const activeBottomRow = document.querySelector('.bottom-row.active .bottom-row-inner');
        
        if (leftmostPill && activeBottomRow) {
            // Keep child row anchored to the first pill's content start, independent of active-pill order.
            const pillLeft = Math.max(0, leftmostPill.offsetLeft || 0);
            activeBottomRow.style.paddingLeft = `${pillLeft}px`;
        }
    }

    function isCommunityOverlayDismissed() {
        try {
            return localStorage.getItem(COMMUNITY_OVERLAY_DISMISS_KEY) === '1';
        } catch (error) {
            return false;
        }
    }

    function isCommunityOverlaySeenInSession() {
        try {
            return sessionStorage.getItem(COMMUNITY_OVERLAY_SEEN_SESSION_KEY) === '1';
        } catch (error) {
            return false;
        }
    }

    function markCommunityOverlaySeenInSession() {
        try {
            sessionStorage.setItem(COMMUNITY_OVERLAY_SEEN_SESSION_KEY, '1');
        } catch (error) {
            // Ignore session storage failures.
        }
    }

    function dismissCommunityOverlay() {
        triggerPostHogRecording('nav_community_overlay_dismiss');
        try {
            localStorage.setItem(COMMUNITY_OVERLAY_DISMISS_KEY, '1');
        } catch (error) {
            // Ignore storage failures and just hide this session's overlay.
        }
        updateCommunityOverlayVisibility();
    }

    function closeCommunityOverlayForPage() {
        communityOverlayClosedThisPage = true;
        if (communityOverlayEl) {
            communityOverlayEl.classList.remove('visible');
        }
    }

    function ensureCommunityOverlay() {
        // "Find your community" overlay disabled.
        return null;
    }

    function updateCommunityOverlayVisibility() {
        // "Find your community" overlay disabled; nothing to render or update.
    }

    // Function to update icon colors for active pills on mobile (optimized)
    function updateActiveIconColors() {
        if (window.innerWidth > 990) return; // Only run on mobile
        
        // Update active pills to white
        document.querySelectorAll('.category-pill.active .category-icon path, #comm-container.active .category-icon path').forEach(path => {
            const currentFill = path.getAttribute('fill');
            if (currentFill !== 'white') {
                path.setAttribute('fill', 'white');
            }
        });
        
        // Restore solid fill for pills that were just deactivated (fill is white but pill is not active)
        document.querySelectorAll('.category-pill:not(.active) .category-icon path, #comm-container:not(.active) .category-icon path').forEach(path => {
            if (path.getAttribute('fill') === 'white') {
                const dataFill = path.getAttribute('data-fill');
                if (dataFill) path.setAttribute('fill', dataFill);
            }
        });
    }

    function pinMobilePillOrder() {
        if (window.innerWidth > 990) return;
        const topRow = document.getElementById('main-top-row');
        const commContainer = document.getElementById('comm-container');
        if (!topRow || !commContainer) return;

        const path = normalizePath(window.location.pathname);
        const home = document.getElementById('home-trigger');
        if ((path === '/' || path === '') && home) {
            if (topRow.firstElementChild !== home) topRow.prepend(home);
            if (home.nextElementSibling !== commContainer) {
                home.insertAdjacentElement('afterend', commContainer);
            }
            return;
        }

        // Keep the current parent pinned first. Communities stays next unless it is the current parent.
        const activePill = topRow.querySelector('.category-pill.active:not(#home-trigger), #comm-container.active');
        if (activePill) {
            if (topRow.firstElementChild !== activePill) {
                topRow.prepend(activePill);
            }
            if (activePill !== commContainer && activePill.nextElementSibling !== commContainer) {
                activePill.insertAdjacentElement('afterend', commContainer);
            }
            return;
        }

        if (topRow.firstElementChild !== commContainer) {
            topRow.prepend(commContainer);
        }
    }

    function getArticleBreadcrumb() {
        return document.querySelector('ol.nav.nav-horizontal.nav-breadcrumb');
    }

    function restoreArticleBreadcrumb() {
        const breadcrumb = getArticleBreadcrumb();
        if (!breadcrumb) return;
        breadcrumb.hidden = false;
        breadcrumb.style.removeProperty('display');
        document.documentElement.classList.remove('vm-nav-mobile-breadcrumb-replaced');
    }

    function restoreDesktopChildRows() {
        const wrapper = document.querySelector('#village-nav-container .nav-content-wrapper');
        const host = document.getElementById('village-nav-mobile-child-host');
        if (wrapper && mobileChildRowsHome) {
            mobileChildRowsHome.forEach(row => {
                if (row && row.parentNode !== wrapper) wrapper.appendChild(row);
            });
        } else if (wrapper && host) {
            host.querySelectorAll('.bottom-row').forEach(row => wrapper.appendChild(row));
        }
        if (host) host.remove();
        restoreArticleBreadcrumb();
        document.documentElement.classList.remove('vm-nav-mobile-child-divorced');
    }

    function bindMobileChildHostClicks(host) {
        if (!host || host.dataset.childClickBound === '1') return;
        host.dataset.childClickBound = '1';
        host.addEventListener('click', (e) => {
            const childLink = e.target && e.target.closest ? e.target.closest('.bottom-row .text-link') : null;
            if (!childLink) return;
            triggerPostHogRecording('nav_child_link_click', {
                href: childLink.href || '',
                link_text: (childLink.textContent && childLink.textContent.trim) ? childLink.textContent.trim() : ''
            });
        });
    }

    function relocateMobileChildRows() {
        const container = document.getElementById('village-nav-container');
        const wrapper = container ? container.querySelector('.nav-content-wrapper') : null;
        const header = getSiteHeader();
        if (!container || !wrapper) return;

        restoreArticleBreadcrumb();
        const hideStyle = document.getElementById('vm-nav-mobile-breadcrumb-hide');
        if (hideStyle) hideStyle.remove();

        if (!mobileChildRowsHome) {
            mobileChildRowsHome = Array.from(wrapper.querySelectorAll('.bottom-row'));
            if (!mobileChildRowsHome.length) {
                mobileChildRowsHome = Array.from(document.querySelectorAll('#village-nav-mobile-child-host .bottom-row'));
            }
        }

        // Always take the child row out of the fixed header on mobile so it
        // sits inline at the top of the page and scrolls away with the content.
        let host = document.getElementById('village-nav-mobile-child-host');
        if (!host) {
            host = document.createElement('div');
            host.id = 'village-nav-mobile-child-host';
        }
        bindMobileChildHostClicks(host);
        const bodyContainer = document.getElementById('body-container');
        const bodyContainerIsFlow = !!(bodyContainer && header && !header.contains(bodyContainer) && !elementIsPinned(bodyContainer));
        if (bodyContainerIsFlow) {
            if (bodyContainer.firstElementChild !== host) {
                bodyContainer.insertAdjacentElement('afterbegin', host);
            }
            host.style.removeProperty('margin-top');
        } else if (header) {
            if (header.nextElementSibling !== host) {
                header.insertAdjacentElement('afterend', host);
            }
        } else if (bodyContainer && bodyContainer.firstElementChild !== host) {
            bodyContainer.insertAdjacentElement('afterbegin', host);
        }
        mobileChildRowsHome.forEach(row => {
            if (row && row.parentNode !== host) host.appendChild(row);
        });
        document.documentElement.classList.add('vm-nav-mobile-child-divorced');
    }

    function ensureMobileNavSwap() {
        const container = document.getElementById('village-nav-container');
        if (!container) return null;
        let swap = document.getElementById('mobile-nav-swap');
        if (!swap) {
            swap = document.createElement('div');
            swap.id = 'mobile-nav-swap';
            container.appendChild(swap);
        }
        const context = document.getElementById('mobile-context-nav');
        if (context && context.parentNode !== swap) swap.appendChild(context);
        const slot = document.getElementById('mobile-next-read-slot');
        if (slot && slot.parentNode !== swap) swap.appendChild(slot);
        return swap;
    }

    function ensureMobileNextReadSlot() {
        const swap = ensureMobileNavSwap();
        if (!swap) return null;
        let slot = document.getElementById('mobile-next-read-slot');
        if (!slot) {
            slot = document.createElement('div');
            slot.id = 'mobile-next-read-slot';
            slot.setAttribute('aria-live', 'polite');
            swap.appendChild(slot);
        } else if (slot.parentNode !== swap) {
            swap.appendChild(slot);
        }
        return slot;
    }

    function syncMobileNavSwapHeight() {
        const swap = ensureMobileNavSwap();
        const container = document.getElementById('village-nav-container');
        if (!swap || !container || !isMobileNavViewport()) return;
        const nextRead = container.classList.contains('mobile-next-read-active');
        const target = nextRead
            ? document.getElementById('mobile-next-read-slot')
            : document.getElementById('mobile-context-nav');
        const height = target && target.scrollHeight ? target.scrollHeight : 0;
        if (swap.style.height !== height + 'px') swap.style.height = height + 'px';
    }

    function getMobileActiveParentPill() {
        return document.querySelector('#main-top-row .category-pill.active:not(#home-trigger), #main-top-row #comm-container.active');
    }

    const MOBILE_PARENT_SWITCHER_ITEMS = [
        { key: 'obituaries', label: 'Obituaries' },
        { key: 'sports', label: 'Sports' },
        { key: 'agriculture', label: 'Agriculture' },
        { key: 'opinions', label: 'Opinion' },
        { key: 'crime', label: 'Crime' },
        { key: 'more', label: 'More' }
    ];
    let mobileParentSwitcherBound = false;

    function getMobileCurrentParentKey() {
        const active = getMobileActiveParentPill();
        if (!active) return '';
        if (active.id === 'comm-container') {
            const path = normalizePath(window.location.pathname);
            const community = resolveActiveParentFromPath(path);
            return community && community.type === 'community' ? community.key : 'communities';
        }
        return active.dataset.category || '';
    }

    function ensureMobileParentCarets() {
        document.querySelectorAll('#main-top-row .category-pill .dropdown-arrow-icon').forEach(icon => icon.remove());
    }

    function closeMobileParentSwitcher() {
        const switcher = document.getElementById('mobile-parent-switcher');
        if (switcher) switcher.classList.remove('open');
    }

    function ensureMobileParentSwitcher() {
        const container = document.getElementById('village-nav-container');
        if (!container) return null;
        let switcher = document.getElementById('mobile-parent-switcher');
        if (!switcher) {
            switcher = document.createElement('div');
            switcher.id = 'mobile-parent-switcher';
            container.appendChild(switcher);
        }
        if (!mobileParentSwitcherBound) {
            mobileParentSwitcherBound = true;
            document.addEventListener('click', (e) => {
                const open = document.getElementById('mobile-parent-switcher');
                if (!open || !open.classList.contains('open')) return;
                if (e.target.closest && (e.target.closest('#mobile-parent-switcher') || e.target.closest('#comm-container') || e.target.closest('#main-top-row .active'))) return;
                closeMobileParentSwitcher();
            });
        }
        return switcher;
    }

    function renderMobileParentSwitcher() {
        const switcher = ensureMobileParentSwitcher();
        if (!switcher) return;
        const currentKey = getMobileCurrentParentKey();
        const currentCommunity = resolveActiveParentFromPath(normalizePath(window.location.pathname));
        const communityKey = currentCommunity && currentCommunity.type === 'community' ? currentCommunity.key : '';
        switcher.innerHTML = '';
        const onCommunityPage = !!(currentCommunity && currentCommunity.type === 'community');
        const browsingParents = !getMobileActiveParentPill();
        if (onCommunityPage || browsingParents) {
            const pillRow = document.createElement('div');
            pillRow.className = 'mobile-community-pills';
            routes.communityLinks.communities.forEach(link => {
                if (communityKey && link.key === communityKey) return;
                const anchor = document.createElement('a');
                anchor.href = link.url;
                anchor.textContent = link.text;
                if (link.external) {
                    anchor.target = '_blank';
                    anchor.rel = 'noopener';
                }
                anchor.addEventListener('click', () => {
                    triggerPostHogRecording('nav_parent_item_click', { community: link.key });
                });
                pillRow.appendChild(anchor);
            });
            switcher.appendChild(pillRow);
            if (browsingParents) return;
        }
        MOBILE_PARENT_SWITCHER_ITEMS.forEach(item => {
            if (item.key === currentKey) return;
            const button = document.createElement('button');
            button.type = 'button';
            button.textContent = item.label;
            button.addEventListener('click', () => {
                closeMobileParentSwitcher();
                if (item.key === 'more') {
                    const burger = document.querySelector('.navbt-burg');
                    if (burger) burger.click();
                    return;
                }
                triggerPostHogRecording('nav_parent_item_click', { category: item.key });
                window.location.href = routes.categories[item.key];
            });
            switcher.appendChild(button);
        });

        const communitiesButton = document.createElement('button');
        communitiesButton.type = 'button';
        communitiesButton.className = 'mobile-parent-communities';
        communitiesButton.innerHTML = '<span>Communities</span><span aria-hidden="true">›</span>';
        const communityList = document.createElement('div');
        communityList.className = 'mobile-community-list';
        routes.communityLinks.communities.forEach(link => {
            if (communityKey && link.key === communityKey) return;
            const anchor = document.createElement('a');
            anchor.href = link.url;
            anchor.textContent = link.text;
            if (link.external) {
                anchor.target = '_blank';
                anchor.rel = 'noopener';
            }
            anchor.addEventListener('click', () => {
                triggerPostHogRecording('nav_parent_item_click', { community: link.key });
            });
            communityList.appendChild(anchor);
        });
        communitiesButton.addEventListener('click', (e) => {
            e.stopPropagation();
            communityList.classList.toggle('open');
        });
        if (!onCommunityPage) {
            switcher.appendChild(communitiesButton);
            switcher.appendChild(communityList);
        }
    }

    function toggleMobileParentSwitcher() {
        if (!isMobileNavViewport()) return;
        const switcher = ensureMobileParentSwitcher();
        if (!switcher) return;
        const willOpen = !switcher.classList.contains('open');
        if (willOpen) {
            renderMobileParentSwitcher();
            switcher.classList.add('open');
            triggerPostHogRecording('nav_communities_dropdown_open');
        } else {
            closeMobileParentSwitcher();
        }
    }

    function prepareMobileParentChildRow() {
        restoreDesktopChildRows();
        const container = document.getElementById('village-nav-container');
        const showParents = !getMobileActiveParentPill();
        if (container) container.classList.toggle('mobile-show-parents', showParents);
        ensureMobileParentCarets();
        ensureMobileParentSwitcher();
    }

    function clearMobileHomepageParent() {
        const path = normalizePath(window.location.pathname);
        if (path !== '/' && path !== '') return;
        const home = document.getElementById('home-trigger');
        const commContainer = document.getElementById('comm-container');
        if (home && home.classList.contains('active') && commContainer) {
            commContainer.classList.remove('active');
            const label = document.getElementById('community-label');
            if (label) label.textContent = 'Communities';
        }
        const defaultRow = document.getElementById('category-default');
        if (defaultRow) defaultRow.classList.remove('active');
        const container = document.getElementById('village-nav-container');
        if (container) container.classList.remove('mobile-show-parents');
        closeMobileParentSwitcher();
    }

    function setMobileNextReadExpanded(expanded) {
        mobileNextReadExpanded = !!expanded && mobileNextReadItems.length > 1;
        const slot = document.getElementById('mobile-next-read-slot');
        if (!slot) return;
        slot.classList.toggle('expanded', mobileNextReadExpanded);
        const toggle = slot.querySelector('.next-read-toggle');
        if (toggle) {
            toggle.setAttribute('aria-expanded', mobileNextReadExpanded ? 'true' : 'false');
            toggle.setAttribute('aria-label', mobileNextReadExpanded ? 'Collapse next reads' : 'Show all next reads');
        }
        syncMobileNavSwapHeight();
        scheduleMobileCompactOffsetSync(true);
    }

    function renderMobileNextReadSlot(items) {
        const slot = ensureMobileNextReadSlot();
        const list = Array.isArray(items) ? items.filter(item => item && item.link && item.title).slice(0, 3) : [];
        if (!slot || !list.length) return;
        mobileNextReadItems = list;
        mobileNextReadItem = list[0];
        mobileNextReadExpanded = false;
        slot.classList.remove('expanded');
        slot.innerHTML = '';
        const label = document.createElement('span');
        label.className = 'label';
        label.textContent = 'NEXT READ';
        const listEl = document.createElement('div');
        listEl.className = 'next-read-list';
        list.forEach(item => {
            const storyLink = document.createElement('a');
            storyLink.className = 'story-link';
            storyLink.href = item.link;
            storyLink.textContent = item.title;
            storyLink.addEventListener('click', () => {
                triggerPostHogRecording('nav_next_read_click', { destination_url: item.link, source: 'mobile_pill_slot' });
            });
            listEl.appendChild(storyLink);
        });
        slot.appendChild(label);
        slot.appendChild(listEl);
        if (list.length > 1) {
            const toggle = document.createElement('button');
            toggle.type = 'button';
            toggle.className = 'next-read-toggle';
            toggle.setAttribute('aria-expanded', 'false');
            toggle.setAttribute('aria-label', 'Show all next reads');
            toggle.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
            toggle.addEventListener('click', (event) => {
                event.preventDefault();
                event.stopPropagation();
                setMobileNextReadExpanded(!mobileNextReadExpanded);
            });
            slot.appendChild(toggle);
        }
        syncMobileNavSwapHeight();
    }

    function setMobileNextReadActive(active) {
        const container = document.getElementById('village-nav-container');
        if (!container) return;
        const shouldShow = !!active && mobileNextReadItems.length > 0 && isMobileNavViewport();
        const changed = container.classList.contains('mobile-next-read-active') !== shouldShow;
        container.classList.toggle('mobile-next-read-active', shouldShow);
        if (!shouldShow && mobileNextReadExpanded) setMobileNextReadExpanded(false);
        if (changed) {
            syncMobileNavSwapHeight();
            scheduleMobileCompactOffsetSync(true);
        }
    }

    function scheduleMobileCompactOffsetSync(animate) {
        syncBodyContainerTopOffset(!!animate);
        if (mobileCompactOffsetTimer) window.clearTimeout(mobileCompactOffsetTimer);
        mobileCompactOffsetTimer = window.setTimeout(() => {
            mobileCompactOffsetTimer = 0;
            syncMobileNavSwapHeight();
            syncBodyContainerTopOffset(!!animate);
        }, 340);
    }

    function setMobileParentPillOnly(active) {
        const container = document.getElementById('village-nav-container');
        if (!container) return;
        mobileCompactScrollWanted = !!active && isMobileNavViewport();
        const shouldShow = mobileCompactScrollWanted && !!getMobileActiveParentPill();
        container.classList.toggle('mobile-parent-pill-only', shouldShow);
        setMobileNextReadActive(mobileNextReadScrollWanted);
        scheduleMobileCompactOffsetSync();
    }

    function handleMobileNextReadScroll() {
        if (!isMobileNavViewport()) {
            mobileCompactScrollWanted = false;
            mobileNextReadScrollWanted = false;
            setMobileParentPillOnly(false);
            mobileNextReadLastScrollY = getCurrentScrollTop();
            return;
        }
        const currentY = getCurrentScrollTop();
        const delta = currentY - mobileNextReadLastScrollY;
        mobileNextReadLastScrollY = currentY;
        if (currentY < MOBILE_COMPACT_SHOW_SCROLL_PX || !isArticlePath(normalizePath(window.location.pathname))) {
            mobileCompactScrollWanted = false;
            mobileNextReadScrollWanted = false;
            setMobileNextReadActive(false);
            closeMobileParentSwitcher();
            scheduleMobileCompactOffsetSync(true);
            return;
        }
        if (delta > 4) {
            mobileNextReadScrollWanted = true;
        } else if (delta < -4) {
            mobileNextReadScrollWanted = false;
        }
        setMobileNextReadActive(mobileNextReadScrollWanted);
        if (mobileNextReadScrollWanted) closeMobileParentSwitcher();
    }

    function bindMobileNextReadScroll() {
        if (mobileNextReadScrollBound) return;
        mobileNextReadScrollBound = true;
        mobileNextReadLastScrollY = getCurrentScrollTop();
        window.addEventListener('scroll', handleMobileNextReadScroll, { passive: true });
    }

    let mobileChildFlowRefreshBound = false;
    function bindMobileChildFlowRefresh() {
        if (mobileChildFlowRefreshBound) return;
        mobileChildFlowRefreshBound = true;
        window.addEventListener('load', () => {
            if (isMobileNavViewport()) syncMobileNavLayout();
        });
    }

    function clearMobileNextRead() {
        mobileNextReadItem = null;
        mobileNextReadItems = [];
        mobileNextReadExpanded = false;
        setMobileNextReadActive(false);
        const slot = document.getElementById('mobile-next-read-slot');
        if (slot) {
            slot.classList.remove('expanded');
            slot.innerHTML = '';
        }
        syncMobileNavSwapHeight();
    }

    function clearMobileParentPillOnly() {
        mobileCompactScrollWanted = false;
        mobileNextReadScrollWanted = false;
        setMobileParentPillOnly(false);
    }

    function getMobilePageKind() {
        const path = normalizePath(window.location.pathname);
        if (path === '/' || path === '') return 'home';
        if (isArticlePath(path)) return 'article';
        return 'category';
    }

    function clearMobileContextNav() {
        const container = document.getElementById('village-nav-container');
        if (container) {
            container.classList.remove('mobile-context-active');
            container.classList.remove('mobile-category-context');
        }
        const row = document.getElementById('mobile-context-nav');
        if (row) row.innerHTML = '';
    }

    function contextPillIcon(kind) {
        if (kind === 'copy') return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.07 0l1.41-1.41a5 5 0 0 0-7.07-7.07L10 5.93"/><path d="M14 11a5 5 0 0 0-7.07 0L5.5 12.43a5 5 0 0 0 7.07 7.07L14 18.07"/></svg>';
        if (kind === 'mail') return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>';
        if (kind === 'back') return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>';
        return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h10"/></svg>';
    }

    function getContextNewsletterUrl() {
        const parent = resolveActiveParentFromPath(normalizePath(window.location.pathname));
        if (parent && parent.type === 'community') {
            const row = document.getElementById('community-' + parent.key);
            const link = row ? Array.from(row.querySelectorAll('a')).find(a => /newsletter/i.test(a.textContent || '')) : null;
            if (link && link.href) return link.href;
        }
        return base + '/newsletters';
    }

    function getContextCategoryTarget() {
        const parent = resolveActiveParentFromPath(normalizePath(window.location.pathname));
        if (parent && parent.type === 'community') {
            const name = COMMUNITY_DISPLAY_NAMES[parent.key] || 'Community';
            return { label: 'More ' + name, href: routes.communities[parent.key] || base + '/' };
        }
        if (parent && parent.type === 'category' && routes.categories[parent.key]) {
            const labels = { sports: 'Sports', obituaries: 'Obituaries', agriculture: 'Agriculture', opinions: 'Opinion', crime: 'Crime' };
            return { label: 'More ' + (labels[parent.key] || 'Section'), href: routes.categories[parent.key] };
        }
        const parentPath = getParentPath(window.location.pathname);
        return { label: 'More Section', href: parentPath || '/' };
    }

    function getCategoryParentLabel() {
        const parent = resolveActiveParentFromPath(normalizePath(window.location.pathname));
        if (parent && parent.type === 'community') {
            return COMMUNITY_DISPLAY_NAMES[parent.key] || 'Community';
        }
        if (parent && parent.type === 'category') {
            const labels = { sports: 'Sports', obituaries: 'Obituaries', agriculture: 'Agriculture', opinions: 'Opinion', crime: 'Crime' };
            return labels[parent.key] || 'Section';
        }
        return '';
    }

    function getCategoryContextLinks() {
        const activeRow = document.querySelector('.bottom-row.active');
        const links = activeRow ? Array.from(activeRow.querySelectorAll('a.text-link')) : [];
        const seen = new Set();
        return links.filter(link => {
            if (!link.href || seen.has(link.href)) return false;
            seen.add(link.href);
            return true;
        });
    }

    function getCurrentCategoryChildLink(links) {
        const path = normalizePath(window.location.pathname);
        let best = null;
        let bestLength = -1;
        links.forEach(link => {
            try {
                const linkUrl = new URL(link.href);
                if (linkUrl.origin !== window.location.origin) return;
                const linkPath = normalizePath(linkUrl.pathname);
                if (isPathMatch(path, linkPath) && linkPath.length > bestLength) {
                    best = link;
                    bestLength = linkPath.length;
                }
            } catch (_) { /* ignore malformed URLs */ }
        });
        return best;
    }

    function renderMobileContextNav() {
        const container = document.getElementById('village-nav-container');
        if (!container || !isMobileNavViewport()) return;
        let row = document.getElementById('mobile-context-nav');
        if (!row) {
            row = document.createElement('div');
            row.id = 'mobile-context-nav';
            const swap = ensureMobileNavSwap();
            (swap || container).appendChild(row);
        }
        const kind = getMobilePageKind();
        row.innerHTML = '';
        container.classList.remove('mobile-category-context');
        if (kind === 'home') {
            container.classList.remove('mobile-context-active');
            syncMobileNavSwapHeight();
            return;
        }
        container.classList.add('mobile-context-active');
        container.classList.remove('mobile-show-parents');
        closeMobileParentSwitcher();

        if (kind === 'article') {
            const copy = document.createElement('button');
            copy.type = 'button';
            copy.className = 'context-pill';
            copy.innerHTML = contextPillIcon('copy') + '<span>Copy link</span>';
            copy.addEventListener('click', async () => {
                const label = copy.querySelector('span');
                try {
                    if (navigator.clipboard && navigator.clipboard.writeText) {
                        await navigator.clipboard.writeText(window.location.href);
                    } else {
                        const input = document.createElement('input');
                        input.value = window.location.href;
                        document.body.appendChild(input);
                        input.select();
                        document.execCommand('copy');
                        input.remove();
                    }
                    if (label) label.textContent = 'Copied';
                    window.setTimeout(() => { if (label) label.textContent = 'Copy link'; }, 1600);
                } catch (_) {
                    if (label) label.textContent = 'Copy link';
                }
            });
            const newsletter = document.createElement('a');
            newsletter.className = 'context-pill';
            newsletter.href = getContextNewsletterUrl();
            newsletter.innerHTML = contextPillIcon('mail') + '<span>Newsletter</span>';
            const target = getContextCategoryTarget();
            const more = document.createElement('a');
            more.className = 'context-more';
            more.href = target.href;
            more.innerHTML = contextPillIcon('back') + '<span>' + target.label + '</span>';
            const pipe = document.createElement('span');
            pipe.className = 'context-pipe';
            pipe.setAttribute('aria-hidden', 'true');
            pipe.textContent = '|';
            container.classList.add('mobile-category-context');
            row.appendChild(more);
            row.appendChild(pipe);
            row.appendChild(copy);
            row.appendChild(newsletter);
            syncMobileNavSwapHeight();
            return;
        }

        const links = getCategoryContextLinks();
        const parentLabel = getCategoryParentLabel();
        if (!links.length || !parentLabel) {
            container.classList.remove('mobile-context-active');
            syncMobileNavSwapHeight();
            return;
        }
        container.classList.add('mobile-category-context');
        const current = document.createElement('span');
        current.className = 'context-current';
        current.textContent = parentLabel;
        const pipe = document.createElement('span');
        pipe.className = 'context-pipe';
        pipe.setAttribute('aria-hidden', 'true');
        pipe.textContent = '|';
        row.appendChild(current);
        row.appendChild(pipe);
        const parent = resolveActiveParentFromPath(normalizePath(window.location.pathname));
        const parentHome = parent && parent.type === 'community'
            ? routes.communities[parent.key]
            : (parent && parent.type === 'category' ? routes.categories[parent.key] : '');
        let parentHomePath = '';
        try {
            parentHomePath = parentHome ? normalizePath(new URL(parentHome).pathname) : '';
        } catch (_) { parentHomePath = ''; }
        const onChildPage = !!parentHomePath && normalizePath(window.location.pathname) !== parentHomePath;
        const currentChild = onChildPage ? getCurrentCategoryChildLink(links) : null;
        links.forEach(link => {
            const child = document.createElement('a');
            child.className = 'context-child';
            child.href = link.href;
            child.textContent = (link.textContent || '').trim();
            if (link === currentChild) child.classList.add('current');
            if (link.target) child.target = link.target;
            if (link.rel) child.rel = link.rel;
            row.appendChild(child);
        });
        syncMobileNavSwapHeight();
    }

    function syncMobileNavLayout() {
        if (!isMobileNavViewport()) {
            restoreDesktopChildRows();
            clearMobileHomepageParent();
            clearMobileParentPillOnly();
            clearMobileNextRead();
            clearMobileContextNav();
            syncBodyContainerTopOffset();
            return;
        }
        prepareMobileParentChildRow();
        renderMobileContextNav();
        bindMobileNextReadScroll();
        bindMobileChildFlowRefresh();
        const activeBottomRow = document.querySelector('.bottom-row.active .bottom-row-inner');
        if (activeBottomRow) {
            activeBottomRow.style.paddingLeft = '';
            updateScrollFades(activeBottomRow);
        }
        syncMobileNavSwapHeight();
        syncBodyContainerTopOffset();
    }

    function initNavLogic() {
        const currentPath = normalizePath(window.location.pathname);
        const topRow = document.getElementById('main-top-row'), commContainer = document.getElementById('comm-container');
        const container = document.getElementById('village-nav-container');
        const activeParent = resolveActiveParentFromPath(currentPath);

        if (activeParent != null && activeParent.type === 'category') {
            const pill = document.querySelector(`[data-category="${activeParent.key}"]`);
            if (pill) pill.classList.add('active');
            const bottomRow = document.getElementById(`category-${activeParent.key}`);
            if (bottomRow) bottomRow.classList.add('active');
            if (bottomRow) container.classList.add('mega-menu-open');
        } else if (activeParent != null && activeParent.type === 'community') {
            commContainer.classList.add('active');
            const communityName = COMMUNITY_DISPLAY_NAMES[activeParent.key] || (activeParent.key.charAt(0).toUpperCase() + activeParent.key.slice(1));
            document.getElementById('community-label').textContent = `${communityName}, SK`;
            const bottomRow = document.getElementById(`community-${activeParent.key}`);
            if (bottomRow) bottomRow.classList.add('active');
            if (bottomRow) container.classList.add('mega-menu-open');
        } else if (activeParent == null && (currentPath === '' || currentPath === '/')) {
            const homePill = document.querySelector('[data-category="home"]');
            if (homePill) homePill.classList.add('active');
        }

        // If no parent/community matched, do not show a default child row.
        if (!document.querySelector('.category-pill.active, #comm-container.active')) {
            const defaultBottomRow = document.getElementById('category-default');
            if (defaultBottomRow) defaultBottomRow.classList.remove('active');
            container.classList.remove('mega-menu-open');
        }

        pinMobilePillOrder();
        if (isMobileNavViewport()) {
            syncMobileNavLayout();
        }
        
        // Update icon colors for active pills on mobile
        updateActiveIconColors();
        
        // Align bottom-row-inner with leftmost parent pill on mobile
        alignBottomRowWithActivePill();
        
        // Update fade effects when active bottom row changes (mobile and tablet)
        if (window.innerWidth <= 991) {
            const activeBottomRow = document.querySelector('.bottom-row.active .bottom-row-inner');
            if (activeBottomRow) {
                requestAnimationFrame(() => {
                    updateScrollFades(activeBottomRow);
                });
            }
        }
        updateCommunityOverlayVisibility();
        syncBodyContainerTopOffset();
        syncMobileNavLayout();

        // Parent Click Handlers
        document.querySelectorAll('.category-pill:not(#mega-menu-trigger):not(#search-trigger)').forEach(pill => {
            pill.addEventListener('click', () => {
                if (isMobileNavViewport() && pill.id === 'home-trigger') {
                    window.location.href = routes.categories.home;
                    return;
                }
                if (isMobileNavViewport() && pill.classList.contains('active')) {
                    toggleMobileParentSwitcher();
                    return;
                }
                triggerPostHogRecording('nav_parent_item_click', { category: pill.dataset.category || undefined });
                window.location.href = routes.categories[pill.dataset.category];
            });
        });

        // Community Mobile Dropdown logic
        commContainer.addEventListener('click', (e) => {
            if (!isMobileNavViewport()) return;
            e.stopPropagation();
            toggleMobileParentSwitcher();
        });
        document.getElementById('mega-menu-trigger')?.addEventListener('click', () => {
            closeMobileParentSwitcher();
        });
        
        // Function to update scroll fade for mobile dropdown
        function updateDropdownScrollFade(dropdown) {
            if (!dropdown || window.innerWidth > 990) return;
            
            const content = dropdown.querySelector('.dropdown-content');
            if (!content) return;
            
            const scrollTop = content.scrollTop;
            const scrollHeight = content.scrollHeight;
            const clientHeight = content.clientHeight;
            const canScrollDown = scrollTop < scrollHeight - clientHeight - 1;
            
            // Get or create fade overlay (append to dropdown-left so it only covers the scrollable column)
            const dropdownLeft = dropdown.querySelector('.dropdown-left');
            const fadeParent = dropdownLeft || dropdown;
            let fadeOverlay = fadeParent.querySelector('.dropdown-scroll-fade-bottom');
            if (!fadeOverlay) {
                fadeOverlay = document.createElement('div');
                fadeOverlay.className = 'dropdown-scroll-fade-bottom';
                fadeParent.appendChild(fadeOverlay);
            }
            
            // Show/hide fade based on scroll position
            if (canScrollDown) {
                fadeOverlay.classList.add('visible');
            } else {
                fadeOverlay.classList.remove('visible');
            }
        }
        
        // Add scroll listener to dropdown content
        const mobileDropdown = document.getElementById('village-nav-dropdown-mobile');
        if (mobileDropdown) {
            const content = mobileDropdown.querySelector('.dropdown-content');
            if (content) {
                content.addEventListener('scroll', () => {
                    updateDropdownScrollFade(mobileDropdown);
                }, { passive: true });
            }
        }

        document.querySelectorAll('.dropdown-option').forEach(opt => {
            opt.addEventListener('click', () => {
                if (window.innerWidth <= 990) {
                    triggerPostHogRecording('nav_parent_item_click', { community: opt.dataset.community || undefined });
                }
                const externalUrl = opt.dataset.externalUrl;
                if (externalUrl) {
                    window.open(externalUrl, '_blank', 'noopener');
                } else {
                    window.location.href = routes.communities[opt.dataset.community];
                }
            });
        });

        // Child link click tracking (PostHog)
        container.addEventListener('click', (e) => {
            const childLink = e.target && e.target.closest ? e.target.closest('.bottom-row .text-link') : null;
            if (childLink) {
                triggerPostHogRecording('nav_child_link_click', {
                    href: childLink.href || '',
                    link_text: (childLink.textContent && childLink.textContent.trim) ? childLink.textContent.trim() : ''
                });
            }
            // Mega menu link click tracking (desktop)
            const megaLink = e.target && e.target.closest ? e.target.closest('.desktop-mega-menu a[href]') : null;
            if (megaLink) {
                let linkType = megaLink.getAttribute('data-nav-type') || null;
                if (!linkType) {
                    if (megaLink.closest('.desktop-mega-menu-brand')) linkType = 'brand';
                    else if (megaLink.closest('.desktop-mega-menu-trending-items')) linkType = 'trending';
                    else if (megaLink.closest('.desktop-mega-menu-newsletters')) linkType = 'newsletter';
                    else linkType = 'category';
                }
                triggerPostHogRecording('nav_mega_menu_link_click', {
                    link_type: linkType,
                    destination: megaLink.href || ''
                });
            }
        });

        // Child Active States (longest path-prefix match so deep pages still map correctly)
        const currentPathForChildMatch = normalizePath(window.location.pathname);
        let bestChildLink = null;
        let bestChildMatchLength = -1;
        document.querySelectorAll('.bottom-row.active .text-link').forEach(link => {
            try {
                const linkPath = normalizePath(new URL(link.href).pathname);
                if (isPathMatch(currentPathForChildMatch, linkPath) && linkPath.length > bestChildMatchLength) {
                    bestChildLink = link;
                    bestChildMatchLength = linkPath.length;
                }
            } catch (_) {
                // Ignore malformed URLs
            }
        });
        if (bestChildLink) bestChildLink.classList.add('active');

        // Desktop child-row overflow cues (fade + arrows)
        if (window.innerWidth > 990) {
            requestAnimationFrame(() => {
                requestDesktopChildScrollControlsUpdate();
            });
        }

        // Mobile and tablet horizontal scroll tracking for PostHog
        if (window.innerWidth <= 991) {
            let scrollTimeout = null;
            const handleScroll = (element) => {
                clearTimeout(scrollTimeout);
                scrollTimeout = setTimeout(() => {
                    triggerPostHogRecording('nav_horizontal_scroll');
                }, 150); // Debounce to avoid too many triggers
            };

            // Track scroll on parent row (top-row)
            const topRow = document.getElementById('main-top-row');
            if (topRow && topRow.classList.contains('hide-scrollbar')) {
                topRow.addEventListener('scroll', () => {
                    handleScroll(topRow);
                    updateScrollFades(topRow);
                    updateCommunityOverlayVisibility();
                }, { passive: true });
            }

            // Track scroll on child rows (bottom-row-inner)
            document.querySelectorAll('.bottom-row-inner.hide-scrollbar').forEach(childRow => {
                childRow.addEventListener('scroll', () => {
                    handleScroll(childRow);
                    updateScrollFades(childRow);
                }, { passive: true });
            });
            
            // Update overlay positions when page scrolls (so they stay aligned with elements)
            let pageScrollTimeout = null;
            window.addEventListener('scroll', () => {
                clearTimeout(pageScrollTimeout);
                pageScrollTimeout = setTimeout(() => {
                    // Clean up overlays for removed elements first
                    cleanupFadeOverlays();
                    // Then update remaining overlays
                    fadeOverlays.forEach((overlays, element) => {
                        updateScrollFades(element);
                    });
                }, 10);
            }, { passive: true });
            
            // Periodic cleanup check (every 5 seconds) to catch removed elements
            setInterval(() => {
                if (window.innerWidth <= 991) {
                    cleanupFadeOverlays();
                }
            }, 5000);
        }

        const megaMenuTrigger = document.getElementById('mega-menu-trigger'), siteBurgButton = document.querySelector('.navbt-burg');
        if (megaMenuTrigger) {
            megaMenuTrigger.addEventListener('click', (e) => {
                // Only handle click on mobile - desktop uses hover mega menu
                if (window.innerWidth <= 990) {
                    e.preventDefault();
                    e.stopPropagation();
                    // Trigger PostHog recording on hamburger menu click (mobile)
                    triggerPostHogRecording('nav_hamburger_menu_click');
                    // Mobile: use existing burger button behavior
                    if (siteBurgButton) {
                        siteBurgButton.click();
                    }
                }
            });
        }

        // Track clicks on the site's standard hamburger menu button
        if (siteBurgButton) {
            siteBurgButton.addEventListener('click', () => {
                // Trigger PostHog recording when site hamburger menu is clicked
                triggerPostHogRecording('nav_hamburger_menu_click');
            });
        }
        
        // Search functionality
        try {
            const searchTrigger = document.getElementById('search-trigger');
            const container = document.getElementById('village-nav-container');
            let searchMegaMenu = container ? container.querySelector('.desktop-mega-menu.search-menu') : null;
            let searchHoverTimeout = null;
            let searchShowTimeout = null;
            
            // Function to show search menu
            const showSearchMenu = () => {
                // Remove any existing regular mega menu first
                const regularMegaMenu = container.querySelector('.desktop-mega-menu:not(.search-menu)');
                if (regularMegaMenu) {
                    regularMegaMenu.classList.remove('visible');
                }
                
                // Check if searchMegaMenu exists in the DOM, if not, reset the variable
                if (searchMegaMenu && !container.contains(searchMegaMenu)) {
                    searchMegaMenu = null;
                }
                
                // Query for existing search menu in DOM, or create new one
                searchMegaMenu = container.querySelector('.desktop-mega-menu.search-menu');
                
                if (!searchMegaMenu) {
                    searchMegaMenu = document.createElement('div');
                    searchMegaMenu.className = 'desktop-mega-menu search-menu';
                    if (container) container.appendChild(searchMegaMenu);
                    
                    // Attach event listeners to keep menu open on hover
                    searchMegaMenu.addEventListener('mouseenter', () => {
                        clearTimeout(searchHoverTimeout);
                        // Keep hover-active class when entering search menu
                        searchTrigger.classList.add('hover-active');
                    });
                    
                    searchMegaMenu.addEventListener('mouseleave', () => {
                        searchHoverTimeout = setTimeout(() => {
                            hideSearchMenu();
                        }, 300);
                    });
                }
                
                // Close any other active mega menus
                document.querySelectorAll('.category-pill, #comm-container').forEach(p => {
                    p.classList.remove('hover-active');
                });
                
                // Add hover-active class to search trigger to show underline
                searchTrigger.classList.add('hover-active');
                
                // Build search menu
                const inner = document.createElement('div');
                inner.className = 'desktop-mega-menu-inner';
                
                // Left section - Search
                const searchSection = document.createElement('div');
                searchSection.className = 'desktop-mega-menu-search';
                searchSection.innerHTML = `
                    <h3>What do you want to find?</h3>
                    <input type="text" id="search-input" placeholder="Search..." autofocus>
                `;
                inner.appendChild(searchSection);
                
                // Right section - Find Your Community
                const communitySection = document.createElement('div');
                communitySection.className = 'desktop-mega-menu-links';
                const communityHeading = document.createElement('h3');
                communityHeading.textContent = 'Find Your Community';
                communitySection.appendChild(communityHeading);
                
                const communityItems = document.createElement('div');
                const communityLinks = routes.communityLinks.communities;
                const numColumns = Math.ceil(communityLinks.length / 4); // Limit to 4 items per column
                communityItems.className = 'desktop-mega-menu-links-items' + (communityLinks.length > 4 ? ' multi-column communities-columns' : '');
                if (communityLinks.length > 4) {
                    communityItems.style.gridTemplateColumns = `repeat(${numColumns}, 1fr)`;
                }
                
                communityLinks.forEach(link => {
                    const a = document.createElement('a');
                    a.href = link.url;
                    a.setAttribute('data-text', link.text);
                    a.setAttribute('data-nav-type', 'search_community');
                    const newPill = link.isNew ? ' <span class="nav-new-pill">new</span>' : '';
                    if (link.external) {
                        a.target = '_blank';
                        a.rel = 'noopener';
                        a.innerHTML = `${link.text}${newPill} ${extIcon}`;
                    } else {
                        a.innerHTML = link.text + newPill;
                    }
                    communityItems.appendChild(a);
                });
                
                communitySection.appendChild(communityItems);
                inner.appendChild(communitySection);
                
                searchMegaMenu.innerHTML = '';
                searchMegaMenu.classList.add('search-menu');
                searchMegaMenu.appendChild(inner);
                searchMegaMenu.classList.add('visible');
                if (container) container.classList.add('mega-menu-open');
                closeCommunityOverlayForPage();
                updateCommunityOverlayVisibility();

                // Prevent column shift on hover by reserving bold-text width (and external icon width when present)
                requestAnimationFrame(() => {
                    void inner.offsetWidth;
                    const allLinks = inner.querySelectorAll('.desktop-mega-menu-links a, .desktop-mega-menu-newsletters a');
                    const measurements = [];

                    allLinks.forEach(link => {
                        const text = link.getAttribute('data-text') || link.textContent.trim().replace(/\s+/g, ' ').trim();
                        if (text) {
                            const temp = document.createElement('span');
                            temp.style.position = 'absolute';
                            temp.style.visibility = 'hidden';
                            temp.style.fontSize = '12px';
                            temp.style.fontWeight = 'bold';
                            temp.style.whiteSpace = 'nowrap';
                            temp.textContent = text;
                            document.body.appendChild(temp);
                            measurements.push({ element: temp, link });
                        }
                    });

                    if (measurements.length > 0) {
                        void measurements[0].element.offsetWidth;
                    }

                    const widthData = measurements.map(({ element, link }) => {
                        let width = element.offsetWidth;
                        document.body.removeChild(element);
                        const iconEl = link.querySelector('.external-icon');
                        if (iconEl) width += (iconEl.offsetWidth || 18) + 6;
                        const pillEl = link.querySelector('.nav-new-pill');
                        if (pillEl) {
                            const pw = pillEl.offsetWidth;
                            width += (pw > 0 ? pw : 28) + 5;
                        }
                        return { link, width };
                    });

                    requestAnimationFrame(() => {
                        widthData.forEach(({ link, width }) => {
                            link.style.minWidth = `${width}px`;
                        });
                    });
                });
                
                // Trigger PostHog recording when search mega menu appears (desktop)
                if (window.innerWidth > 990) {
                    triggerPostHogRecording('nav_mega_menu_appear', { trigger: 'search' });
                }
                
                // Ensure hover-active class is maintained on search trigger when menu is visible
                searchTrigger.classList.add('hover-active');
                
                // Hide any active bottom-row when search menu is open
                const activeBottomRow = document.querySelector('.bottom-row.active');
                if (activeBottomRow) {
                    activeBottomRow.style.display = 'none';
                }
                requestDesktopChildScrollControlsUpdate();
                
                // Handle search input
                const searchInput = document.getElementById('search-input');
                if (searchInput) {
                    searchInput.addEventListener('focus', () => {
                        triggerPostHogRecording('nav_search_focus');
                    });
                    searchInput.addEventListener('keypress', (e) => {
                        if (e.key === 'Enter') {
                            const query = searchInput.value.trim();
                            if (query) {
                                triggerPostHogRecording('nav_search_submit', { query: query, query_length: query.length });
                                window.location.href = base + '/search?q=' + encodeURIComponent(query);
                            }
                        }
                    });
                }
            };
            
            // Function to hide search menu
            const hideSearchMenu = () => {
                if (searchMegaMenu) {
                    if (searchMegaMenu.classList.contains('visible')) {
                        triggerPostHogRecording('nav_mega_menu_close', { trigger: 'mouse_leave', menu: 'search' });
                    }
                    searchMegaMenu.classList.remove('visible');
                    // Only remove mega-menu-open if no other mega menu is visible
                    const otherMegaMenu = container.querySelector('.desktop-mega-menu:not(.search-menu).visible');
                    if (!otherMegaMenu) {
                        container.classList.remove('mega-menu-open');
                        // Restore bottom-row visibility only when no mega menu is visible
                        const activeBottomRow = document.querySelector('.bottom-row.active');
                        if (activeBottomRow) {
                            activeBottomRow.style.display = 'flex';
                        }
                    }
                    
                    // Remove hover-active class from search trigger
                    searchTrigger.classList.remove('hover-active');
                    requestDesktopChildScrollControlsUpdate();
                    updateCommunityOverlayVisibility();
                }
            };
            
            if (searchTrigger && window.innerWidth > 990) {
                // Click handler
                searchTrigger.addEventListener('click', (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    e.stopImmediatePropagation();
                    clearTimeout(searchHoverTimeout);
                    clearTimeout(searchShowTimeout);
                    showSearchMenu();
                });
                
                // Hover handlers
                searchTrigger.addEventListener('mouseenter', () => {
                    clearTimeout(searchHoverTimeout);
                    clearTimeout(searchShowTimeout);
                    searchShowTimeout = setTimeout(() => {
                        showSearchMenu();
                    }, 250);
                });
                
                searchTrigger.addEventListener('mouseleave', () => {
                    clearTimeout(searchShowTimeout);
                    searchHoverTimeout = setTimeout(() => {
                        hideSearchMenu();
                    }, 300);
                });
            }
        } catch (error) {
            console.error('Error initializing search:', error);
        }
        
        document.addEventListener('click', () => {
            document.getElementById('village-nav-dropdown-mobile').style.display = 'none';
            updateCommunityOverlayVisibility();
        });
    }

    function initHoverDropdowns() {
        if (window.innerWidth <= 990) return;
        const pills = document.querySelectorAll('.category-pill:not(#search-trigger):not(#home-trigger), #comm-container');
        const wrapper = document.querySelector('.nav-content-wrapper');
        const container = document.getElementById('village-nav-container');
        let hoverTimeout = null;
        let showTimeout = null; // Timeout for showing the mega menu
        let currentPill = null; // Track which pill is currently showing the mega menu
        let desktopHoverArmed = false;

        // Prevent mega menu from opening from the initial post-navigation cursor position.
        // Arm hover when: (1) mouse leaves nav and comes back, or (2) mouse moves to a different parent than the active one.
        const armDesktopHover = (event) => {
            const target = event.target;
            const isWithinNav = !!(target && target.closest && (
                target.closest('#main-top-row') ||
                target.closest('.desktop-mega-menu')
            ));
            if (isWithinNav) {
                const pillUnderCursor = target && target.closest && (
                    target.closest('.category-pill') || target.closest('#comm-container')
                );
                if (pillUnderCursor && !pillUnderCursor.classList.contains('active')) {
                    desktopHoverArmed = true;
                    document.removeEventListener('mousemove', armDesktopHover);
                }
                return;
            }
            desktopHoverArmed = true;
            document.removeEventListener('mousemove', armDesktopHover);
        };
        document.addEventListener('mousemove', armDesktopHover);

        // Create a single mega menu container - append to container for full width
        // First, remove any search menu element if it exists
        const existingSearchMenu = container.querySelector('.desktop-mega-menu.search-menu');
        if (existingSearchMenu) {
            existingSearchMenu.remove();
        }
        
        let megaMenu = container.querySelector('.desktop-mega-menu:not(.search-menu)');
        if (!megaMenu) {
            megaMenu = document.createElement('div');
            megaMenu.className = 'desktop-mega-menu';
            container.appendChild(megaMenu);
        }

        // Set up mega menu event listeners only once
        megaMenu.addEventListener('mouseenter', () => {
            clearTimeout(hoverTimeout);
            // Keep hover-active class when entering mega menu - only for the current pill
            // But don't add it if the current pill is the active one (it should stay hidden)
            if (currentPill && !currentPill.classList.contains('active')) {
                currentPill.classList.add('hover-active');
            }
        }); 
        megaMenu.addEventListener('mouseleave', () => {
            hoverTimeout = setTimeout(() => { 
                if (megaMenu.classList.contains('visible')) {
                    triggerPostHogRecording('nav_mega_menu_close', { trigger: 'mouse_leave', category: (currentPill && currentPill.dataset) ? currentPill.dataset.category : undefined });
                }
                megaMenu.classList.remove('visible');
                container.classList.remove('mega-menu-open');
                if (currentPill) {
                    // Only remove hover-active if the pill is not active
                    if (!currentPill.classList.contains('active')) {
                        currentPill.classList.remove('hover-active');
                    }
                    currentPill = null;
                    container.classList.remove('suppress-active-underline');
                }
                // Restore bottom-row visibility when mega menu is hidden
                const activeBottomRow = document.querySelector('.bottom-row.active');
                if (activeBottomRow) {
                    activeBottomRow.style.display = 'flex';
                }
                requestDesktopChildScrollControlsUpdate();
            }, 150);
        });

        pills.forEach(pill => {
            const cat = pill.dataset.category;
            const isCommunities = (cat === 'communities' || pill.id === 'comm-container');
            const links = isCommunities ? routes.communityLinks.communities : routes.categoryLinks[cat];
            if (!links) return;

            pill.insertAdjacentHTML('beforeend', downArrow);

            // Cache for pre-built menu content
            let cachedMenuContent = null;
            let lastCachedPill = null;

            const buildMenuContent = () => {
                // Build the mega menu content
                const inner = document.createElement('div');
                inner.className = 'desktop-mega-menu-inner' + (isCommunities ? ' communities-menu' : '');
                
                if (isCommunities) {
                    // Special handling for Communities
                    const commContainer = document.getElementById('comm-container');
                    const isActive = commContainer && commContainer.classList.contains('active');
                    
                    // Left section - Communities list
                    const communitiesSection = document.createElement('div');
                    communitiesSection.className = 'desktop-mega-menu-links';
                    const communitiesHeading = document.createElement('h3');
                    communitiesHeading.textContent = isActive ? 'Change Your Community' : 'Pick a Community';
                    communitiesSection.appendChild(communitiesHeading);
                    
                    const communitiesItems = document.createElement('div');
                    const numColumns = Math.ceil(links.length / 5); // 5 items per column for communities (to accommodate CKRM 100 promo)
                    communitiesItems.className = 'desktop-mega-menu-links-items' + (links.length > 5 ? ' multi-column communities-columns' : '');
                    if (links.length > 5) {
                        communitiesItems.style.gridTemplateColumns = `repeat(${numColumns}, 1fr)`;
                    }
                    
                    links.forEach(link => {
                        const a = document.createElement('a');
                        a.href = link.url;
                        a.setAttribute('data-text', link.text);
                        a.setAttribute('data-nav-type', 'communities_list');
                        if (link.external) {
                            a.target = '_blank';
                            a.rel = 'noopener';
                            const textSpan = document.createElement('span');
                            textSpan.textContent = link.text;
                            a.appendChild(textSpan);
                            if (link.isNew) {
                                const pill = document.createElement('span');
                                pill.className = 'nav-new-pill';
                                pill.textContent = 'new';
                                a.appendChild(pill);
                            }
                            const iconSvg = document.createElement('span');
                            iconSvg.innerHTML = extIcon;
                            a.appendChild(iconSvg);
                        } else {
                            a.appendChild(document.createTextNode(link.text));
                            if (link.isNew) {
                                const pill = document.createElement('span');
                                pill.className = 'nav-new-pill';
                                pill.textContent = 'new';
                                a.appendChild(pill);
                            }
                        }
                        communitiesItems.appendChild(a);
                    });
                    
                    communitiesSection.appendChild(communitiesItems);
                    inner.appendChild(communitiesSection);
                    
                    // PICK A REGION section
                    const regionBase = (typeof window !== 'undefined' && window.location && window.location.origin) ? window.location.origin : '';
                    const regionLinks = [
                        { text: 'West Central & North', path: '/north' },
                        { text: 'East Central', path: '/central' },
                        { text: 'Southwest', path: '/southwest' },
                        { text: 'Southeast', path: '/southeast' }
                    ];
                    const regionSection = document.createElement('div');
                    regionSection.className = 'desktop-mega-menu-links';
                    const regionHeading = document.createElement('h3');
                    regionHeading.textContent = 'PICK A REGION';
                    regionSection.appendChild(regionHeading);
                    const regionItems = document.createElement('div');
                    regionItems.className = 'desktop-mega-menu-links-items';
                    regionLinks.forEach(function (link) {
                        const a = document.createElement('a');
                        a.href = regionBase + link.path;
                        a.setAttribute('data-nav-type', 'region');
                        a.appendChild(document.createTextNode(link.text));
                        regionItems.appendChild(a);
                    });
                    regionSection.appendChild(regionItems);
                    inner.appendChild(regionSection);
                    
                    // Communities promo brand section (right side)
                    if (COMMUNITIES_PROMO && COMMUNITIES_PROMO.enabled) {
                        const promoBrandSection = document.createElement('div');
                        promoBrandSection.className = 'desktop-mega-menu-brand';
                        const logoStyle = COMMUNITIES_PROMO.logoWidth ? `style="width:${COMMUNITIES_PROMO.logoWidth}px"` : '';
                        promoBrandSection.innerHTML = `
                            <h3>${COMMUNITIES_PROMO.title}</h3>
                            <a href="${COMMUNITIES_PROMO.url}" target="_blank" rel="noopener" class="desktop-mega-menu-brand-link" aria-label="${COMMUNITIES_PROMO.ariaLabel}">
                                <div class="desktop-mega-menu-brand-content">
                                    <img src="${COMMUNITIES_PROMO.imageSrc}" alt="${COMMUNITIES_PROMO.alt}" class="brand-logo communities-promo-logo" ${logoStyle}>
                                    <div class="desktop-mega-menu-brand-promo-text">
                                        <span class="desktop-mega-menu-brand-promo-line1">${COMMUNITIES_PROMO.line1}</span><br>
                                        <span class="desktop-mega-menu-brand-promo-line2">${COMMUNITIES_PROMO.line2} ${extIcon}</span>
                                    </div>
                                </div>
                            </a>
                        `;
                        const promoLogo = promoBrandSection.querySelector('.communities-promo-logo');
                        if (promoLogo) {
                            promoLogo.addEventListener('load', () => promoLogo.classList.add('loaded'), { once: true });
                            promoLogo.addEventListener('error', () => promoLogo.classList.add('loaded'), { once: true });
                            if (promoLogo.complete) promoLogo.classList.add('loaded');
                        }
                        inner.appendChild(promoBrandSection);
                    }
                } else {
                    // Regular categories - sections, optional brand section, and newsletter
                    // Left section - links
                    const linksSection = document.createElement('div');
                    linksSection.className = 'desktop-mega-menu-links';
                    const sectionsHeading = document.createElement('h3');
                    sectionsHeading.textContent = 'Sections';
                    linksSection.appendChild(sectionsHeading);
                    
                    const linksItems = document.createElement('div');
                    const linkColumns = Math.ceil(links.length / 4);
                    linksItems.className = 'desktop-mega-menu-links-items' + (links.length > 4 ? ' multi-column' : '');
                    if (links.length > 4) {
                        linksItems.style.gridTemplateColumns = `repeat(${linkColumns}, 1fr)`;
                    }
                    
                    links.forEach(link => {
                        const a = document.createElement('a');
                        a.href = link.url;
                        a.setAttribute('data-text', link.text);
                        if (link.external) {
                            a.target = '_blank';
                            a.innerHTML = `${link.text} ${extIcon}`;
                        } else {
                            a.textContent = link.text;
                        }
                        linksItems.appendChild(a);
                    });
                    
                    linksSection.appendChild(linksItems);
                    inner.appendChild(linksSection);
                    
                    // Middle section - brand promotion (Sports and Agriculture only)
                    if (cat === 'sports' || cat === 'agriculture') {
                        const brandSection = document.createElement('div');
                        brandSection.className = 'desktop-mega-menu-brand';
                        
                        if (cat === 'sports') {
                            brandSection.innerHTML = `
                                <h3>SportsCage</h3>
                                <a href="https://sportscage.com" target="_blank" class="desktop-mega-menu-brand-link">
                                    <div class="desktop-mega-menu-brand-content">
                                        <img src="https://www.vmcdn.ca/files/sportscage/images/logos/HMI-SPORTS-CAGE-RIDERS-green.svg" alt="SportsCage" class="brand-logo">
                                        <p>Our most comprehensive Sask sports coverage is available on SportsCage. Visit SportsCage ${extIcon}</p>
                                    </div>
                                </a>
                            `;
                            // Fade in logo when loaded
                            const sportsLogo = brandSection.querySelector('.brand-logo');
                            if (sportsLogo) {
                                sportsLogo.addEventListener('load', () => {
                                    sportsLogo.classList.add('loaded');
                                }, { once: true });
                                // Handle image load errors
                                sportsLogo.addEventListener('error', () => {
                                    // Even on error, show the logo (it might have a placeholder)
                                    sportsLogo.classList.add('loaded');
                                }, { once: true });
                                // Handle case where image is already cached
                                if (sportsLogo.complete) {
                                    sportsLogo.classList.add('loaded');
                                }
                            }
                        } else if (cat === 'agriculture') {
                            brandSection.innerHTML = `
                                <h3>SaskAgToday</h3>
                                <a href="https://saskagtoday.com" target="_blank" class="desktop-mega-menu-brand-link">
                                    <div class="desktop-mega-menu-brand-content">
                                        <img src="https://www.vmcdn.ca/files/ui/harvard/saskagtoday.svg" alt="SaskAgToday" class="brand-logo">
                                        <p>Our most comprehensive ag news, crop pricing, weather forecasts and more are available on SaskAgToday. Visit SaskAgToday ${extIcon}</p>
                                    </div>
                                </a>
                            `;
                            // Fade in logo when loaded
                            const logo = brandSection.querySelector('.brand-logo');
                            if (logo) {
                                logo.addEventListener('load', () => {
                                    logo.classList.add('loaded');
                                }, { once: true });
                                // Handle image load errors
                                logo.addEventListener('error', () => {
                                    // Even on error, show the logo (it might have a placeholder)
                                    logo.classList.add('loaded');
                                }, { once: true });
                                // Handle case where image is already cached
                                if (logo.complete) {
                                    logo.classList.add('loaded');
                                }
                            }
                        }
                        
                        inner.appendChild(brandSection);
                    }
                }
                
                return inner;
            };

            const show = () => {
                if (!desktopHoverArmed) return;
                clearTimeout(hoverTimeout);
                clearTimeout(showTimeout); // Clear any pending show timeout
                
                // Close search menu if open (it's a separate element)
                const searchMenuToClose = container.querySelector('.desktop-mega-menu.search-menu');
                if (searchMenuToClose) {
                    searchMenuToClose.classList.remove('visible');
                    searchMenuToClose.remove();
                    // Don't remove mega-menu-open class here - it will be added back when showing this menu
                    // Restore bottom-row visibility when search menu is closed
                    const activeBottomRow = document.querySelector('.bottom-row.active');
                    if (activeBottomRow) {
                        activeBottomRow.style.display = 'flex';
                    }
                }
                
                // Set current pill
                currentPill = pill;
                
                // If the current pill is NOT active, suppress the active underline on other items
                if (!pill.classList.contains('active')) {
                    container.classList.add('suppress-active-underline');
                } else {
                    container.classList.remove('suppress-active-underline');
                }
                
                // Clear hover-active from all other pills
                document.querySelectorAll('.category-pill, #comm-container').forEach(p => {
                    if (p !== pill) p.classList.remove('hover-active');
                });
                
                // Add hover-active class to show underline
                pill.classList.add('hover-active');
                
                // Hide the bottom-row when mega menu is visible
                document.querySelectorAll('.bottom-row').forEach(row => {
                    row.style.display = 'none';
                });
                requestDesktopChildScrollControlsUpdate();
                
                // Remove JavaScript positioning - not needed with relative positioning
                
                // Use cached content if available and still valid, otherwise build it
                let inner;
                if (cachedMenuContent && lastCachedPill === pill) {
                    inner = cachedMenuContent.cloneNode(true);
                    
                    // Re-attach event listeners to brand logos after cloning
                    const clonedBrandLogos = inner.querySelectorAll('.brand-logo');
                    clonedBrandLogos.forEach(logo => {
                        // Only re-attach if logo isn't already loaded
                        if (!logo.complete || !logo.classList.contains('loaded')) {
                            logo.addEventListener('load', () => {
                                logo.classList.add('loaded');
                            }, { once: true });
                            logo.addEventListener('error', () => {
                                // Even on error, show the logo (it might have a placeholder)
                                logo.classList.add('loaded');
                            }, { once: true });
                        } else {
                            // If already loaded, ensure the loaded class is present
                            logo.classList.add('loaded');
                        }
                    });
                } else {
                    inner = buildMenuContent();
                    cachedMenuContent = inner.cloneNode(true);
                    lastCachedPill = pill;
                }
                
                // Clear existing content and add new
                megaMenu.innerHTML = '';
                megaMenu.appendChild(inner);
                
                // Show menu immediately - don't wait for images to load
                megaMenu.classList.add('visible');
                container.classList.add('mega-menu-open');
                closeCommunityOverlayForPage();
                updateCommunityOverlayVisibility();
                
                // Calculate min-widths asynchronously after showing menu to prevent layout shift
                // Optimization: Batch all measurements first, then apply in one pass to reduce layout thrashing
                requestAnimationFrame(() => {
                    void inner.offsetWidth;
                    const allLinks = inner.querySelectorAll('.desktop-mega-menu-links a, .desktop-mega-menu-newsletters a');
                    const measurements = [];
                    
                    // Phase 1: Collect all measurements (batch DOM reads)
                    allLinks.forEach(link => {
                        const text = link.getAttribute('data-text') || link.textContent.trim().replace(/\s+/g, ' ').trim();
                        if (text) {
                            // Measure the bold text width
                            const temp = document.createElement('span');
                            temp.style.position = 'absolute';
                            temp.style.visibility = 'hidden';
                            temp.style.fontSize = '12px';
                            temp.style.fontWeight = 'bold';
                            temp.style.whiteSpace = 'nowrap';
                            temp.textContent = text;
                            document.body.appendChild(temp);
                            measurements.push({ element: temp, link });
                        }
                    });
                    
                    // Force layout calculation once for all measurements
                    if (measurements.length > 0) {
                        void measurements[0].element.offsetWidth;
                    }
                    
                    // Phase 2: Read all widths and remove temp elements (include external icon width to prevent shift)
                    const widthData = measurements.map(({ element, link }) => {
                        let width = element.offsetWidth;
                        document.body.removeChild(element);
                        const iconEl = link.querySelector('.external-icon');
                        if (iconEl) width += (iconEl.offsetWidth || 18) + 6;
                        const pillEl = link.querySelector('.nav-new-pill');
                        if (pillEl) {
                            const pw = pillEl.offsetWidth;
                            width += (pw > 0 ? pw : 28) + 5;
                        }
                        return { link, width };
                    });

                    // Phase 3: Apply all widths in one pass (batch DOM writes)
                    requestAnimationFrame(() => {
                        widthData.forEach(({ link, width }) => {
                            link.style.minWidth = `${width}px`;
                        });
                    });
                });
                
                // Trigger PostHog recording when mega menu appears (desktop)
                if (window.innerWidth > 990) {
                    triggerPostHogRecording('nav_mega_menu_appear', { trigger: 'category', category: (pill && pill.dataset && pill.dataset.category) ? pill.dataset.category : undefined });
                }
            };
            
            const hide = () => { 
                clearTimeout(showTimeout); // Clear any pending show timeout
                hoverTimeout = setTimeout(() => { 
                    if (megaMenu.classList.contains('visible')) {
                        triggerPostHogRecording('nav_mega_menu_close', { trigger: 'mouse_leave', category: (pill && pill.dataset) ? pill.dataset.category : undefined });
                    }
                    megaMenu.classList.remove('visible');
                    container.classList.remove('mega-menu-open');
                    // Only remove hover-active if the pill is not active
                    if (!pill.classList.contains('active')) {
                        pill.classList.remove('hover-active');
                    }
                    if (currentPill === pill) {
                        currentPill = null;
                        container.classList.remove('suppress-active-underline');
                    }
                    // Restore bottom-row visibility when mega menu is hidden
                    const activeBottomRow = document.querySelector('.bottom-row.active');
                    if (activeBottomRow) {
                        activeBottomRow.style.display = 'flex';
                    }
                    requestDesktopChildScrollControlsUpdate();
                    updateCommunityOverlayVisibility();
                }, 300); // 300ms delay - longer than show delay to prevent flicker when moving between parents
            };

            pill.addEventListener('mouseenter', () => {
                // Clear any existing show timeout and hide timeout
                clearTimeout(showTimeout);
                clearTimeout(hoverTimeout); // Clear hide timeout from previous parent
                
                // If we're moving between parent items (mega menu already visible), use short delay
                // Otherwise, use shorter delay for faster response (reduced from 250ms to 100ms)
                const isMovingBetweenItems = currentPill !== null && megaMenu.classList.contains('visible');
                const delay = isMovingBetweenItems ? 50 : 100;
                
                // Pre-build menu content during the delay to reduce perceived latency
                if (!cachedMenuContent || lastCachedPill !== pill) {
                    // Build content asynchronously during delay
                    requestAnimationFrame(() => {
                        cachedMenuContent = buildMenuContent();
                        lastCachedPill = pill;
                    });
                }
                
                showTimeout = setTimeout(() => {
                    show();
                }, delay);
            });
            pill.addEventListener('mouseleave', () => {
                // Clear the show timeout if user moves away before delay completes
                clearTimeout(showTimeout);
                hide();
            });

            if (isCommunities) {
                pill.addEventListener('click', (e) => {
                    if (window.innerWidth <= 990) return;
                    desktopHoverArmed = true;
                    currentPill = pill;
                    clearTimeout(showTimeout);
                    clearTimeout(hoverTimeout);
                    show();
                });
            }
        });
    }

    // Run after every let/const in this function is initialized. Starting earlier
    // throws and skips the pill click handlers.
    if (targetHeader) {
        console.log('[NAV DEBUG] Header found immediately, inserting nav');
        insertNav();
    }
}

// Try to run immediately if DOM is already ready, otherwise wait for DOMContentLoaded
if (document.readyState === 'loading') {
    console.log('[NAV DEBUG] DOM still loading, waiting for DOMContentLoaded');
    document.addEventListener('DOMContentLoaded', initNavigationScript);
} else {
    console.log('[NAV DEBUG] DOM already ready, running immediately');
    initNavigationScript();
}

// Expose for loader retry when fallback script runs after DOM is ready (e.g. header not yet available)
try {
    window.initNavigationScript = initNavigationScript;
} catch (e) {}

