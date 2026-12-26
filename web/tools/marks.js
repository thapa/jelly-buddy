// Made-up marks for the landing page: a flat logo and what the engine makes of it.
const svg = inside => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">${inside}</svg>`
export const MARKS = {
  sprout: { svg: svg('<path fill="#0f9d58" d="M88 186V112C40 112 14 84 14 36c48 0 74 20 84 54 8-40 38-66 88-66 0 56-28 88-74 90v72z"/><path fill="#7ed957" d="M112 114c46-2 74-34 74-90-50 0-80 26-88 66 6 8 10 16 14 24z"/>') },
  crown: { svg: svg('<path fill="#ff8a00" d="M22 56l42 34 36-58 36 58 42-34-14 92H36z"/><path fill="#ffc21a" d="M34 134h132l-5 36H39z"/>') },
  fish: { svg: svg('<path fill="#ff5a3c" d="M12 100c26-44 82-62 126-22l46-34c-10 38-10 74 0 112l-46-34c-44 40-100 22-126-22z"/><path fill="#ffb01f" d="M138 78l46-34c-10 38-10 74 0 112l-46-34c8-14 8-30 0-44z"/>') },
}
