// The one place where the site touches the jelly's own code, which is plain
// JavaScript and lives next door in ../src and ../embed.
/* eslint-disable @typescript-eslint/no-explicit-any */
// @ts-ignore plain JavaScript
import * as character from '../../../src/character.js'
// @ts-ignore plain JavaScript
import * as embedCode from '../../../src/embed-code.js'
// @ts-ignore plain JavaScript
import { SHAPES as shapes } from '../../../src/shapes.js'
// @ts-ignore plain JavaScript
import { GLASSES, HATS } from '../../../src/wear.js'

export type Character = {
  shape: string; logo: string; inks: string; puff: number; tall: number; wide: number; deep: number; size: number
  color: string; color2: string; blend: number; fill: string; amount: number
  eyes: string; mouth: string; face: string; faceSize: number; faceX: number; faceY: number; eyeGap: number; blush: number
  hat: string; hatColor: string; glasses: string; glassesColor: string
  softness: number; wobble: number; clear: number; gloss: number; bubbles: number; light: number; nature: string
}
export type Field = { start: string | number; lo?: number; hi?: number; choices?: string[]; color?: boolean; ok?: RegExp }

export const FIELDS = character.FIELDS as Record<keyof Character, Field>
export const START = character.START as Character
export const encode = character.encode as (c: Partial<Character>) => string
export const decode = character.decode as (text: string) => Character
export const surprise = character.surprise as (now?: Character) => Character
export const SHAPE_NAMES: Record<string, string> = { ...Object.fromEntries(Object.entries(shapes as Record<string, { label: string }>).map(([k, s]) => [k, s.label])), logo: 'Logo' }
const labels = (table: unknown) => Object.fromEntries(Object.entries(table as Record<string, { label: string }>).map(([k, v]) => [k, v.label]))
export const WEAR_NAMES: Record<string, Record<string, string>> = { hat: { none: 'No hat', ...labels(HATS) }, glasses: { none: 'No glasses', ...labels(GLASSES) } }
/** Where a logo's face starts out. */
export const LOGO_FACE = { faceSize: 1, faceX: 0, faceY: 0 }
export const HOME = embedCode.HOME as string
export const SRC = embedCode.SRC as string

// The engine as the studio uses it.
export type Jelly = {
  canvas: HTMLCanvasElement; at: number[]; v: number[]; s: number; sV: number; jump: number; raf: number; time: number; ground: number; calm: boolean; blinkIn: number
  grab: unknown; spin: unknown; moodName: string; jobs: (() => unknown)[]; bg: number[]; entrance: boolean; quality: number; fps?: number
  onframe?: (j: Jelly) => void; onland?: (hit: number) => void
  set(o: Record<string, unknown>): Jelly; mood(name: string): Jelly; hop(power?: number): Jelly; release(quiet?: boolean): void; press(x: number, y: number, pointer?: number): boolean
  still(look: Record<string, unknown>, size: number, close?: boolean, into?: HTMLCanvasElement): HTMLCanvasElement | null
  picture(size?: number): HTMLCanvasElement
  destroy(): void
}
export async function makeJelly(canvas: HTMLCanvasElement, options: Partial<Character> & Record<string, unknown>): Promise<Jelly> {
  // @ts-ignore plain JavaScript
  const [{ Jelly }, { shapeReady }] = await Promise.all([import('../../../src/jelly.js'), import('../../../src/shape-data.js')]) as any[]
  await shapeReady(character.shapeId({ ...START, ...options }))
  return new Jelly(canvas, options)
}

// The jelly as the playground uses it: it can be thrown, tickled and fed.
export type Playmate = Jelly & {
  r: { ready(): boolean }; ptr: unknown; px: number; opt: Record<string, unknown>; stretch: number; loose: string; chew: number; rect: DOMRect | null; calm: boolean
  ontell?: (name: string, ...details: never[]) => unknown
  offer(x: number, y: number): boolean; open(on: boolean): void; eat(color: string): void; nap(on: boolean): Playmate; feel(name: string, seconds: number): Playmate
  watch(x: number, y: number): void; fits(x: number, y: number): boolean; wearAt(kind: string): [number, number]; blow(seconds: number): void; letGo(): void
  mouthAt(): [number, number]; where(): { x: number; y: number; rx: number; ry: number }; camera(): { tan: number; dist: number }
}
export async function makePlaymate(canvas: HTMLCanvasElement, options: Partial<Character> & Record<string, unknown>): Promise<Playmate> {
  // @ts-ignore plain JavaScript
  const [{ Playmate }, { shapeReady }] = await Promise.all([import('../../../src/playmate.js'), import('../../../src/shape-data.js')]) as any[]
  await shapeReady(character.shapeId({ ...START, ...options }))
  return new Playmate(canvas, options)
}

// The same jelly as other websites get it.
export type Buddy = {
  readonly jelly: Jelly | null; mood: string
  set(o: Record<string, unknown>): Buddy; react(name: string, seconds?: number): void; hop(power?: number): void
  look(target: Element | number, y?: number): void; destroy(): void
}
export async function makeBuddy(host: HTMLElement, options: Record<string, unknown>): Promise<Buddy> {
  // @ts-ignore plain JavaScript
  const { mount } = await import('../../../embed/src/index.js') as any
  return mount(host, options)
}
/** The finished body of a character, worked out in the background. */
export async function bodyOf(look: Partial<Character>): Promise<{ face: { roomy?: boolean } }> {
  const id = character.shapeId({ ...START, ...look })
  // @ts-ignore plain JavaScript
  const { shapeReady, shapeData } = await import('../../../src/shape-data.js') as any
  await shapeReady(id); return shapeData(id)
}
export const prepare = async (names: string[]) => {
  // @ts-ignore plain JavaScript
  const { shapeReady } = await import('../../../src/shape-data.js') as any
  await Promise.all(names.map(n => shapeReady(n)))
}
