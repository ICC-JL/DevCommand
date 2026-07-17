import { useAmbientCharacter } from "@/hooks/use-ambient-character"
import { SootSpriteCanvas } from "./soot-sprite-canvas"
import { NoFace } from "./no-face"
import { Calcifer } from "./calcifer"

export function AmbientCharacter() {
  const [character] = useAmbientCharacter()

  if (character === "off") return null
  if (character === "noface") return <NoFace />
  if (character === "calcifer") return <Calcifer />
  return <SootSpriteCanvas />
}
