/** Machines, drawn 64 × 48. */
export const MACHINES: Record<string, string> = {
  mill: `
    <path d="M11.3 38L41.4 46.2L54.3 35.7L24.2 27.5Z" fill="#1d354d" stroke="none" opacity=".12"/>
    <path d="M12.9 12.2L39.8 19.5L51.1 10.3L24.2 3Z" fill="#ffffff"/>
    <path d="M12.9 37.7L39.8 45L39.8 19.5L12.9 12.2Z" fill="#e5eaf0"/>
    <path d="M39.8 45L51.1 35.8L51.1 10.3L39.8 19.5Z" fill="#c5ced8"/>
    <path d="M42.5 13.3L42.5 8.7"/>
    <path d="M42.5 10.2L42.5 8.7" stroke="#2e9d6a"/>
    <path d="M15 30.6L31 34.9L31 20.2L15 15.9Z" fill="#a9d3e6"/>
    <path d="M15 26.8L31 31.2"/>
    <path d="M20.5 22.1L25.4 23.4L25.4 18.7L20.5 17.3Z" fill="#909daa"/>
    <path d="M22.9 22.7L22.9 25.7"/>
    <path d="M33.7 28.6L37.6 29.7L37.6 24.2L33.7 23.2Z" fill="#46515d"/>`,
  lathe: `
    <path d="M5.3 34.9L48 46.4L60.8 36.1L18 24.5Z" fill="#1d354d" stroke="none" opacity=".12"/>
    <path d="M11.2 8.5L49.9 19L56.7 13.5L18 3Z" fill="#ffffff"/>
    <path d="M46 45L56.7 36.3L56.7 13.5L49.9 19L46 34.1Z" fill="#c5ced8"/>
    <path d="M7.3 34.5L46 45L46 34.1L7.3 23.6Z" fill="#e5eaf0"/>
    <path d="M7.3 23.6L46 34.1L49.9 19L11.2 8.5Z" fill="#ffffff"/>
    <path d="M12 22.6L36.4 29.2L39.3 18.4L14.8 11.8Z" fill="#a9d3e6"/>
    <path d="M20.3 15.5L17.9 14.8A3.4 1.5 -74.8 0 0 16.1 21.5L18.5 22.1" fill="#909daa"/>
    <path d="M21.1 17.4A3.4 1.5 -74.8 0 1 17.7 20.2A3.4 1.5 -74.8 0 1 21.1 17.4Z" fill="#e5eaf0"/>
    <path d="M20.6 19.1L30.4 21.8"/>
    <path d="M40.1 28.6L44.3 29.7L46.4 21.6L42.2 20.5Z" fill="#46515d"/>`,
  press: `
    <path d="M17.3 39.9L39 45.8L47.9 38.6L26.1 32.7Z" fill="#1d354d" stroke="none" opacity=".12"/>
    <path d="M18.4 31L37.9 36.3L45.6 30L26.1 24.7Z" fill="#ffffff"/>
    <path d="M18.4 39.7L37.9 45L37.9 36.3L18.4 31Z" fill="#e5eaf0"/>
    <path d="M37.9 45L45.6 38.7L45.6 30L37.9 36.3Z" fill="#c5ced8"/>
    <path d="M19.4 16.5L23.1 17.5L28.7 12.9L25.1 11.9Z" fill="#ffffff"/>
    <path d="M19.4 30.2L23.1 31.2L23.1 17.5L19.4 16.5Z" fill="#e5eaf0"/>
    <path d="M23.1 31.2L28.7 26.6L28.7 12.9L23.1 17.5Z" fill="#c5ced8"/>
    <path d="M26.2 29.5L33.5 31.5L37.8 28.1L30.5 26.1Z" fill="#8cc6e0"/>
    <path d="M26.2 31.2L33.5 33.2L33.5 31.5L26.2 29.5Z" fill="#4aa6cf"/>
    <path d="M33.5 33.2L37.8 29.8L37.8 28.1L33.5 31.5Z" fill="#1689be"/>
    <path d="M24.8 17.7L34 20.2L39.2 16L30 13.5Z" fill="#909daa"/>
    <path d="M24.8 23.7L34 26.2L34 20.2L24.8 17.7Z" fill="#909daa"/>
    <path d="M34 26.2L39.2 22L39.2 16L34 20.2Z" fill="#46515d"/>
    <path d="M35.3 20.8L38.9 21.8L44.6 17.2L40.9 16.2Z" fill="#ffffff"/>
    <path d="M35.3 34.5L38.9 35.4L38.9 21.8L35.3 20.8Z" fill="#e5eaf0"/>
    <path d="M38.9 35.4L44.6 30.9L44.6 17.2L38.9 21.8Z" fill="#c5ced8"/>
    <path d="M18.4 9.3L37.9 14.6L45.6 8.3L26.1 3Z" fill="#ffffff"/>
    <path d="M18.4 17.4L37.9 22.6L37.9 14.6L18.4 9.3Z" fill="#e5eaf0"/>
    <path d="M37.9 22.6L45.6 16.4L45.6 8.3L37.9 14.6Z" fill="#c5ced8"/>`,
  sealer: `
    <path d="M8 36.9L49.4 48.1L59.5 40L18.1 28.7Z" fill="#1d354d" stroke="none" opacity=".12"/>
    <path d="M21.2 22.9L21.2 31.2M13.8 28.8L13.8 37.1M13.8 34.2L21.2 28.2M50.2 30.7L50.2 39M42.8 36.7L42.8 45M42.8 42L50.2 36.1"/>
    <path d="M7.9 25.9L47.8 36.7L56.1 29.9L16.2 19.1Z" fill="#46515d"/>
    <path d="M7.9 29.1L47.8 39.9L47.8 36.7L7.9 25.9Z" fill="#e5eaf0"/>
    <path d="M47.8 39.9L56.1 33.1L56.1 29.9L47.8 36.7Z" fill="#c5ced8"/>
    <path d="M37.2 26.9L37.2 12.1"/>
    <path d="M20.6 20L36.5 24.3L42 19.9L26 15.6Z" fill="#f0cf9f"/>
    <path d="M20.6 27.8L36.5 32.1L36.5 24.3L20.6 20Z" fill="#e2b478"/>
    <path d="M36.5 32.1L42 27.7L42 19.9L36.5 24.3Z" fill="#c9955a"/>
    <path d="M31.3 20L39.3 22.1L39.3 25.3"/>
    <path d="M23.1 16.6L30.8 18.6L41.2 10.1L33.6 8.1Z" fill="#ffffff"/>
    <path d="M23.1 21L30.8 23.1L30.8 18.6L23.1 16.6Z" fill="#e5eaf0"/>
    <path d="M30.8 23.1L41.2 14.6L41.2 10.1L30.8 18.6Z" fill="#c5ced8"/>
    <path d="M27.1 22.1L27.1 35"/>
    <path d="M33.9 14.3L36.2 12.4A5.7 4.3 50.9 0 0 29.1 3.6L26.8 5.5" fill="#c9955a"/>
    <path d="M35.2 11.2A5.7 4.3 50.9 0 1 25.4 8.5A5.7 4.3 50.9 0 1 35.2 11.2Z" fill="#e2b478"/>
    <path d="M32 10.3A1.9 1.4 50.9 0 1 28.7 9.4A1.9 1.4 50.9 0 1 32 10.3Z" fill="#ffffff"/>`,
  inspection: `
    <path d="M7.9 36.8L49.5 48.1L59.6 39.9L18 28.7Z" fill="#1d354d" stroke="none" opacity=".12"/>
    <path d="M21.1 22.7L21.1 31.1M13.7 28.7L13.7 37.1M13.7 34.1L21.1 28.1M50.3 30.6L50.3 39M42.9 36.6L42.9 45M42.9 42L50.3 36"/>
    <path d="M7.7 25.8L47.8 36.7L56.3 29.8L16.2 19Z" fill="#46515d"/>
    <path d="M7.7 29L47.8 39.8L47.8 36.7L7.7 25.8Z" fill="#e5eaf0"/>
    <path d="M47.8 39.8L56.3 33L56.3 29.8L47.8 36.7Z" fill="#c5ced8"/>
    <path d="M36.9 26L36.9 3L31.6 7.3"/>
    <path d="M25.7 23L32.7 24.9L36.7 21.6L29.7 19.7Z" fill="#8cc6e0"/>
    <path d="M25.7 28.2L32.7 30.1L32.7 24.9L25.7 23Z" fill="#4aa6cf"/>
    <path d="M32.7 30.1L36.7 26.8L36.7 21.6L32.7 24.9Z" fill="#1689be"/>
    <path d="M31.1 12.9L20.1 28L35.8 32.3L42.1 27.1Z" fill="#1689be" stroke="none" opacity=".28"/>
    <path d="M26.5 6.2L32.7 7.9L36.1 5.1L29.9 3.5Z" fill="#5a6672"/>
    <path d="M26.5 13.3L32.7 14.9L32.7 7.9L26.5 6.2Z" fill="#46515d"/>
    <path d="M32.7 14.9L36.1 12.2L36.1 5.1L32.7 7.9Z" fill="#37424d"/>`,
  holder: `
    <path d="M9.7 36.2L42.9 45.2L53.5 36.6L20.3 27.6Z" fill="#1d354d" stroke="none" opacity=".12"/>
    <path d="M17.6 38.1L27.2 30.3"/>
    <path d="M23.5 33.3L23.5 19.8" stroke-width="2.6"/>
    <path d="M35.5 42.9L45.1 35.1"/>
    <path d="M41.4 38.1L41.4 24.7" stroke-width="2.6"/>
    <path d="M42.9 34.3L44 34.4L49.2 12.8L48.1 12.8Z" fill="#c5ced8"/>
    <path d="M14.8 3.7L48.1 12.8L49.2 12.8L16 3.8Z" fill="#ffffff"/>
    <path d="M9.7 25.3L42.9 34.3L48.1 12.8L14.8 3.7Z" fill="#e5eaf0"/>
    <path d="M11.5 17.6L30.7 22.8L32.4 15.9L46.4 19.7L48.1 12.8L14.8 3.7Z" fill="#4aa6cf"/>`,
};
