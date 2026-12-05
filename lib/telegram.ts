export type TelegramWebApp = {
  initData: string; ready: () => void; expand: () => void;
  isVersionAtLeast: (version: string) => boolean;
  setHeaderColor: (color: string) => void; setBackgroundColor: (color: string) => void;
  setBottomBarColor?: (color: string) => void;
  onEvent: (event: string, callback: () => void) => void;
  offEvent: (event: string, callback: () => void) => void;
  BackButton: { show: () => void; hide: () => void; onClick: (callback: () => void) => void; offClick: (callback: () => void) => void };
};
declare global { interface Window { Telegram?: { WebApp?: TelegramWebApp } } }
export function telegramApp() { return typeof window === "undefined" ? undefined : window.Telegram?.WebApp; }
