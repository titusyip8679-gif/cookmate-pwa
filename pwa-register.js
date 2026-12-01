(function () {
  "use strict";

  const scriptUrl = new URL(document.currentScript.src, window.location.href);
  const appRoot = new URL("./", scriptUrl);
  window.cookmateRoot = appRoot;

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register(new URL("sw.js", appRoot).href, { scope: appRoot.href })
        .catch(function (error) {
          console.warn("CookMate Service Worker registration failed:", error);
        });
    });
  }

  let deferredPrompt = null;

  window.addEventListener("beforeinstallprompt", function (event) {
    event.preventDefault();
    deferredPrompt = event;
    showInstallButton();
  });

  window.addEventListener("appinstalled", function () {
    deferredPrompt = null;
    const button = document.getElementById("cookmate-install-button");
    if (button) button.remove();
  });

  function showInstallButton() {
    if (!deferredPrompt || document.getElementById("cookmate-install-button")) return;
    const button = document.createElement("button");
    button.id = "cookmate-install-button";
    button.type = "button";
    button.setAttribute("aria-label", "安裝 CookMate 到主畫面");
    button.textContent = "安裝 App";
    Object.assign(button.style, {
      position: "fixed",
      right: "12px",
      bottom: "calc(env(safe-area-inset-bottom, 0px) + 12px)",
      zIndex: "9999",
      minHeight: "48px",
      padding: "0 16px",
      border: "0",
      borderRadius: "999px",
      background: "#a83301",
      color: "#ffffff",
      boxShadow: "0 8px 24px rgba(30,24,18,.18)",
      fontFamily: "Plus Jakarta Sans, DM Sans, sans-serif",
      fontWeight: "700"
    });
    button.addEventListener("click", async function () {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      await deferredPrompt.userChoice.catch(function () {});
      deferredPrompt = null;
      button.remove();
    });
    document.body.appendChild(button);
  }

  window.CookMateNotifications = {
    requestPermission: async function () {
      if (!("Notification" in window)) return "unsupported";
      if (Notification.permission === "granted") return "granted";
      if (Notification.permission === "denied") return "denied";
      return Notification.requestPermission();
    },
    showTimerComplete: async function (title, body) {
      if (!("Notification" in window) || Notification.permission !== "granted") return false;
      const options = {
        body: body || "烹飪計時已完成。",
        icon: new URL("icons/icon-192.png", appRoot).href,
        badge: new URL("icons/icon-192.png", appRoot).href,
        tag: "cookmate-cooking-timer",
        renotify: true
      };
      try {
        if ("serviceWorker" in navigator) {
          const registration = await navigator.serviceWorker.ready;
          await registration.showNotification(title || "CookMate 計時提醒", options);
        } else {
          new Notification(title || "CookMate 計時提醒", options);
        }
        return true;
      } catch (error) {
        console.warn("Unable to show timer notification:", error);
        return false;
      }
    },
    scheduleTimer: async function (seconds, title) {
      await this.requestPermission();
      const dueAt = Date.now() + Math.max(0, Number(seconds) * 1000);
      try {
        sessionStorage.setItem("cookmateTimerDueAt", String(dueAt));
      } catch (_) {}
      if (this._timer) window.clearTimeout(this._timer);
      this._timer = window.setTimeout(function () {
        window.CookMateNotifications.showTimerComplete(title || "烹飪計時完成", "計時器已結束，現在可以進行下一步。");
      }, Math.max(0, Number(seconds) * 1000));
    }
  };

  document.addEventListener("DOMContentLoaded", function () {
    document.addEventListener("click", function (event) {
      const button = event.target.closest("button");
      if (!button) return;
      const label = (button.textContent || "").replace(/\s+/g, " ").trim();
      if (!/(開始|開始.*計時|開始烹煮|開始烘烤)/.test(label)) return;

      const timerDisplay =
        document.querySelector('[id*="timer"][id*="Display"], [id*="timerDisplay"], [id*="Timer"]');
      if (!timerDisplay) return;
      const value = (timerDisplay.textContent || "").trim();
      const match = value.match(/(\d{1,3})\s*:\s*(\d{2})/);
      if (match) {
        window.CookMateNotifications.scheduleTimer(
          Number(match[1]) * 60 + Number(match[2]),
          "烹飪計時完成"
        );
      } else {
        window.CookMateNotifications.requestPermission();
      }
    });

    document.querySelectorAll('button, [role="button"]').forEach(function (element) {
      if (element.classList.contains("cookmate-nav-bound")) return;
      const label = (element.textContent || "").trim();
      if (/開始.*計時|開始計時|開始烘烤|開始烤|開始煮/.test(label)) {
        element.classList.add("cookmate-nav-bound");
        element.addEventListener("click", function () {
          window.CookMateNotifications.requestPermission();
        }, { once: true });
      }
    });

    document.querySelectorAll('[onclick*="history.back"]').forEach(function (element) {
      element.removeAttribute("onclick");
      element.addEventListener("click", function () {
        if (window.history.length > 1) window.history.back();
        else window.location.replace(new URL("index.html", appRoot).href);
      });
    });

    bindSequenceNavigation();
  });

  function bindSequenceNavigation() {
    const match = window.location.pathname.match(/\/([^/]+)\/code\.html$/);
    if (!match) return;
    const current = decodeURIComponent(match[1]);
    let next = null;
    const underscored = current.match(/^([1-5])_(\d+)$/);
    if (underscored) {
      const group = underscored[1];
      const step = Number(underscored[2]);
      const maxSteps = group === "1" ? 5 : group === "2" ? 5 : group === "3" ? 15 : group === "4" ? 15 : 8;
      if (step < maxSteps) next = group + "_" + (step + 1);
      else if (group === "1") next = "_10";
      else if (group === "2") next = "_10";
      else if (group === "3") next = "_10";
      else if (group === "4") next = "_1";
      else next = "_10";
    }
    const numberedDot = current.match(/^5\.0_(\d+)$/);
    if (numberedDot) next = Number(numberedDot[1]) < 2 ? "5.0_2" : "_10";

    if (!next) return;
    document.querySelectorAll("button").forEach(function (button) {
      const label = (button.textContent || "").replace(/\s+/g, " ").trim();
      if (/下一步|下一步|下一階段|開始烹飪|完成料理/.test(label)) {
        if (button.dataset.cookmateBound === "true") return;
        button.dataset.cookmateBound = "true";
        button.addEventListener("click", function () {
          window.location.href = new URL("../" + next + "/code.html", window.location.href).href;
        });
      }
    });
  }

  const timerObserver = new MutationObserver(function () {
    const text = document.body ? document.body.innerText : "";
    if (/(\b00\s*:\s*00\b|0\s*0\s*秒)/.test(text)) {
      window.CookMateNotifications.showTimerComplete("烹飪計時完成", "計時器已結束，現在可以進行下一步。");
      timerObserver.disconnect();
    }
  });

  if (document.body) timerObserver.observe(document.body, { childList: true, subtree: true, characterData: true });
  else document.addEventListener("DOMContentLoaded", function () {
    timerObserver.observe(document.body, { childList: true, subtree: true, characterData: true });
  });
})();
