import type { Choice } from './gear'

type Casting = {
  steel: string
  brass: string
  cuts: string
  glints: string
}

const marks: Record<Choice, Casting> = {
  driver: {
    steel: 'M6 48 15 39 13 35 33 15 37 19 60 4 46 28 49 32 29 52 24 50 16 59Z',
    brass: 'M12 35 22 25 39 42 29 53ZM5 30 20 12 30 9 10 29ZM34 58 54 38 51 48Z',
    cuts: 'M18 31 33 46M28 31 39 20 54 10 41 25 32 34ZM13 48 17 52',
    glints: 'M7 47 15 39M13 35 22 26 26 30M29 20 33 16 37 20 56 7',
  },
  coil: {
    steel: 'M6 12 24 7 20 15 11 18 10 32 3 39ZM58 52 40 57 45 49 53 46 54 32 61 25Z',
    brass: 'M29 4H52L37 24 56 21 15 61 25 36 7 39Z',
    cuts: 'M10 15 17 13M54 49 48 51M22 51 33 31 44 29Z',
    glints: 'M10 36 30 6H46M36 26 51 24M26 26 34 14',
  },
  saw: {
    steel:
      'M32 10Q41 4 48 7L42 13Q52 12 58 19L50 20Q59 25 61 33L53 30Q59 39 56 47L50 42Q50 52 43 58L42 50Q37 59 29 61L32 53Q22 59 15 56L21 50Q11 51 5 44L13 43Q4 38 3 30L11 33Q5 24 8 16L14 21Q14 11 21 5L22 13Q27 5 35 3Z',
    brass: 'M32 16A16 16 0 1 1 31.99 16ZM32 25 26 29V35L32 39 38 35V29Z',
    cuts: 'M15 31 20 22 28 19M49 33 44 42 36 45M32 28 36 32 32 36 28 32Z',
    glints: 'M5 30 11 34M9 17 15 23 16 14M21 21Q30 12 41 20M29 9 34 5',
  },
  quake: {
    steel: 'M21 8H43L53 18V46L43 56H21L11 46V18ZM32 16A16 16 0 1 1 31.99 16Z',
    brass:
      'M32 17A15 15 0 1 1 31.99 17ZM8 12Q-5 32 8 52L8 42Q4 32 8 22ZM56 12Q69 32 56 52V42Q60 32 56 22Z',
    cuts: 'M32 24A8 8 0 1 1 31.99 24ZM21 13H24M40 13H43M21 51H24M40 51H43',
    glints: 'M13 23V19L22 10H40M20 27Q25 16 37 20M28 31Q29 28 33 28',
  },
  napalm: {
    steel: 'M10 42 23 36H41L54 42 48 55 38 59H26L16 55Z',
    brass:
      'M31 49C11 47 7 34 14 17L21 27Q33 16 24 3 42 8 43 25L50 14Q60 40 39 47L36 38 32 31Q26 38 31 49Z',
    cuts: 'M18 47 26 51 27 57M46 47 38 51 37 57M32 52V56',
    glints: 'M15 23Q12 34 20 40M24 28Q34 17 29 7L35 11M44 29 50 19M19 54 15 46',
  },
  slugs: {
    steel: 'M8 53V23L17 7 26 23V53ZM34 53V19L43 3 52 19V53ZM6 53H28V59H6ZM32 53H54V59H32Z',
    brass: 'M7 27H27V49H7ZM33 23H53V49H33Z',
    cuts: 'M20 32V44M46 28V44M11 22H23M37 18H49',
    glints: 'M12 21 17 11M38 17 43 7M11 44V30H19M37 44V26H45',
  },
  loader: {
    steel: 'M12 18A26 26 0 1 1 12 49L20 43A16 16 0 1 0 21 23L28 26 5 37 5 12Z',
    brass: 'M25 42V27L32 16 39 27V42ZM24 43H40V48H24Z',
    cuts: 'M26 30H38M44 14 48 18M47 48 51 44',
    glints: 'M7 32V16L12 21Q22 4 38 9M28 38V28L32 20',
  },
  plate: {
    steel: 'M5 12 19 6 25 13H39L45 6 59 12 51 26 53 43 32 59 11 43 13 26Z',
    brass: 'M10 16 21 19 32 25 43 19 54 16 47 31 32 40 17 31ZM17 38 32 46 47 38 45 45 32 54 19 45Z',
    cuts: 'M32 26V38M17 23 23 26M47 23 41 26M26 17H38',
    glints: 'M8 13 18 9 23 15M14 19 21 21 29 26M36 25 50 19M20 41 32 48',
  },
  magnet: {
    steel: 'M7 8H24V33A8 8 0 0 0 40 33V8H57V33A25 25 0 0 1 7 33Z',
    brass: 'M6 7H25V22H6ZM39 7H58V22H39ZM27 8H36L33 17H38L28 31 30 21H26Z',
    cuts: 'M12 14H19M45 14H52M49 10V18M16 28V35M48 28V35',
    glints: 'M9 19V10H20M42 19V10H53M10 26V33Q10 46 23 53',
  },
  rush: {
    steel: 'M3 15H21L37 32 21 49H3L18 32ZM4 26H9L14 32 9 38H4L9 32Z',
    brass: 'M22 6H38L61 32 38 58H22L45 32Z',
    cuts: 'M18 22 27 32 18 42 23 32ZM35 14 51 32 35 50 47 32Z',
    glints: 'M8 17H20L31 29M27 8H37L55 29',
  },
  leech: {
    steel: 'M32 4Q38 16 50 29A21 21 0 1 1 14 29Q26 16 32 4Z',
    brass: 'M32 14Q38 25 45 33A15 15 0 1 1 19 33Q26 25 32 14Z',
    cuts: 'M29 29H35V36H42V42H35V49H29V42H22V36H29Z',
    glints: 'M14 44Q10 36 18 28L29 13M21 34 30 22',
  },
  tempo: {
    steel: 'M4 47A29 29 0 1 1 60 47L49 43A18 18 0 1 0 15 43ZM16 49H48L43 57H21Z',
    brass: 'M25 33 56 13 38 42A8 8 0 1 1 25 33ZM7 29 13 19 20 24 16 32ZM16 16 27 11 29 20 23 22Z',
    cuts: 'M32 35A3 3 0 1 1 31.99 35ZM36 10V18M8 38H13M51 38H56',
    glints: 'M5 32Q8 11 29 9M26 35 48 21M20 51H39',
  },
  encore: {
    steel:
      'M27 29 3 10 7 28 14 31 9 32 15 42 21 43 17 45 26 52ZM37 29 61 10 57 28 50 31 55 32 49 42 43 43 47 45 38 52Z',
    brass: 'M32 6 46 28 38 25 41 47 32 59 23 47 26 25 18 28Z',
    cuts: 'M8 21 22 31M56 21 42 31M28 34 32 27 36 34 32 49Z',
    glints: 'M6 15 23 28M23 23 32 10 37 18M26 45 28 39M45 25 57 16',
  },
  chain: {
    steel:
      'M32 47 22 57A11 11 0 0 1 7 41L20 28 27 35 14 48 16 50 26 40ZM32 17 42 7A11 11 0 0 1 57 23L44 36 37 29 50 16 48 14 38 24Z',
    brass: 'M22 18 14 5 26 10 30 25 39 21 36 31 56 41 42 42 50 59 34 47 32 39 22 44 26 34 4 22Z',
    cuts: 'M10 45 19 36M54 19 45 28M27 28 34 31 32 36Z',
    glints: 'M6 48 8 43 18 33M38 14 44 9Q51 4 56 12M12 25 25 22 19 11 24 13',
  },
  feed: {
    steel: 'M5 18 12 7 19 18V45H5ZM25 14 32 3 39 14V41H25ZM45 18 52 7 59 18V45H45Z',
    brass:
      'M4 20H20V32H4ZM24 16H40V28H24ZM44 20H60V32H44ZM32 39C65 8 72 77 32 49C-8 77 -1 8 32 39ZM25 44C8 30 8 58 25 44ZM39 44C56 58 56 30 39 44Z',
    cuts: 'M9 26H15M29 22H35M49 26H55M27 45 34 50',
    glints: 'M8 18 12 11M28 14 32 7M48 18 52 11M8 42Q13 30 33 42M38 37Q49 30 55 39',
  },
  ruin: {
    steel: 'M5 5 19 20V42L11 55 7 35ZM59 5 45 20V42L53 55 57 35ZM21 20 32 5 43 20Z',
    brass: 'M12 26 22 16H42L52 26V38L44 42 42 54 32 59 22 54 20 42 12 38Z',
    cuts: 'M17 28 29 33 25 38 19 36ZM47 28 35 33 39 38 45 36ZM32 37 35 44H29ZM27 49V54M32 49V57M37 49V54',
    glints: 'M8 12 11 28M56 12 53 24M15 27 23 19H38M23 23H30',
  },
  gain: {
    steel: 'M4 51H60L55 59H9ZM6 32H18V47H6ZM25 21H37V47H25ZM44 10H56V47H44Z',
    brass: 'M5 30H19V40H5ZM24 19H38V29H24ZM43 8H57V18H43Z',
    cuts: 'M27 36H35M46 25H54M46 33H54M46 41H54',
    glints: 'M8 36V33H16M27 25V22H35M46 14V11H54M8 53H50',
  },
  aegis: {
    steel: 'M5 12 32 3 59 12 55 36 47 48 32 60 17 48 9 36Z',
    brass: 'M12 17 32 10 52 17 49 34 42 44 32 52 22 44 15 34Z',
    cuts: 'M32 12V49L44 34 48 20ZM16 23 27 27M19 31 27 34',
    glints: 'M9 23 8 14 32 5 50 12M15 20 30 14M34 14 47 19',
  },
  repair: {
    steel: 'M14 24 24 14H40L50 24V40L40 50H24L14 40Z',
    brass: 'M22 6H42V22H58V42H42V58H22V42H6V22H22Z',
    cuts: 'M29 14H35V29H50V35H35V50H29V35H14V29H29Z',
    glints: 'M9 38V25H25V9H38M44 25H55',
  },
  cache: {
    steel: 'M5 20 11 13H21V6H43V13H53L59 20V50L53 56H11L5 50ZM26 11H38V15H26Z',
    brass: 'M11 14H19V55H11ZM45 14H53V55H45ZM24 26H40V42L32 46 24 42Z',
    cuts: 'M6 31H24M40 31H58M29 31H35V36L32 39 29 36ZM15 20V24M49 20V24M15 45V49M49 45V49',
    glints: 'M7 27V21L11 16H48M24 13V9H38M27 39V29H37',
  },
}

let serial = 0
export function insignia(id: Choice) {
  const { steel, brass, cuts, glints } = marks[id]
  const key = 'rig-' + serial++
  return `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" viewBox="0 0 64 64" fill-rule="evenodd" stroke-linejoin="round">
 <defs>
  <linearGradient id="${key}-steel" x2="28%" y2="100%">
   <stop stop-color="#fff8d7"/><stop offset=".37" stop-color="#b9c3c6"/><stop offset=".51" stop-color="#59606a"/><stop offset=".83" stop-color="#a49786"/><stop offset="1" stop-color="#58433a"/>
  </linearGradient>
  <linearGradient id="${key}-brass" x2="24%" y2="100%">
   <stop stop-color="#fff6c2"/><stop offset=".36" stop-color="currentColor"/><stop offset=".54" stop-color="#ad521c"/><stop offset=".86" stop-color="currentColor"/><stop offset="1" stop-color="#b66826"/>
  </linearGradient>
 </defs>
 <g stroke="#130d0c" stroke-width="2.1">
  <path fill="url(#${key}-steel)" d="${steel}"/>
  <path fill="url(#${key}-brass)" d="${brass}"/>
 </g>
 <path fill="#29170f" stroke="#29170f" stroke-width="2" d="${cuts}"/>
 <path fill="none" stroke="#fff4cc" stroke-width="1.5" d="${glints}"/>
</svg>`
}
