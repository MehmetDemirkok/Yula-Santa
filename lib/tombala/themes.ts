/**
 * Color themes for tombala cards — shared by the single-device picker, the
 * online lobby picker and the in-game card view. Pure and client-safe.
 */

export type TombalaCardThemeId =
    | "red"
    | "gold"
    | "green"
    | "blue"
    | "purple"
    | "pink"
    | "orange"
    | "teal"
    | "indigo"
    | "lime";

export type TombalaCardTheme = {
    id: TombalaCardThemeId;
    name: string;
    /** Main gradient start / accent colour. */
    accent: string;
    /** Gradient end / darker companion. */
    dark: string;
    /** Readable text colour on the gradient. */
    foreground: string;
    glow: string;
};

export const TOMBALA_CARD_THEMES: readonly TombalaCardTheme[] = [
    {
        id: "red",
        name: "Kırmızı",
        accent: "#D62839",
        dark: "#8E101B",
        foreground: "#FFFFFF",
        glow: "rgba(182, 23, 34, 0.42)",
    },
    {
        id: "gold",
        name: "Altın",
        accent: "#F2C14E",
        dark: "#B97A00",
        foreground: "#3B2600",
        glow: "rgba(224, 150, 0, 0.42)",
    },
    {
        id: "green",
        name: "Yeşil",
        accent: "#168A4A",
        dark: "#0E5A30",
        foreground: "#FFFFFF",
        glow: "rgba(20, 90, 46, 0.4)",
    },
    {
        id: "blue",
        name: "Mavi",
        accent: "#2563EB",
        dark: "#1E3A8A",
        foreground: "#FFFFFF",
        glow: "rgba(37, 99, 235, 0.4)",
    },
    {
        id: "purple",
        name: "Mor",
        accent: "#7C3AED",
        dark: "#4C1D95",
        foreground: "#FFFFFF",
        glow: "rgba(124, 58, 237, 0.4)",
    },
    {
        id: "pink",
        name: "Pembe",
        accent: "#C0266B",
        dark: "#831843",
        foreground: "#FFFFFF",
        glow: "rgba(192, 38, 107, 0.4)",
    },
    {
        id: "orange",
        name: "Turuncu",
        accent: "#D9480F",
        dark: "#9A3412",
        foreground: "#FFFFFF",
        glow: "rgba(217, 72, 15, 0.4)",
    },
    {
        id: "teal",
        name: "Turkuaz",
        accent: "#0F766E",
        dark: "#115E59",
        foreground: "#FFFFFF",
        glow: "rgba(15, 118, 110, 0.4)",
    },
    {
        id: "indigo",
        name: "Çivit",
        accent: "#4338CA",
        dark: "#312E81",
        foreground: "#FFFFFF",
        glow: "rgba(67, 56, 202, 0.4)",
    },
    {
        id: "lime",
        name: "Açık Yeşil",
        accent: "#84CC16",
        dark: "#4D7C0F",
        foreground: "#1A2E05",
        glow: "rgba(101, 163, 13, 0.38)",
    },
];

const THEME_BY_ID = new Map<string, TombalaCardTheme>(TOMBALA_CARD_THEMES.map((theme) => [theme.id, theme]));

export function isTombalaCardThemeId(value: unknown): value is TombalaCardThemeId {
    return typeof value === "string" && THEME_BY_ID.has(value);
}

/** Unknown/missing theme IDs fall back to the classic red card. */
export function cardThemeById(value: unknown): TombalaCardTheme {
    return (typeof value === "string" ? THEME_BY_ID.get(value) : undefined) ?? TOMBALA_CARD_THEMES[0];
}

/** CSS custom properties consumed by the .themed* rules in tombala.module.css. */
export function cardThemeCssVars(theme: TombalaCardTheme): Record<`--${string}`, string> {
    return {
        "--card-accent": theme.accent,
        "--card-accent-dark": theme.dark,
        "--card-accent-foreground": theme.foreground,
        "--card-accent-glow": theme.glow,
    };
}
