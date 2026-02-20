// Runs on localhost:5173 (InterviewEasy frontend)
// Reads JWT from localStorage and sends to extension background

console.log("[InterviewEasy] Auth bridge loaded");

function sendToken() {
  const token = localStorage.getItem("token");
  if (token) {
    console.log("[InterviewEasy] Sending token to background");
    chrome.runtime.sendMessage({ type: "AUTH_TOKEN", token }, () => {
      if (chrome.runtime.lastError) {
        console.log("[InterviewEasy] Background not ready:", chrome.runtime.lastError.message);
      }
    });
  } else {
    console.log("[InterviewEasy] No token in localStorage");
  }
}

// Send immediately and on storage changes
sendToken();

window.addEventListener("storage", (e) => {
  if (e.key === "token") {
    sendToken();
  }
});

// Also poll every 5 seconds in case login happens after page load
setInterval(sendToken, 5000);
