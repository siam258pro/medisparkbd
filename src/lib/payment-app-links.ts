export type PaymentMethodId = "bkash" | "nagad";

type PaymentAppLinks = {
  packageName: string;
  androidStoreUrl: string;
  iosStoreUrl: string;
};

export const PAYMENT_APP_LINKS: Record<PaymentMethodId, PaymentAppLinks> = {
  bkash: {
    packageName: "com.bKash.customerapp",
    androidStoreUrl:
      "https://play.google.com/store/apps/details?id=com.bKash.customerapp",
    iosStoreUrl: "https://apps.apple.com/app/bkash/id1351183172",
  },
  nagad: {
    packageName: "com.konasl.nagad",
    androidStoreUrl:
      "https://play.google.com/store/apps/details?id=com.konasl.nagad",
    iosStoreUrl: "https://apps.apple.com/app/nagad/id1471844924",
  },
};

export const PAYMENT_APP_LOGOS: Record<PaymentMethodId, string> = {
  bkash: "/images/payment/bkash-logo.png",
  nagad: "/images/payment/nagad-logo.jpg",
};

export function getPaymentAppIntentUrl(method: PaymentMethodId): string {
  const app = PAYMENT_APP_LINKS[method];
  return `intent:#Intent;package=${app.packageName};S.browser_fallback_url=${encodeURIComponent(
    app.androidStoreUrl,
  )};end`;
}

export function openPaymentApp(method: PaymentMethodId): void {
  if (typeof window === "undefined") return;
  const app = PAYMENT_APP_LINKS[method];
  const userAgent = navigator.userAgent || "";

  if (/Android/i.test(userAgent)) {
    let appOpened = false;
    const markHidden = () => {
      if (document.hidden) appOpened = true;
    };
    document.addEventListener("visibilitychange", markHidden);
    window.location.href = getPaymentAppIntentUrl(method);
    window.setTimeout(() => {
      document.removeEventListener("visibilitychange", markHidden);
      if (!appOpened && !document.hidden) {
        window.location.href = app.androidStoreUrl;
      }
    }, 1600);
    return;
  }

  if (/iPhone|iPad|iPod/i.test(userAgent)) {
    window.location.href = app.iosStoreUrl;
    return;
  }

  window.open(app.androidStoreUrl, "_blank", "noopener,noreferrer");
}
