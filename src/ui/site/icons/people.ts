/** People at work, one who only walks by, and the truck that takes pallets, drawn 64 × 48. */
export const PEOPLE: Record<string, string> = {
  operator: `
    <ellipse cx="34" cy="43.6" rx="22" ry="2.4" fill="#1d354d" stroke="none" opacity=".12"/>
    <path d="M21 26L20.4 42.4" stroke-width="6.4"/>
    <path d="M21 26L20.4 42.4" stroke="#46515d" stroke-width="3.2"/>
    <path d="M17.4 26L16.2 42.4" stroke-width="6.4"/>
    <path d="M17.4 26L16.2 42.4" stroke="#46515d" stroke-width="3.2"/>
    <circle cx="20.4" cy="8.2" r="3.7" fill="#f3dcc6"/>
    <path d="M16.1 7.4a3.9 4.1 0 0 1 7.8 0h1.6" fill="#f3b73b"/>
    <path d="M16.1 7.4h9.4"/>
    <path d="M53.9 23.4L53.9 38.2"/>
    <path d="M27.9 20.8L48.8 26.5L56 20.7L35 15Z" fill="#ffffff"/>
    <path d="M27.9 23.4L48.8 29.1L48.8 26.5L27.9 20.8Z" fill="#e5eaf0"/>
    <path d="M48.8 29.1L56 23.3L56 20.7L48.8 26.5Z" fill="#c5ced8"/>
    <path d="M30.1 23.4L30.1 38.3M47.9 28.3L47.9 43.1"/>
    <path d="M19.4 16.6L19 25" stroke-width="9.8"/>
    <path d="M19.4 16.6L19 25" stroke="#4aa6cf" stroke-width="6.6"/>
    <path d="M36.5 15.5L43.1 17.3L46.9 14.2L40.3 12.5Z" fill="#f0cf9f"/>
    <path d="M36.5 21.1L43.1 22.9L43.1 17.3L36.5 15.5Z" fill="#e2b478"/>
    <path d="M43.1 22.9L46.9 19.8L46.9 14.2L43.1 17.3Z" fill="#c9955a"/>
    <path d="M20 17L25 21.6L31.4 19" stroke-width="5.6"/>
    <path d="M20 17L25 21.6L31.4 19" stroke="#4aa6cf" stroke-width="2.4"/>`,
  carrier: `
    <ellipse cx="33" cy="43.4" rx="17" ry="2.4" fill="#1d354d" stroke="none" opacity=".12"/>
    <path d="M31 26L28 33.6L22.8 40.6" stroke-width="6.4"/>
    <path d="M31 26L28 33.6L22.8 40.6" stroke="#46515d" stroke-width="3.2"/>
    <path d="M31 26L35.6 33L36.6 42" stroke-width="6.4"/>
    <path d="M31 26L35.6 33L36.6 42" stroke="#46515d" stroke-width="3.2"/>
    <circle cx="32.4" cy="7.4" r="3.7" fill="#f3dcc6"/>
    <path d="M31.4 16L31 24.6" stroke-width="9.8"/>
    <path d="M31.4 16L31 24.6" stroke="#4aa6cf" stroke-width="6.6"/>
    <path d="M28.1 6.6a3.9 4.1 0 0 1 7.8 0h1.6" fill="#f3b73b"/>
    <path d="M28.1 6.6h9.4"/>
    <path d="M37.4 19.6L46.5 22.1L50.9 18.5L41.8 16.1Z" fill="#f0cf9f"/>
    <path d="M37.4 27.8L46.5 30.3L46.5 22.1L37.4 19.6Z" fill="#e2b478"/>
    <path d="M46.5 30.3L50.9 26.7L50.9 18.5L46.5 22.1Z" fill="#c9955a"/>
    <path d="M31.4 17L34.4 23.6L41.6 25.4" stroke-width="5.6"/>
    <path d="M31.4 17L34.4 23.6L41.6 25.4" stroke="#4aa6cf" stroke-width="2.4"/>`,
  passer: `
    <ellipse cx="31" cy="43.4" rx="14" ry="2.4" fill="#1d354d" stroke="none" opacity=".12"/>
    <path d="M31 26L28 33.6L22.8 40.6" stroke-width="6.4"/>
    <path d="M31 26L28 33.6L22.8 40.6" stroke="#46515d" stroke-width="3.2"/>
    <path d="M31.4 16L36 21L40 22.8" stroke-width="5.6"/>
    <path d="M31.4 16L36 21L40 22.8" stroke="#b4bec9" stroke-width="2.4"/>
    <path d="M31 26L35.6 33L36.6 42" stroke-width="6.4"/>
    <path d="M31 26L35.6 33L36.6 42" stroke="#46515d" stroke-width="3.2"/>
    <circle cx="32.4" cy="7.4" r="3.7" fill="#f3dcc6"/>
    <path d="M28.9 8.6a3.7 3.7 0 1 1 6.6-3c-2 1.6-4 1.2-4.7.600l-.500 2.6z" fill="#46515d"/>
    <path d="M31.4 16L31 24.6" stroke-width="9.8"/>
    <path d="M31.4 16L31 24.6" stroke="#b4bec9" stroke-width="6.6"/>
    <path d="M31.2 16.4L27 21L25.4 26.4" stroke-width="5.6"/>
    <path d="M31.2 16.4L27 21L25.4 26.4" stroke="#b4bec9" stroke-width="2.4"/>`,
  truck: `
    <path d="M4.5 31.8L49.1 43.9L59.5 35.4L14.9 23.3Z" fill="#1d354d" stroke="none" opacity=".12"/>
    <path d="M9.5 28.4L36.7 35.8"/>
    <path d="M6.6 28.1L31.5 34.8L40.6 27.4L15.7 20.6Z" fill="#f0cf9f"/>
    <path d="M6.6 31.1L31.5 37.8L31.5 34.8L6.6 28.1Z" fill="#e2b478"/>
    <path d="M31.5 37.8L40.6 30.4L40.6 27.4L31.5 34.8Z" fill="#c9955a"/>
    <path d="M14.7 33.3L14.7 30.3"/>
    <path d="M22.9 35.5L22.9 32.5"/>
    <path d="M7.8 15.2L19.1 18.3L27.7 11.3L16.4 8.2Z" fill="#f0cf9f"/>
    <path d="M7.8 28.1L19.1 31.2L19.1 18.3L7.8 15.2Z" fill="#e2b478"/>
    <path d="M19.1 31.2L27.7 24.2L27.7 11.3L19.1 18.3Z" fill="#c9955a"/>
    <path d="M19.5 18.4L30.8 21.5L39.5 14.5L28.1 11.4Z" fill="#f0cf9f"/>
    <path d="M19.5 31.3L30.8 34.4L30.8 21.5L19.5 18.4Z" fill="#e2b478"/>
    <path d="M30.8 34.4L39.5 27.4L39.5 14.5L30.8 21.5Z" fill="#c9955a"/>
    <path d="M13.4 16.7L22 9.7"/>
    <path d="M25.2 19.9L33.8 12.9"/>
    <path d="M34.3 34.1L48.3 37.9L56.4 31.3L42.4 27.5Z" fill="#5a6672"/>
    <path d="M34.3 37.6L48.3 41.4L48.3 37.9L34.3 34.1Z" fill="#46515d"/>
    <path d="M48.3 41.4L56.4 34.8L56.4 31.3L48.3 37.9Z" fill="#37424d"/>
    <path d="M34.3 15.2L48.3 19L56.4 12.4L42.4 8.6Z" fill="#f6b07a"/>
    <path d="M34.3 34.1L48.3 37.9L48.3 19L34.3 15.2Z" fill="#e07b2c"/>
    <path d="M48.3 37.9L56.4 31.3L56.4 12.4L48.3 19Z" fill="#b95f1b"/>
    <path d="M49.9 29.7L54.8 25.7L54.8 18.3L49.9 22.3Z" fill="#46515d"/>
    <path d="M34.3 18L48.3 21.8L56.4 15.2" stroke="#ffffff"/>
    <path d="M42.5 12.9L42.5 4.1" stroke-width="2.6"/>`,
};
