// Runs on meet.google.com and meet.jit.si
// Scrapes captions using MutationObserver for both platforms.

let isActive = true;
let transcriptObserver = null;
let lastSentText = "";

const IS_JITSI = location.hostname.includes("jit.si");
const IS_GOOGLE_MEET = location.hostname.includes("meet.google.com");

console.log(`[InterviewEasy] Content script loaded on ${IS_JITSI ? "Jitsi" : "Google Meet"}`);

// --- Wait for an element to appear in DOM ---
function waitForElement(selector, text, timeoutMs = 120000) {
  return new Promise((resolve, reject) => {
    const startTime = Date.now();
    function check() {
      if (Date.now() - startTime > timeoutMs) {
        reject(new Error(`Timeout waiting for ${selector}`));
        return;
      }
      if (text) {
        const match = Array.from(document.querySelectorAll(selector)).find(el => el.textContent === text);
        if (match) { resolve(match); return; }
      } else {
        const el = document.querySelector(selector);
        if (el) { resolve(el); return; }
      }
      requestAnimationFrame(check);
    }
    check();
  });
}

// --- Debounced caption sending ---
let pendingSpeaker = "";
let pendingText = "";
let debounceTimer = null;

function sendChunk(speaker, text) {
  if (!isActive || !text || text.length < 2) return;
  if (text === lastSentText) return;

  pendingSpeaker = speaker;
  pendingText = text;

  if (debounceTimer) clearTimeout(debounceTimer);
  debounceTimer = setTimeout(() => {
    if (pendingText === lastSentText) return;
    lastSentText = pendingText;

    const now = new Date();
    const timestamp = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}:${String(now.getSeconds()).padStart(2, "0")}`;

    console.log(`[InterviewEasy] Sending caption: ${pendingSpeaker}: ${pendingText.substring(0, 100)}`);

    chrome.runtime.sendMessage({
      type: "CAPTION_CHUNK",
      speaker: pendingSpeaker,
      text: pendingText,
      timestamp,
    });
  }, 3000);
}

// ─── GOOGLE MEET ────────────────────────────────────────────────────────────

function extractGoogleMeetCaptions(region) {
  if (!region) return null;
  const allText = region.textContent.trim();
  if (!allText || allText.length < 2) return null;

  const avatars = region.querySelectorAll('img');
  if (avatars.length > 0) {
    const lastAvatar = avatars[avatars.length - 1];
    const nameEl = lastAvatar.parentElement?.querySelector('div');
    const speaker = nameEl?.textContent?.trim() || "Unknown";
    const avatarRow = lastAvatar.parentElement;
    const speakerBlock = avatarRow?.parentElement;
    let captionText = "";
    for (const child of speakerBlock?.children || []) {
      if (child !== avatarRow) captionText = child.textContent.trim();
    }
    if (captionText) return { speaker, text: captionText };
  }
  return { speaker: "Unknown", text: allText };
}

function onGoogleMeetMutation(mutationsList) {
  if (!isActive) return;
  for (const mutation of mutationsList) {
    if (
      (mutation.type === "childList" && mutation.addedNodes.length > 0) ||
      mutation.type === "characterData"
    ) {
      const region = document.querySelector('div[role="region"][tabindex="0"]');
      const result = extractGoogleMeetCaptions(region);
      if (result && result.text) sendChunk(result.speaker, result.text);
      return;
    }
  }
}

async function startGoogleMeet() {
  console.log("[InterviewEasy] Waiting for Google Meet to start...");
  await waitForElement(".google-symbols", "call_end");
  await waitForElement(".google-symbols", "closed_caption_off");
  console.log("[InterviewEasy] Turn on captions (CC) if not already on.");
  const region = await waitForElement('div[role="region"][tabindex="0"]');
  console.log("[InterviewEasy] Caption region found!");
  transcriptObserver = new MutationObserver(onGoogleMeetMutation);
  transcriptObserver.observe(region, { childList: true, subtree: true, characterData: true });
  console.log("[InterviewEasy] Observer active.");
}

// ─── JITSI MEET ─────────────────────────────────────────────────────────────
// Jitsi subtitles appear in .transcription-subtitles when "Start Subtitles" is on.
// Each entry: <div class="subtitle-wrapper"><span class="nick">Name: </span>text</div>

function extractJitsiCaptions(container) {
  if (!container) return null;
  // Try structured subtitle entries first
  const entries = container.querySelectorAll('[class*="subtitle"], [class*="transcript"], [class*="caption"]');
  if (entries.length > 0) {
    const last = entries[entries.length - 1];
    const nickEl = last.querySelector('[class*="nick"], [class*="speaker"], [class*="name"], strong, b');
    const speaker = nickEl?.textContent?.replace(/:$/, "").trim() || "Unknown";
    // Text is everything after the nick element
    let text = last.textContent;
    if (nickEl) text = text.replace(nickEl.textContent, "").trim();
    if (text) return { speaker, text };
  }
  // Fallback: all text in container
  const allText = container.textContent.trim();
  if (allText) return { speaker: "Unknown", text: allText };
  return null;
}

function onJitsiMutation(mutationsList) {
  if (!isActive) return;
  for (const mutation of mutationsList) {
    if (mutation.addedNodes.length > 0 || mutation.type === "characterData") {
      const container = document.querySelector(
        '[class*="transcription"], [class*="subtitles"], [class*="captions"], #transcript-container'
      );
      const result = extractJitsiCaptions(container);
      if (result && result.text) sendChunk(result.speaker, result.text);
      return;
    }
  }
}

async function startJitsi() {
  console.log("[InterviewEasy] Waiting for Jitsi call to start...");
  // Wait for the video conference to load (toolbox is a reliable indicator)
  await waitForElement('#new-toolbox, .toolbox-content, [class*="toolbox"]');
  console.log("[InterviewEasy] Jitsi call started. Enable Subtitles (CC button) for transcript capture.");

  // Observe the whole body for subtitle container to appear
  const bodyObserver = new MutationObserver(() => {
    const container = document.querySelector(
      '[class*="transcription"], [class*="subtitles"], [class*="captions"], #transcript-container'
    );
    if (container && !transcriptObserver) {
      bodyObserver.disconnect();
      console.log("[InterviewEasy] Jitsi subtitle container found! Starting observer.");
      transcriptObserver = new MutationObserver(onJitsiMutation);
      transcriptObserver.observe(container, { childList: true, subtree: true, characterData: true });
    }
  });
  bodyObserver.observe(document.body, { childList: true, subtree: true });
  console.log("[InterviewEasy] Watching for Jitsi subtitle container...");
}

// ─── MAIN ────────────────────────────────────────────────────────────────────

async function main() {
  try {
    if (IS_JITSI) {
      await startJitsi();
    } else {
      await startGoogleMeet();
    }
  } catch (err) {
    console.error("[InterviewEasy] Setup error:", err);
  }
}

// --- Listen for sidebar commands ---
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "START_CAPTURE") {
    isActive = true;
    console.log("[InterviewEasy] START_CAPTURE");
    sendResponse({ ok: true });
  }
  if (message.type === "STOP_CAPTURE") {
    isActive = false;
    if (transcriptObserver) {
      transcriptObserver.disconnect();
      transcriptObserver = null;
    }
    console.log("[InterviewEasy] STOP_CAPTURE");
    sendResponse({ ok: true });
  }
});

main();
