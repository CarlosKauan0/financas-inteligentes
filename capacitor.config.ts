import type { CapacitorConfig } from "@capacitor/cli";
import { config as loadDotenv } from "dotenv";

loadDotenv();

const serverUrl =
  process.env.APP_URL ||
  process.env.NEXT_PUBLIC_APP_URL ||
  "https://financas-inteligentes-ten.vercel.app";

/**
 * Shell Android apontando para o site publicado (mesmo banco do PWA).
 * Build: npm run cap:add && npm run apk
 * O APK carrega a URL definida em APP_URL — não é preciso recompilar ao mudar o site.
 */
const config: CapacitorConfig = {
  appId: "app.financas.inteligentes",
  appName: "Finanças Inteligentes",
  webDir: "public",
  backgroundColor: "#070b11",
  server: {
    url: serverUrl,
    cleartext: serverUrl.startsWith("http://"),
    androidScheme: "https",
  },
  android: {
    allowMixedContent: serverUrl.startsWith("http://"),
    backgroundColor: "#070b11",
  },
};

export default config;
