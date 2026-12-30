"use strict";
// One switch: Active turns the automatic reading of pictures on pages on or off.
const active = document.getElementById("autoScan");
chrome.storage.local.get({ autoScan: true }, (s) => { active.checked = !!s.autoScan; });
active.onchange = () => chrome.storage.local.set({ autoScan: active.checked });

