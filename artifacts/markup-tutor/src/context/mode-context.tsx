import { createContext, useContext, useState, useEffect } from "react";

export type TutorMode = "school" | "college";

interface ModeContextValue {
  mode: TutorMode;
  setMode: (mode: TutorMode) => void;
}

const ModeContext = createContext<ModeContextValue>({
  mode: "school",
  setMode: () => {},
});

export function ModeProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<TutorMode>(() => {
    const saved = localStorage.getItem("markup-tutor-mode");
    return saved === "college" ? "college" : "school";
  });

  const setMode = (m: TutorMode) => {
    setModeState(m);
    localStorage.setItem("markup-tutor-mode", m);
  };

  return (
    <ModeContext.Provider value={{ mode, setMode }}>
      {children}
    </ModeContext.Provider>
  );
}

export function useMode() {
  return useContext(ModeContext);
}
