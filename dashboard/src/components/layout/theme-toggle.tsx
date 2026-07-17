import { Moon, Sun, Sparkles } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useTheme } from "@/components/theme-provider"

export function ThemeToggle() {
  const { theme, setTheme } = useTheme()

  const cycleTheme = () => {
    if (theme === "light" || theme === "system") {
      setTheme("dark")
    } else if (theme === "dark") {
      setTheme("midnight")
    } else {
      setTheme("light")
    }
  }

  const icon =
    theme === "light" || theme === "system" ? <Sun /> :
    theme === "dark" ? <Moon /> :
    <Sparkles />

  return (
    <Button
      variant="ghost"
      size="icon"
      className="[&_svg]:size-5"
      onClick={cycleTheme}
    >
      {icon}
      <span className="sr-only">Toggle theme</span>
    </Button>
  )
}
