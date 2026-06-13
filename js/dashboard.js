// CSMoney Market Stats Dashboard Script

// Config & State
const CONFIG = {
  sleepTime: 777,  // sleep time in ms to avoid rate limit
  limit: 100,      // history API fetch limit
};

const STATE = {
  sessionValid: false,
  isSyncing: false,
  rawTransactions: {
    accepted: [],
    sold: [],
    declined: []
  }
};

// Sleep helper
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// Get current month in YYYY-MM format
function getCurrentMonth() {
  const now = new Date();
  return now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0");
}

// Helper to extract item name safely
function getSkinName(skin) {
  const asset = skin?.asset;
  if (asset?.names?.full) return asset.names.full;
  if (asset?.names?.short) return asset.names.short;
  if (skin?.name) return skin.name;
  return "Unknown Item";
}

// Helper to determine delivery category for buys
function getBuyCategory(skin) {
  const speed = skin.seller?.delivery?.speed;
  if (speed === "instant") return "bot";
  if (speed === "fast") return "fast";
  return "player";
}

// DOM Elements
const elements = {
  btnCheckSession: document.getElementById("btn-check-session"),
  sessionCard: document.getElementById("session-card"),
  sessionStatusText: document.getElementById("session-status-text"),
  sessionSubtext: document.getElementById("session-subtext"),
  btnLoginRedirect: document.getElementById("btn-login-redirect"),

  startMonthInput: document.getElementById("start-month"),
  endMonthInput: document.getElementById("end-month"),
  btnSync: document.getElementById("btn-sync"),

  chkIgnoreAcceptedBots: document.getElementById("chk-ignore-accepted-bots"),
  chkIgnoreDeclinedBots: document.getElementById("chk-ignore-declined-bots"),

  progressContainer: document.getElementById("progress-container"),
  progressFill: document.getElementById("progress-fill"),
  progressText: document.getElementById("progress-text"),

  filterDateSummary: document.getElementById("filter-date-summary"),
  cacheIndicator: document.getElementById("cache-indicator"),

  // Accepted UI Elements
  acceptedValue: document.getElementById("stat-accepted-value"),
  acceptedSkins: document.getElementById("stat-accepted-skins"),
  acceptedTxs: document.getElementById("stat-accepted-txs"),
  acceptedAvg: document.getElementById("stat-accepted-avg"),
  acceptedMax: document.getElementById("stat-accepted-max"),
  acceptedMaxName: document.getElementById("stat-accepted-max-name"),
  acceptedMaxDate: document.getElementById("stat-accepted-max-date"),
  acceptedCatBot: document.getElementById("stat-accepted-cat-bot"),
  acceptedCatFast: document.getElementById("stat-accepted-cat-fast"),
  acceptedCatPlayer: document.getElementById("stat-accepted-cat-player"),

  // Sold UI Elements
  soldValue: document.getElementById("stat-sold-value"),
  soldSkins: document.getElementById("stat-sold-skins"),
  soldTxs: document.getElementById("stat-sold-txs"),
  soldAvg: document.getElementById("stat-sold-avg"),
  soldMax: document.getElementById("stat-sold-max"),
  soldMaxName: document.getElementById("stat-sold-max-name"),
  soldMaxDate: document.getElementById("stat-sold-max-date"),
  soldCatMarket: document.getElementById("stat-sold-cat-market"),
  soldCatInstant: document.getElementById("stat-sold-cat-instant"),
  soldCatProtected: document.getElementById("stat-sold-cat-protected"),

  // Declined UI Elements
  declinedValue: document.getElementById("stat-declined-value"),
  declinedSkins: document.getElementById("stat-declined-skins"),
  declinedPct: document.getElementById("stat-declined-pct"),
  declinedTxs: document.getElementById("stat-declined-txs"),
  declinedAvg: document.getElementById("stat-declined-avg"),
  declinedMax: document.getElementById("stat-declined-max"),
  declinedMaxName: document.getElementById("stat-declined-max-name"),
  declinedMaxDate: document.getElementById("stat-declined-max-date"),
  declinedCatBot: document.getElementById("stat-declined-cat-bot"),
  declinedCatFast: document.getElementById("stat-declined-cat-fast"),
  declinedCatPlayer: document.getElementById("stat-declined-cat-player"),

  // Summary UI Elements
  netFlow: document.getElementById("analytics-net-flow"),
  totalVolume: document.getElementById("analytics-total-volume"),
  totalSkins: document.getElementById("analytics-total-skins"),

  // Ratio Bar UI Elements
  ratioAcceptedPct: document.getElementById("ratio-accepted-pct"),
  ratioDeclinedPct: document.getElementById("ratio-declined-pct"),
  ratioFillAccepted: document.getElementById("ratio-fill-accepted"),
  ratioFillDeclined: document.getElementById("ratio-fill-declined"),
};

// Check CSMoney Session
async function checkSession() {
  elements.btnCheckSession.classList.add("spinning");
  
  if (elements.sessionCard) {
    elements.sessionCard.className = "session-status-row status-checking";
  }
  elements.sessionStatusText.textContent = "Checking...";
  if (elements.sessionSubtext) {
    elements.sessionSubtext.textContent = "Connecting to CS.Money...";
  }
  elements.btnLoginRedirect.classList.add("hidden");
  elements.btnSync.disabled = true;

  try {
    const resp = await fetch("https://cs.money/1.0/market/user-store", {
      method: "GET",
      credentials: "include"
    });
    
    if (resp.ok) {
      const data = await resp.json();
      STATE.sessionValid = true;
      if (elements.sessionCard) {
        elements.sessionCard.className = "session-status-row status-connected";
      }
      
      let userText = "";
      if (data && (data.name || data.username)) {
        userText = ` (${data.name || data.username})`;
      }
      elements.sessionStatusText.textContent = `Connected${userText}`;
      
      if (elements.sessionSubtext) {
        let subtext = "Ready to sync";
        if (data && data.name) {
          subtext = `User: ${data.name}`;
        } else if (data && data.username) {
          subtext = `User: ${data.username}`;
        }
        elements.sessionSubtext.textContent = subtext;
      }
      
      elements.btnSync.disabled = STATE.isSyncing;
    } else {
      throw new Error(`Unauthorized (Status: ${resp.status})`);
    }
  } catch (err) {
    console.error("[Session Check Error]:", err);
    STATE.sessionValid = false;
    if (elements.sessionCard) {
      elements.sessionCard.className = "session-status-row status-disconnected";
    }
    elements.sessionStatusText.textContent = "Disconnected";
    if (elements.sessionSubtext) {
      elements.sessionSubtext.textContent = "No valid cookies found";
    }
    elements.btnLoginRedirect.classList.remove("hidden");
    elements.btnSync.disabled = true;
  } finally {
    elements.btnCheckSession.classList.remove("spinning");
  }
}

// Fetch helper with auth/cookies inclusion
async function fetchWithAuth(url) {
  const resp = await fetch(url, {
    method: "GET",
    credentials: "include"
  });
  if (!resp.ok) {
    throw new Error(`CSMoney fetch status: ${resp.status}`);
  }
  return await resp.json();
}

// Paginated fetching for a specific history status & type
async function fetchHistoryType(status, type, onProgressUpdate) {
  let allTxs = [];
  let offsetParam = "";
  let page = 1;

  const typeQuery = type ? `&type=${type}` : "";

  while (true) {
    if (onProgressUpdate) {
      onProgressUpdate(page);
    }

    const url = `https://cs.money/2.0/market/history?limit=${CONFIG.limit}&noCache=true${offsetParam}&status=${status}${typeQuery}`;

    try {
      const data = await fetchWithAuth(url);

      if (!Array.isArray(data)) {
        if (data && data.error) {
          throw new Error(data.error);
        }
        break;
      }

      if (data.length === 0) {
        break;
      }

      allTxs.push(...data);

      if (data.length < CONFIG.limit) {
        break;
      }

      const lastItem = data[data.length - 1];
      if (lastItem && lastItem.offset) {
        offsetParam = `&offset=${lastItem.offset - 1}`;
      } else {
        break;
      }

      page++;
      await sleep(CONFIG.sleepTime);
    } catch (err) {
      console.error(`[History Fetch Error] status=${status}, type=${type}, page=${page}:`, err);
      break;
    }
  }
  return allTxs;
}

// Sync all CSMoney History Data (Concurrently)
async function syncMarketData() {
  if (STATE.isSyncing || !STATE.sessionValid) return;

  STATE.isSyncing = true;
  elements.btnSync.disabled = true;
  elements.progressContainer.classList.remove("hidden");
  elements.progressFill.style.width = "0%";
  elements.progressText.textContent = "Starting Sync...";

  const tasks = [
    { key: "accepted_buy", status: "accepted", type: "buy" },
    { key: "accepted_protected_buy", status: "trade_protected", type: "buy" },
    { key: "sold_sell", status: "sold", type: "sell" },
    { key: "sold_protected_sell", status: "trade_protected", type: "sell" },
    { key: "sold_protected_instant", status: "trade_protected", type: "instant_sell" },
    { key: "sold_instant", status: "sold", type: "instant_sell" },
    { key: "declined_buy", status: "declined", type: "buy" }
  ];

  let completedTasks = 0;
  const updateProgress = () => {
    completedTasks++;
    const pct = Math.round((completedTasks / tasks.length) * 100);
    elements.progressFill.style.width = `${pct}%`;
    elements.progressText.textContent = `Syncing: ${completedTasks}/${tasks.length} tasks completed...`;
  };

  try {
    // Run all fetches concurrently!
    const results = await Promise.all(tasks.map(async (t) => {
      const data = await fetchHistoryType(t.status, t.type, (page) => {
        elements.progressText.textContent = `Syncing: fetching ${t.status}/${t.type} (Page ${page})...`;
      });
      updateProgress();
      return { key: t.key, data };
    }));

    // Group the concurrently fetched results
    const acceptedBuys = [];
    const soldSells = [];
    const declinedBuys = [];

    for (const r of results) {
      if (r.key.startsWith("accepted")) {
        acceptedBuys.push(...r.data);
      } else if (r.key.startsWith("sold")) {
        soldSells.push(...r.data);
      } else if (r.key.startsWith("declined")) {
        declinedBuys.push(...r.data);
      }
    }

    // Save fetched results to STATE
    STATE.rawTransactions.accepted = acceptedBuys;
    STATE.rawTransactions.sold = soldSells;
    STATE.rawTransactions.declined = declinedBuys;

    // Cache to Chrome storage
    await chrome.storage.local.set({
      csmoney_accepted: acceptedBuys,
      csmoney_sold: soldSells,
      csmoney_declined: declinedBuys,
      last_sync_time: Date.now()
    });

    elements.progressFill.style.width = "100%";
    elements.progressText.textContent = "Sync Complete!";
    elements.cacheIndicator.classList.add("hidden");

    // Recalculate and update stats UI
    calculateAndRenderStats();

    // Hide progress bar after 2 seconds
    setTimeout(() => {
      elements.progressContainer.classList.add("hidden");
    }, 2500);

  } catch (err) {
    console.error("[Sync Error]:", err);
    elements.progressText.textContent = `Error: ${err.message}`;
    elements.progressFill.style.width = "100%";
    alert(`Synchronization failed: ${err.message}`);
  } finally {
    STATE.isSyncing = false;
    elements.btnSync.disabled = !STATE.sessionValid;
  }
}

// Calculate and render stats based on date filter & state transactions
function calculateAndRenderStats() {
  const startVal = elements.startMonthInput.value;
  const endVal = elements.endMonthInput.value;

  if (!startVal || !endVal) return;

  const ignoreAcceptedBots = elements.chkIgnoreAcceptedBots.checked;
  const ignoreDeclinedBots = elements.chkIgnoreDeclinedBots.checked;

  // Calculate filtering dates range
  const [startYear, startMonth] = startVal.split("-");
  const startDate = new Date(parseInt(startYear), parseInt(startMonth) - 1, 1, 0, 0, 0);

  const [endYear, endMonth] = endVal.split("-");
  const endDate = new Date(parseInt(endYear), parseInt(endMonth), 0, 23, 59, 59, 999);

  if (startDate > endDate) {
    elements.filterDateSummary.textContent = "Invalid date range selected!";
    elements.filterDateSummary.style.color = "var(--color-declined)";
    return;
  } else {
    elements.filterDateSummary.style.color = "";
    elements.filterDateSummary.textContent = `Showing stats from ${startVal} to ${endVal}`;
  }

  // Filter transactions within date range
  const filterTx = (txs) => {
    return txs.filter(tx => {
      const txTime = tx.updateTime ? new Date(tx.updateTime) : null;
      return txTime && txTime >= startDate && txTime <= endDate;
    });
  };

  const filteredAccepted = filterTx(STATE.rawTransactions.accepted);
  const filteredSold = filterTx(STATE.rawTransactions.sold);
  const filteredDeclined = filterTx(STATE.rawTransactions.declined);

  // Stats Accumulators
  const stats = {
    accepted: {
      value: 0,
      skins: 0,
      txs: 0,
      max: 0,
      maxName: "No skins",
      maxDate: "—",
      categories: { bot: 0, fast: 0, player: 0 }
    },
    sold: {
      value: 0,
      skins: 0,
      txs: 0,
      max: 0,
      maxName: "No skins",
      maxDate: "—",
      categories: { market: 0, instant: 0, protected: 0 }
    },
    declined: {
      value: 0,
      skins: 0,
      txs: 0,
      max: 0,
      maxName: "No skins",
      maxDate: "—",
      categories: { bot: 0, fast: 0, player: 0 }
    }
  };

  const formatDateString = (time) => {
    if (!time) return "—";
    const d = new Date(time);
    return d.toLocaleDateString(undefined, { year: 'numeric', month: '2-digit', day: '2-digit' });
  };

  // 1. Process Accepted Buys
  for (const raw of filteredAccepted) {
    let skins = raw.details?.offer?.skins || [];
    if (ignoreAcceptedBots) {
      skins = skins.filter(s => getBuyCategory(s) !== "bot");
    }
    if (skins.length === 0) continue;

    stats.accepted.txs++;
    stats.accepted.skins += skins.length;

    for (const skin of skins) {
      const price = skin.pricing?.computed || skin.price || 0;
      stats.accepted.value += price;
      if (price > stats.accepted.max) {
        stats.accepted.max = price;
        stats.accepted.maxName = getSkinName(skin);
        stats.accepted.maxDate = raw.updateTime ? formatDateString(raw.updateTime) : "—";
      }

      const cat = getBuyCategory(skin);
      stats.accepted.categories[cat]++;
    }
  }

  // 2. Process Sold Sells
  for (const raw of filteredSold) {
    const skins = raw.details?.sellOrder?.skins;
    const isProtected = raw.status === "trade_protected";
    const type = raw.type; // "sell" or "instant_sell"

    stats.sold.txs++;
    if (skins) {
      if (Array.isArray(skins)) {
        stats.sold.skins += skins.length;
        for (const skin of skins) {
          const price = skin.price || (raw.details.onWallet / skins.length) || 0;
          stats.sold.value += price;
          if (price > stats.sold.max) {
            stats.sold.max = price;
            stats.sold.maxName = getSkinName(skin);
            stats.sold.maxDate = raw.updateTime ? formatDateString(raw.updateTime) : "—";
          }
          if (isProtected) {
            stats.sold.categories.protected++;
          } else if (type === "instant_sell") {
            stats.sold.categories.instant++;
          } else {
            stats.sold.categories.market++;
          }
        }
      } else {
        // skins is an object
        stats.sold.skins += 1;
        const price = raw.details.onWallet || 0;
        stats.sold.value += price;
        if (price > stats.sold.max) {
          stats.sold.max = price;
          stats.sold.maxName = skins.asset?.names?.full || skins.asset?.names?.short || "Skin";
          stats.sold.maxDate = raw.updateTime ? formatDateString(raw.updateTime) : "—";
        }
        if (isProtected) {
          stats.sold.categories.protected++;
        } else if (type === "instant_sell") {
          stats.sold.categories.instant++;
        } else {
          stats.sold.categories.market++;
        }
      }
    } else {
      // fallback
      stats.sold.skins += 1;
      const price = raw.details?.onWallet || 0;
      stats.sold.value += price;
      if (price > stats.sold.max) {
        stats.sold.max = price;
        stats.sold.maxName = "Skin";
        stats.sold.maxDate = raw.updateTime ? formatDateString(raw.updateTime) : "—";
      }
      if (isProtected) {
        stats.sold.categories.protected++;
      } else if (type === "instant_sell") {
        stats.sold.categories.instant++;
      } else {
        stats.sold.categories.market++;
      }
    }
  }

  // 3. Process Declined Buys
  for (const raw of filteredDeclined) {
    let skins = raw.details?.offer?.skins || [];
    if (ignoreDeclinedBots) {
      skins = skins.filter(s => getBuyCategory(s) !== "bot");
    }
    if (skins.length === 0) continue;

    stats.declined.txs++;
    stats.declined.skins += skins.length;

    for (const skin of skins) {
      const price = skin.pricing?.computed || skin.price || 0;
      stats.declined.value += price;
      if (price > stats.declined.max) {
        stats.declined.max = price;
        stats.declined.maxName = getSkinName(skin);
        stats.declined.maxDate = raw.updateTime ? formatDateString(raw.updateTime) : "—";
      }

      const cat = getBuyCategory(skin);
      stats.declined.categories[cat]++;
    }
  }

  // Helper for safe percentage string formatting
  const getPctStr = (val, total) => {
    if (total <= 0) return "0.0%";
    return `${((val / total) * 100).toFixed(1)}%`;
  };

  // Render Accepted
  elements.acceptedValue.textContent = `$${stats.accepted.value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  elements.acceptedSkins.textContent = stats.accepted.skins.toLocaleString();
  elements.acceptedTxs.textContent = stats.accepted.txs.toLocaleString();

  const acceptedAvgPrice = stats.accepted.skins > 0 ? (stats.accepted.value / stats.accepted.skins) : 0;
  elements.acceptedAvg.textContent = `$${acceptedAvgPrice.toFixed(2)}`;
  elements.acceptedMax.textContent = `$${stats.accepted.max.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  elements.acceptedMaxName.textContent = stats.accepted.maxName;
  elements.acceptedMaxName.title = stats.accepted.maxName;
  elements.acceptedMaxDate.textContent = stats.accepted.maxDate;

  // Render Accepted categories
  elements.acceptedCatBot.textContent = `${stats.accepted.categories.bot} skins (${getPctStr(stats.accepted.categories.bot, stats.accepted.skins)})`;
  elements.acceptedCatFast.textContent = `${stats.accepted.categories.fast} skins (${getPctStr(stats.accepted.categories.fast, stats.accepted.skins)})`;
  elements.acceptedCatPlayer.textContent = `${stats.accepted.categories.player} skins (${getPctStr(stats.accepted.categories.player, stats.accepted.skins)})`;

  // Render Sold
  elements.soldValue.textContent = `$${stats.sold.value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  elements.soldSkins.textContent = stats.sold.skins.toLocaleString();
  elements.soldTxs.textContent = stats.sold.txs.toLocaleString();

  const soldAvgPrice = stats.sold.skins > 0 ? (stats.sold.value / stats.sold.skins) : 0;
  elements.soldAvg.textContent = `$${soldAvgPrice.toFixed(2)}`;
  elements.soldMax.textContent = `$${stats.sold.max.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  elements.soldMaxName.textContent = stats.sold.maxName;
  elements.soldMaxName.title = stats.sold.maxName;
  elements.soldMaxDate.textContent = stats.sold.maxDate;

  // Render Sold categories
  elements.soldCatMarket.textContent = `${stats.sold.categories.market} skins (${getPctStr(stats.sold.categories.market, stats.sold.skins)})`;
  elements.soldCatInstant.textContent = `${stats.sold.categories.instant} skins (${getPctStr(stats.sold.categories.instant, stats.sold.skins)})`;
  elements.soldCatProtected.textContent = `${stats.sold.categories.protected} skins (${getPctStr(stats.sold.categories.protected, stats.sold.skins)})`;

  // Render Declined
  elements.declinedValue.textContent = `$${stats.declined.value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  elements.declinedSkins.textContent = stats.declined.skins.toLocaleString();
  elements.declinedTxs.textContent = stats.declined.txs.toLocaleString();

  const totalBuysSkinsCount = stats.accepted.skins + stats.declined.skins;
  const declinedSkinsPct = totalBuysSkinsCount > 0 ? (stats.declined.skins / totalBuysSkinsCount) * 100 : 0;
  elements.declinedPct.textContent = `${declinedSkinsPct.toFixed(2)}%`;

  const declinedAvgPrice = stats.declined.skins > 0 ? (stats.declined.value / stats.declined.skins) : 0;
  elements.declinedAvg.textContent = `$${declinedAvgPrice.toFixed(2)}`;
  elements.declinedMax.textContent = `$${stats.declined.max.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  elements.declinedMaxName.textContent = stats.declined.maxName;
  elements.declinedMaxName.title = stats.declined.maxName;
  elements.declinedMaxDate.textContent = stats.declined.maxDate;

  // Render Declined categories
  elements.declinedCatBot.textContent = `${stats.declined.categories.bot} skins (${getPctStr(stats.declined.categories.bot, stats.declined.skins)})`;
  elements.declinedCatFast.textContent = `${stats.declined.categories.fast} skins (${getPctStr(stats.declined.categories.fast, stats.declined.skins)})`;
  elements.declinedCatPlayer.textContent = `${stats.declined.categories.player} skins (${getPctStr(stats.declined.categories.player, stats.declined.skins)})`;

  // Render Flow & Analytics
  const netFlowValue = stats.sold.value - stats.accepted.value;
  elements.netFlow.textContent = `${netFlowValue < 0 ? '-' : ''}$${Math.abs(netFlowValue).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  if (netFlowValue >= 0) {
    elements.netFlow.style.color = "var(--color-accepted)";
  } else {
    elements.netFlow.style.color = "var(--color-declined)";
  }

  const totalVolumeValue = stats.accepted.value + stats.sold.value + stats.declined.value;
  elements.totalVolume.textContent = `$${totalVolumeValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  // Correct Total Skins Processed: ONLY count buy + sell (successful)
  const totalSkinsCount = stats.accepted.skins + stats.sold.skins;
  elements.totalSkins.textContent = totalSkinsCount.toLocaleString();

  // Render Ratio Bars
  const acceptedRatioPct = totalBuysSkinsCount > 0 ? (stats.accepted.skins / totalBuysSkinsCount) * 100 : 50;
  const declinedRatioPct = totalBuysSkinsCount > 0 ? (stats.declined.skins / totalBuysSkinsCount) * 100 : 50;

  elements.ratioAcceptedPct.textContent = `${totalBuysSkinsCount > 0 ? acceptedRatioPct.toFixed(1) : '0.0'}%`;
  elements.ratioDeclinedPct.textContent = `${totalBuysSkinsCount > 0 ? declinedRatioPct.toFixed(1) : '0.0'}%`;

  elements.ratioFillAccepted.style.width = `${acceptedRatioPct}%`;
  elements.ratioFillDeclined.style.width = `${declinedRatioPct}%`;
}

// Initial setup on document loaded
document.addEventListener("DOMContentLoaded", async () => {
  const currentMonth = getCurrentMonth();
  let startVal = currentMonth;
  let endVal = currentMonth;

  // 1. Try to load cached config, dates, options & transaction history
  try {
    const stored = await chrome.storage.local.get([
      "dateStart",
      "dateEnd",
      "ignoreAcceptedBots",
      "ignoreDeclinedBots",
      "csmoney_accepted",
      "csmoney_sold",
      "csmoney_declined",
      "last_sync_time"
    ]);

    if (stored.dateStart) startVal = stored.dateStart;
    if (stored.dateEnd) endVal = stored.dateEnd;

    if (stored.ignoreAcceptedBots !== undefined) {
      elements.chkIgnoreAcceptedBots.checked = stored.ignoreAcceptedBots;
    }
    if (stored.ignoreDeclinedBots !== undefined) {
      elements.chkIgnoreDeclinedBots.checked = stored.ignoreDeclinedBots;
    }

    if (stored.csmoney_accepted) STATE.rawTransactions.accepted = stored.csmoney_accepted;
    if (stored.csmoney_sold) STATE.rawTransactions.sold = stored.csmoney_sold;
    if (stored.csmoney_declined) STATE.rawTransactions.declined = stored.csmoney_declined;

    if (stored.last_sync_time) {
      elements.cacheIndicator.classList.remove("hidden");
      const dateText = new Date(stored.last_sync_time).toLocaleDateString();
      const timeText = new Date(stored.last_sync_time).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
      elements.cacheIndicator.textContent = `💾 Synced ${dateText} at ${timeText}`;
    }
  } catch (e) {
    console.warn("Chrome local storage not accessible:", e);
  }

  // Set months input values
  elements.startMonthInput.value = startVal;
  elements.endMonthInput.value = endVal;

  // Add event listeners for inputs to save range & trigger live recalculations
  elements.startMonthInput.addEventListener("change", () => {
    try {
      chrome.storage.local.set({ dateStart: elements.startMonthInput.value });
    } catch (e) { }
    calculateAndRenderStats();
  });

  elements.endMonthInput.addEventListener("change", () => {
    try {
      chrome.storage.local.set({ dateEnd: elements.endMonthInput.value });
    } catch (e) { }
    calculateAndRenderStats();
  });

  elements.chkIgnoreAcceptedBots.addEventListener("change", () => {
    try {
      chrome.storage.local.set({ ignoreAcceptedBots: elements.chkIgnoreAcceptedBots.checked });
    } catch (e) { }
    calculateAndRenderStats();
  });

  elements.chkIgnoreDeclinedBots.addEventListener("change", () => {
    try {
      chrome.storage.local.set({ ignoreDeclinedBots: elements.chkIgnoreDeclinedBots.checked });
    } catch (e) { }
    calculateAndRenderStats();
  });

  // Action Buttons Listeners
  elements.btnCheckSession.addEventListener("click", checkSession);
  elements.btnSync.addEventListener("click", syncMarketData);

  // Check session first
  await checkSession();

  // If we already have cached transaction data, calculate and render stats immediately
  if (
    STATE.rawTransactions.accepted.length > 0 ||
    STATE.rawTransactions.sold.length > 0 ||
    STATE.rawTransactions.declined.length > 0
  ) {
    calculateAndRenderStats();
  }
});
