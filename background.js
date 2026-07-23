const DEFAULTS = {
  username: "fatih",
  target: 60,
  botToken: "",
  chatId: "",
  notifyEvery: 1
};

function todayKey() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

async function getSettings() {
  const data = await chrome.storage.local.get(DEFAULTS);
  return {
    username: String(data.username || DEFAULTS.username).replace(/^@/, "").trim(),
    target: Math.max(1, Number(data.target || DEFAULTS.target)),
    botToken: String(data.botToken || "").trim(),
    chatId: String(data.chatId || "").trim(),
    notifyEvery: Math.max(1, Number(data.notifyEvery || 1))
  };
}

async function getState() {
  const stored = await chrome.storage.local.get({
    trackerDate: "",
    replyCount: 0,
    processedIds: []
  });

  if (stored.trackerDate !== todayKey()) {
    const fresh = {
      trackerDate: todayKey(),
      replyCount: 0,
      processedIds: []
    };
    await chrome.storage.local.set(fresh);
    return fresh;
  }

  return {
    trackerDate: stored.trackerDate,
    replyCount: Number(stored.replyCount || 0),
    processedIds: Array.isArray(stored.processedIds) ? stored.processedIds : []
  };
}

async function sendTelegram(text) {
  const settings = await getSettings();
  if (!settings.botToken || !settings.chatId) {
    throw new Error("Token bot atau Chat ID belum diisi.");
  }

  const url = `https://api.telegram.org/bot${settings.botToken}/sendMessage`;
  const response = await fetch(url, {
    method: "POST",
    headers: {"Content-Type": "application/json"},
    body: JSON.stringify({
      chat_id: settings.chatId,
      text,
      disable_web_page_preview: true
    })
  });

  const result = await response.json().catch(() => ({}));
  if (!response.ok || result.ok === false) {
    throw new Error(result.description || "Telegram gagal menerima pesan.");
  }
  return result;
}

async function addReply(activityId) {
  const state = await getState();
  if (state.processedIds.includes(activityId)) {
    return {duplicate: true, count: state.replyCount};
  }

  const settings = await getSettings();
  const count = state.replyCount + 1;
  const processedIds = [...state.processedIds, activityId].slice(-1000);

  await chrome.storage.local.set({
    trackerDate: state.trackerDate,
    replyCount: count,
    processedIds
  });

  const reached = count >= settings.target;
  const shouldNotify = reached || count === 1 || count % settings.notifyEvery === 0;

  if (shouldNotify && settings.botToken && settings.chatId) {
    const remaining = Math.max(settings.target - count, 0);
    const percent = Math.min(100, Math.round((count / settings.target) * 100));
    const text = reached
      ? `TARGET SELESAI ✅\n\n@${settings.username}\nReply: ${count}/${settings.target}\nProgress: 100%`
      : `REPLY TERHITUNG ✅\n\n@${settings.username}\nReply: ${count}/${settings.target}\nProgress: ${percent}%\nKurang: ${remaining}`;
    try {
      await sendTelegram(text);
    } catch (error) {
      console.error("Telegram:", error);
    }
  }

  return {duplicate: false, count};
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  (async () => {
    if (message?.type === "REPLY_SENT") {
      sendResponse({success: true, ...(await addReply(message.activityId))});
      return;
    }

    if (message?.type === "GET_DATA") {
      const settings = await getSettings();
      const state = await getState();
      sendResponse({success: true, settings, state});
      return;
    }

    if (message?.type === "SAVE_SETTINGS") {
      const settings = {
        username: String(message.settings.username || "fatih").replace(/^@/, "").trim(),
        target: Math.max(1, Number(message.settings.target || 60)),
        botToken: String(message.settings.botToken || "").trim(),
        chatId: String(message.settings.chatId || "").trim(),
        notifyEvery: Math.max(1, Number(message.settings.notifyEvery || 1))
      };
      await chrome.storage.local.set(settings);
      sendResponse({success: true});
      return;
    }

    if (message?.type === "TEST_TELEGRAM") {
      await sendTelegram("X Reply Tracker nyambung ✅");
      sendResponse({success: true});
      return;
    }

    if (message?.type === "RESET_TODAY") {
      await chrome.storage.local.set({
        trackerDate: todayKey(),
        replyCount: 0,
        processedIds: []
      });
      sendResponse({success: true});
      return;
    }

    sendResponse({success: false, error: "Perintah tidak dikenal."});
  })().catch(error => {
    console.error(error);
    sendResponse({success: false, error: error.message});
  });

  return true;
});
