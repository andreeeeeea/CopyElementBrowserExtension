document.addEventListener("DOMContentLoaded", function() {
    const startBtn = document.getElementById("startBtn");
    startBtn.addEventListener("click", function() {
        chrome.tabs.query({active: true, currentWindow: true}, function(tabs) {
            chrome.tabs.sendMessage(tabs[0].id, {
                action: "startSelection"
            });
            startBtn.textContent = "Selecting... (hover over elements)";
            startBtn.disabled = true;
        });
    });
    chrome.runtime.onMessage.addListener(function(request, sender, sendResponse) {
        if(request.action === "elementCopied") {
            const output = document.getElementById("output");
            output.style.display = "block";
            output.textContent = request.data;
            startBtn.textContent = "Start Selecting";
            startBtn.disabled = false;
        }
    });
});