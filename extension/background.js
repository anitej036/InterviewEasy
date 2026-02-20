// Open side panel when clicking extension icon on Meet pages
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });

// Listen for JWT from auth_bridge content script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "AUTH_TOKEN") {
    console.log("[InterviewEasy BG] Received token from auth bridge");
    chrome.storage.local.set({ jwt: message.token });
    sendResponse({ ok: true });
  }
  if (message.type === "GET_TOKEN") {
    chrome.storage.local.get("jwt", (data) => {
      console.log("[InterviewEasy BG] Token requested, found:", !!data.jwt);
      sendResponse({ token: data.jwt || null });
    });
    return true; // async sendResponse
  }
});
