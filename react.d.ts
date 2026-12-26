import type { CSSProperties, ForwardRefExoticComponent, HTMLAttributes, RefAttributes } from 'react'
export type Mood = 'idle' | 'happy' | 'wink' | 'surprised' | 'thinking' | 'notify' | 'shy' | 'asleep' | 'sad'
export interface JellyHandle {
  hop(strength?: number): void
  react(mood: Mood, seconds?: number): void
  look(target: Element): void
  look(x: number, y: number): void
}
export interface JellyProps extends Omit<HTMLAttributes<HTMLDivElement>, 'color'> {
  /** The part after # in a link from the studio, e.g. "shape=kitty&color=1fa2ff". Other options win over it. */
  character?: string
  mood?: Mood
  shape?: 'gumdrop' | 'star' | 'heart' | 'kitty' | 'cloud' | 'flower' | 'cube' | 'droplet' | 'logo'
  /** For the shape 'logo': its outlines, its colors besides the main one, how puffed up it is. The studio writes these. */
  logo?: string; inks?: string; thickness?: number
  /** Any CSS color. */
  color?: string
  /** A second color, blended in from the bottom. */
  color2?: string
  blend?: number
  /** What is behind it. Found by itself when left out. */
  background?: string
  fill?: 'none' | 'glitter' | 'sprinkles'
  amount?: number
  eyes?: 'glossy' | 'dots' | 'tall' | 'googly' | 'sparkle' | 'sleepy'
  mouth?: 'smile' | 'cat' | 'grin' | 'fang' | 'tongue' | 'tiny'
  face?: 'on' | 'off'
  hat?: 'none' | 'party' | 'crown' | 'beanie' | 'chef' | 'cowboy' | 'wizard' | 'bow' | 'flower'
  glasses?: 'none' | 'round' | 'shades' | 'heart' | 'star'
  /** Any CSS color. Left out, the hat or the glasses keep the color they come in. */
  hatColor?: string; glassesColor?: string
  nature?: 'friendly' | 'calm' | 'playful' | 'shy'
  tall?: number; wide?: number; deep?: number; size?: number
  faceSize?: number; faceX?: number; faceY?: number; eyeGap?: number; blush?: number
  softness?: number; wobble?: number; seeThrough?: number; shine?: number; bubbles?: number; light?: number
  onPoke?: () => void; label?: string; style?: CSSProperties
}
export const Jelly: ForwardRefExoticComponent<JellyProps & RefAttributes<JellyHandle>>
export default Jelly
