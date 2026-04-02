// js/analyze.js
// Simple, humble, real-data analysis (CSV/JSON) - client-side only

let chartInstances = [];

document.addEventListener("DOMContentLoaded", () => {
  const uploadArea = document.getElementById("uploadArea");
  const fileInput = document.getElementById("fileInput");
  const browseBtn = document.getElementById("browseBtn") || document.querySelector(".browse-button");

  const analyzeAgainBtn = document.getElementById("analyzeAgainBtn") || document.querySelector(".analyze-again-button");

  if (uploadArea && fileInput) {
    // Click to open file picker
    uploadArea.addEventListener("click", () => fileInput.click());

    // Browse button click (stop bubbling so uploadArea doesn't double-trigger)
    if (browseBtn) {
      browseBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        fileInput.click();
      });
    }

    // Drag over
    uploadArea.addEventListener("dragover", (e) => {
      e.preventDefault();
      uploadArea.classList.add("dragover");
    });

    // Drag leave
    uploadArea.addEventListener("dragleave", () => {
      uploadArea.classList.remove("dragover");
    });

    // Drop file
    uploadArea.addEventListener("drop", (e) => {
      e.preventDefault();
      uploadArea.classList.remove("dragover");
      if (e.dataTransfer.files.length) handleFile(e.dataTransfer.files[0]);
    });

    // Choose file
    fileInput.addEventListener("change", () => {
      if (fileInput.files.length) handleFile(fileInput.files[0]);
    });
  }

  if (analyzeAgainBtn) analyzeAgainBtn.addEventListener("click", resetAnalysis);
});

function handleFile(file) {
  const fileType = (file.name.split(".").pop() || "").toLowerCase();

  if (fileType !== "csv" && fileType !== "json") {
    showMessage("Please upload a CSV or JSON file.", "error");
    return;
  }

  const uploadContent = document.getElementById("uploadContent") || document.querySelector(".upload-content");
  const originalContent = uploadContent ? uploadContent.innerHTML : "";

  if (uploadContent) {
    uploadContent.innerHTML = `
      <div class="loading-spinner"></div>
      <h3>Processing your data...</h3>
      <p>Reading and analyzing locally (no upload)</p>
    `;
  }

  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const text = e.target.result;

      let rows = [];
      if (fileType === "csv") rows = parseCSV(text);
      else rows = parseJSON(text);

      if (!rows.length) {
        showMessage("The file looks empty or unsupported.", "error");
        if (uploadContent) uploadContent.innerHTML = originalContent;
        return;
      }

      // 1) Analysis
      const analysis = analyzeRows(rows);

      // 2) Show results
      const resultsSection = document.getElementById("resultsSection");
      if (resultsSection) {
        resultsSection.style.display = "block";
        createCharts(analysis);
        generateRecommendations(analysis);
        resultsSection.scrollIntoView({ behavior: "smooth" });
      }

      if (uploadContent) uploadContent.innerHTML = originalContent;
    } catch (err) {
      console.error(err);
      showMessage("Could not read/parse this file. Please check its format.", "error");
      if (uploadContent) uploadContent.innerHTML = originalContent;
    }
  };

  reader.readAsText(file);
}

/* -------------------------
   Parsing (simple & robust)
-------------------------- */

function parseCSV(text) {
  // Remove BOM if exists
  text = text.replace(/^\uFEFF/, "");

  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== "");
  if (lines.length < 2) return [];

  const headers = parseCSVLine(lines[0]).map((h) => h.trim());
  const rows = [];

  for (let i = 1; i < lines.length; i++) {
    const values = parseCSVLine(lines[i]);
    if (!values.length) continue;

    const obj = {};
    for (let j = 0; j < headers.length; j++) {
      obj[headers[j]] = (values[j] ?? "").trim();
    }
    rows.push(obj);
  }

  return rows;
}

function parseCSVLine(line) {
  // Minimal CSV parsing with quotes support
  const out = [];
  let cur = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];

    if (ch === '"' && line[i + 1] === '"') {
      cur += '"';
      i++;
      continue;
    }

    if (ch === '"') {
      inQuotes = !inQuotes;
      continue;
    }

    if (ch === "," && !inQuotes) {
      out.push(cur);
      cur = "";
      continue;
    }

    cur += ch;
  }

  out.push(cur);
  return out;
}

function parseJSON(text) {
  const json = JSON.parse(text);

  if (Array.isArray(json)) return json;
  if (json && Array.isArray(json.data)) return json.data;
  if (json && Array.isArray(json.browsing_history)) return json.browsing_history;

  return json ? [json] : [];
}

/* -------------------------
   Analysis (REAL DATA)
-------------------------- */

function analyzeRows(rows) {
  // Expected columns (your CSV): date (MM/DD/YYYY), time (HH:MM:SS), url, title, visitCount ...
  const siteAgg = new Map();       // hostname -> count
  const categoryAgg = new Map();   // category -> count
  const hourBuckets = [0, 0, 0, 0, 0, 0, 0]; // 0-6,6-9,9-12,12-15,15-18,18-21,21-24
  const week = [0, 0, 0, 0, 0, 0, 0];       // Mon..Sun

  let totalWeight = 0;

  for (const item of rows) {
    const url = (item.url || item.URL || item.website || "").trim();
    if (!url) continue;

    const weight = toPositiveInt(item.visitCount) || 1; // use visitCount if available
    totalWeight += weight;

    const hostname = getHostname(url);
    const category = classifyDomain(hostname);

    siteAgg.set(hostname, (siteAgg.get(hostname) || 0) + weight);
    categoryAgg.set(category, (categoryAgg.get(category) || 0) + weight);

    const dt = parseDateTime(item.date, item.time);
    if (dt) {
      addToHourBuckets(hourBuckets, dt.getHours(), weight);
      addToWeek(week, dt.getDay(), weight); // 0=Sun..6=Sat
    }
  }

  const topSites = [...siteAgg.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 7)
    .map(([site, count]) => ({ site, count }));

  const categories = [...categoryAgg.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([category, count]) => ({ category, count }));

  const weeklyPattern = [week[0], week[1], week[2], week[3], week[4], week[5], week[6]];

  return { topSites, categories, hourBuckets, weeklyPattern, totalWeight };
}

function toPositiveInt(v) {
  const n = parseInt(v, 10);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function parseDateTime(dateStr, timeStr) {
  if (!dateStr || !timeStr) return null;

  const m = String(dateStr).trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  const t = String(timeStr).trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!m || !t) return null;

  const month = parseInt(m[1], 10) - 1;
  const day = parseInt(m[2], 10);
  const year = parseInt(m[3], 10);

  const hh = parseInt(t[1], 10);
  const mm = parseInt(t[2], 10);
  const ss = parseInt(t[3] || "0", 10);

  const d = new Date(year, month, day, hh, mm, ss);
  return Number.isNaN(d.getTime()) ? null : d;
}

function addToHourBuckets(buckets, hour, weight) {
  if (hour >= 0 && hour < 6) buckets[0] += weight;
  else if (hour < 9) buckets[1] += weight;
  else if (hour < 12) buckets[2] += weight;
  else if (hour < 15) buckets[3] += weight;
  else if (hour < 18) buckets[4] += weight;
  else if (hour < 21) buckets[5] += weight;
  else buckets[6] += weight;
}

function addToWeek(weekArr, jsDay, weight) {
  const map = { 1: 0, 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 0: 6 };
  const idx = map[jsDay];
  if (idx !== undefined) weekArr[idx] += weight;
}

function getHostname(url) {
  try {
    if (url.startsWith("file://")) return "local-file";
    if (!url.startsWith("http://") && !url.startsWith("https://")) {
      return url.replace(/^www\./, "").split("/")[0] || "unknown";
    }
    const u = new URL(url);
    return (u.hostname || "unknown").replace(/^www\./, "");
  } catch {
    return "unknown";
  }
}

/* -------------------------
   Classification (simple)
-------------------------- */

function classifyDomain(domain) {
  const d = String(domain || "").toLowerCase();

  const categories = {
    Education: ["coursera", "udemy", "edx", "khanacademy", "w3schools", "singidunum", "study.", "estudent"],
    Work: ["github", "gitlab", "stackoverflow", "jira", "trello"],
    Entertainment: ["youtube", "netflix", "spotify", "tiktok", "twitch"],
    Social: ["facebook", "instagram", "twitter", "x.com", "snapchat", "reddit"],
    Communication: ["gmail", "outlook", "slack", "discord", "zoom", "teams", "meet.google"],
    Shopping: ["amazon", "ebay", "aliexpress", "etsy"],
    News: ["bbc", "cnn", "aljazeera", "reuters"],
  };

  for (const [cat, keys] of Object.entries(categories)) {
    if (keys.some((k) => d.includes(k))) return cat;
  }

  if (d === "local-file") return "Local";
  return "Other";
}

/* -------------------------
   Charts (dark UI)
-------------------------- */

const CHART_TICK = "rgba(255,255,255,0.58)";
const CHART_GRID = "rgba(255,255,255,0.08)";
const CHART_PURPLE = "rgba(124, 92, 255, 0.75)";
const CHART_PURPLE_BORDER = "rgba(162, 140, 255, 0.95)";
const CHART_MINT = "rgba(51, 214, 166, 0.65)";
const CHART_MINT_FILL = "rgba(51, 214, 166, 0.15)";
const DOUGHNUT_COLORS = [
  "rgba(124, 92, 255, 0.85)",
  "rgba(51, 214, 166, 0.85)",
  "rgba(255, 92, 122, 0.75)",
  "rgba(255, 200, 87, 0.85)",
  "rgba(87, 184, 255, 0.8)",
  "rgba(200, 160, 255, 0.75)",
  "rgba(255, 255, 255, 0.35)",
];

function chartCartesianScales() {
  return {
    x: {
      ticks: { color: CHART_TICK, maxRotation: 45, minRotation: 0 },
      grid: { color: CHART_GRID },
    },
    y: {
      beginAtZero: true,
      ticks: { color: CHART_TICK },
      grid: { color: CHART_GRID },
    },
  };
}

function createCharts(analysis) {
  chartInstances.forEach((c) => c.destroy());
  chartInstances = [];

  const topSitesCtx = document.getElementById("topSitesChart")?.getContext("2d");
  if (topSitesCtx) {
    const chart = new Chart(topSitesCtx, {
      type: "bar",
      data: {
        labels: analysis.topSites.map((x) => x.site),
        datasets: [
          {
            label: "Visits (weighted)",
            data: analysis.topSites.map((x) => x.count),
            borderWidth: 1,
            backgroundColor: CHART_PURPLE,
            borderColor: CHART_PURPLE_BORDER,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: chartCartesianScales(),
      },
    });
    chartInstances.push(chart);
  }

  const timeCtx = document.getElementById("timeChart")?.getContext("2d");
  if (timeCtx) {
    const labels = ["0-6", "6-9", "9-12", "12-15", "15-18", "18-21", "21-24"];
    const chart = new Chart(timeCtx, {
      type: "line",
      data: {
        labels,
        datasets: [
          {
            label: "Activity",
            data: analysis.hourBuckets,
            tension: 0.35,
            fill: true,
            borderColor: CHART_MINT,
            backgroundColor: CHART_MINT_FILL,
            pointBackgroundColor: CHART_MINT,
            pointBorderColor: "rgba(255,255,255,0.9)",
            borderWidth: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: chartCartesianScales(),
      },
    });
    chartInstances.push(chart);
  }

  const categoriesCtx = document.getElementById("categoriesChart")?.getContext("2d");
  if (categoriesCtx) {
    const colors = analysis.categories.map((_, i) => DOUGHNUT_COLORS[i % DOUGHNUT_COLORS.length]);
    const chart = new Chart(categoriesCtx, {
      type: "doughnut",
      data: {
        labels: analysis.categories.map((x) => x.category),
        datasets: [
          {
            data: analysis.categories.map((x) => x.count),
            backgroundColor: colors,
            borderColor: "rgba(11, 16, 32, 0.9)",
            borderWidth: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: "bottom",
            labels: { color: CHART_TICK, padding: 14, usePointStyle: true },
          },
        },
      },
    });
    chartInstances.push(chart);
  }

  const weeklyCtx = document.getElementById("weeklyChart")?.getContext("2d");
  if (weeklyCtx) {
    const chart = new Chart(weeklyCtx, {
      type: "bar",
      data: {
        labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
        datasets: [
          {
            label: "Activity (weighted)",
            data: analysis.weeklyPattern,
            borderWidth: 1,
            backgroundColor: CHART_PURPLE,
            borderColor: CHART_PURPLE_BORDER,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { display: false } },
        scales: chartCartesianScales(),
      },
    });
    chartInstances.push(chart);
  }
}

/* -------------------------
   Recommendations (dynamic)
-------------------------- */

function generateRecommendations(analysis) {
  const box = document.getElementById("recommendationsList");
  if (!box) return;

  // Clear old recommendations
  box.innerHTML = "";

  const recs = [];
  const total = analysis.totalWeight || 1;

  const catMap = new Map(analysis.categories.map((c) => [c.category, c.count]));
  const socialShare = (catMap.get("Social") || 0) / total;
  const entertainmentShare = (catMap.get("Entertainment") || 0) / total;
  const educationShare = (catMap.get("Education") || 0) / total;

  const buckets = analysis.hourBuckets || [];
  const peakIdx = buckets.length ? buckets.indexOf(Math.max(...buckets)) : -1;
  const bucketNames = ["late night (0-6)", "morning (6-9)", "morning (9-12)", "midday (12-15)", "afternoon (15-18)", "evening (18-21)", "night (21-24)"];

  if (socialShare > 0.35) recs.push("Social media usage is high. Try setting a daily limit (30–45 minutes).");
  if (entertainmentShare > 0.35) recs.push("Entertainment is taking a big portion. Schedule it after important tasks.");
  if (educationShare < 0.10) recs.push("Education activity looks low. A daily learning block (15–30 minutes) can help.");
  if (peakIdx >= 0) recs.push(`Your peak activity is in the ${bucketNames[peakIdx]}. Plan focused work around calmer hours.`);
  if ((catMap.get("Local") || 0) > 0) recs.push("Some activity is from local files (file://). If this is study/work, that’s a good sign.");

  if (analysis.topSites && analysis.topSites.length) {
    recs.push(`Your most visited site is: ${analysis.topSites[0].site}. If it’s distracting, reduce visits gradually.`);
  }

  if (recs.length === 0) recs.push("Your browsing looks balanced. Keep it up and take short breaks every hour.");

  // IMPORTANT: works if recommendationsList is a DIV or a UL
  const isList = box.tagName === "UL" || box.tagName === "OL";

  recs.slice(0, 7).forEach((txt) => {
    if (isList) {
      const li = document.createElement("li");
      li.textContent = txt;
      box.appendChild(li);
    } else {
      const item = document.createElement("div");
      item.className = "rec-item";
      item.textContent = txt;
      box.appendChild(item);
    }
  });
}

/* -------------------------
   Reset
-------------------------- */

function resetAnalysis() {
  const resultsSection = document.getElementById("resultsSection");
  if (resultsSection) resultsSection.style.display = "none";

  // Reset file input
  const fileInput = document.getElementById("fileInput");
  if (fileInput) fileInput.value = "";

  // Destroy charts
  chartInstances.forEach((c) => c.destroy());
  chartInstances = [];

  window.scrollTo({ top: 0, behavior: "smooth" });
}

/* -------------------------
   Messages
-------------------------- */

function showMessage(message, type) {
  const existing = document.querySelector(".message");
  if (existing) existing.remove();

  const messageDiv = document.createElement("div");
  messageDiv.className = `message ${type}-message`;
  messageDiv.textContent = message;

  const bgOk = "rgba(51, 214, 166, 0.12)";
  const bgErr = "rgba(255, 92, 122, 0.12)";
  const borderOk = "1px solid rgba(51, 214, 166, 0.35)";
  const borderErr = "1px solid rgba(255, 92, 122, 0.4)";

  messageDiv.style.cssText = `
    padding: 1rem 1.1rem;
    border-radius: 14px;
    margin-bottom: 1rem;
    text-align: center;
    border: ${type === "error" ? borderErr : borderOk};
    background: ${type === "error" ? bgErr : bgOk};
    color: rgba(255,255,255,0.92);
    font-weight: 650;
  `;

  const uploadArea = document.getElementById("uploadArea");
  if (uploadArea && uploadArea.parentNode) {
    uploadArea.parentNode.insertBefore(messageDiv, uploadArea);
  } else {
    const main = document.querySelector("main");
    if (main) main.insertBefore(messageDiv, main.firstChild);
  }

  setTimeout(() => {
    if (messageDiv.parentNode) messageDiv.remove();
  }, 5000);
}