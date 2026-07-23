const $ = id => document.getElementById(id);

function show(text, ok = true) {
  $("status").textContent = text;
  $("status").className = ok ? "ok" : "err";
}

async function message(payload) {
  return await chrome.runtime.sendMessage(payload);
}

async function load() {
  const res = await message({type: "GET_DATA"});
  if (!res.success) return show(res.error, false);

  const {settings, state} = res;
  $("username").value = settings.username;
  $("target").value = settings.target;
  $("botToken").value = settings.botToken;
  $("chatId").value = settings.chatId;
  $("notifyEvery").value = settings.notifyEvery;

  const count = state.replyCount;
  const target = settings.target;
  const percent = Math.min(100, Math.round((count / target) * 100));
  $("count").textContent = `${count}/${target}`;
  $("fill").style.width = `${percent}%`;
  $("summary").textContent = count >= target
    ? "Target beres ✅"
    : `Kurang ${Math.max(target-count,0)} reply • ${percent}%`;
}

$("save").addEventListener("click", async () => {
  const res = await message({
    type: "SAVE_SETTINGS",
    settings: {
      username: $("username").value,
      target: $("target").value,
      botToken: $("botToken").value,
      chatId: $("chatId").value,
      notifyEvery: $("notifyEvery").value
    }
  });
  show(res.success ? "Tersimpan ✅" : res.error, res.success);
  await load();
});

$("test").addEventListener("click", async () => {
  show("Lagi tes...");
  const res = await message({type: "TEST_TELEGRAM"});
  show(res.success ? "Telegram nyambung ✅" : res.error, res.success);
});

$("reset").addEventListener("click", async () => {
  if (!confirm("Reset hitungan jadi 0?")) return;
  const res = await message({type: "RESET_TODAY"});
  show(res.success ? "Sudah di-reset ✅" : res.error, res.success);
  await load();
});

load().catch(error => show(error.message, false));
