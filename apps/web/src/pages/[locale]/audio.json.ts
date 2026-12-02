import type { APIRoute } from "astro";
import { localePaths } from "../../i18n";
import { audioFiles } from "../../lib/audio-list";

export const getStaticPaths = localePaths;

/** The Dutch recordings to keep for offline use in this language (lib/audio-list.ts), for the download page. */
export const GET: APIRoute = ({ params }) =>
  new Response(JSON.stringify(audioFiles(params.locale as string)), { headers: { "Content-Type": "application/json; charset=utf-8" } });
