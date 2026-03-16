/**
 * This code was adapted from Perfume.js for use in CSE 135 
 * https://github.com/Zizzamia/perfume.js
 */

/**
 * Initialize global constants
 * Window, Window.console, Window.navigator, Window.performance
 */

const W = window;
const C = W.console;
const D = document;
const WN = W.navigator;
const WP = W.performance;
const getDM = () => WN.deviceMemory;
const getHC = () => WN.hardwareConcurrency;

const config = {
  // Metrics
  isResourceTiming: false,
  isElementTiming: false,
  // Logging
  maxTime: 15000,
};

/**
 * Initialize data tracking globals with null data
 */
let perfObservers = {};
let metrics = {};

/**
 * Session tracking
 * Generate or retrieve a unique sessionId to correlate all events from this browsing session
 */
function getOrCreateSessionId() {
  const sessionKey = "tidydata_sessionId";
  let sessionId = sessionStorage.getItem(sessionKey);
  
  if (!sessionId) {
    // Generate a unique session ID: timestamp + random string
    sessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    sessionStorage.setItem(sessionKey, sessionId);
  }
  
  return sessionId;
}

const sessionId = getOrCreateSessionId();

let cls = { value: 0 };
let fcp = { value: 0 };
let lcp = { value: 0 };
let tbt = { value: 0 };
let fcpEntryName = "first-contentful-paint";
let rt = {
  value: {
    beacon: 0,
    css: 0,
    fetch: 0,
    img: 0,
    other: 0,
    script: 0,
    total: 0,
    xmlhttprequest: 0,
  },
};

/**
 * Initialize WebVitals benchmarks
 */

const fcpScore = [1000, 2500];
const lcpScore = [2500, 4000];
const clsScore = [0.1, 0.25];
const tbtScore = [300, 600];

let webVitalsScore = {
  fp: fcpScore,
  fcp: fcpScore,
  lcp: lcpScore,
  lcpFinal: lcpScore,
  fid: [100, 300],
  cls: clsScore,
  clsFinal: clsScore,
  tbt: tbtScore,
  tbt5S: tbtScore,
  tbt10S: tbtScore,
  tbtFinal: tbtScore,
};

/**
 * Takes in a measurement value and compares it to the 
 * Web Vitals benchmarks stored in webVitalsScore
 */
function getVitalsScore(measureName, value) {
  if (!webVitalsScore[measureName]) {
    return null;
  }
  if (value <= webVitalsScore[measureName][0]) {
    return "good";
  }
  return value <= webVitalsScore[measureName][1] ? "needsImprovement" : "poor";
}

/**
 * Gets device memory and hardware concurrency to 
 * determine if a device is low end
 */
function getIsLowEndDevice() {
  // If number of logical processors available to run threads <= 4
  if (getHC() && getHC() <= 4) {
    return true;
  }
  // If the approximate amount of RAM client device has <= 4
  if (getDM() && getDM() <= 4) {
    return true;
  }
  return false;
}

/**
 * If a device is low end or has a poor network connection
 * it is considered a low end experience
 */
function getIsLowEndExperience() {
  if (getIsLowEndDevice()) {
    return true;
  }
  // If the effective type of the connection meaning
  // one of 'slow-2g', '2g', '3g', or '4g' is !== 4g
  if (["slow-2g", "2g", "3g"].includes(getNetworkInformation().effectiveType)) {
    return true;
  }
  return false;
}

/**
 * Gets relevant data from Window.navigator object 
 * and formats into a basic JavaScript object. 
 * Navigator API can be viewed at
 * https://developer.mozilla.org/en-US/docs/Web/API/Navigator
 */
function getNavigatorInfo() {
  if (WN) {
    return {
      deviceMemory: getDM() || 0,
      hardwareConcurrency: getHC() || 0,
      serviceWorkerStatus:
        "serviceWorker" in WN
          ? WN.serviceWorker.controller
            ? "controlled"
            : "supported"
          : "unsupported",
      isLowEndDevice: getIsLowEndDevice(),
      isLowEndExperience: getIsLowEndExperience(),
    };
  }
  return {};
}

/**
 * Navigation Timing API provides performance metrics for HTML documents.
 * w3c.github.io/navigation-timing/
 * developers.google.com/web/fundamentals/performance/navigation-and-resource-timing
 */
function getNavigationTiming() {
  if (!isPerformanceSupported()) {
    return {};
  }
  const n = WP.getEntriesByType("navigation")[0];
  // In Safari version 11.2 Navigation Timing isn't supported yet
  if (!n) {
    return {};
  }
  const responseStart = n.responseStart;
  const responseEnd = n.responseEnd;
  return {
    // fetchStart marks when the browser starts to fetch a resource
    // specifically when the page started loading
    responseStart: responseStart,
    // specifically when the page ended loading
    responseEnd: responseEnd,
    // responseEnd is when the last byte of the response arrives
    fetchTime: responseEnd - n.fetchStart,
    // Service worker time plus response time
    workerTime: n.workerStart > 0 ? responseEnd - n.workerStart : 0,
    // Request plus response time (network only)
    totalTime: responseEnd - n.requestStart,
    // Response time only (download)
    downloadTime: responseEnd - responseStart,
    // Time to First Byte (TTFB)
    timeToFirstByte: responseStart - n.requestStart,
    // HTTP header size
    headerSize: n.transferSize - n.encodedBodySize || 0,
    // Measuring DNS lookup time
    dnsLookupTime: n.domainLookupEnd - n.domainLookupStart,
  };
}

/**
 * Gets Network information for Window.navigator 
 * and formats into basic JavaScript object
 */
function getNetworkInformation() {
  if ("connection" in WN) {
    const dataConnection = WN.connection;
    if (typeof dataConnection !== "object") {
      return {};
    }
    return {
      downlink: dataConnection.downlink,
      effectiveType: dataConnection.effectiveType,
      rtt: dataConnection.rtt,
      saveData: !!dataConnection.saveData,
    };
  }
  return {};
}


function testImageLoad({timeoutMs = 1500 } = {}) {
  return new Promise((resolve) => {
    const img = new Image();
    let done = false;

    const finish = (ok, reason) => {
      if (done) return;
      done = true;
      img.onload = null;
      img.onerror = null;
      resolve({ ok, reason });
    };

    img.onload = () => finish(true, "onload");
    img.onerror = () => finish(false, "onerror");
    setTimeout(() => finish(false, "timeout"), timeoutMs);

    img.src = "data:image/gif;base64,R0lGODlhAQABAPAAAP///wAAACH5BAAAAAAALAAAAAABAAEAAAICRAEAOw==";
  });
}


function stylesEnabled() {
  try {
    if (!D || !D.head || !D.body || !W.getComputedStyle) {
      return null;
    }

    const testId = "css_test";
    const el = D.createElement("div");
    el.id = testId;
    el.style.position = "absolute";
    el.style.left = "-9999px";
    el.style.top = "-9999px";

    const style = D.createElement("style");
    style.textContent = `#${testId}{width:200px !important;}`;

    D.head.appendChild(style);
    D.body.appendChild(el);

    const width = W.getComputedStyle(el).width;

    el.remove();
    style.remove();

    const px = Number.parseFloat(width);
    return Number.isFinite(px) ? Math.round(px) === 200 : false;
  } catch (e) {
    return null;
  }
}

/**
 * All mouse and scroll activity
 */

function handleMouseMove(event) {  
  const payload = {
    type: "mousemove",
    x: event.clientX,
    y: event.clientY,
    pageX: event.pageX,
    pageY: event.pageY,
  };
  reportPerf("mouseActivity", payload);
}

function handleClick(event) {
  const payload = {
    type: "click",
    x: event.clientX,
    y: event.clientY,
    pageX: event.pageX,
    pageY: event.pageY,
    button: event.button,
  };
  reportPerf("mouseClick", payload);
}

function handleScroll() {
  const payload = {
    type: "scroll",
    scrollX: W.scrollX || D.documentElement.scrollLeft || D.body.scrollLeft || 0,
    scrollY: W.scrollY || D.documentElement.scrollTop || D.body.scrollTop || 0,
  };
  reportPerf("scrollActivity", payload);
}

/**
 * keyboard tracking
 */
const key_actions = [];

function shouldIgnoreEvent(e) {
  const target = e.target;
  if (!target || !target.tagName) return false;
  const tag = target.tagName.toLowerCase();

  if (tag === "input") {
    const type = (target.type || "").toLowerCase();
    if (type === "password") return true;
  }
  return false;
}

function handleKeyEvent(e) {
  if (shouldIgnoreEvent(e)) return;

  key_actions.push({
    type: e.type,
    key: e.key,
    code: e.code,                  
    timestamp: WP && WP.now ? WP.now() : Date.now(),
  });
}

function flushBuffer() {
  if (key_actions.length === 0) return;
  const eventsToSend = key_actions.splice(0, key_actions.length);

  reportPerf("keyboardActivity", {events: eventsToSend});
}

/**
 * any idle time where no activity happened
 */

const idle_time = 2000; // 2 seconds
let lastActivityTime = null;

function now() {
  return WP && typeof WP.now === "function" ? WP.now() : Date.now();
}

function recordIdleIfNeeded(currentTime) {
  if (lastActivityTime === null) {
    return;
  }
  const idleDuration = currentTime - lastActivityTime;
  if (idleDuration >= idle_time) {
    reportPerf("idleBreak", {
      idleEnd: currentTime,
      idleDuration: idleDuration
    });
  }
}

function handleActivity(/* event */) {
  const currentTime = now();
  recordIdleIfNeeded(currentTime);
  lastActivityTime = currentTime;
}

/**
 * - when the user entered the page
 * - when the user left the page
 * - which page the user was on
 */
const pageEnterTime = Date.now();

function getPageInfo() {
  return {
    url: W.location.href,
    path: W.location.pathname,
    title: D.title || "",
  };
}

function reportPageEnter() {
  reportPerf("pageEnter", {
    enteredAt: new Date(pageEnterTime).toISOString(),
    pageInfo: getPageInfo(),
  });
}

function reportPageLeave() {
  const leaveTime = Date.now();
  reportPerf("pageLeave", {
    leftAt: new Date(leaveTime).toISOString(),
    durationMs: leaveTime - pageEnterTime,
    pageInfo: getPageInfo(),
  });
}

/**
 * Gets initial browser screen size and basic
 * browser information (platform, language, cookies)
 * FIX: made async and added await for testImageLoad
 * FIX: added network connection type
 */
async function initialBrowserData() {

  const result = await testImageLoad();
  const networkInfo = getNetworkInformation();

  return {
    userAgent: WN.userAgent,
    innerHeight: W.innerHeight,
    outerHeight: W.outerHeight,
    innerWidth: W.innerWidth,
    outerWidth: W.outerWidth,
    language: WN.language,
    cookieEnabled: WN.cookieEnabled,
    javascriptEnabled: true,
    imageEnabled: result.ok,
    cssEnabled: stylesEnabled(),
    connectionType: networkInfo.effectiveType || null, // FIX: added connection type
  };
}

/**
 * Logs metrics for performanceEntries
 */
function initElementTiming(performanceEntries) {
  performanceEntries.forEach((performanceEntry) => {
    if (performanceEntry.identifier) {
      logMetric(performanceEntry.startTime, performanceEntry.identifier);
    }
  });
}

/**
 * First Paint is essentially the paint after which
 * the biggest above-the-fold layout change has happened.
 */
function initFirstPaint(performanceEntries) {
  performanceEntries.forEach((performanceEntry) => {
    if (performanceEntry.name === "first-paint") {
      logMetric(performanceEntry.startTime, "fp");
    } else if (performanceEntry.name === fcpEntryName) {
      fcp.value = performanceEntry.startTime;
      logMetric(fcp.value, "fcp");
      perfObservers[4] = po("longtask", initTotalBlockingTime);
      poDisconnect(0);
    }
  });
}

/**
 * Grabs FID for use in calculating WebVitals
 */
function initFirstInputDelay(performanceEntries) {
  const lastEntry = performanceEntries.pop();
  if (lastEntry) {
    logMetric(lastEntry.duration, "fid");
  }
  poDisconnect(1);
  logMetric(lcp.value, "lcp");
  if (perfObservers[3]) {
    perfObservers[3].takeRecords();
  }
  logMetric(cls.value, "cls");
  logMetric(tbt.value, "tbt");
  // TBT with 5 second delay after FID
  setTimeout(() => {
    logMetric(tbt.value, `tbt5S`);
  }, 5000);
  // TBT with 10 second delay after FID
  setTimeout(() => {
    logMetric(tbt.value, `tbt10S`);
    logData("dataConsumption", rt.value);
  }, 10000);
}

/**
 * Gets largest contentful paint for WebVitals
 */
function initLargestContentfulPaint(performanceEntries) {
  const lastEntry = performanceEntries.pop();
  if (lastEntry) {
    lcp.value = lastEntry.renderTime || lastEntry.loadTime;
  }
}

/**
 * Detects new layout shift occurrences and updates the
 * `cumulativeLayoutShiftScore` variable.
 */
function initLayoutShift(performanceEntries) {
  const lastEntry = performanceEntries.pop();
  // Only count layout shifts without recent user input.
  if (lastEntry && !lastEntry.hadRecentInput && lastEntry.value) {
    cls.value += lastEntry.value;
  }
}

function initPerformanceObserver() {
  perfObservers[0] = po("paint", initFirstPaint);
  // FID needs to be initialized as soon as Perfume is available
  // DataConsumption resolves after FID is triggered
  perfObservers[1] = po("first-input", initFirstInputDelay);
  perfObservers[2] = po("largest-contentful-paint", initLargestContentfulPaint);
  // Collects KB information related to resources on the page
  if (config.isResourceTiming) {
    po("resource", initResourceTiming);
  }
  perfObservers[3] = po("layout-shift", initLayoutShift);
  if (config.isElementTiming) {
    po("element", initElementTiming);
  }
}

function initResourceTiming(performanceEntries) {
  performanceEntries.forEach((performanceEntry) => {
    if (config.isResourceTiming) {
      logData("resourceTiming", performanceEntry);
    }
    if (performanceEntry.decodedBodySize && performanceEntry.initiatorType) {
      const bodySize = performanceEntry.decodedBodySize / 1000;
      rt.value[performanceEntry.initiatorType] += bodySize;
      rt.value.total += bodySize;
    }
  });
}

function initTotalBlockingTime(performanceEntries) {
  performanceEntries.forEach((performanceEntry) => {
    if (
      performanceEntry.name !== "self" ||
      performanceEntry.startTime < fcp.value
    ) {
      return;
    }
    const blockingTime = performanceEntry.duration - 50;
    if (blockingTime > 0) {
      tbt.value += blockingTime;
    }
  });
}

/**
 * True if the browser supports the Navigation Timing API,
 * User Timing API and the PerformanceObserver Interface.
 */
function isPerformanceSupported() {
  return WP && !!WP.getEntriesByType && !!WP.now && !!WP.mark;
}

/**
 * Format data for reporting
 */
function logData(measureName, metric, customProperties = {}) {
  Object.keys(metric).forEach((key) => {
    if (typeof metric[key] === "number") {
      metric[key] = roundByTwo(metric[key]);
    }
  });
  reportPerf(measureName, metric, customProperties);
}

/**
 * Dispatches the metric duration into internal logs
 * and the external time tracking service.
 */
function logMetric(duration, measureName) {
  const duration2Decimal = roundByTwo(duration);
  if (duration2Decimal <= config.maxTime && duration2Decimal > 0) {
    reportPerf(measureName, duration2Decimal);
  }
}

/**
 * Get the duration of the timing metric or -1
 */
function performanceMeasure(measureName) {
  WP.measure(
    measureName,
    `mark_${measureName}_start`,
    `mark_${measureName}_end`
  );
  const entry = WP.getEntriesByName(measureName).pop();
  if (entry && entry.entryType === "measure") {
    return entry.duration;
  }
  return -1;
}

/**
 * PerformanceObserver subscribes to performance events as they happen
 * and respond to them asynchronously.
 */
function po(eventType, cb) {
  try {
    const perfObserver = new PerformanceObserver(function () {
      cb(WP.getEntries());
    });
    perfObserver.observe({ type: eventType, buffered: false });
    start(eventType);
    return perfObserver;
  } catch (e) {
    C.warn("Perfume.js:", e);
  }
  return null;
}

function poDisconnect(observer) {
  if (perfObservers[observer]) {
    perfObservers[observer].disconnect();
  }
  delete perfObservers[observer];
}

/**
 * PushTask to requestIdleCallback
 */
function pushTask(cb) {
  if ("requestIdleCallback" in W) {
    W.requestIdleCallback(cb, { timeout: 3000 });
  } else {
    cb();
  }
}

/**
 * Sends the User timing measure to analyticsTracker
 */
function reportPerf(measureName, data, customProperties = {}) {
  pushTask(() => {
    const url = "https://collector.tidydata.online/collect";

    let payload = ({
      sessionId: sessionId,
      metricName: measureName,
      data,
      eventProperties: customProperties || {},
      navigatorInformation: getNavigatorInfo(),
      vitalsScore: getVitalsScore(measureName, data),
      timestamp: new Date().toISOString(),
    });

    const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
    const result = WN.sendBeacon(url, blob);

    if (!result) {
      fetch(url, { method: 'POST', body: blob, keepalive: true });
    }
  });
}

function reportStorageEstimate(storageInfo) {
  const estimateUsageDetails =
    "usageDetails" in storageInfo ? storageInfo.usageDetails : {};
  logData("storageEstimate", {
    quota: convertToKB(storageInfo.quota),
    usage: convertToKB(storageInfo.usage),
    caches: convertToKB(estimateUsageDetails.caches),
    indexedDB: convertToKB(estimateUsageDetails.indexedDB),
    serviceWorker: convertToKB(estimateUsageDetails.serviceWorkerRegistrations),
  });
}

/**
 * Start performance measurement
 */
function start(markName) {
  if (!isPerformanceSupported() || metrics[markName]) {
    return;
  }
  metrics[markName] = true;
  WP.mark(`mark_${markName}_start`);
}

/**
 * End performance measurement
 */
function end(markName, customProperties = {}) {
  if (!isPerformanceSupported() || !metrics[markName]) {
    return;
  }
  WP.mark(`mark_${markName}_end`);
  delete metrics[markName];
  logData(markName, roundByTwo(performanceMeasure(markName)), customProperties);
}

/**
 * End performance measurement after first paint from the beginning of it
 */
function endPaint(markName, customProperties = {}) {
  setTimeout(() => {
    end(markName, customProperties);
  });
}

/**
 * Removes the named mark from the browser's performance entry buffer.
 */
function clear(markName) {
  delete metrics[markName];
  if (!WP.clearMarks) {
    return;
  }
  WP.clearMarks(`mark_${markName}_start`);
  WP.clearMarks(`mark_${markName}_end`);
}

/** 
 * Collect and report errors
 * FIX: error.line -> error.message
 */ 
function reportError(error) {
  let payload = {
    name: error.name,
    message: error.message, // FIX: was error.line
    url: document.location.href,
    stack: error.stack
  };
  
  reportPerf(`ERROR: ${payload.name}`, payload);
}

// Utility functions for data collection/formatting

function roundByTwo(num) {
  return !Number.isNaN(num) ? Number.parseFloat(num).toFixed(2) : num;
}

function convertToKB(bytes) {
  if (typeof bytes !== "number") {
    return null;
  }
  return roundByTwo(bytes / Math.pow(1024, 2));
}

// FIX: made window.onload async so we can await initialBrowserData()
// Always collect and send viewer info (initialBrowserData + navigationTiming when available), even when Performance API is not supported
window.onload = async () => {
  console.log("window loaded");
  
  const flush_interval = 5000;

  let metricTypes = ["navigatorInfo", "networkInformation", "storageEstimate", "fp", "fcp",
    "fid", "lcp", "lcpFinal", "cls", "clsFinal", "tbt"];

  // Always send viewer/browser data so the collector gets info even on older browsers or when Performance API is missing
  try {
    reportPerf("initialBrowserData", await initialBrowserData());
  } catch (e) {
    C.warn("collector: initialBrowserData failed", e);
  }
  if (isPerformanceSupported()) {
    reportPerf("navigationTiming", getNavigationTiming());
  }

  if (!isPerformanceSupported()) {
    reportPageEnter();
    D.addEventListener("mousemove", handleMouseMove);
    D.addEventListener("click", handleClick);
    W.addEventListener("scroll", handleScroll, { passive: true });
    D.addEventListener("keydown", handleKeyEvent, true);
    D.addEventListener("keyup", handleKeyEvent, true);
    setInterval(flushBuffer, flush_interval);
    const activityEvents = ["keydown", "keyup", "mousemove", "click", "scroll"];
    activityEvents.forEach((eventName) => {
      D.addEventListener(eventName, handleActivity, true);
    });
    W.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') reportPageLeave();
    });
    return;
  }

  if ("PerformanceObserver" in W) {
    initPerformanceObserver();
  }

  metricTypes.forEach(metVal => start(metVal));

  // FIX: uncommented all activity event listeners
  D.addEventListener("mousemove", handleMouseMove);
  D.addEventListener("click", handleClick);
  W.addEventListener("scroll", handleScroll, { passive: true });
  D.addEventListener("keydown", handleKeyEvent, true);
  D.addEventListener("keyup", handleKeyEvent, true);

  setInterval(flushBuffer, flush_interval);

  const activityEvents = [
    "keydown",
    "keyup",
    "mousemove",
    "click",
    "scroll"
  ];

  activityEvents.forEach((eventName) => {
    D.addEventListener(eventName, handleActivity, true);
  });

  reportPageEnter();

  W.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      reportPageLeave();
    }
  });
  
  if (WN && WN.storage && typeof WN.storage.estimate === "function") {
    WN.storage.estimate().then(reportStorageEstimate);
  }
  
  metricTypes.forEach(metVal => end(metVal));
};

window.onerror = function(msg, url, lineNo, columnNo, error){
  reportError(error);
}