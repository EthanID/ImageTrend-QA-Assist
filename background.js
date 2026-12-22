function enableOpenOnActionClick() {
  chrome.sidePanel
    .setPanelBehavior({ openPanelOnActionClick: true })
    .catch((error) => console.error("Failed to set side panel behavior:", error));
}

chrome.runtime.onInstalled.addListener(enableOpenOnActionClick);
enableOpenOnActionClick();

