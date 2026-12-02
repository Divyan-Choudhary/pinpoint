import { createContext, useContext, useState } from "react";
import { useColorScheme } from "react-native";
import { palette, appearances, type Appearance } from "./tokens";

type Theme = { [Key in keyof typeof palette.light]: string };
const ThemeContext = createContext<Theme>(palette.light);
const ModeContext = createContext<{
  mode: Appearance;
  setMode: (mode: Appearance) => void;
}>({ mode: "System", setMode: () => {} });

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const scheme = useColorScheme();
  const [mode, updateMode] = useState<Appearance>(() => {
    try {
      const saved =
        typeof window !== "undefined"
          ? window.localStorage.getItem("pinpoint-appearance")
          : null;
      return saved === "System" ||
        saved === "Dark" ||
        saved === "Walnut" ||
        saved === "Terracotta"
        ? saved
        : "Light";
    } catch {
      return "Light";
    }
  });
  const setMode = (value: typeof mode) => {
    updateMode(value);
    try {
      if (typeof window !== "undefined")
        window.localStorage.setItem("pinpoint-appearance", value);
    } catch {
      /* appearance is optional */
    }
  };
  const dark = mode === "Dark" || (mode === "System" && scheme === "dark");
  const colors =
    mode === "System"
      ? dark
        ? palette.dark
        : palette.light
      : appearances[mode];
  return (
    <ModeContext.Provider value={{ mode, setMode }}>
      <ThemeContext.Provider value={colors}>{children}</ThemeContext.Provider>
    </ModeContext.Provider>
  );
}
export const useTheme = () => useContext(ThemeContext);
export const useThemeMode = () => useContext(ModeContext);
