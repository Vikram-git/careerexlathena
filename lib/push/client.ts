"use client";

export type PushCapability =
  | { ok: true }
  | { ok: false; reason: string; iosNeedsA2hs?: boolean };

export function checkPushCapability(): PushCapability {
  if (typeof window === "undefined") {
    return { ok: false, reason: "Not in browser" };
  }
  if (!("Notification" in window) || !("serviceWorker" in navigator)) {
    return {
      ok: false,
      reason: "Push notifications are not supported in this browser.",
    };
  }
  if (Notification.permission === "denied") {
    return {
      ok: false,
      reason:
        "Notifications are blocked. You can enable them in browser settings.",
    };
  }
  const isIOS =
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const nav = navigator as Navigator & { standalone?: boolean };
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    Boolean(nav.standalone);
  if (isIOS && !standalone) {
    return {
      ok: false,
      iosNeedsA2hs: true,
      reason:
        "On iPhone/iPad, add this site to your Home Screen first, then enable alerts from the installed app.",
    };
  }
  return { ok: true };
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export async function registerCareersServiceWorker(): Promise<ServiceWorkerRegistration> {
  return navigator.serviceWorker.register("/careers/sw.js", {
    scope: "/careers/",
  });
}

export async function subscribeToTopic(topic: string): Promise<void> {
  const capability = checkPushCapability();
  if (!capability.ok) throw new Error(capability.reason);

  const keyRes = await fetch("/api/push/vapid-public-key");
  const keyJson = (await keyRes.json()) as {
    publicKey?: string;
    configured?: boolean;
    error?: string;
  };
  if (!keyRes.ok || !keyJson.publicKey) {
    throw new Error(keyJson.error ?? "Push is not configured on the server.");
  }

  if (Notification.permission === "default") {
    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      throw new Error("Permission not granted. You can try again anytime.");
    }
  }

  const registration = await registerCareersServiceWorker();
  await navigator.serviceWorker.ready;

  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(
        keyJson.publicKey,
      ) as BufferSource,
    });
  }

  const { csrfHeaders } = await import("@/lib/security/csrf-client");
  const csrf = await csrfHeaders().catch(() => ({} as Record<string, string>));
  const res = await fetch("/api/push/subscribe", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", ...csrf },
    body: JSON.stringify({ topic, subscription }),
  });
  if (!res.ok) throw new Error("Could not save push subscription.");

  // Remember topics for pushsubscriptionchange resubscribe (localStorage + Cache for SW)
  try {
    const raw = window.localStorage.getItem("exlc-push-topics");
    const topics = raw ? (JSON.parse(raw) as string[]) : [];
    if (!topics.includes(topic)) {
      topics.push(topic);
      window.localStorage.setItem("exlc-push-topics", JSON.stringify(topics));
    }
    const cache = await caches.open("exlc-push-meta");
    await cache.put(
      "/topics",
      new Response(JSON.stringify(topics), {
        headers: { "Content-Type": "application/json" },
      }),
    );
  } catch {
    /* ignore */
  }
}

export async function unsubscribeFromTopic(topic: string): Promise<void> {
  const registration = await navigator.serviceWorker.getRegistration("/careers/");
  const subscription = await registration?.pushManager.getSubscription();
  if (!subscription) return;
  const { csrfHeaders } = await import("@/lib/security/csrf-client");
  const csrf = await csrfHeaders().catch(() => ({} as Record<string, string>));
  await fetch("/api/push/unsubscribe", {
    method: "DELETE",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", ...csrf },
    body: JSON.stringify({ topic, endpoint: subscription.endpoint }),
  });
}
