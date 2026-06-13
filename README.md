# CSMoney Market Stats <br> Chrome Extension for CSMoney Market Performance Analytics

## Supported platform: **CSMoney Market (Market Buys, Sells, and Instant Sells)**

## 🔍 Features & What It Does ❓

This extension operates entirely locally in your browser, utilizing your active session cookies on `cs.money`. No data is collected or sent to external servers.

- 🔄 **Concurrent Fetching:** Uses concurrent API queries (`Promise.all`) with built-in rate-limiting delays to fetch your transaction history across all key status types (Accepted buys, Sold sells, and Declined buys) fast and reliably.
- 🤖 **CSMoney Bot Filtering:** Features side-by-side sliding toggle switches to selectively ignore bot deals (`speed: "instant"`) for Accepted buys and/or Declined buys.Recalculates skin counts, averages, and volume statistics instantly to help analyze pure player-to-player market activity.
- 🏆 **Max Skin Tracker:** Identifies the highest priced skin in each category (Accepted, Sold, Declined), showing its exact transaction date, price, and full item name wrapped beautifully without truncation.
- 📉 **Flow & Ratio Analytics:** Features a premium summary block calculating **Net Flow (Sold - Accepted)**, **Total Volume Transacted**, **Total Successful Skins**, and a colored comparison ratio bar of Accepted vs. Declined buy requests.
- 💾 **Local Storage Caching:** Preserves all synchronized history records, input ranges, and filter states in local browser storage (`chrome.storage.local`) for instant dashboard load times on subsequent openings.

---

## 📦 Setup / Installation

1. Clone or download this repository to a folder on your computer.
2. Open a Chromium-based browser (Chrome, Brave, Edge, Opera, etc.):
   - Go to `chrome://extensions/` (or "Menu -> Extensions -> Manage Extensions").
   - Enable **Developer mode** (toggle in the top right corner).
   - Click **Load unpacked**.
   - Select the `CSMoneyMarketStats` folder containing the extension files.
3. Pin the extension and click the icon to open the dashboard!

> **Note:** The extension checks and displays your login status dynamically. You must be logged in to `cs.money` in the browser for the extension to sync history records.

---

## ℹ️ Important Notes

1. **Authentication:** The extension relies on your active browser session on CS.Money. If the status dot shows red (Disconnected), simply click the redirect link to log in.
2. **API Rate Limiting:** A minor delay (~777ms) is enforced between paginated requests to prevent CS.Money rate limit issues.
3. **Delivery Speeds:** Delivery categories are mapped from the CSMoney API `seller.delivery.speed` field:
   - `"instant"` is categorized as **CSMoney Bot**.
   - `"fast"` is categorized as **15m Seller**.
   - `"slow"` or `null` is categorized as **Regular Player**.

If you have any questions, suggestions, or found a bug, please write to Issues or contact me!

## Developed for the CS2 trading community and enthusiasts.
