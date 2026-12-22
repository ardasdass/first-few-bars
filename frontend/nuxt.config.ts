export default defineNuxtConfig({
    compatibilityDate: "2025-07-15",
    ssr: false,
    devtools: { enabled: true },
    modules: ["@nuxtjs/i18n"],
    css: ["~/assets/css/main.css"],
    i18n: {
        strategy: "no_prefix",
        defaultLocale: "tr",
        locales: [
            { code: "tr", language: "tr-TR", name: "Türkçe", file: "tr.json" },
            { code: "en", language: "en-US", name: "English", file: "en.json" },
        ],
        detectBrowserLanguage: {
            useCookie: true,
            cookieKey: "first_few_bars_lang",
            fallbackLocale: "tr",
        },
    },
    runtimeConfig: {
        public: {
            apiBase: "http://localhost:4000",
        },
    },
    app: {
        head: {
            htmlAttrs: { lang: "tr" },
            title: "First Few Bars",
            meta: [
                { name: "description", content: "Guess songs from their first few seconds, with no daily limit." },
                { name: "theme-color", content: "#0b0a0c" },
            ],
            link: [
                { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
                { rel: "preconnect", href: "https://fonts.googleapis.com" },
                { rel: "preconnect", href: "https://fonts.gstatic.com", crossorigin: "" },
                {
                    rel: "stylesheet",
                    href: "https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Syne:wght@600;700;800&display=swap",
                },
            ],
        },
    },
});
