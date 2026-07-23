let replyMode = false;
let waitingSend = false;
let sentAt = 0;
let lastDetectedAt = 0;

function closestTestId(el, ids) {
  if (!(el instanceof Element)) return null;
  return ids.map(id => el.closest(`[data-testid="${id}"]`)).find(Boolean);
}

document.addEventListener("click", event => {
  const el = event.target;
  if (!(el instanceof Element)) return;

  if (closestTestId(el, ["reply"])) {
    replyMode = true;
    waitingSend = false;
    return;
  }

  const sendButton = closestTestId(el, ["tweetButton", "tweetButtonInline"]);
  if (replyMode && sendButton) {
    waitingSend = true;
    sentAt = Date.now();
  }
}, true);

function isSuccessAlert(text) {
  const t = String(text || "").toLowerCase().replace(/\s+/g, " ").trim();
  const phrases = [
    "your post was sent",
    "your reply was sent",
    "postingan anda terkirim",
    "balasan anda terkirim",
    "postingan kamu terkirim",
    "balasan kamu terkirim",
    "post sent",
    "reply sent"
  ];
  return phrases.some(p => t.includes(p));
}

function detectSuccess() {
  if (!waitingSend) return;

  if (Date.now() - sentAt > 20000) {
    waitingSend = false;
    replyMode = false;
    return;
  }

  for (const alert of document.querySelectorAll('[role="alert"]')) {
    if (!isSuccessAlert(alert.textContent)) continue;

    const now = Date.now();
    if (now - lastDetectedAt < 1500) return;
    lastDetectedAt = now;

    waitingSend = false;
    replyMode = false;

    chrome.runtime.sendMessage({
      type: "REPLY_SENT",
      activityId: `${now}-${crypto.randomUUID()}`
    }).catch(console.error);
    return;
  }
}

new MutationObserver(detectSuccess).observe(document.documentElement, {
  childList: true,
  subtree: true
});

console.log("X Reply Tracker aktif.");
