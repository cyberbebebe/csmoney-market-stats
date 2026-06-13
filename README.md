# CSMoney Market Stats <br> Automated buy, sell, and turnover calculator

## 📌 What is this?

This extension is a JavaScript-based tool that fetches your transaction history from CSMoney Market and shows a summary of cash flow and declined (canceled) deals on a local dashboard page.

## 📋 What comes with it?

- ⏳ **Fast Fetching:** Uses concurrent API queries (`Promise.all`) with built-in rate-limiting delays to fetch your transaction history across all status types quickly.
- 🧩 **CSMoney Bot Filtering:** Features side-by-side sliding toggle switches to selectively ignore Accepted and/or Declined buys where a CSMoney bot is the seller. This recalculates skin counts, averages, volume, and other metrics. (Use these only for deal count and delivery rate reference).
- 🏆 **Highest Price Deal:** Identifies the highest-priced skin in each category (Accepted, Sold, Declined), displaying its exact transaction date, price, and full item name.
- 📈 **Flow & Ratio Analytics:** Features a summary block that calculates **Net Flow**, **Total Volume**, and **Total Successful Buys**, along with a colored ratio bar comparing Accepted vs. Declined buys.
- 💾 **Local Storage Caching:** Stores all data in `chrome.storage.local` so the dashboard loads instantly on subsequent openings, displaying the last fetched results.

---

## 🔍 Preview

<img src="preview/main-preview.png">

---

## 📦 Setup / Installation

1. Download the latest extension `*.zip` from the [Releases page](https://github.com/cyberbebebe/csmoney-market-stats/releases).
2. Unzip the archive to a folder on your computer.
3. Open a Chromium-based browser (Chrome, Brave, Edge, Opera, etc.):
   - Go to `chrome://extensions/` (or "Menu -> Extensions -> Manage Extensions").
   - Enable **Developer mode** (toggle in the top right corner).
   - Click **Load unpacked**.
   - Select the folder where you unzipped the extension.
4. Pin the extension and click the icon to open the dashboard!

---

## ℹ️ Important Notes

1. **Authentication:** The extension relies on your active browser session on CS.Money. If the status dot shows red (Disconnected), click the redirect link at the bottom to log in.
2. **API Rate Limiting:** A minor delay (~777ms) is enforced between paginated requests to avoid hitting CSMoney's rate limits. If you have a lot of transactions csmoney could block you for constant requests.

If you have any questions, suggestions, or found a bug, please write to [Issues](https://github.com/cyberbebebe/csmoney-market-stats/issues) or message me on [Steam](https://steamcommunity.com/profiles/76561198874907166).

## Developed for the CS2 trading community and enthusiasts.
